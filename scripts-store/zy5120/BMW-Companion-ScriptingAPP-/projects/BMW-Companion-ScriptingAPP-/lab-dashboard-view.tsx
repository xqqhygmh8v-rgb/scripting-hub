import { vehicleColors } from "./name-color"
import { nameText } from "./name-text"
import { loadSettings } from "./storage"
import { HStack, Image, NavigationLink, Capsule, Script, Spacer, SVG, Text, VStack, ZStack, useColorScheme,
  type DynamicShapeStyle, type VirtualNode } from "scripting"
import { BrandLogo } from "./brand-logo"
import type { VehicleSnapshot } from "./domain"
import type { DashboardData, HomeStyle } from "./lab-dashboard"

import { ink, muted as dim, good as ok, warning as warn, surface, soft, rule as separator,
  shape as rounded, insetShape as edge, colorsFor, useLook } from "./lab-visual"
import { chassisMarkup } from "./lab-silhouette"
export { ink, surface, colorsFor, chassisMarkup }

type Info = { data:DashboardData; style:HomeStyle; width?:number }
type Picture = { image:UIImage|null; imageKey:string; demo:boolean; name:string; custom?:boolean }

export function DashboardHeader({snapshot, data, style, width=328, logoKey, destination, refreshing}: Info & {
  snapshot:VehicleSnapshot; logoKey:string; destination:VirtualNode; refreshing:boolean
}) {
  const { identity } = snapshot
  const title = identity.displayName || identity.model || "我的车辆"
  const sub = [data.plate, snapshot.source==="fixture"&&!title.includes("演示")?"演示数据":"",
    snapshot.source==="legacy"?"历史数据":""].filter(Boolean).join(" · ")
  const label=refreshing ? "正在同步" : data.sync
  return <VStack alignment="leading" spacing={4}>
    <NavigationLink destination={destination} buttonStyle="plain" accessibilityHint="切换车辆或管理连接">
      <HStack spacing={width<275?6:10} frame={{maxWidth:Infinity,minHeight:44,alignment:"leading"}} contentShape="rect">
        <BrandLogo key={logoKey} vin={snapshot.vin} brand={identity.brand} size={32} onDark="system" />
        <VStack alignment="leading" spacing={2} layoutPriority={1}>
          {nameText({value:title,paint:vehicleColors(loadSettings(),snapshot.vin),font:width<275?19:22,fontWeight:"semibold",foregroundStyle:ink,lineLimit:2,minScaleFactor:.75})}
          {sub ? <Text foregroundStyle={dim} font="caption" lineLimit={2}>{sub}</Text> : null}
        </VStack>
        <Spacer minLength={2}/>
        <Image systemName="chevron.down" foregroundStyle={colorsFor(style).accent} font={14} frame={{width:36,height:36}}/>
      </HStack>
    </NavigationLink>
    {label ? <HStack spacing={5} foregroundStyle={dim}>
      <Image systemName="arrow.clockwise" font="caption"/>
      <Text font="caption" fontWeight="medium" lineLimit={3}>{label}</Text>
    </HStack> : null}
  </VStack>
}

export function DashboardAlerts({data, details}: {data:DashboardData;details:VirtualNode}) {
  const problem = data.issue ? [data.failed?"上次记录":"",data.issue,data.sync].filter(Boolean).join(" · ") : ""
  const message = problem || (data.pending ? "数据待更新，当前显示上次记录" : "")
  if (!message) return null
  return <NavigationLink destination={details} buttonStyle="plain">
    <HStack spacing={6} frame={{minHeight:40,alignment:"leading"}}
      padding={{horizontal:10}}
      background={{light:"#FFEDCE",dark:"#402D1D"}} clipShape={edge} contentShape="rect" foregroundStyle={warn}>
      <Image systemName={problem?"exclamationmark.triangle":"clock.arrow.circlepath"} font="body" />
      <Text font="footnote" fontWeight="semibold">{message}</Text>
    </HStack>
  </NavigationLink>
}

