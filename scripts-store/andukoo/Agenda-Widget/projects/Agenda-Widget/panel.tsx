import {VStack,HStack,Text,Image,Button,Spacer} from "scripting"
import {Data,view,midnight,Item} from "./data"
import {Choose,Check} from "./app_intents"

export const intervals=[30,60,360,720,1440]
export function minutes(){
 const n=Number(Storage.get("agenda.minutes"))
 return intervals.includes(n)?n:30
}
export function layout(param=""){
 const v=Storage.get("agenda.small")
 return v==null?/待办|提醒|todo|reminder|^2$/i.test(param):v==="todo"
}
const clear="rgba(0,0,0,0)"
export function palette(theme:string,glass:boolean,white:boolean){
 const color=(light:string,dark:string)=>glass?(white?dark:light):theme==="dark"?dark:theme==="light"?light:{light,dark}
 return {
  ink:color("#171717","#FAFAFA"), inverse:color("#FFFFFF","#171717"),
  paper:glass?clear:color("#FFFFFF","#161618"),
  muted:glass?color("#35404D","#E1E7F0"):color("#707075","#B6B6BA"),
  tile:glass?color("rgba(255,255,255,0.38)","rgba(0,0,0,0.26)"):color("#F4F4F5","#29292C"),
  red:color("#D9402A","#FF806B"),busy:color("#FFE5DF","#59312E"),
  selectedBg:color("#E8E8EA","#414145"), idleBar:glass?color("rgba(52,64,77,0.35)","rgba(235,241,248,0.35)"):color("#D1D1D6","#545458")
 }
}
const round=(cornerRadius:number)=>({type:"rect" as const,cornerRadius})
const md=(d:Date)=>(d.getMonth()+1)+"/"+d.getDate()
const time=(d:Date)=>[d.getHours(),d.getMinutes()].map(x=>String(x).padStart(2,"0")).join(":")
export function panel(d:Data,size:number,todo:boolean,w:number,h:number,colors:ReturnType<typeof palette>,preview=false){
 const {ink,inverse,paper,muted,tile,red,busy,selectedBg,idleBar}=colors
 const small=size===0,large=size===2
 const slot="agenda."+["systemSmall","systemMedium","systemLarge"][size]+"."+midnight(d.now)
 const source=preview&&!small?{...d,events:d.events.filter(e=>e.t<midnight(d.now,31))}:d
 const {today,selected,days,on,events,tasks}=view(source,small||preview?0:Number(Storage.get(slot)))
 const p=small?11:large?14:10,W=w-2*p,H=h-2*p
 const space=large?4:3,cell=(W-7*space)/8
 const side=large?Math.min(41,Math.max(33,cell)):24
 const gap=large?9:5,top=large?25+side:side
 const width=small||large?W:(W-gap)/2,height=small?H:large?(H-top-2*gap)/2:H-top-gap
 const count=small?5:large?(height>=115?4:3):4
 const inset=small?0:large?10:6,row=(height-2*inset)/(count+1)
 const f=Math.min(large?14:13,row*.71,width*.086)
 const remain=tasks.filter(r=>!r.done).length
 const date=new Date(selected||today)
 const failed=Date.now()-Number(Storage.get("agenda.error")||0)<300000
 function strip(){
  return <HStack spacing={space}>{days.map(t=>{
   const day=new Date(t),has=on(t).events.length>0
   const active=t===(selected||today)
   const bg=large?(active?ink:has?busy:tile):selected===t?selectedBg:clear
   const face=<VStack spacing={large?1:2} frame={{width:cell,height:side}} background={bg} clipShape={round(large?8:6)}>
    {large?<Text font={9} foregroundStyle={active?inverse:muted}>{"日一二三四五六"[day.getDay()]}</Text>:null}
    <Text font={large?13:12} fontWeight={active?"bold":"medium"} foregroundStyle={large?(active?inverse:ink):t===today?red:ink}>{String(day.getDate())}</Text>
    {!large?<Text font={1} frame={{width:day.getDate()<10?7:14,height:3}} background={has?red:idleBar} clipShape={round(1.5)}> </Text>:null}
   </VStack>
   return preview?face:<Button key={String(t)} buttonStyle="plain" intent={Choose({slot,date:selected===t?0:t})}>{face}</Button>
  })}</HStack>
 }
 function line(x:Item,isTask:boolean){
  const at=new Date(x.t),day=midnight(at),late=isTask&&!x.done&&!!x.t&&(x.all?day<today:x.t<+d.now)
  const clock=x.all?"全天":time(at)
  const label=!x.t?"无日期":late?"逾期":selected||day===today?clock:md(at)+(large?"  "+clock:"")
  const body=<HStack spacing={5} frame={{width:width-2*inset,height:row}}>
    {isTask?<Image systemName={x.done?"checkmark.circle.fill":"circle"} foregroundStyle={x.done?red:muted} font={f+1}/>:<Text font={f-2} foregroundStyle={red}>●</Text>}
    {!isTask?<Text font={f*.85} foregroundStyle={muted} lineLimit={1}>{label}</Text>:null}
    <Text font={f} fontWeight="medium" foregroundStyle={x.done?muted:ink} strikethrough={x.done?"#96969A":undefined} lineLimit={1}>{x.title}</Text>
    <Spacer minLength={0}/>
    {isTask?<Text font={f*.82} foregroundStyle={late?red:muted} lineLimit={1} layoutPriority={1}>{label}</Text>:null}
   </HStack>
  return !preview&&isTask?<Button buttonStyle="plain" intent={Check({id:x.id!,t:x.t,done:!x.done})}>{body}</Button>:body
 }
 function section(isTask:boolean){
  const list=isTask?tasks:events,err=isTask?d.tc:d.ec
  const name=(selected?"":"近期")+(isTask?"待办":"日程")
  return <VStack spacing={0} frame={{width,height}} background={small?clear:tile} clipShape={round(12)}>
   <HStack spacing={3} frame={{width:width-2*inset,height:row}}>
    <Text font={small?14:f*.9} fontWeight="semibold" foregroundStyle={small?ink:muted}>{name}</Text>
    <Spacer minLength={0}/>
    <Text font={f*.82} foregroundStyle={isTask&&failed?red:muted}>{err?"未读取":isTask?failed?"保存失败":"剩 "+remain+" 项":events.length+" 项"}</Text>
   </HStack>
   {Array.from({length:count},(_,i)=>list[i]?line(list[i],isTask):<HStack frame={{width:width-2*inset,height:row}}>
    <Text font={f*.9} foregroundStyle={muted}>{i===0?err?"打开脚本检查权限":isTask?"暂无待办":"暂无日程":" "}</Text><Spacer/>
   </HStack>)}
  </VStack>
 }
 const header=<HStack frame={{width:W,height:large?21:14}}>
  <Text font={large?17:11} fontWeight="semibold" foregroundStyle={ink}>{selected?md(date)+" 周"+"日一二三四五六"[date.getDay()]:large?"近期":md(date)+"  周"+"日一二三四五六"[date.getDay()]}</Text>
  <Spacer/>
  <Text font={large?11:10} foregroundStyle={muted}>{selected?"再点日期返回近期":"日程 "+events.length+"   ·   待办 "+remain}</Text>
 </HStack>
 const content=<VStack spacing={gap} frame={{width:w,height:h}} background={paper}>
  {small?section(todo):<VStack spacing={gap}>
   <VStack spacing={large?4:0} frame={{width:W,height:top}}>{large?header:null}{strip()}</VStack>
   {large?section(false):<HStack spacing={gap}>{section(false)}{section(true)}</HStack>}
   {large?section(true):null}
  </VStack>}
 </VStack>
 return content
}
