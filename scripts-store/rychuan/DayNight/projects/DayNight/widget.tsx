import {RefreshWeather,ToggleStripExpand,stripExpandedKey} from "./app_intents"
import {Button,HStack,VStack,ZStack,Rectangle,RoundedRectangle,Text,Image,Spacer,Widget,Script} from "scripting"
import {art} from "./art"
import {load,atTime,cueOf,type Report,type Point} from "./weather"

const ink={light:"#15171B",dark:"#F8F9FA"} as const
const muted={light:"#646A76",dark:"#ACB1BC"} as const
const pillBg={light:"rgba(21,23,27,0.06)",dark:"rgba(255,255,255,0.11)"} as const
const clock=(time:number)=>String(new Date(time).getHours()).padStart(2,"0")
const stamp=(time:number)=>(new Date(time).toDateString()===new Date(Date.now()).toDateString()?"":"昨天 ")+clock(time)+":"+String(new Date(time).getMinutes()).padStart(2,"0")
const statusOf=(data:Report)=>data.hourly?clock(data.at)+":"+String(new Date(data.at).getMinutes()).padStart(2,"0")+" 预报":stamp(data.at)+" 数据"
const glyphWidth=(ch:string,dh:number)=>dh*(ch==="°"?38:ch==="-"?44:72)/192

function metrics(){
  const size=Widget.displaySize
  const s=Math.min((size?.width||338)/338,(size?.height||158)/158)
  const w=(size?.width||338)-34*s
  return {size,s,w}
}

const images=new Map<string,any>()
function imageFor(id:string){
  if(!images.has(id))images.set(id,UIImage.fromBase64String(art[id]))
  return images.get(id)
}

function Picture({id,width,height}:{id:string,width:number,height:number}){
  if(!id)return <Image systemName="thermometer.medium" font={height*0.65} foregroundStyle={muted}/>
  const light=imageFor("light"+id)
  const dark=imageFor(id)
  return light&&dark?<Image image={{light,dark}} resizable frame={{width,height}}/>:<Text foregroundStyle={ink}>{id}</Text>
}

const symbols:Record<string,string>={sun:"sun.max.fill",moon:"moon.fill",part:"cloud.sun.fill",night:"cloud.moon.fill",cloud:"cloud.fill",snow:"snowflake",rain:"cloud.rain.fill",storm:"cloud.bolt.rain.fill",fog:"cloud.fog.fill",wind:"wind"}

const palette:Record<string,[string,string]>={
  clear:["#FFE1A1","#353969"],few:["#EBEDF0","#565E72"],part:["#CFD4DB","#41495D"],overcast:["#ACB5C2","#2C3446"],
  wind:["#C9DCE8","#354B5E"],fog:["#DFD6C9","#534D50"],haze:["#D8CFC2","#524C44"],dust:["#E6C99E","#634B2B"],
  mist:["#C1DAF9","#365D89"],rain:["#8BC5FF","#204F91"],heavy:["#65ACFB","#153D7C"],
  ice:["#BDBFFA","#4C4988"],snow:["#D0F3FA","#286074"],deep:["#94DDEB","#18495E"],
  thunder:["#CEBAFB","#543989"],hail:["#B5A2F7","#402A71"]
}

function tone(c?:number){
  if(c===0)return "clear"
  if(c===1)return "few"
  if(c===2)return "part"
  if(c===3)return "overcast"
  if(c===20)return "wind"
  if(c===45||c===48)return "fog"
  if(c===52)return "haze"
  if(c===55)return "dust"
  if(c===56||c===57||c===66||c===67)return "ice"
  if(c===95)return "thunder"
  if(c===96||c===99)return "hail"
  if(c===75||c===86)return "deep"
  if(c===71||c===73||c===77||c===85)return "snow"
  if(c===65||c===82)return "heavy"
  if(c===61||c===63||c===80||c===81)return "rain"
  return "mist"
}

function symbolOf(p?:Point){
  if(!p)return undefined
  if(p.code===52)return "sun.haze.fill"
  if(p.code===55)return "aqi.medium"
  return symbols[p.icon]
}