function Hairline() {
  return <HStack spacing={0} frame={{height:0.6}} background={separator}><Spacer/></HStack>
}

function Statistics({data,style,width=328}:Info) {
  const rows=data.metrics
  if (!rows.length) return null
  const solo=rows.length===1
  const size=width<285?15:style==="C"?16:style==="A"?18:20
  const rowWidth=width-(style==="C"?34:32)
  const number=(r:typeof rows[number])=><HStack alignment="firstTextBaseline" spacing={4}>
    <Text font={r.value.length>10?14:size} fontWeight="semibold" foregroundStyle={ink}
      lineLimit={r.value.length>10?3:1} minScaleFactor={0.7} monospacedDigit>{r.value}</Text>
    {r.unit?<Text font={width<285?11:12} fontWeight="medium" foregroundStyle={dim} lineLimit={1} minScaleFactor={0.75}>{r.unit}</Text>:null}
  </HStack>
  if(width<265&&!solo)return <VStack spacing={8} frame={{width:rowWidth}}>
    {rows.map(row=><HStack key={row.label} spacing={4}>
      <Text font="caption" foregroundStyle={dim} lineLimit={2}>{row.label}</Text>
      <Spacer minLength={1}/>{number(row)}
    </HStack>)}
  </VStack>
  return solo ? <HStack spacing={8} frame={{maxWidth:Infinity}}>
    <Text font="caption" foregroundStyle={dim}>{rows[0].label}</Text>
    <Spacer minLength={1}/>{number(rows[0])}
  </HStack> : <HStack spacing={0} frame={{width:rowWidth}}>
    {rows.map((r,i)=><HStack key={r.label} spacing={width<280?9:15} frame={{width:rowWidth/2,alignment:"leading"}}>
      {i>0?<VStack frame={{width:0.6,height:40}} background={separator}><Spacer/></VStack>:null}
      <VStack alignment="leading" spacing={3}>
        <Text font="caption" foregroundStyle={dim} lineLimit={2}>{r.label}</Text>
        {number(r)}
      </VStack>
    </HStack>)}
  </HStack>
}

// 官方车图的留白、标记和宽高比并不固定。给整图独立的布局空间，绝不依赖透明边缘。
function photoHeight(picture:Picture,w:number) {
  const image=picture.image
  const ratio=image && image.width>0 && image.height>0 ? image.height/image.width : 501/890
  return w*Math.max(.36,Math.min(.62,ratio))
}

function Car({picture,width,height}: {picture:Picture;width:number;height:number}) {
  const dark=useColorScheme()==="dark"
  if(!picture.image&&!picture.demo)return null
  const shadow=picture.custom ? undefined : dark
    ? {color:"#B6D6FF55" as const,radius:14,x:0,y:1}
    : {color:"#112A472B" as const,radius:5,x:0,y:5}
  const effects={frame:{width,height},shadow,brightness:dark&&!picture.custom ? 0.055 : 0,
    accessibilityLabel:picture.name+" 车辆图片"}
  if(picture.image)return <Image key={picture.imageKey} image={picture.image} resizable renderingMode="original" scaleToFit {...effects}/>
  return <Image filePath={Script.directory+"/lab/demo-i4.png"} resizable renderingMode="original" scaleToFit {...effects}/>
}

function Range({data,style,width=328,inline=false}:Info & {inline?:boolean}) {
  if(data.range==null)return null
  const panel=style==="B", compact=style==="C"
  const size=panel?Math.min(49,width*.15):compact?Math.min(39,width*(data.range>=1000 ? .098 : .117)):Math.min(43,width*.15)
  const label=<Text font="caption" foregroundStyle={dim}>预计续航</Text>
  const digits=<HStack alignment="firstTextBaseline" spacing={4}>
    <Text font={size} fontWeight="semibold" lineLimit={1} minScaleFactor={0.55}
      foregroundStyle={ink} monospacedDigit>{String(data.range)}</Text>
    <Text font={width<275?12:15} fontWeight="medium" foregroundStyle={dim}>km</Text>
  </HStack>
  if(inline)return <HStack frame={{maxWidth:Infinity}}>{label}<Spacer minLength={3}/>{digits}</HStack>
  return <VStack alignment={panel?"center":"leading"} spacing={1}>{label}{digits}</VStack>
}

