import { Image, Script, SVG, Text, ZStack } from "scripting"
import type { VehicleSnapshot, CompanionSettings, ImageQuality } from "./domain"
import { doorWindowDetails, formatSyncTime, knownStateLabel } from "./formatters"
import { labValues } from "./lab-values"
import type { NamePaint } from "./name-color"
import { readingText } from "./widget-units"
import { ThemeCar } from "./lab-car"
import { validateStudio, type Art, type Condition, type Field } from "./lab-studio-plan"

export { validateStudio }

type Source = {snapshot: VehicleSnapshot; settings: CompanionSettings; failed: boolean; car: UIImage|null}
type Props = {plan:unknown; source:Source; path:string; width:number; height:number; quality:ImageQuality; small:boolean; nameColors?:NamePaint}

// 所有数据与告警都来自本地同一笔车况。上报和同步是独立的时间，车端更早上报不构成告警。
function readings({snapshot:s,settings,failed,car}:Source) {
  const v=labValues(s,settings,failed)
  const {pct,range,ev}=v
  const state=v.warning?"warn":!v.good?"unknown":pct!=null&&pct<=10?"low"
    :pct==null||range==null?"unknown":"ok"
  const status=state==="ok"?v.badge:""
  const now=new Date(Date.now())
  const time=(iso?:string)=>iso&&s.source!=="unavailable"&&Date.parse(iso)<=now.getTime()
    ?formatSyncTime(iso,now).replace(/更新$/,""):""
  const sync=time(s.fetchedAt)
  const {windows,doors}=doorWindowDetails(s)
  const fresh=v.good||v.warning||v.badge==="信息不全"
  const driving=!failed&&s.source!=="unavailable"&&!!s.driving
  const lock=driving?"行驶中":!fresh||s.access.lock==="unknown"?"锁车状态未知":v.locked?"已上锁":"车辆未锁"
  const windowText=fresh||driving?(windows.message??knownStateLabel(windows.state,"车窗")):"车窗状态未知"
  const doorText=fresh||driving?(doors.message??knownStateLabel(doors.state,"车门")):"车门状态未知"
  const hasCar=s.source==="fixture"||!!car
  const data:Record<Field,string>={
    car:v.car,range:range==null?"—":String(range),pct:pct==null?"—":pct+"%",status,
    stamp:v.stamp,
    report:v.stamp,sync:sync?sync+"同步":"同步时间未知",
    km:range==null?"":"km",type:ev?"电量":"油量",lock,window:windowText,door:doorText,
    roof:knownStateLabel(fresh?s.access.roof:"unknown","天窗"),
    hood:knownStateLabel(fresh?s.access.hood:"unknown","引擎盖"),
    trunk:knownStateLabel(fresh?s.access.trunk:"unknown","后备箱"),
    mileage:v.mileage,consumption:v.consumption,bar:"胎压",
    tire0:v.tires[0],tire1:v.tires[1],tire2:v.tires[2],tire3:v.tires[3]
  }
  const flags:Record<Condition,boolean>={
    ok:state==="ok",warn:state==="warn",unknown:state==="unknown",low:state==="low",
    alert:state==="warn"||state==="low",ev,fuel:!ev,car:hasCar,noCar:!hasCar,
    hasRange:range!=null,noRange:range==null,hasPct:pct!=null,noPct:pct==null,
    locked:fresh&&v.locked,unlocked:fresh&&s.access.lock==="unlocked",
    failed,driving,
    windowOpen:fresh&&windows.state==="open",doorOpen:fresh&&doors.state==="open",
    frontLeft:fresh&&windows.parts?.leftFront==="open",frontRight:fresh&&windows.parts?.rightFront==="open",
    rearLeft:fresh&&windows.showRear&&windows.parts?.leftRear==="open",rearRight:fresh&&windows.showRear&&windows.parts?.rightRear==="open",
    doorFrontLeft:fresh&&doors.parts?.leftFront==="open",doorFrontRight:fresh&&doors.parts?.rightFront==="open",
    doorRearLeft:fresh&&doors.showRear&&doors.parts?.leftRear==="open",doorRearRight:fresh&&doors.showRear&&doors.parts?.rightRear==="open",
    roofOpen:fresh&&s.access.roof==="open",hoodOpen:fresh&&s.access.hood==="open",trunkOpen:fresh&&s.access.trunk==="open",
    tireWarning:fresh&&Object.values(s.tires??{}).some(t=>t?.status==="warning"),
    charging:fresh&&s.charging?.state==="charging",full:pct===100,empty:pct===0
  }
  return {pct,range,data,flags}
}

