export const midnight=(d:Date,n=0)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n).getTime()
export type Item={title:string,t:number,end?:number,all:boolean,id?:string,done?:boolean,completed?:number}
export function task(r:Reminder):Item{
 const c=r.dueDateComponents
 const d=r.dueDate ?? (c?.year&&c.month&&c.day?new Date(c.year,c.month-1,c.day,c.hour??0,c.minute??0):null)
 return {id:r.identifier,title:r.title||"未命名",t:d?.getTime()||0,all:c?.hour==null,done:r.isCompleted,completed:r.completionDate?.getTime()||0}
}
export async function load(extend=false){
 const now=new Date(),start=midnight(now,-3)
 let events:Item[]=[],tasks:Item[]=[],ec=false,tc=false
 try{
  let rows=await CalendarEvent.getAll(new Date(start),new Date(midnight(now,31)))
  if(extend&&rows.filter(e=>+e.endDate>+now).length<5){
   try{rows=await CalendarEvent.getAll(new Date(start),new Date(midnight(now,91)))}catch{}
  }
  events=rows.map(e=>({title:e.title||"未命名",t:+e.startDate,end:+e.endDate,all:e.isAllDay})).sort((a,b)=>a.t-b.t)
 }catch{ec=true}
 try{
  tasks=(await Reminder.getAll()).map(task).filter(r=>!r.done||r.t>=start||(r.completed||0)>=start)
 }catch{tc=true}
 return {now,events,tasks,ec,tc}
}
export type Data=Awaited<ReturnType<typeof load>>
export function view(d:Data,pick:number){
 const today=midnight(d.now), days=Array.from({length:8},(_,i)=>midnight(d.now,i-3))
 const selected=days.includes(pick)?pick:0
 function on(t:number){
  const end=midnight(new Date(t),1)
  return {events:d.events.filter(e=>e.t<end&&Math.max(e.end||0,e.t+1)>t),tasks:d.tasks.filter(r=>r.t>=t&&r.t<end)}
 }
 const {events,tasks}=selected?on(selected):{events:d.events.filter(e=>Math.max(e.end||0,e.t+1)>+d.now),tasks:d.tasks.filter(r=>!r.done||(r.completed||0)>=today)}
 tasks.sort((a,b)=>Number(!!a.done)-Number(!!b.done)||(a.done?(b.completed||0)-(a.completed||0):(a.t||Infinity)-(b.t||Infinity)))
 return {today,days,selected,on,events,tasks}
}