function Amount({data,style}:Info) {
  if(!data.amount)return null
  const energy=(electric:boolean,value:string)=><HStack spacing={4} foregroundStyle={colorsFor(style).accent}
    accessibilityLabel={(electric?"电量 ":"油量 ")+value}>
    <Image systemName={electric?"bolt.fill":"fuelpump"} font={14}/>
    <Text font={style==="A"?19:style==="B"?14:13} fontWeight="semibold" lineLimit={1}
      minScaleFactor={0.72} monospacedDigit>{value}</Text>
  </HStack>
  if(style==="B"&&data.secondaryOil)return <HStack spacing={10}>
    {energy(data.electric,data.amount)}{energy(false,data.secondaryOil)}
  </HStack>
  return <VStack alignment={style==="A"?"trailing":style==="B"?"center":"leading"} spacing={2}>
    {energy(data.electric,data.amount)}
    {data.secondaryOil?energy(false,data.secondaryOil):null}
  </VStack>
}

function LockLine({data,style}:Info) {
  if(!data.lockLabel)return null
  return <HStack spacing={6} foregroundStyle={style==="A"?{light:"#263C52",dark:"#D3E2EF"}:data.complete?ok:dim}>
    <Image systemName="lock" font={12}/>
    <Text font="caption" fontWeight="medium" lineLimit={2}>{data.lockLabel}</Text>
  </HStack>
}

function FuelLine({data,style,width=328}:Info) {
  if(data.level==null)return null
  const h=style==="C"?5:6
  const track:DynamicShapeStyle=style==="C"?{light:"#CCE1DF",dark:"#335256"}:{light:"#E3E9EF",dark:"#354455"}
  return <ZStack alignment="leading" frame={{width,height:h}} accessibilityLabel={(data.electric?"电量 ":"油量 ")+data.amount}>
    <Capsule fill={track} frame={{width,height:h}}/>
    {data.level>0?<Capsule fill={colorsFor(style).accent} frame={{width:width*data.level/100,height:h}}/>:null}
  </ZStack>
}

export function arcMarkup(level?:number,dark=false) {
  const lit=dark?"#86D8FF":"#09689F", off=dark?"#6A84A1":"#B3C4D6"
  const marks=Array.from({length:61},(_,i)=>{
    const active=level!=null && i<Math.round(level*61/100)
    const angle=-100+200*i/60, major=i%5===0
    return '<path transform="rotate('+angle.toFixed(2)+' 150 136)" d="M150 11v'+(major?11:6)+'" stroke="'+
      (active?lit:off)+'" stroke-width="'+(major?3:2)+'"/>'
  }).join("")
  return '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="166" viewBox="0 0 300 166" stroke-linecap="round">'+marks+'</svg>'
}

