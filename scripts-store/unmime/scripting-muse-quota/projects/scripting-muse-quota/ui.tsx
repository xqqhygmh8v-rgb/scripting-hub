import type {DynamicShapeStyle} from "scripting"
import {VStack,HStack,Image,Text,Path,Script,RoundedRectangle,Spacer,Circle,ZStack} from "scripting"
import {Quota,days,day,stamp,usageStats,pct} from "./data"
export const ink:DynamicShapeStyle={light:"#111D36",dark:"#F3F7FF"},blue:DynamicShapeStyle={light:"#165DE5",dark:"#79ADFF"},muted:DynamicShapeStyle={light:"#536585",dark:"#ACBCD7"},paper:DynamicShapeStyle={light:"#F4F8FF",dark:"#101B31"},green:DynamicShapeStyle={light:"#007865",dark:"#58DEC4"},track:DynamicShapeStyle={light:"#DCE7FB",dark:"#2C405E"},warn:DynamicShapeStyle={light:"#AC4805",dark:"#FFBA71"}
// Light and dark ink, light and dark tint, solid fill.
const tones={
 "chart.pie.fill":["#184FBE","#B5D3FF","#DFEBFF","#203D69","#235CD2"],
 "chart.bar.fill":["#6936B6","#D9BFFF","#EDE4FF","#402D63","#7643C7"],
 "clock.arrow.circlepath":["#984006","#FFCA91","#FFE8D0","#532F1D","#AF4B0A"],
 infinity:["#006752","#87EAD0","#CFF4E9","#123F3B","#007960"],
 calendar:["#25548C","#B6DAFF","#DAEBFF","#243E59","#356495"]
} as const
type SymbolKey=keyof typeof tones
export function Panel({q,w,h,mode,name,offline,login,theme=0,permanent=true}:{q:Quota|null,w:number,h:number,mode:number,name?:string,offline?:boolean,login?:boolean,theme?:number,permanent?:boolean}){
 const sm=mode===0,big=mode===2
 const k=Math.min(w/(sm?158:338),h/(big?354:158))
 const width=(sm?134:big?298:308)*k
 const now=Date.now(),expired=q&&q.reset<=now, stale=login||offline||expired||!q||now-q.at>4500000
 const left=q?+(100-q.used).toFixed(2):0
 const accent=stale||left<=10?warn:blue
 const time=q?days(q.reset):"待同步"
 const icon=(big?30:sm?22:26)*k
 const label=(v:string,size:number,color=ink,bold=true,max=width,right=false)=>
  <Text font={size*k} fontWeight={bold?"bold":"medium"} foregroundStyle={color} lineLimit={1} allowsTightening minScaleFactor={0.35} frame={{maxWidth:max,alignment:right?"trailing":"leading"}}>{v}</Text>
 const header=<HStack spacing={(sm?2:5)*k} frame={{width,height:icon}}>
   <Image filePath={Path.join(Script.directory,"muse-icon.png")} resizable frame={{width:icon,height:icon}}/>
   {label(name||q?.name||"Muse",big?20:15,ink,true,(sm?58:76)*k)}
   {!sm?label("Muse · "+(q?.plan||"—"),12,muted,false,66*k):null}
   <Spacer minLength={0}/>
   {label(login?"请登录":q?(stale?"旧 "+stamp(q.at,!sm):stamp(q.at,!sm)):"待同步",sm?9:11,stale?warn:muted,false,(sm?44:81)*k,true)}
 </HStack>
 function meter(len:number){
   const ht=(big?10:6)*k
   return <HStack spacing={0} frame={{width:len,height:ht,alignment:"leading"}} background={{style:track,shape:{type:"rect",cornerRadius:ht/2}}}>
    {left>0?<RoundedRectangle fill={accent} cornerRadius={ht/2} frame={{width:len*left/100,height:ht}}/>:null}
   </HStack>
 }
 const hero=(size:number,len:number)=><Text font={size*k} fontWidth="compressed" fontWeight="black" foregroundStyle={accent} lineLimit={1} minScaleFactor={0.4} allowsTightening frame={{width:len,height:size*1.12*k,alignment:"leading"}}>{q?left+"%":"—"}</Text>
 function chip(symbol:SymbolKey,title:string,len:number,height:number){
   const [light,dark,pale,deep,solid]=tones[symbol]
   const fg=theme===2?"#FFFFFF":{light,dark}
   const bg=theme===2?solid:{light:pale,dark:deep}
   return <HStack spacing={3*k} frame={{width:len*k,height:height*k}} background={{style:bg,shape:{type:"rect",cornerRadius:height*k/2}}}>
     <Image systemName={symbol} font={(sm?9:10)*k} foregroundStyle={fg} frame={{width:(sm?11:13)*k}}/>
     <Text font={(sm?10:11)*k} bold foregroundStyle={fg} lineLimit={1} minScaleFactor={0.75}>{title}</Text>
   </HStack>
 }
 function row(symbol:SymbolKey,title:string,value:string,color=blue){
   return <HStack spacing={4*k} frame={{width,height:20*k}}>
    {theme?chip(symbol,title,44,17):null}
    {theme?null:<Image systemName={symbol} font={11*k} foregroundStyle={color} frame={{width:14*k}}/>}
    {theme?null:label(title,11,muted,false,27*k)}
    <Spacer minLength={0}/>
    {label(value,13,ink,true,82*k,true)}
   </HStack>
 }
 const stats=sm?null:usageStats()
 function detail(symbol:SymbolKey,caption:string,value:string,color=ink){
   return <HStack spacing={4*k} frame={{width:194*k,height:22*k}}>
     {theme?chip(symbol,caption,74,19):null}
    {theme?null:<Image systemName={symbol} foregroundStyle={color===green?green:blue} font={12*k} frame={{width:15*k}}/>}
    {theme?null:label(caption,12,muted,false,51*k)}
    <Spacer minLength={0}/>
     {label(value,14,color,true,114*k,true)}
   </HStack>
 }
 function foot(permanent:boolean){
   return <VStack spacing={3*k} alignment="leading" frame={{width:142*k,alignment:"leading"}}>
    {theme?chip(permanent?"infinity":"clock.arrow.circlepath",permanent?"永久额度":"周额度重置",permanent?76:88,19):<HStack spacing={4*k}>
     <Image systemName={permanent?"infinity":"clock.arrow.circlepath"} foregroundStyle={permanent?green:blue} font={12*k}/>
     {label(permanent?"永久额度":"周额度重置",12,muted,false,116*k)}
    </HStack>}
    {label(permanent?q?.extra||"待同步":time,20,permanent?green:ink,true,142*k)}
   </VStack>
 }
 const title=expired?"重置前剩余":stale&&q?"上次剩余":"本周剩余"
 const body=sm?<VStack alignment="leading" spacing={0} frame={{width,height:134*k}}>
   {header}<Spacer minLength={0}/>
   <HStack spacing={2*k}>{hero(41,78*k)}{label(title,11,muted,true,52*k,true)}</HStack>
   {meter(width)}<Spacer minLength={0}/>
   {row("clock.arrow.circlepath","重置",time)}
   {permanent?row("infinity","永久",q?.extra||"待同步",green):row("calendar","日期",q?day(q.reset):"—")}
 </VStack>:big?<VStack alignment="leading" spacing={0} frame={{width,height:310*k}}>
   {header}<Spacer minLength={0}/>
   <HStack spacing={0} frame={{width,height:54*k}}>
     {hero(48,160*k)}<Spacer minLength={0}/>
     <VStack alignment="trailing" spacing={4*k}>
       {label(title,15,ink,true,121*k,true)}
       {label("已用 "+pct(q?.used??null),13,muted,false,121*k,true)}
     </VStack>
   </HStack>
   {meter(width)}<Spacer minLength={0}/>
   <Metrics theme={theme} stats={stats!} w={width}/>
   <Spacer minLength={0}/>
   <Trend stats={stats!} w={width}/>
   <Spacer minLength={0}/>
   <HStack spacing={14*k}>{foot(false)}{permanent?foot(true):<VStack alignment="leading" spacing={3*k} frame={{width:142*k,alignment:"leading"}}>
     {theme?chip("calendar","重置日期",76,19):<HStack spacing={4*k}><Image systemName="calendar" foregroundStyle={blue} font={12*k}/>{label("重置日期",12,muted,false,116*k)}</HStack>}
     {label(q?day(q.reset):"—",20,ink,true,142*k)}
   </VStack>}</HStack>
   {permanent?<HStack spacing={0} frame={{width,height:16*k}}>
     <Text font={11*k} foregroundStyle={muted} frame={{width:156*k,alignment:"leading"}}>{q?day(q.reset):"—"}</Text>
     {label("永不过期",11,muted,false,140*k)}
   </HStack>:null}
 </VStack>:<VStack alignment="leading" spacing={0} frame={{width,height:132*k}}>
   {header}<Spacer minLength={0}/>
   <HStack spacing={16*k} frame={{width,height:98*k}}>
    <ZStack frame={{width:98*k,height:98*k}}>
      <Circle stroke={{shapeStyle:track,strokeStyle:{lineWidth:9*k}}} frame={{width:87*k,height:87*k}}/>
      {left>0?<Circle trim={{from:0,to:left/100}} rotationEffect={-90} stroke={{shapeStyle:accent,strokeStyle:{lineWidth:9*k,lineCap:"round"}}} frame={{width:87*k,height:87*k}}/>:null}
      <VStack spacing={0}>
        <Text font={29*k} fontWeight="black" fontWidth="compressed" foregroundStyle={accent} lineLimit={1} minScaleFactor={0.42} frame={{width:69*k}}>{pct(q?left:null)}</Text>
        <Text font={10*k} fontWeight="medium" foregroundStyle={muted}>{title}</Text>
      </VStack>
    </ZStack>
    <VStack spacing={2*k} alignment="leading">
     {detail("chart.pie.fill","本周已用",pct(q?.used??null))}
     {detail("chart.bar.fill","今日消耗",pct(stats!.today))}
     {detail("clock.arrow.circlepath","额度重置",permanent&&q?time+" · "+(new Date(q.reset).getMonth()+1)+"/"+new Date(q.reset).getDate():time)}
     {permanent?detail("infinity","永久额度",q?.extra||"待同步",green):detail("calendar","重置日期",q?day(q.reset):"—")}
    </VStack>
   </HStack>
 </VStack>
 return <VStack spacing={0} frame={{width:w,height:h}} contentShape={{type:"rect",cornerRadius:0}} background={{style:paper,shape:{type:"rect",cornerRadius:20*k}}}>{body}</VStack>
}

