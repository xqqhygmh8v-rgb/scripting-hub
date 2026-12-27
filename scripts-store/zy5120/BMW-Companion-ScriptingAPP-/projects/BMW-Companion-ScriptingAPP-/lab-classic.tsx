import type { Look } from "./lab-profile"
import { safeVector } from "./lab-vector"
import { Image, Rectangle, Script, SVG, Text, ZStack, type Color, type FontWeight } from "scripting"
import type { VehicleSnapshot, CompanionSettings, ImageQuality } from "./domain"
import { BrandLogo } from "./brand-logo"
import { ThemeCar } from "./lab-car"
import { doorWindowStatus, lockInfo, displaySafety } from "./formatters"
import { widgetUpdateTime, WidgetTimeLabel } from "./widget-time"
import { labValues } from "./lab-values"
import type { NamePaint } from "./name-color"
import { readingText } from "./widget-units"

type Source = { snapshot:VehicleSnapshot; settings:CompanionSettings; failed:boolean; privacy?:boolean; car:UIImage|null; logo:UIImage|null }
type Board = { look?: Look; fallback?:Look; source:Source; path:string; width:number; height:number; small:boolean; showTires:boolean; dark:boolean; quality:ImageQuality
  scene:{paper:string; ink:string; accent:string}; nameColors?:NamePaint; customLayout?:boolean }