function Instrument({data,picture,width=328}:Info & {picture:Picture}) {
  const dark=useColorScheme()==="dark"
  const hasCar=!data.unavailable&&(!!picture.image||picture.demo)
  const dial=data.range!=null||data.level!=null
  const w=Math.min(width,440)
  const dialW=w*.96, dialH=dialW*166/300
  const carW=w-20
  return <VStack spacing={13} frame={{maxWidth:Infinity}}>
    <VStack spacing={6} frame={{maxWidth:Infinity}}>
      {!dial&&data.amount?<Amount data={data} style="B"/>:null}
      {dial?<ZStack frame={{width,height:Math.max(118,dialH)}}>
        <SVG code={arcMarkup(data.level,dark)} resizable scaleToFit renderingMode="original"
          frame={{width:dialW,height:dialH}} accessibilityHidden/>
        <VStack spacing={4} frame={{width:w*.65}} padding={{top:15}}>
          <Range data={data} style="B" width={w}/>
          <Amount data={data} style="B"/>
        </VStack>
      </ZStack>:null}
      {hasCar?<Car picture={picture} width={carW} height={photoHeight(picture,carW)}/>:null}
      {data.lockLabel?<LockLine data={data} style="B"/>:null}
      {data.fallback?<Text font="footnote" foregroundStyle={dim} padding={{vertical:hasCar?8:30}}>{data.fallback}</Text>:null}
    </VStack>
    {data.metrics.length?<VStack padding={16} frame={{maxWidth:Infinity,minHeight:data.metrics.length===1?28:48}}
      background={surface} clipShape={rounded}>
      <Statistics data={data} style="B" width={width}/>
    </VStack>:null}
  </VStack>
}

// 总览里完整的正常锁态只在「车辆状态」行展示，异常和缺项沿用原有提示。
function statusInRow(data: DashboardData, style: HomeStyle) {
  return style==="A" && data.showStatus && data.complete && !data.issue && !!data.lockLabel
}

function LargeCar({data,style,picture,width=328}:Info & {picture:Picture}) {
  const show=!data.unavailable&&(!!picture.image||picture.demo)
  const badge=style==="A"&&!!data.lockLabel&&!statusInRow(data,style)
  if(!show&&!badge)return null
  const carW=Math.min(width-20,442)
  return <VStack spacing={6} frame={{width}} padding={{top:badge?13:9,bottom:10}}>
    {badge?<HStack frame={{width:width-30,alignment:"leading"}}>
      <LockLine data={data} style="A"/>
    </HStack>:null}
    {show?<Car picture={picture} width={carW} height={photoHeight(picture,carW)}/>:null}
  </VStack>
}

function CompactBalance({data,width=328,picture}:Info & {picture:Picture}) {
  const show=!data.unavailable&&(!!picture.image||picture.demo)
  const w=Math.min(width,432)
  const inner=width-24
  const digits=String(data.range??0).length
  const point=Math.min(39,w*(digits>=4 ? .098 : .117))
  const readW=Math.min(inner,Math.max(86,Math.ceil(point*.64*digits)+30))
  const carW=inner-readW-5
  const height=Math.max(data.secondaryOil?122:106,Math.min(155,w*.34))
  if(show&&carW<80)return <VStack spacing={10} padding={{vertical:12}}>
    <Car picture={picture} width={inner} height={photoHeight(picture,inner)}/>
    <HStack spacing={4} frame={{width:inner}}>
      <Range data={data} style="C" width={w}/><Spacer minLength={1}/><Amount data={data} style="C"/>
    </HStack>
  </VStack>
  return <HStack spacing={5} frame={{width:inner,alignment:"leading"}} padding={{top:13,bottom:6}}>
    <VStack alignment="leading" spacing={6} frame={{width:show?readW:inner,alignment:"leading"}}>
      <Range data={data} style="C" width={w}/>
      <Amount data={data} style="C"/>
    </VStack>
    {show?<Car picture={picture} width={carW} height={height}/>:null}
  </HStack>
}