function AqiDot({aqi,d}:{aqi:number,d:number}){
  const fill=aqi<=50?"#38B784":aqi<=100?"#E6AC34":aqi<=150?"#ED873C":aqi<=200?"#E65656":aqi<=300?"#A665BE":"#92365E"
  return <Rectangle fill={fill as any} frame={{width:d,height:d}} clipShape={{type:"circle"}}/>
}

function AqiPill({aqi,s}:{aqi:number,s:number}){
  return <HStack spacing={3*s} padding={{leading:5*s,trailing:5*s,top:2*s,bottom:2*s}} background={pillBg as any} clipShape={{type:"rect",cornerRadius:8*s,style:"continuous"}}>
    <AqiDot aqi={aqi} d={5*s}/>
    <Text font={9*s} fontWeight="semibold" foregroundStyle={ink} lineLimit={1}>{"AQI "+aqi}</Text>
  </HStack>
}

function CuePill({cue,s}:{cue:{text:string,precip:boolean,urgent?:boolean},s:number}){
  const isWarm=cue.text.startsWith("比昨天暖")||cue.text.startsWith("较昨暖")
  const isCold=cue.text.startsWith("比昨天冷")||cue.text.startsWith("较昨冷")
  const bg=cue.precip
    ?{light:"rgba(36,117,217,0.12)",dark:"rgba(96,165,250,0.20)"}
    :isWarm
      ?{light:"rgba(217,119,6,0.13)",dark:"rgba(251,191,36,0.18)"}
      :isCold
        ?{light:"rgba(37,99,235,0.12)",dark:"rgba(96,165,250,0.20)"}
        :pillBg
  const fg=cue.precip
    ?{light:"#1B5FB5",dark:"#93C5FD"}
    :isWarm
      ?{light:"#B45309",dark:"#FCD34D"}
      :isCold
        ?{light:"#1D4ED8",dark:"#93C5FD"}
        :ink
  return <Text font={9*s} fontWeight={cue.precip||cue.urgent?"bold":"medium"} foregroundStyle={fg as any} lineLimit={1}
    padding={{leading:5*s,trailing:5*s,top:2*s,bottom:2*s}} background={bg as any} clipShape={{type:"rect",cornerRadius:8*s,style:"continuous"}}>{cue.text}</Text>
}

export function rangeOf(data:Report){
  const base=Math.floor(data.at/3600000)*3600000
  const future24=data.points.filter(p=>p.time>base&&p.time<=base+86400000)
  const temps=[data.now.temp,...future24.map(p=>p.temp)]
  return future24.length>=12?"↓"+Math.min(...temps)+"° ↑"+Math.max(...temps)+"°":""
}

function periods(data:Report,sparse:boolean){
  const base=Math.floor(data.at/3600000)*3600000
  const future=data.points.filter(p=>p.time>base&&p.time<=base+24*3600000)
  const marks=new Set<number>()
  const slots=[3,6,9,12,15,18,21].map(i=>base+i*3600000)
  if(future.length){
    const value=(p:Report["now"])=>p.raw??p.temp
    const lo=future.reduce((a,b)=>value(b)<value(a)?b:a)
    const hi=future.reduce((a,b)=>value(b)>value(a)?b:a)
    for(const p of lo.temp===hi.temp?[lo]:[lo,hi]){
      if(sparse&&Math.abs(p.temp-data.now.temp)<6)continue
      marks.add(p.time)
    }
    // Keep the three-hour ticks except where an exact peak needs its own slot.
    for(const time of marks){
      if(slots.includes(time))continue
      const candidates=slots.filter(t=>!marks.has(t))
      const nearest=candidates.reduce((a,b)=>Math.abs(b-time)<Math.abs(a-time)?b:a)
      slots[slots.indexOf(nearest)]=time
    }
    slots.sort((a,b)=>a-b)
  }
  const times=[base,...slots]
  const cells=times.map((t,i)=>i===0?data.now:future.find(p=>p.time===t))
  return {cells,times,marks}
}