// 商店在原有 SVG 的 defs 内提供十个图案。旧版只显示原底图。
// 只读取经过白名单校验的独立图元。旧包、缺项和无数据均保持原布局。
function energyStrip(look:Look|undefined,pct:number|null,dark:boolean) {
  if(!look||pct==null||!Number.isFinite(pct)||pct<0||pct>100)return null
  const start=look.shade.lastIndexOf('<defs><g id="energyCell0">')
  if(start<0)return null
  const end=look.shade.indexOf('</defs>',start)
  if(end<0||end-start>25000)return null
  const block=look.shade.slice(start+6,end)
  const cells=/<g id="energyCell([0-9])">((?:<(?:path|circle|ellipse|line|polygon|polyline|rect) [^<>]+\/>\s*)+)<\/g>/gy
  const count=pct===0?0:pct===100?10:Math.min(9,Math.max(1,Math.round(pct/10)))
  let row=""
  for(let i=0;i<10;i++){
    const cell=cells.exec(block)
    if(!cell||Number(cell[1])!==i||cell[2].length>2400)return null
    const on=i<count
    const art=on?cell[2]:cell[2].replace(/#[a-f0-9]{6}\b/gi,dark?"#DDD6EF":"#425975")
    row+='<g opacity="'+(on?1:dark?0.32:0.28)+'" transform="translate('+((78+136*i)/10)+' 7)">'+art+'</g>'
  }
  if(cells.lastIndex!==block.length)return null
  const svg='<svg xmlns="http://www.w3.org/2000/svg" id="classicEnergy" viewBox="0 0 138 14" width="276" height="28">'+row+'</svg>'
  return safeVector(svg)?{svg,backdrop:{...look,shade:look.shade.slice(0,start)+look.shade.slice(end+7)}}:null
}

function Backdrop({path,small,paper,width,height,look}:{path:string;small:boolean;paper:string;width:number;height:number;look?:Look}) {
  const canvas={width,height}
  if(!look){
    // 旧包的胎压底图在右边和下方印有刻度。放大插画部分，再用同色渐隐保护读数。
    const w=small?158:338,sx=width/w,sy=height/158
    const photo={width:338*2.8*sx,height:158*2.8*sy}
    const code='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="158" viewBox="0 0 '+w+' 158"><defs><linearGradient id="veil"><stop stop-color="'+paper+'" stop-opacity=".59"/><stop offset=".35" stop-color="'+paper+'" stop-opacity=".42"/><stop offset="1" stop-color="'+paper+'" stop-opacity=".9"/></linearGradient><linearGradient id="foot" x2="0" y2="1"><stop offset=".49" stop-color="'+paper+'" stop-opacity="0"/><stop offset="1" stop-color="'+paper+'"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#veil)"/><rect width="100%" height="100%" fill="url(#foot)"/></svg>'
    return <ZStack frame={canvas} clipped>
      <Image filePath={path} resizable scaleToFill renderingMode="original" widgetAccentedRenderingMode="fullColor"
        frame={photo} offset={{x:(photo.width-width)/2-(small?112:16)*sx,y:(photo.height-height)/2}}/>
      <SVG code={code} resizable scaleToFill frame={canvas} renderingMode="original" widgetAccentedRenderingMode="fullColor"/>
    </ZStack>
  }
  const [dx,dy,w,h]=look.photo,sx=width/(small?158:338),sy=height/158
  const photo={width:w*sx,height:h*sy}
  return <ZStack frame={canvas} clipped>
    <Rectangle fill={paper as Color} frame={canvas}/>
    <ZStack frame={photo} offset={{x:dx*sx,y:dy*sy}}>
      <Image filePath={path} renderingMode="original" widgetAccentedRenderingMode="fullColor" resizable scaleToFill
        frame={photo} scaleEffect={look.flip?{x:-1,y:1}:1}/>
    </ZStack>
    {look.shade?<SVG code={look.shade} resizable scaleToFill renderingMode="original" widgetAccentedRenderingMode="fullColor" frame={canvas}/>:null}
  </ZStack>
}

export function ClassicBoard({look:requested,fallback,source,path,width,height,small,showTires,dark,quality,scene,nameColors,customLayout}:Board) {
  const {snapshot,settings,failed,car,logo}=source
  const v=labValues(snapshot,settings,failed)
  const safety=displaySafety(snapshot,settings.refreshIntervalMinutes??30,failed)
  const unavailable=snapshot.source==="unavailable"
  const lock=lockInfo(snapshot), doors=doorWindowStatus(snapshot)
  const uncertain=failed||unavailable||safety.pending
  const time=widgetUpdateTime(snapshot)
  const tires=snapshot.tires
  const wheels=[tires?.frontLeft,tires?.frontRight,tires?.rearLeft,tires?.rearRight]
  const measured=v.tires.some(v=>v!=="—")||wheels.some(t=>t?.status==="warning")
  const alternate=[settings.noTiresLine1,settings.noTiresLine2].filter(Boolean)
  const hasTires=measured||!!alternate.length
  const compactTires=small&&showTires&&hasTires
  const look=showTires&&!compactTires?fallback??requested:requested
  const strip=compactTires?null:energyStrip(look,v.pct,dark)
  const ink=(look?.ink??scene.ink) as Color,accent=(look?.accent??scene.accent) as Color
  const green=(look?.good??(dark?"#66E6A1":"#086049")) as Color,red=(look?.alert??(dark?"#FFAB9D":"#B01B2A")) as Color
  const ok=v.good?green:v.warning?red:ink
  const lockText=uncertain?"":lock.text
  // 锁车位独立显示锁态或行驶中。右侧只看门窗，失去有效数据时保留同步提示。
  const doorsOK=!uncertain&&doors.safe
  const doorColor=uncertain||doors.unknown?ink:doors.safe?green:red
  const base=small?158:338,sx=width/base,sy=height/158,k=Math.min(sx,sy)
  const at=(x:number,y:number)=>({x:x*sx-width/2,y:y*sy-height/2})
  const mark=look?.mark??scene.ink
  const halo={color:(dark?"rgba(0,0,0,0.95)":"rgba(255,255,255,0.95)") as Color,radius:1.8*k}
  const label=(value:string,x:number,y:number,w:number,size:number,weight:FontWeight="semibold",color:Color=ink,
    alignment:"leading"|"trailing"|"center"="leading",opacity=1,lines=1,paint?:NamePaint,field?:string)=>{
    const slot=look?.slots["t"+x+"x"+y]
    if(slot){
      const plateSlot=customLayout&&x===11&&y===21&&!plate?look?.slots.t129x21:undefined
      x=slot[0]-slot[2]/2;y=slot[1];w=slot[2]+(plateSlot?plateSlot[2]+1:0);size=slot[3]
    }
    return readingText({field,
      value,paint,font:size*k,fontWeight:weight,shadow:halo,lineLimit:lines,minScaleFactor:0.62,
      foregroundStyle:color,opacity:Math.max(opacity,0.89),
      frame:{width:w*sx,height:size*1.28*lines*sy,alignment},offset:at(x+w/2,y),
    })
  }
  const icon=(name:string,x:number,y:number,color:Color=accent,size=10)=>{
    const slot=look?.slots["i"+x+"x"+y]
    if(slot){x=slot[0];y=slot[1];size=slot[3]}
    return <Image systemName={name} font={size*k} shadow={halo} foregroundStyle={color} offset={at(x,y)}/>
  }
  const pct=v.pct==null?"—":v.pct+"%"
  const fuel=snapshot.energy.remainingLiters
  const liters=!unavailable&&typeof fuel==="number"&&Number.isFinite(fuel)&&fuel>=0?Math.round(fuel)+"L":""
  const energy=liters&&snapshot.energy.type==="hybrid"&&v.pct!=null?liters+" / "+pct:
    !v.ev&&v.pct==null&&liters?liters:pct
  const range=v.range==null?"—":v.range+" km"
  const use=v.consumption
  const hidden=source.privacy??settings.privacyMode
  const address=hidden?"位置已隐藏":unavailable?"位置不可用":snapshot.location?.address?.trim()||"位置不可用"
  const plate=settings.showPlate===false||hidden?"":snapshot.identity.plate||snapshot.identity.plateMasked
  // 旧版 24 pt 的 72×58 字面。338×158 参考图上墨迹从 (170,43) 起，GOOD 在车身后方。
  const [ax,ay,aw,ah]=look?.stamp??(small?[28,compactTires?67.5:74.5,36,29]:[205,66.5,72,58])
  const stampFrame={width:aw*sx,height:ah*sy}
  const stampCenter=at(ax,ay)
  const goodStamp=!v.good?null:look?.letters?
    <SVG code={look.letters}
      resizable scaleToFill frame={stampFrame} offset={stampCenter} accessibilityLabel="ALL GOOD"
      renderingMode="original" widgetAccentedRenderingMode="fullColor"/>:
    <Text font={(small?12:24)*k} fontWeight="bold" lineLimit={2} minScaleFactor={0.9} multilineTextAlignment="leading"
      foregroundStyle={mark as Color} frame={{...stampFrame,alignment:"leading"}}
      offset={stampCenter} accessibilityLabel="ALL GOOD">{"ALL\nGOOD"}</Text>
  const [cx,cy,cw,ch]=look?.car??(compactTires?[91,86,123,48]:small?[79,102,139,62]:[248,104,156,67])
  const center=at(cx,cy)
  const box={width:cw*sx,height:ch*sy}
  const demo=Script.directory+"/lab/demo-i4"+(quality==="original"?"":"-"+quality)+".png"
  const demoFrame={width:box.width*1.2,height:box.height*1.63}
  const statusY=small?143:146
  // 自由排版时文字覆盖车图，警告不会被车身挡住。双行字标仍在车后。
  const glow=dark?<SVG code={'<svg xmlns="http://www.w3.org/2000/svg" width="160" height="64" viewBox="0 0 160 64"><defs><radialGradient id="light"><stop stop-color="#fff" stop-opacity=".30"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="160" height="64" fill="url(#light)"/></svg>'}
      resizable scaleToFill frame={box} offset={center} renderingMode="original" widgetAccentedRenderingMode="fullColor"/>:null
  const vehicle=showTires&&look?.sprite?<SVG code={look.sprite} resizable scaleToFit frame={box} offset={center} renderingMode="original" widgetAccentedRenderingMode="fullColor"/>:car?<ThemeCar car={car} {...box} slotOffset={center}/>:snapshot.source==="fixture"?
      <Image filePath={demo} resizable scaleToFit renderingMode="original" widgetAccentedRenderingMode="fullColor"
        frame={demoFrame} offset={center} mask={<SVG resizable scaleToFill frame={demoFrame}
          code={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 890 501" width="152" height="86"><path fill="#fff" d="M0 186H156V0H890V501H0Z"/></svg>'}/>}/>:
      <Image systemName="car.side.fill" font={45*k} foregroundStyle={accent} offset={center}/>
  return <ZStack frame={{width,height}} clipped>
    <Backdrop path={path} small={small} paper={look?.paper??scene.paper} width={width} height={height}
      look={strip?.backdrop??look}/>
    {strip?<SVG code={strip.svg} resizable scaleToFill renderingMode="original" widgetAccentedRenderingMode="fullColor"
      frame={{width:(small?80:138)*sx,height:(small?8.1:14)*sy}}
      offset={small?at(50,55.2):at(80,59)}/>:null}
    {customLayout?goodStamp:null}
    {customLayout?glow:null}
    {customLayout?vehicle:null}
    {small?<ZStack frame={{width,height}}>
      {label(v.car,10,strip?14:17,79,strip?13:14,"bold",ink,"leading",1,1,nameColors)}
      {label(range,10,compactTires?33:strip?29:36,82,compactTires||strip?14:16,"bold")}
      {icon(v.ev?"bolt.fill":"fuelpump.fill",15,compactTires?47:strip?43:53,accent,9)}
      {label(energy,24,compactTires?47:strip?43:53,66,strip?10.5:11,"bold",accent)}
      {!customLayout?goodStamp:null}
      {compactTires?measured?["左前","右前","左后","右后"].map((name,i)=>{
        const x=i%2?85:13,y=i<2?113:126
        return <ZStack key={name} frame={{width,height}}>
          {label(name,x,y,25,8.8,"medium",ink,"leading",0.75)}
          {label(v.tires[i],x+25,y,34,10.5,"bold",wheels[i]?.status==="warning"?red:ink,"trailing",1,1,undefined,"tire"+i)}
        </ZStack>
      }):alternate.map((entry,i)=><ZStack key={i} frame={{width,height}}>
        {label(entry!,13,113+13*i,132,9,"regular",ink,"center",.8)}
      </ZStack>):null}
    </ZStack>:<ZStack frame={{width,height}}>
      {label(v.car,11,21,plate?117:152,20,"bold",ink,"leading",1,1,nameColors)}
      {plate?label(plate,129,21,44,8.4,"medium",ink,"trailing",0.8):null}
      <ZStack frame={{width:22*k,height:22*k}} offset={at(317,21)}>
        <BrandLogo size={22*k} custom={logo} brand={snapshot.identity.brand} onDark={dark}/>
      </ZStack>
      {strip?<ZStack frame={{width,height}}>
        {label(range,11,42,78,15.2,"bold")}
        {icon(v.ev?"bolt.fill":"fuelpump.fill",97,42,accent,11)}
        {label(energy,106,42,46,energy.length>5?10:14.5,"bold",ink,"trailing")}
        {icon("gauge.with.dots.needle.67percent",16,75)}
        {label(v.mileage,24,75,55,9.6,"semibold",ink,"trailing")}
        {use!=="—"?<ZStack frame={{width,height}}>
          {icon(v.ev?"bolt.circle.fill":"flame.fill",91,75)}
          {label(use,99,75,53,9.6,"semibold",ink,"trailing",1,1,undefined,"cons")}
        </ZStack>:null}
      </ZStack>:<ZStack frame={{width,height}}>
      {icon("gauge.with.dots.needle.67percent",16,43)}
      {label(v.mileage,24,43,55,9.6,"semibold",ink,"trailing")}
      {use!=="—"?<ZStack frame={{width,height}}>{icon(v.ev?"bolt.circle.fill":"flame.fill",91,43)}
        {label(use,99,43,53,9.6,"semibold",ink,"trailing",1,1,undefined,"cons")}</ZStack>:null}
      {icon("map",16,61)}
      {label(range,24,61,55,10,"semibold",ink,"trailing")}
      {icon(v.ev?"bolt.fill":"fuelpump.fill",91,61)}
      {label(energy,99,61,53,10,"semibold",ink,"trailing")}
      </ZStack>}
      {measured?["左前","右前","左后","右后"].map((name,i)=>{
        const x=i%2?86:11,y=strip?(i<2?90:104):(i<2?80:95)
        return <ZStack key={name} frame={{width,height}}>
          {label(name,x,y,27,9.5,"regular",ink,"leading",0.72)}
          {label(v.tires[i],x+27,y,39,10.4,"semibold",wheels[i]?.status==="warning"?red:ink,"trailing",1,1,undefined,"tire"+i)}
        </ZStack>
      }):alternate.map((entry,i)=><ZStack key={i} frame={{width,height}}>
        {label(entry!,11,(strip?90:80)+(strip?14:15)*i,141,9.5,"medium",ink,"leading",0.78)}
      </ZStack>)}
      {icon(hidden?"eye.slash.fill":"location.fill",16,hasTires?(strip?123:118):97,ink,9)}
      {label(address,24,hasTires?(strip?123:118):97,128,strip?8.9:9.2,"regular",ink,"leading",0.73,2)}
      {!customLayout?goodStamp:null}
    </ZStack>}
    {!customLayout?glow:null}
    {!customLayout?vehicle:null}
    {!small?icon("clock.fill",16,statusY,ink,8):null}
    <ZStack frame={{width:(small?63:82)*sx,height:14*sy,alignment:"leading"}} offset={at(small?44:65,statusY)} opacity={0.72}>
      <WidgetTimeLabel time={time} size={(small?7.8:8.4)*k} color={ink}/>
    </ZStack>
    {!small&&lockText?<ZStack frame={{width,height}}>
      {icon(lock.driving?"car.fill":lock.locked?"lock.shield.fill":"lock.open",111,statusY,lock.locked?green:lock.unknown||lock.driving?ink:red,9)}
      {label(lockText,119,statusY,58,8.6,"semibold",lock.locked?green:lock.unknown||lock.driving?ink:red)}
    </ZStack>:null}
    {small?label(v.good?lockText:v.status,78,statusY,66,8.1,"bold",ok,"trailing"):
      <ZStack frame={{width,height}}>
       {doorsOK?icon("checkmark.shield.fill",255,statusY,green,9):null}
       {label(uncertain?v.status:doors.text,doorsOK?263:177,statusY,doorsOK?57:143,8.8,"semibold",doorColor,"trailing")}
      </ZStack>}
  </ZStack>
}
