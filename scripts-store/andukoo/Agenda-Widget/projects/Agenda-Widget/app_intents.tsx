import {AppIntentManager,AppIntentProtocol,Widget} from "scripting"
import {task} from "./data"
export const Choose=AppIntentManager.register<{slot:string,date:number}>({
 name:"AgendaChooseDay",protocol:AppIntentProtocol.AppIntent,
 perform:async({slot,date})=>{
  Storage.set(slot,date)
  await Widget.reloadAll()
 }
})
export const Check=AppIntentManager.register<{id:string,t:number,done:boolean}>({
 name:"AgendaSetDone",protocol:AppIntentProtocol.AppIntent,
 perform:async({id,t,done})=>{
  try{
   const r=await Reminder.get(id)
   if(!r||task(r).t!==t)throw Error()
   if(r.isCompleted!==done){
    r.isCompleted=done
    await r.save()
   }
   Storage.set("agenda.error",0)
  }catch{Storage.set("agenda.error",Date.now())}
  await Widget.reloadAll()
 }
})