export function DashboardHero({data,style,picture,width=328}: Info & {picture:Picture}) {
  const hasCar=!data.unavailable&&(!!picture.image||picture.demo)
  const numeric=data.range!=null||!!data.amount
  const compact=style==="C"
  const justRange=numeric&&!data.amount&&!data.metrics.length
  const heroLock=!compact&&!!data.lockLabel&&!statusInRow(data,style)
  if(!hasCar&&!numeric&&!data.metrics.length&&!data.fallback&&!heroLock)return null
  if(style==="B")return <Instrument data={data} style={style} picture={picture} width={width}/>
  const background=useLook(style).hero
  const side=compact?17:16
  const inner=width-side*2
  const split=compact&&numeric&&!justRange
  const topSpace=!split&&!hasCar&&!heroLock&&numeric?16:0
  const stats=data.metrics.length>0
  const content=hasCar||numeric||heroLock
  return <VStack spacing={0} frame={{width}} background={background}
    clipShape={{type:"rect",cornerRadius:compact?22:23,style:"continuous"}}>
    {split?<CompactBalance data={data} style={style} picture={picture} width={width}/>:
      <LargeCar data={data} style={style} picture={picture} width={width}/>}
    {!split&&numeric?<HStack alignment="bottom" spacing={6} frame={{width:inner,alignment:"leading"}}
      padding={{top:topSpace,bottom:stats||data.level!=null?0:15}}>
      <Range data={data} style={style} width={width} inline={compact&&justRange}/>
      {data.range!=null&&data.amount?<Spacer minLength={1}/>:null}
      <Amount data={data} style={style}/>
    </HStack>:null}
    {data.level!=null?<VStack padding={{top:10,bottom:stats?0:15}}>
      <FuelLine data={data} style={style} width={inner}/>
    </VStack>:null}
    {stats?<VStack spacing={13} frame={{width:inner}} padding={{top:14,bottom:compact?17:14}}>
      {content?<Hairline/>:null}
      <Statistics data={data} style={style} width={width}/>
    </VStack>:null}
    {data.fallback?<Text font="footnote" foregroundStyle={dim} multilineTextAlignment="center"
      padding={{top:hasCar?0:32,bottom:hasCar?21:32}} frame={{maxWidth:inner}}>{data.fallback}</Text>:null}
  </VStack>
}

function Pressures({data,destination,width}:{data:DashboardData;destination:VirtualNode;width:number}) {
  const column=(right:boolean)=><VStack spacing={14} alignment={right?"trailing":"leading"}
    frame={{maxWidth:Infinity,alignment:right?"trailing":"leading"}}>
    {(right?[1,3]:[0,2]).map(i=>{
      const problem=data.wheels[i]?.status==="warning"
      const name=["左前","右前","左后","右后"][i]
      const value=data.pressure[i]
      return <VStack key={name} spacing={1} alignment={right?"trailing":"leading"}>
        <Text font="caption" foregroundStyle={problem?warn:dim}>{name+(problem?"异常":"")}</Text>
        {value!=null?<HStack spacing={2} alignment="firstTextBaseline">
          <Text font={17} fontWeight="semibold" foregroundStyle={problem?warn:ink} monospacedDigit>{value}</Text>
          <Text font="caption2" foregroundStyle={dim}>bar</Text>
        </HStack>:<Text font="footnote" foregroundStyle={dim}>未知</Text>}
      </VStack>
    })}
  </VStack>
  return <NavigationLink destination={destination} buttonStyle="plain">
    <VStack spacing={8} alignment="leading" contentShape="rect">
      <HStack>
        <Text font={16} fontWeight="semibold" foregroundStyle={ink}>四轮胎压</Text>
        <Spacer/>
        <Image systemName="chevron.right" font="caption" foregroundStyle={dim}/>
      </HStack>
      <HStack spacing={width<274?3:7} frame={{maxWidth:Infinity}} padding={{vertical:14,horizontal:width<274?12:18}} background={soft} clipShape={rounded}>
        {column(false)}
        <SVG code={chassisMarkup(data)} resizable renderingMode="original" scaleToFit frame={{width:width<274?48:60,height:118}} accessibilityHidden/>
        {column(true)}
      </HStack>
    </VStack>
  </NavigationLink>
}

