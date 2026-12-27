import { GeometryReader, HStack, Image, Rectangle, Script, SVG, Text, VStack, ZStack, useColorScheme, type Color, type VirtualNode } from "scripting"
import type { VehicleSnapshot, CompanionSettings, ImageQuality } from "./domain"
import { BrandLogo } from "./brand-logo"
import { loadWidgetCar, loadWidgetLogo } from "./widget-images"
import { loadSettings, loadSnapshot, widgetImageQuality } from "./storage"
import { isLoginRequired } from "./refresh"
import { labValues } from "./lab-values"
import { vehicleColors } from "./name-color"
import { readingText, pressureRow } from "./widget-units"
import type { LabOptions } from "./lab-settings"
import type { ImageProbe } from "./widget-diagnostics"
import { placedLook, placedPlan, hasPlacement } from "./local-placement"
import { resolveShopScene } from "./lab-remote"
import { DialBoard, type DialPlan } from "./lab-dial"
import { progressFrame, type Extras, type Look } from "./lab-profile"
import { ClassicBoard } from "./lab-classic"
import { ThemeCar } from "./lab-car"
import { StudioBoard } from "./lab-studio"
import { validateStudio, type StudioPlan } from "./lab-studio-plan"

type Spot=[number,number,number,number]
type Glyph=[string,number,number,number,number,string,string]
type Scene={paper:string;ink:string;accent:string;car:Spot;logo?:Spot;text:Glyph[]}
type ViewOptions={id:string;mode:LabOptions["mode"];layout:LabOptions["layout"];small:boolean;large?:boolean;quality?:ImageQuality;probe?:ImageProbe;adaptive?:boolean}
type Source={privacy?:boolean;snapshot:VehicleSnapshot;settings:CompanionSettings;failed:boolean;car:UIImage|null;logo:UIImage|null}
export function labScene({id,mode,layout,small,large,quality=widgetImageQuality(),probe,adaptive}:ViewOptions) {
  try {
    const classic=layout==="classic"
    const fixed=classic||(small&&layout==="tires")
    const size=small&&layout==="tires"?"mini":fixed?"classic":layout==="tires"?"tire":small?"small":"wide"
    const family=small?"small":large?"large":"medium"
    const local=resolveShopScene(id,size,mode,quality,probe,family,adaptive)
    if(!local)return null
    const {path,renderer,tone,key,info}=local
    const modern=renderer==="studio2"
    const read=<T,>(name:string)=>local.readPart(name) as T
    const dark=tone==="dark"
    const smallTires=small&&layout==="tires"
    // 早期联动包共用一张仪表插画，单独调整插画亮度，避免给数据与车图加滤镜。
    const sharedDial=info.dial && (info.sharedDialArt ?? info.version==="3.0.2")
    const dialTone=sharedDial && info.mode!==tone ? tone : undefined
    const common={path,classic,dialTone,customLayout:hasPlacement(info.positions,layout,family),smallTires,renderer,small,quality:local.quality,dark,nameColors:local.shopColors?{...local.shopColors,tone}:info.nameColors,tire:!classic&&(layout==="tires"||key.startsWith("tire-"))}
    const styles={paper:dark?"#141923":"#F6F8FC",ink:dark?"#F6F8FC":"#132032",accent:"#357ACC"}
    const empty:Scene={...styles,car:[0,0,0,0],text:[]}
    if(smallTires&&modern&&info.mini){
      const plan:unknown=read("mini-"+tone)
      if(!validateStudio(plan,true))return null
      return {...common,scene:empty,look:undefined,fallback:undefined,plan:placedPlan(plan,info.positions,"tires","small"),extras:undefined,dial:undefined}
    }
    if(fixed&&modern){
      const look:Look=read("classic-"+(smallTires?"tires":small?"small":"medium")+"-"+tone)
      const fallback:Look|undefined=smallTires?read("classic-small-"+tone):undefined
      if(!look)return null
      return {...common,look:placedLook(look,info.positions,family),fallback,extras:undefined,plan:undefined,dial:undefined,scene:{...empty,paper:look.paper,ink:look.ink,accent:look.accent}}
    }
    const drawings=read<Record<string,unknown>>("design")
    const plan:unknown=drawings[key]
    const studio=renderer==="studio1"||info.studio
    if(studio&&!validateStudio(plan,size==="small"))return null
    if(!studio&&(!Array.isArray((plan as Scene)?.text)||!Array.isArray((plan as Scene)?.car)))return null
    const scene:Scene=studio?empty:plan as Scene
    const dial:DialPlan|undefined=modern&&info.dial&&size==="wide"?read("dial"):undefined
    const extras:Extras|undefined=modern&&!studio?read("effects-"+key):undefined
    return {...common,look:undefined,fallback:undefined,scene,plan:studio&&!fixed?placedPlan(plan as StudioPlan,info.positions,layout==="tires"?"tires":"signature",family):undefined,dial,extras}
  }catch{return null}
}
type Resolved=NonNullable<ReturnType<typeof labScene>>