const n=(v:number)=>Math.round(v*1000)/1000
const xy=(x:number,y:number)=>n(x)+" "+n(y)
function roundPath(x:number,y:number,r:number,start:number,end:number,sector:boolean){
  const point=(angle:number)=>{
    const rad=angle*Math.PI/180
    return xy(x+r*Math.cos(rad),y+r*Math.sin(rad))
  }
  const a=point(start),b=point(end),sign=end>start?1:0
  // 两段小弧拼合，也覆盖整圆及反向圆弧。
  const step="A"+r+" "+r+" 0 0 "+sign+" "
  const prefix=sector&&Math.abs(end-start)<360?"M"+xy(x,y)+"L":"M"
  return prefix+a+step+point((start+end)/2)+step+b+(sector?"Z":"")
}
function primitive(a:Art,i:number,values:ReturnType<typeof readings>) {
  if(a.when&&!values.flags[a.when])return ""
  const level=a.by==="range"?values.range:values.pct
  // 缺报时不把指针停在零点；可用 noRange / noPct 另绘缺报标记。
  if(level==null&&a.motion)return ""
  const t=level==null?0:Math.min(1,level/(a.max??(a.by==="range"?1056:100)))
  const on=level!=null&&a.at!=null&&level>=a.at
  const fill=(on&&a.fill?a.lit:a.fill)??"none",stroke=(on&&!a.fill?a.lit:a.stroke)??"none"
  const attrs=(f:string,s:string)=>' fill="'+f+'" stroke="'+s+'" stroke-width="'+(a.sw??1)+'"'
  let body=""
  if(a.kind==="arc"||a.kind==="sector"){
    const fan=a.kind==="sector"
    const trace=(fraction:number,f:string,s:string)=>'<path d="'+roundPath(a.x,a.y,a.r,a.start,a.start+(a.end-a.start)*fraction,fan)+'"'+attrs(f,s)+'/>'
    body=trace(1,fill,stroke)
    if(t>0)body+=trace(t,fan?a.lit!:"none",fan?stroke:a.lit!)
  } else {
    let x:number,y:number,w:number,h:number,shape:string
    if(a.kind==="circle"){
      x=a.x-a.r;y=a.y-a.r;w=h=a.r*2
      shape='<circle cx="'+a.x+'" cy="'+a.y+'" r="'+a.r+'"'
    } else if(a.kind==="rect"){
      x=a.x;y=a.y;w=a.w;h=a.h
      shape='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(a.r??0)+'"'
    } else {
      x=a.x??0;y=a.y??0;w=a.w??0;h=a.h??0
      shape='<path d="'+a.d+'"'
    }
    if(!a.meter||t===0||t===1)body=shape+attrs(a.meter&&t===1?a.lit!:fill,stroke)+'/>'
    else {
      body=shape+attrs(fill,"none")+'/>'
      if(a.kind==="circle"&&a.meter==="phase"){
        // 用椭圆弧控制明暗分界线，从新月到满月。
        const rx=n(Math.abs(1-2*t)*a.r),top=xy(a.x,y)
        const edge=rx?"A"+rx+" "+a.r+" 0 0 "+(t<.5?0:1)+" ":"L"
        body+='<path d="M'+top+'A'+a.r+' '+a.r+' 0 0 1 '+xy(a.x,a.y+a.r)+edge+top+'Z" fill="'+a.lit+'"/>'
      }else{
        const vertical=a.meter==="up"||a.meter==="down"
        const dx=a.meter==="left"?w*(1-t):0,dy=a.meter==="up"?h*(1-t):0
        const clip='<rect x="'+n(x+dx)+'" y="'+n(y+dy)+'" width="'+n(vertical?w:w*t)+'" height="'+n(vertical?h*t:h)+'"/>'
        if(a.kind==="rect"&&!a.r)body+=clip.slice(0,-2)+' fill="'+a.lit+'"/>'
        else body+='<defs><clipPath id="m'+i+'">'+clip+'</clipPath></defs>'+shape+' fill="'+a.lit+'" clip-path="url(#m'+i+')"/>'
      }
      if(a.stroke)body+=shape+attrs("none",stroke)+'/>'
    }
  }
  const m=a.motion
  if(!m&&a.opacity==null)return body
  const move=m?' transform="translate('+xy(t*m.dx,t*m.dy)+')'+(m.turn?' rotate('+n(t*m.turn)+' '+xy(m.cx!,m.cy!)+')':'')+'"':""
  return '<g opacity="'+(a.opacity??1)+'"'+move+'>'+body+'</g>'
}

