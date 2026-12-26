import { VStack, HStack, Spacer, Text, Image, SVG, Circle } from "scripting"
import { readWeek, summarize, fmt, colors, svg, strip } from "./sleep"

import {curve} from "./curve"
export function choice(size:number,param=""){
 const stored=Storage.get("sleep.layout."+size)
 return size!==2&&(stored==null?["日历","月历","calendar","2"].includes(param.trim().toLowerCase()):stored==="month")
}
// Auto mode passes both variants to the native renderer, even in a cached timeline.
export function appearance(theme:unknown){
 const tone=theme==="light"?0:theme==="dark"?3:4
 const background=tone===4?{light:"#F9F9FF",dark:"#151520"}:tone===3?"#151520":"#F9F9FF"
 return {tone,background}
}
export function panel(all:ReturnType<typeof summarize>,size:number,calendar:boolean,w:number,h:number,failed=false,outerRadius=28,tone=0){
  const now=new Date(), days=all.slice(-7), month=all.slice(-now.getDate())
  const recorded=days.filter(d=>d.total>0)
  const shown=recorded[recorded.length-1] || days[6]
  const {total:n,sum,parts}=shown
  const title=failed&&n?"缓存 · "+shown.label:days[6].total?"昨晚":n?"最近 · "+shown.label:"近 7 天"
  const avg=Math.round(recorded.reduce((a,d)=>a+d.total,0)/recorded.length)
  const small=size===0,large=size===2
  const pad=small?13:16, gap=large?28:0
  const row=(h-pad*2-gap)/(large?2:1)
  const col=small?w-2*pad:(w-2*pad-22)/2
  const k=col/144
  const u=Math.min(k,row/132)
  const box={width:col,height:row}
  const flex=()=>small?null:<Spacer minLength={0}/>
  const auto=tone===4
  const adapt=(light:string,dark:string,fixed:string):any=>auto?{light,dark}:fixed
  const night=tone===3, white=tone===1||night
  const muted=auto?{light:"#797991",dark:"#BABCD2"}:night?"#BABCD2":white?"#E2EBFF":tone?"#354260":"#797991"
  const ink=auto?{light:"#191831",dark:"#FFFFFF"}:white?"#FFFFFF":"#191831", purple=auto?{light:"#6259D9",dark:"#B7AEFF"}:night?"#B7AEFF":white?"#DCD9FF":tone?"#403394":"#6259D9"
  const card=auto?{light:"#EDEDFC",dark:"#29293B"}:night?"#29293B":white?"rgba(8,17,43,0.32)":tone?"rgba(255,255,255,0.43)":"#EDEDFC"
  const darkPalette=["#8296AE","#CDD7F0","#FFB9AB","#BEB2FF","#9084FF","#82D9FF"]
  const palette=white?darkPalette:colors
  const staged=sum[3]+sum[4]+sum[5]>0
  const nightPanel=<VStack spacing={small?3*u:0} frame={small?{width:col}:box}>
      <HStack spacing={4}>
        <Image systemName="moon.stars.fill" font={12*u} foregroundStyle={purple}/>
        <Text font={11*u} fontWeight="bold" foregroundStyle={muted}>睡眠</Text>
        <Spacer/>
        <Text font={9*u} foregroundStyle={purple}>{title}</Text>
      </HStack>
      {flex()}
      <HStack spacing={3*k} alignment="lastTextBaseline">
        <Text font={(small?23:28)*u} fontWeight="heavy">{n?String(Math.floor(n/60)):"–"}</Text>
        <Text font={10*u} foregroundStyle={muted}>小时</Text>
        <Text font={(small?23:28)*u} fontWeight="heavy">{n?String(n%60).padStart(2,"0"):"–"}</Text>
        <Text font={10*u} foregroundStyle={muted}>分钟</Text>
        <Spacer/>
      </HStack>
      {flex()}
      <SVG code={auto?{light:svg(strip(parts,colors),10),dark:svg(strip(parts,darkPalette),10)}:svg(strip(parts,palette),10)} resizable frame={{width:144*k,height:10*k}}/>
      {flex()}
      {staged?<HStack spacing={3*k}>
        {[3,4,5].map((v,i)=>
          <VStack key={v} spacing={1} frame={{width:46*k,height:(small?28:36)*u}} background={card} clipShape={{type:"rect",cornerRadius:8*u}}>
            <HStack spacing={2}>
              <Circle fill={adapt(colors[v],darkPalette[v],palette[v])} frame={{width:5*k,height:5*k}}/>
              <Text font={8*u} foregroundStyle={auto?{light:"#62617D",dark:"#BABCD2"}:tone?muted:"#62617D"}>{["核心","深睡","REM"][i]}</Text>
            </HStack>
            <Text font={10*u} fontWeight="bold">{sum[v]?fmt(sum[v]):"–"}</Text>
          </VStack>)}
      </HStack>:<Text font={9*u} foregroundStyle={muted} frame={{height:(small?28:36)*u}}>{failed?"暂时无法读取 · 稍后重试":n?"未记录睡眠分期":"近 7 天未读到睡眠"}</Text>}
    </VStack>
  const trend=<VStack spacing={small?3*u:0} frame={small?{width:col}:box}>
      <HStack>
        <Text font={9*u} fontWeight="semibold" foregroundStyle={muted}>近 7 天</Text>
        <Spacer/>
        <Text font={9*u} fontWeight="semibold" foregroundStyle={purple}>{recorded.length?small?recorded.length+"晚均 "+fmt(avg):recorded.length+" 晚有记录":"–"}</Text>
      </HStack>
      {flex()}
      {!small?<HStack><Text font={19*u} fontWeight="bold">{recorded.length?fmt(avg):"–"}</Text><Spacer/><Text font={9*u} foregroundStyle={muted}>平均时长</Text></HStack>:null}
      {flex()}
      {curve(days,col,small?32*u:row-70*u,night?1:tone)}
      {flex()}
      {!small?<HStack spacing={0}>{days.map((d,i)=><Text key={i} font={9*u} foregroundStyle={i===6?purple:muted} frame={{width:col/7}}>{d.label.split("/")[1]}</Text>)}</HStack>:null}
    </VStack>
  const nights=month.filter(d=>d.total>0)
  const count=nights.length
  const total=nights.reduce((a,d)=>a+d.total,0)
  const good=nights.filter(d=>grade(d)===0).length
  const cardW=col+9, inset=11*u
  const itemH=(large?17:16)*u
  const statGap=(row-2*inset-4*itemH)/3
  const stats=<VStack spacing={statGap} frame={{width:cardW,height:row}}
    background={card} clipShape={{type:"rect",cornerRadius:outerRadius-pad}}>
    {[
      ["moon.stars.fill","本月平均",count?fmt(Math.round(total/count)):"–","#6259D9"],
      ["clock.fill","累计睡眠",count?fmt(total):"–","#5388DE"],
      ["calendar","记录天数",count+" 天","#9071CE"],
      ["face.smiling.fill","好眠占比",count?Math.round(100*good/count)+"%":"–","#29A580"]
    ].map(([icon,label,value,color],i)=>
      <HStack key={i} spacing={0} frame={{width:cardW-2*inset,height:itemH}}>
        <Image systemName={icon} font={(large?16:15)*u} foregroundStyle={auto?{light:color,dark:["#DCD9FF","#91CAFF","#CFBBFF","#7DE5C3"][i]}:white?["#DCD9FF","#91CAFF","#CFBBFF","#7DE5C3"][i]:color} frame={{width:16*u}}/>
        <Spacer minLength={0} frame={{width:5*u}}/>
        <Text font={10*u} foregroundStyle={auto?{light:"#646381",dark:"#BABCD2"}:tone?muted:"#646381"}>{label}</Text>
        <Spacer minLength={4*u}/>
        <Text font={12.5*u} fontWeight="bold">{value}</Text>
      </HStack>)}
  </VStack>
  const year=now.getFullYear(), m=now.getMonth()
  const first=new Date(year,m,1).getDay(), last=new Date(year,m+1,0).getDate()
  const rows=Math.ceil((first+last)/7), side=Math.min(col/7-2,(row-30*u)/rows-2)
  const grid=<VStack spacing={0} frame={box}>
    <HStack spacing={4*k}>
      <Image systemName="moon.stars.fill" foregroundStyle={purple} font={11*u}/>
      <Text font={11*u} fontWeight="bold">睡眠日历</Text>
      <Spacer/>
      <Text font={10*u} foregroundStyle={purple}>{(m+1)+" 月"}</Text>
    </HStack>
    <Spacer minLength={0}/>
    <HStack spacing={0}>{Array.from("日一二三四五六").map((v,i)=>
      <Text key={i} font={8*u} foregroundStyle={muted} frame={{width:col/7}}>{v}</Text>)}</HStack>
    {Array.from({length:rows},(_,r)=>
      <VStack key={r} spacing={0} frame={{height:(row-28*u)/rows}}><HStack spacing={0}>
        {Array.from({length:7},(_,column)=>{
          const num=r*7+column-first+1, day=month[num-1]
          const valid=num>0&&num<=last, today=num===now.getDate()
          return <VStack key={column} spacing={0} frame={{width:col/7,height:side}}>
            {day?.total?<SVG code={face(grade(day),today)} resizable frame={{width:side,height:side}}/>:
              <Text font={8*u} foregroundStyle={today?purple:auto?{light:"#9393AB",dark:"#BABCD2"}:tone?muted:"#9393AB"} frame={{width:side,height:side}} background={!valid?"rgba(0,0,0,0)":auto?{light:today?"#DEDBFF":"#EFEFF7",dark:today?"#464167":"#29293B"}:tone?(today?(white?"rgba(155,140,255,0.45)":"rgba(143,126,240,0.32)"):card):today?"#DEDBFF":"#EFEFF7"} clipShape={{type:"rect",cornerRadius:side*.28}}>{valid?String(num):" "}</Text>}
          </VStack>
        })}
      </HStack></VStack>)}
  </VStack>
  const top=<HStack spacing={22}>{nightPanel}{trend}</HStack>
  const bottom=<HStack spacing={13}>{stats}{grid}</HStack>
  const compact=<VStack spacing={0} frame={box}>{nightPanel}<Spacer minLength={0}/>{trend}</VStack>
  return <VStack spacing={13.5} frame={{width:w,height:h}} foregroundStyle={ink} lineLimit={1}>
    {large?top:small?(calendar?grid:compact):(calendar?bottom:top)}
    {large?<VStack frame={{width:w-2*pad,height:1}} background={auto?{light:"#E3E2F3",dark:"#444457"}:white?"rgba(255,255,255,0.24)":tone?"rgba(40,36,82,0.2)":"#E3E2F3"}><Text font={1}> </Text></VStack>:null}
    {large?bottom:null}
  </VStack>
}
function grade(d:{total:number,sum:number[]}){
  const awake=d.sum[2]
  return d.total<360||awake>=60?2:d.total<420||awake>=30?1:0
}
function face(g:number,today:boolean){
  const bg=["#79D8B7","#FFB47E","#F7879E"][g]
  const eyes=["M4 8q1.4 2 3 0M11 8q1.4 2 3 0","M4 9h3M11 9h3","M4 9l3 -1M11 8l3 1"][g]
  const mouth=["M7 11q2 2 4 0","M7.5 12h3","M7 13q2 -3 4 0"][g]
  return '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 18 18"><rect x=".6" y=".6" width="16.8" height="16.8" rx="5" fill="'+bg+'" stroke="'+(today?"#6259D9":bg)+'"/><path d="'+eyes+mouth+'" stroke="#393344" stroke-width="1.15" stroke-linecap="round" fill="none"/>'+(g===0?'<path d="M11 3h3l-3 2.5h3" stroke="white" fill="none"/>':'')+'</svg>'
}