type Stats=ReturnType<typeof usageStats>
export function Metrics({stats,w,theme=0}:{stats:Stats,w:number,theme?:number}){
 const k=w/298
 if(theme)return <HStack spacing={5*k} frame={{width:w,height:44*k}}>
   {[stats.today,stats.yesterday,stats.mean].map((n,i)=>{
     const [light,dark,pale,deep]=[tones["chart.bar.fill"],tones.calendar,tones["chart.pie.fill"]][i]
     return <VStack key={String(i)} spacing={1*k} frame={{width:96*k,height:44*k}} background={{style:{light:pale,dark:deep},shape:{type:"rect",cornerRadius:11*k}}}>
       <Text font={10*k} foregroundStyle={{light,dark}}>{["今日消耗","昨日消耗","日均消耗"][i]}</Text>
       <Text font={16*k} bold foregroundStyle={{light,dark}} lineLimit={1} minScaleFactor={0.55} frame={{width:85*k}}>{pct(n)}</Text>
     </VStack>
   })}
 </HStack>
 return <HStack spacing={0} frame={{width:w,height:44*k}} background={{style:track,shape:{type:"rect",cornerRadius:10*k}}}>
   {[stats.today,stats.yesterday,stats.mean].map((n,i)=>
    <VStack key={String(i)} spacing={1*k} frame={{width:w/3}}>
      <Text font={10*k} foregroundStyle={muted}>{["今日消耗","昨日消耗","日均消耗"][i]}</Text>
      <Text font={16*k} fontWeight="bold" foregroundStyle={i===0?blue:ink} lineLimit={1} minScaleFactor={0.55} frame={{width:85*k}}>{pct(n)}</Text>
    </VStack>)}
 </HStack>
}
export function Trend({stats,w}:{stats:Stats,w:number}){
 const k=w/298,peak=Math.max(1,...stats.list.map(d=>d.value??0))
 if(stats.list.length===30)return <VStack spacing={4*k} frame={{width:w,height:88*k}}>
   <HStack spacing={0}><Text font={12*k} bold foregroundStyle={ink}>近 30 天消耗</Text><Spacer/><Text font={11*k} foregroundStyle={muted}>{"已记录 "+stats.valid+" 天"}</Text></HStack>
   <HStack spacing={0}>
    {stats.list.map(d=><VStack key={String(d.id)} spacing={0} frame={{width:w/30,height:46*k,alignment:"bottom"}}>
      <RoundedRectangle cornerRadius={2*k} fill={d.value===null?track:blue} frame={{width:6*k,height:d.value===null?3*k:Math.max(3,46*d.value/peak)*k}}/>
    </VStack>)}
   </HStack>
   <HStack spacing={0}><Text font={11*k} foregroundStyle={muted}>{stats.list[0].label}</Text><Spacer/><Text font={11*k} foregroundStyle={muted}>今天</Text></HStack>
 </VStack>
 return <VStack spacing={3*k} frame={{width:w,height:88*k}}>
  <HStack spacing={0} frame={{width:w,height:16*k}}>
    <Text font={12*k} bold foregroundStyle={ink}>近七日消耗</Text><Spacer minLength={0}/>
    <Text font={10*k} foregroundStyle={muted}>{stats.valid?"已记录 "+stats.valid+" 天":"等待第二次采样"}</Text>
  </HStack>
  <HStack spacing={0} frame={{width:w,height:68*k}}>
   {stats.list.map((d,i)=>{
     const color=i===6?blue:muted
     return <VStack key={String(d.id)} spacing={2*k} frame={{width:w/7,height:68*k}}>
      <Text font={10*k} bold foregroundStyle={color} lineLimit={1} minScaleFactor={0.5} frame={{width:40*k,height:13*k}}>{pct(d.value)}</Text>
      <VStack spacing={0} frame={{width:16*k,height:36*k,alignment:"bottom"}} background={{style:track,shape:{type:"rect",cornerRadius:4*k}}}>
       {d.value!==null&&d.value>0?<RoundedRectangle cornerRadius={4*k} fill={i===6?blue:{light:"#7DA6F8",dark:"#477BD2"}} frame={{width:16*k,height:Math.max(2,36*d.value/peak)*k}}/>:null}
      </VStack>
      <Text font={10*k} foregroundStyle={color} frame={{height:13*k}}>{d.tick}</Text>
     </VStack>
   })}
  </HStack>
 </VStack>
}