function Strip({data,stale,s,w}:{data:Report,stale:boolean,s:number,w:number}){
  const {cells,times,marks}=periods(data,Storage.get<boolean>("om43.sparse")===true)
  const expanded=Storage.get<boolean>(stripExpandedKey)===true
  const unit=w/8
  if(!data.points.length)return <Text font={11*s} foregroundStyle={muted} frame={{width:w,height:46*s}}>逐小时预报暂不可用</Text>
  const runs:{color:string,n:number}[]=[]
  for(const p of cells){
    const color=p?palette[tone(p.code)][p.light?0:1]:"#8C929A"
    const last=runs[runs.length-1]
    if(last&&last.color===color)last.n++
    else runs.push({color,n:1})
  }
  const gap=1*s
  const shape={type:"rect" as const,cornerRadius:15*s,style:"continuous" as const}
  return <Button intent={ToggleStripExpand(undefined)} buttonStyle="plain">
    <VStack spacing={5*s}>
      <ZStack frame={{width:w,height:30*s}} clipShape={shape}>
        <HStack spacing={gap}>
          {runs.map((r,i)=><Rectangle key={i} fill={r.color as any} frame={{width:unit*r.n-(i<runs.length-1?gap:0),height:30*s}}/>)}
        </HStack>
        <HStack spacing={0}>
          {cells.map((p,i)=>{
            const color=p?.light?"#142840":"#F5F8FF"
            const show=!!p&&marks.has(p.time)
            const prev=cells[i-1]
            const symbol=symbolOf(p)
            const start=!!p&&(!prev||p.icon!==prev.icon||tone(p.code)!==tone(prev.code)||p.light!==prev.light)
            if(expanded){
              return <VStack key={i} spacing={1*s} frame={{width:unit,height:30*s}}>
                {symbol?<Image systemName={symbol} font={9.5*s} foregroundStyle={color} opacity={start?1:0.72}/>:null}
                <Text foregroundStyle={color} font={(p&&p.temp<=-10?10:11)*s} fontDesign="rounded" fontWeight={show?"bold":"semibold"} lineLimit={1}>{p?String(p.temp)+"°":"–"}</Text>
              </VStack>
            }
            const showBoth=show&&start&&!!symbol&&!!p&&p.temp>-10
            return <HStack key={i} spacing={1.5*s} frame={{width:unit,height:30*s}}>
              {symbol&&(showBoth||(start&&!show))?<Image systemName={symbol} font={(showBoth?10:12)*s} foregroundStyle={color}/>:null}
              {show||!p?<Text foregroundStyle={color} font={(showBoth?11.5:p&&p.temp<=-10?11:13)*s} fontDesign="rounded" fontWeight="semibold" lineLimit={1}>{p?String(p.temp)+"°":"–"}</Text>:null}
            </HStack>
          })}
        </HStack>
        <RoundedRectangle cornerRadius={15*s} style="continuous"
          stroke={{shapeStyle:{light:"rgba(15,23,42,0.085)",dark:"rgba(255,255,255,0.14)"} as any,strokeStyle:{lineWidth:2*s}}}
          frame={{width:w,height:30*s}}/>
      </ZStack>
      <HStack spacing={0}>
        {cells.map((p,i)=><Text key={i} foregroundStyle={i===0?ink:muted} fontDesign="rounded"
          font={10*s} fontWeight={i===0?"semibold":"medium"} frame={{width:unit,height:13*s}}>{i===0&&!stale?"现在":clock(times[i])}</Text>)}
      </HStack>
    </VStack>
  </Button>
}

// Small Home Screen layout. Scale against the shorter side, leaving host margins clear.
function WarningLine({data,k}:{data:Report,k:number}){
  const alert=data.alerts[0]
  const hues:Record<string,string>={red:"#CF2835",orange:"#E87915",yellow:"#E6B120",blue:"#2475D9"}
  return <HStack spacing={4*k}>
    <Image systemName="exclamationmark.triangle.fill" font={10*k} foregroundStyle={(hues[alert.hue]||"#8791A5") as any}/>
    <Text font={10*k} lineLimit={1} fontWeight="semibold" foregroundStyle={ink}>{alert.label+(data.alerts.length>1?" +"+(data.alerts.length-1):"")}</Text>
  </HStack>
}