// 只为画面实际使用的图层解码。部分主题用专属插画替代车图。
export function sceneImages(panel:Resolved) {
  if(panel.classic || (panel.smallTires && !panel.plan)){
    const spriteOnly=panel.smallTires && !!panel.look?.sprite && !!panel.fallback?.sprite
    return {car:!spriteOnly,logo:!panel.small}
  }
  const plan=panel.plan
  if(plan){
    const dependsOnCar=(v:{when?:string})=>v.when==="car"||v.when==="noCar"
    return {car:!!plan.car||!!plan.art?.some(dependsOnCar)||plan.text.some(dependsOnCar),logo:false}
  }
  const tuning=panel.extras?.tuning
  return {car:!tuning?.sprite && !(panel.dial?panel.dial.hideCar:tuning?.hideCar),logo:!panel.dial && !!panel.scene.logo}
}

function meter(resolved:Resolved, pct:number|null) {
  const {small,tire,scene,extras}=resolved
  if(extras?.meter)return progressFrame(extras.meter,small,pct)
  if(!small&&!tire)return null
  if(!pct)return null
  const x=small?15:148,y=small?124:63,span=small?128:172,step=span/10
  const parts:string[]=[]
  for(let i=0;i<10;i++){
    const w=Math.min(1,Math.max(0,pct/10-i))*(step-2)
    if(w>0)parts.push('<rect x="'+(x+i*step+1)+'" y="'+(y-3.5)+'" width="'+w+'" height="7" rx="2" fill="'+scene.accent+'"/>')
  }
  const width=small?158:338
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="158" viewBox="0 0 '+width+' 158">'+parts.join('')+'</svg>'
}
function fields(resolved:Resolved, source:Source) {
  const {scene,small,tire}=resolved
  const tuning=resolved.extras?.tuning
  const v=labValues(source.snapshot,source.settings,source.failed)
  const energy=v.ev?"电量":"油量"
  const lock=v.good&&v.locked?"已上锁":v.status
  const range=v.range==null?"—":String(v.range)
  const digits=v.range==null?"———":range.padStart(3,"0")
  const values:Record<string,string>={
    car:v.car,
    mileage:v.mileage.replace(/\s*km$/i,""),
    cons:v.consumption,
    stamp:v.stamp,
    state:small?lock:v.status,
    lock,
    window:v.good?"门窗已关":"",
    ok:v.good?v.badge:"",
    type:energy,typeLong:"剩余"+energy,
    range,pct:v.pct==null?"—":v.pct+"%",
    tire0:v.tires[0],tire1:v.tires[1],tire2:v.tires[2],tire3:v.tires[3],
    digit0:digits.slice(0,-2),digit1:digits.slice(-2,-1),digit2:digits.slice(-1)
  }
  const captions=scene.text.map(([key,cx,cy,base,font,fg,anchor])=>{
    let label=values[key]||"",w=base+2,x=cx
    const alert=v.warning&&(key==="state"||key==="lock")
    if(key==="car"){
      w=small?64:tire?115:Math.max(base+9,78)
    }else if(key==="stamp")w=base+4
    else if(key==="pct")w=base+4
    else if(key==="cons")w=52
    else if(key==="mileage")w=46
    else if(key==="ok"){w=base+1;font=Math.min(font,15)}
    else if(key==="range")w=base+2
    else if(key==="state"&&small)w=65
    else if(key==="state")w=base+7
    else if(key==="lock"&&!v.good)w=tuning?.lockWidth??98
    if(anchor==="start")x=cx+(w-base)/2
    if(anchor==="end")x=cx-(w-base)/2
    x=Math.min((small?158:338)-w/2-6,Math.max(6+w/2,x))
    if(key==="state"&&small)x=47
    if(key==="pct"&&small){w=40;x=56}
    if(key==="car"&&tuning?.car)[x,w]=tuning.car
    if(key==="ok"&&tuning?.okSize)font=tuning.okSize
    w=Math.min(w,(small?158:338)-8)
    x=Math.min((small?158:338)-w/2-4,Math.max(4+w/2,x))
    const weight=key==="ok"||key==="range"||key==="pct"||key.startsWith("digit")?"heavy" as const:key==="stamp"?"medium" as const:"bold" as const
    return {key,x,y:cy,w,label,fg,font,weight,alert}
  })
  return {captions,track:meter(resolved,v.pct)}
}
export function LabBoard({resolved,source,width,height}:{resolved:Resolved;source:Source;width:number;height:number}) {
  const {scene,path,small}=resolved
  const nameColors=vehicleColors(source.settings,source.snapshot.vin,resolved.nameColors)
  if (resolved.classic || (resolved.smallTires&&!resolved.plan)) {
    return <ClassicBoard customLayout={resolved.customLayout} look={resolved.look} fallback={resolved.fallback} source={source} scene={scene} path={path} width={width} height={height}
      small={small} showTires={resolved.smallTires} dark={resolved.dark} quality={resolved.quality} nameColors={nameColors}/>
  }
  if (resolved.plan) {
    return <StudioBoard plan={resolved.plan} source={source} path={path} width={width} height={height}
      quality={resolved.quality} small={small} nameColors={nameColors} />
  }
  if (resolved.dial) {
    return <DialBoard plan={resolved.dial} tone={resolved.dialTone} sprite={resolved.extras?.tuning?.sprite} path={path} source={source}
      width={width} height={height} quality={resolved.quality} nameColors={nameColors} />
  }
  const sx=width/(small?158:338),sy=height/158,scale=Math.min(sx,sy)
  const {captions,track}=fields(resolved,source)
  const [x,y,w,h]=scene.car
  const off=(x:number,y:number)=>({x:x*sx-width/2,y:y*sy-height/2})
  const tuning=resolved.extras?.tuning
  const carSize={width:w*sx,height:h*sy}
  const {snapshot,logo,car}=source
  const fixture=snapshot.source==="fixture"
  const demo=resolved.quality==="original"?"demo-i4.png":"demo-i4-"+resolved.quality+".png"
  return <ZStack frame={{width,height}} clipped>
    <Image filePath={path} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor"
      scaleToFill frame={{width,height}} />
    {track?<SVG code={track} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor" frame={{width,height}}/>:null}
    {scene.logo?<ZStack frame={{width:scene.logo[2]*scale,height:scene.logo[3]*scale}} offset={off(scene.logo[0],scene.logo[1])}>
      <BrandLogo size={scene.logo[2]*scale} custom={logo} brand={snapshot.identity.brand} onDark={resolved.dark}/>
    </ZStack>:null}
    {tuning?.sprite?<SVG code={tuning.sprite} resizable scaleToFit frame={carSize} offset={off(x,y)}
      renderingMode="original" widgetAccentedRenderingMode="fullColor"/>:tuning?.hideCar?null:car?<ThemeCar car={car} {...carSize} slotOffset={off(x,y)}/>
      :fixture?<Image filePath={Script.directory+"/lab/"+demo} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor"
        scaleToFit frame={{width:carSize.width*1.2,height:carSize.height*1.63}}
        mask={<SVG code={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 890 501" width="152" height="86"><path fill="#fff" d="M0 186H156V0H890V501H0Z"/></svg>'}
          resizable scaleToFill frame={{width:carSize.width*1.2,height:carSize.height*1.63}}/>} offset={off(x,y)}/>
      :<Image systemName="car.side.fill" font={Math.min(43,w/3)*scale} foregroundStyle={scene.ink as any} offset={off(x,y)}/>}
    {captions.map(t=>t.label ? readingText({field:t.key,
      key:t.key,value:t.label,paint:t.key==="car"?nameColors:undefined,
      font:Math.max(7,t.font*scale),fontWeight:t.weight,
      lineLimit:1,minScaleFactor:0.45,foregroundStyle:(t.alert?"#FFFFFF":t.fg) as Color,
      frame:{width:t.w*sx,height:(t.font*1.21+1)*sy,alignment:"center"},
      background:t.alert?"#B51923":"clear",
      clipShape:{type:"rect",cornerRadius:t.alert?4:0},
      offset:off(t.x,t.y),
    }) : null)}
  </ZStack>
}
// 预览和桌面大号公用地图过渡，中心的车辆标记与底部署名保持清晰。
export function LabMapBlend({resolved,mapView}:{resolved:Resolved;mapView:VirtualNode}) {
  const space={maxWidth:Infinity,maxHeight:Infinity}
  return <ZStack frame={space} clipped>
    <Rectangle fill={resolved.scene.paper as Color} frame={space}/>
    <ZStack frame={space} environments={{colorScheme:resolved.dark?"dark":"light"}}
      mask={<Rectangle frame={space} fill={{startPoint:"top",endPoint:"bottom",stops:[
        {location:0,color:"rgba(0,0,0,0)"},
        {location:0.045,color:"rgba(0,0,0,0.055)"},
        {location:0.105,color:"rgba(0,0,0,0.27)"},
        {location:0.16,color:"rgba(0,0,0,0.55)"},
        {location:0.22,color:"rgba(0,0,0,0.83)"},
        {location:0.27,color:"rgba(0,0,0,0.965)"},
        {location:0.31,color:"#000000"},
        {location:1,color:"#000000"}
      ]}}/>}>
      {mapView}
    </ZStack>
  </ZStack>
}

export function LabReadings({source,resolved}:{source:Source;resolved:Resolved}) {
  if(resolved.classic)return null
  const data=labValues(source.snapshot,source.settings,source.failed)
  const ink=resolved.scene.ink as any
  const measured=data.tires.some(v=>v!=="—")
  return <HStack spacing={6} foregroundStyle={ink} frame={{maxWidth:Infinity,minHeight:44,maxHeight:44}} padding={{horizontal:12}}>
    <VStack spacing={1} alignment="leading" frame={{maxWidth:Infinity,alignment:"leading"}}>
      <Text font={10} lineLimit={1} minScaleFactor={0.6}>总里程</Text>
      <Text font={12} fontWeight="bold" lineLimit={1} minScaleFactor={0.6}>{data.mileage}</Text>
    </VStack>
    {!resolved.tire && measured ? <VStack spacing={2} alignment="leading">
      {pressureRow(data.tires[0],data.tires[1],true)}
      {pressureRow(data.tires[2],data.tires[3],false)}
    </VStack> : null}
    <VStack spacing={1} alignment="trailing" frame={{maxWidth:Infinity,alignment:"trailing"}}>
      <Text font={10}>能耗</Text>
      {readingText({field:"consumption",value:data.consumption,font:11,fontWeight:"semibold",lineLimit:1,minScaleFactor:.55,frame:{width:94,alignment:"trailing"}})}
    </VStack>
  </HStack>
}
export function labPreviewScene(options:ViewOptions,scheme:"light"|"dark") {
  if(options.mode!=="auto")return labScene(options)
  return labScene({...options,mode:scheme,adaptive:true})
    ?? labScene({...options,mode:scheme==="light"?"dark":"light",adaptive:true})
}
export function LabPreview(options:ViewOptions) {
  const scheme=useColorScheme()
  const resolved=labPreviewScene(options,scheme)
  if(!resolved)return <Text>主题资源暂不可用，请重新下载。</Text>
  const snapshot=loadSnapshot()
  const need=sceneImages(resolved)
  const source={snapshot,car:need.car?loadWidgetCar(snapshot.vin):null,logo:need.logo?loadWidgetLogo(snapshot.vin):null,
    settings:loadSettings(),failed:isLoginRequired()}
  return <GeometryReader>{proxy=>{
    const ratio=options.small?1:338/158
    // 商店详情的行高由父容器预留。不要用滚动视图的最小高度缩小预览。
    if(!(proxy.size.width>0&&Number.isFinite(proxy.size.width)))return <ZStack/>
    const width=Math.min(proxy.size.width,options.small?164:350)
    const height=width/ratio
    return <ZStack frame={{width:proxy.size.width,height:164}}>
      <ZStack clipShape={{type:"rect",cornerRadius:19}} frame={{width,height}}>
        <LabBoard resolved={resolved} source={source} width={width} height={height}/>
      </ZStack>
    </ZStack>
  }}</GeometryReader>
}