export function DashboardDetails({data,style,details,tires,width=328}: Info & {details:VirtualNode;tires:VirtualNode}) {
  const compact=style==="C"
  const expand=compact&&!data.showTires&&!data.location&&!data.metrics.some(r=>r.label!=="总里程")&&data.expanded.length>0
  const combined=statusInRow(data,style)
  const includeLock=combined||(compact&&data.locked&&!data.issue)
  const text=includeLock?(data.complete?data.lockLabel:"已上锁 · "+data.headline):data.headline
  const row=(isTire:boolean)=><NavigationLink destination={isTire?tires:details} buttonStyle="plain"
    accessibilityLabel={!isTire&&combined?`车辆状态，${data.lockLabel}，${data.headline}`:undefined}>
    <VStack spacing={0} alignment="leading" contentShape="rect">
      <HStack spacing={9} frame={{maxWidth:Infinity,minHeight:compact?44:52,alignment:"leading"}}>
        <Image systemName={isTire?"tirepressure":data.locked?"lock":"car"} foregroundStyle={compact?data.issue?warn:data.complete?ok:dim:colorsFor(style).accent} font={compact?13:16} frame={{width:compact?14:22}}/>
        {!compact||expand||!data.locked||data.issue?<Text font={width<275?13:14} fontWeight="semibold" foregroundStyle={ink}>
          {isTire?"四轮胎压":"车辆状态"}</Text>:null}
        {compact&&!expand&&data.locked&&!data.issue?null:<Spacer minLength={1}/>}
        {expand&&!data.issue?null:<Text font="footnote" foregroundStyle={isTire?data.tireAlert?warn:dim:data.issue?warn:data.complete?ok:dim}
          lineLimit={2} minScaleFactor={0.75}>{isTire?data.tireLabel:text}</Text>}
        {compact&&!expand&&data.locked&&!data.issue?<Spacer minLength={1}/>:null}
        <Image systemName="chevron.right" font="caption" foregroundStyle={dim}/>
      </HStack>
      {expand?data.expanded.map(r=><VStack key={r.label} spacing={0}>
        <Hairline/>
        <HStack frame={{maxWidth:Infinity,minHeight:38}}>
          <Text font="footnote" foregroundStyle={ink}>{r.label}</Text><Spacer/>
          <Text font="footnote" foregroundStyle={r.warning?warn:r.value==="未知"?dim:ok}>{r.value}</Text>
        </HStack>
      </VStack>):null}
    </VStack>
  </NavigationLink>
  if(!data.showTires&&!data.showStatus)return null
  return <VStack spacing={13} alignment="leading">
    {data.showStatus||(!compact&&data.showTires)?
      <VStack spacing={0} padding={{horizontal:width<275?11:15}} frame={{maxWidth:Infinity,alignment:"leading"}}
        background={compact?soft:surface} clipShape={rounded}>
        {data.showStatus?row(false):null}
        {data.showStatus&&!compact&&data.showTires?<Hairline/>:null}
        {!compact&&data.showTires?row(true):null}
      </VStack>:null}
    {compact&&data.showTires?<Pressures data={data} destination={tires} width={width}/>:null}
  </VStack>
}

export function DashboardChecks({data}:{data:DashboardData}) {
  const items=data.checks.filter(check=>check.title!==data.issue||!!check.detail&&check.detail!==check.title)
  if(!items.length)return null
  return <VStack spacing={0} frame={{maxWidth:Infinity,alignment:"leading"}} background={surface} clipShape={rounded}>
    {items.map((check,i)=><VStack key={check.id} spacing={0} padding={{horizontal:14}}>
      {i?<Hairline/>:null}
      <HStack spacing={10} alignment="top" frame={{maxWidth:Infinity,alignment:"leading"}} padding={{vertical:13}}>
        <Image systemName={check.severity==="critical"?"exclamationmark.octagon.fill":check.severity==="info"?"info.circle":"exclamationmark.triangle"}
          foregroundStyle={check.severity==="info"?dim:check.severity==="critical"?"systemRed":warn} font="body"/>
        <VStack alignment="leading" spacing={3}>
          <Text font="subheadline" foregroundStyle={ink} fontWeight="semibold">{check.title||"车辆提示"}</Text>
          {check.detail&&check.detail!==check.title?<Text font="footnote" foregroundStyle={dim}>{check.detail}</Text>:null}
        </VStack>
      </HStack>
    </VStack>)}
  </VStack>
}