function Mini({data,stale,range,cue,size}:{data:Report,stale:boolean,range:string,cue:{text:string,precip:boolean,urgent?:boolean},size:{width?:number,height?:number}|undefined}){
  const k=Math.min(size?.width||158,size?.height||158)/158
  const width=124*k
  const raw=String(data.now.temp).split("")
  const chars=[...raw,"°"]
  const n=raw.length
  const dh=(n>=3?48:n===2?60:68)*k
  const iconWidth=(n>=3?48:n===2?54:66)*k
  const city=data.previous?"上次位置":data.city
  const compactCue=(cue.text&&range&&cue.text.startsWith("比昨天"))?cue.text.replace("比昨天","较昨"):cue.text
  const shownCue=cue.text?{...cue,text:compactCue}:cue
  return <VStack widgetURL="weather://" spacing={10*k} frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"center"}}>
    <HStack spacing={0} frame={{width,height:70*k}}>
      <HStack spacing={1.5*k}>
        {chars.map((v,i)=><Picture key={i} id={v} width={glyphWidth(v,dh)} height={dh}/>)}
      </HStack>
      <Spacer minLength={0}/>
      <Button intent={RefreshWeather(undefined)} buttonStyle="plain">
        <VStack spacing={0} frame={{width:iconWidth,height:66*k}}>
          <Picture id={data.icon} width={iconWidth} height={iconWidth*72/92}/>
        </VStack>
      </Button>
    </HStack>
    <VStack spacing={4*k} frame={{width}}>
      <HStack spacing={3*k} frame={{width,height:15*k}}>
        <Text lineLimit={1} font={(city.length>=5?10.5:11.5)*k} fontWeight="bold" foregroundStyle={ink}>{city}</Text>
        <Spacer minLength={2*k}/>
        <HStack spacing={3*k}>
          {data.aqi!=null?<AqiDot aqi={data.aqi} d={5*k}/>:null}
          <Text lineLimit={1} font={(data.condition.length>3?9.5:10.5)*k} fontWeight="semibold" foregroundStyle={muted}>{data.condition}</Text>
        </HStack>
      </HStack>
      {data.alerts.length?<WarningLine data={data} k={k}/>:(stale||data.hourly)?<HStack spacing={3*k} frame={{width,height:15*k}}>
        <Text lineLimit={1} font={9.5*k} fontWeight="medium" fontDesign="rounded" foregroundStyle={muted}>{statusOf(data)}</Text>
        <Spacer minLength={2*k}/>
        {range?<Text lineLimit={1} font={9.5*k} fontWeight="semibold" fontDesign="rounded" foregroundStyle={muted}>{range}</Text>:null}
      </HStack>:<HStack spacing={3*k} frame={{width,height:15*k}}>
        {shownCue.text?<CuePill cue={shownCue} s={k*0.95}/>:data.previous?<Text lineLimit={1} font={9.5*k} fontWeight="medium" foregroundStyle={muted}>{data.city}</Text>:null}
        <Spacer minLength={2*k}/>
        {range?<Text lineLimit={1} font={9.5*k} fontWeight="semibold" fontDesign="rounded" foregroundStyle={muted}>{range}</Text>:null}
      </HStack>}
    </VStack>
  </VStack>
}