export function StudioBoard({plan,source,path,width,height,quality,small,nameColors}:Props) {
  // 桌面也复查本地缓存。无效配置绝不进入绘制分支。
  if(!validateStudio(plan,small))return <Text>主题布局不可用</Text>
  const values=readings(source)
  const width0=small?158:338,sx=width/width0,sy=height/158,scale=Math.min(sx,sy)
  const pos=(x:number,y:number)=>({x:x*sx-width/2,y:y*sy-height/2})
  const art=(plan.art??[]).map((a,i)=>primitive(a,i,values)).join("")
  const code='<svg xmlns="http://www.w3.org/2000/svg" width="'+width0+'" height="158" viewBox="0 0 '+width0+' 158" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>'
  const car=plan.car
  const demo=Script.directory+"/lab/demo-i4"+(quality==="original"?"":"-"+quality)+".png"
  const frame=car?{width:car.w*1.2*sx,height:car.h*1.63*sy}:undefined
  const lines=plan.text.filter(t=>(!t.when||values.flags[t.when])&&values.data[t.field])
  return <ZStack frame={{width,height}} clipped>
    <Image filePath={path} resizable scaleToFill renderingMode="original" widgetAccentedRenderingMode="fullColor" frame={{width,height}}/>
    {art?<SVG code={code} resizable renderingMode="original" widgetAccentedRenderingMode="fullColor" frame={{width,height}}/>:null}
    {car&&source.car?<ThemeCar car={source.car} width={car.w*sx} height={car.h*sy} slotOffset={pos(car.x,car.y)}/>
      :car&&source.snapshot.source==="fixture"?<Image filePath={demo} resizable scaleToFit renderingMode="original" widgetAccentedRenderingMode="fullColor"
       frame={frame} offset={pos(car.x,car.y)} mask={<SVG code={'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 890 501" width="152" height="86"><path fill="#fff" d="M0 186H156V0H890V501H0Z"/></svg>'}
       resizable scaleToFill frame={frame}/>}/>:null}
    {lines.map((t,i)=>{
      const alert=values.flags.alert
      const color=alert?t.warn??t.color:values.flags.unknown?t.unknown??t.color:t.color
      return readingText({field:t.field,
        key:String(i),value:values.data[t.field],paint:t.field==="car"?nameColors:undefined,
        font:t.size*scale,fontWeight:t.weight??"bold",fontDesign:t.font??"default",
        foregroundStyle:color,lineLimit:1,minScaleFactor:.48,
        frame:{width:t.w*sx,height:(t.size*1.25+1)*sy,alignment:t.align??"center"},
        offset:pos(t.x,t.y),
      })
    })}
  </ZStack>
}