// Leave the entire canvas, including content margins, to the widget host.
export function View({data,error}:{data:Report|null,error:string}){
  if(!data)return <VStack widgetURL="weather://" spacing={7} frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
    <Text font={18} foregroundStyle={ink}>昼夜天气</Text><Text font={11} foregroundStyle={muted}>{error}</Text>
    <Button title="重新获取" intent={RefreshWeather(undefined)} />
  </VStack>
  const {size,s,w}=metrics()
  const location=data.previous?(data.city==="当前位置"?"上次位置":data.city+" · 上次位置"):data.city
  const raw=String(data.now.temp).split("")
  const chars=[...raw,"°"]
  const dh=(raw.length>2?49:55)*s
  const range=rangeOf(data)
  const cue=cueOf(data)
  if(Widget.family==="systemSmall"||(!Widget.family&&size?.width&&size.width<220))return <Mini data={data} stale={!!error} range={range} cue={cue} size={size}/>
  return <VStack widgetURL="weather://" spacing={15*s} frame={{maxWidth:"infinity",maxHeight:"infinity",alignment:"center"}}>
    <HStack spacing={0} frame={{width:w,height:60*s}}>
      <HStack spacing={1.5*s}>{chars.map((v,i)=><Picture key={i} id={v} width={glyphWidth(v,dh)} height={dh}/>)}</HStack>
      <VStack alignment="leading" spacing={3*s} padding={{leading:10*s}}>
        <HStack spacing={5*s}>
          <Text font={11*s} foregroundStyle={muted} lineLimit={1}>{location}</Text>
          {data.aqi!=null?<AqiPill aqi={data.aqi} s={s}/>:null}
        </HStack>
        <Text font={(data.condition.length>3?17:20)*s} fontWeight="bold" foregroundStyle={ink} lineLimit={1}>{data.condition}</Text>
        {data.alerts.length?<WarningLine data={data} k={s}/>:(cue.text||range)?<HStack spacing={5*s}>
          {cue.text?<CuePill cue={cue} s={s}/>:null}
          {range?<Text font={9.5*s} fontDesign="rounded" fontWeight="semibold" foregroundStyle={muted} lineLimit={1}>{range}</Text>:null}
        </HStack>:null}
      </VStack>
      <Spacer minLength={3}/>
      <Button intent={RefreshWeather(undefined)} buttonStyle="plain">
        <VStack spacing={0} frame={{width:78*s,height:62*s}}>
          <Picture id={data.icon} width={63*s} height={49*s}/>
          <HStack spacing={3*s} frame={{width:78*s,height:13*s}}>
            <Image systemName="arrow.clockwise" font={9*s} foregroundStyle={muted}/>
            <Text font={(stamp(data.at).length>5?8:9)*s} foregroundStyle={muted} lineLimit={1}>{statusOf(data)}</Text>
          </HStack>
        </VStack>
      </Button>
    </HStack>
    <Strip data={data} stale={!!error||!!data.hourly} s={s} w={w}/>
  </VStack>
}

export function buildTimelineTimes(data:Report,now:number):number[]{
  const hour=3600000
  const baseNowHour=Math.floor(now/hour)*hour
  const limit=now+24*hour
  const times=new Set<number>()
  for(let i=1;i<=24;i++){
    const t=baseNowHour+i*hour
    if(t>now&&t<=limit)times.add(t)
  }
  for(const a of data.alerts){
    if(a.end>now&&a.end<=limit)times.add(a.end)
  }
  if(data.airUntil>now&&data.airUntil<=limit)times.add(data.airUntil)
  return Array.from(times).sort((a,b)=>a-b)
}

async function main(){
  const request=Storage.get<number>("daynight.refresh.Q47")??0
  const age=Date.now()-request
  const manual=request>0&&age>=0&&age<4000
  if(request>0&&(age<0||age>=4000))Storage.set("daynight.refresh.Q47",0)
  const param=(Widget as any).parameter
  const state=await load(manual,true,typeof param==="string"?param:undefined)
  const now=Date.now(),hour=3600000,nextHour=(Math.floor(now/hour)+1)*hour
  const api=Widget as any
  const current=<View {...state}/>
  if(state.data&&typeof api.presentTimeline==="function"){
    const entries=[{date:new Date(now),node:current}]
    let last=state.data.at,air=state.data.aqi,warning=state.data.alerts.length
    for(const t of buildTimelineTimes(state.data,now)){
      if(entries.length>=28)break
      const data=atTime(state.data,t)
      if(!data)continue
      if(data.at<=last&&data.aqi===air&&data.alerts.length===warning)continue
      last=data.at;air=data.aqi;warning=data.alerts.length
      entries.push({date:new Date(t),node:<View data={data} error=""/>})
    }
    const due=Math.max(now+20*60000,Math.min(nextHour+15000,now+40*60000))
    api.presentTimeline(entries,{policy:"after",date:new Date(due)})
  }else{
    const due=Math.max(now+5*60000,Math.min(nextHour+15000,now+20*60000))
    Widget.present(current,{policy:"after",date:new Date(due)})
  }
  Script.exit()
}
void main()
