// 维护交接、共享快照复用和手动重提
import { batchV53, deliveryKey546 } from './journal'
import type { Run } from './lifecycle'
import { peer521 } from './snapshots'
import { radarVersion, beforeReset, epoch525, get, hidden521, maintenanceOn, memo, recent, scopeKey, sizes501, slot527, versioned } from './storage'
import { previousBase } from './traffic'

export function tapKey533(size:string,slot:string){
 const instance=slot527(slot)
 return size==='竖屏'||instance!=='默认'?size+'.'+instance:size
}
export type Origin546='外部维护'|'手动维护'|'前台维护'
let readyDelivery562:any=null

export function armDelivery562(token:string,origin:Origin546,b:any,epoch:string){
 if(!b?.st||!maintenanceOn()||epoch!==epoch525()||get('tick518')?.token!==token||
    !recent(b.started,300000)||hidden521(b.started)||beforeReset(b.started))return false
 batchV53(token,Date.now(),origin,{armed:Date.now(),sample:b.started})
 readyDelivery562={token,origin,epoch,started:b.started,tunnel:b.st.startedAt,scope:scopeKey(b.st),
   ne:b.complete===false?undefined:b.stats?.neId,kind:b.complete===false?undefined:b.stats?.kind525}
 return true
}

export function prepareDelivery546(origin:Origin546){
 const owned=readyDelivery562
 const id=registerV53(origin)
 if(owned?.origin===origin){
   const d=id?get(deliveryKey546):null
   // A dropped registration never reached reloadAll. Allow one later
   // external trigger to recover this exact full sample or collect anew.
   if(!id&&owned.ne!=null&&origin!=='手动维护'&&maintenanceOn()&&
      owned.epoch===epoch525()&&!hidden521(owned.started)&&!beforeReset(owned.started)&&
      get('tick518')?.token===owned.token&&get(deliveryKey546)?.id!==owned.token)
     memo('manual451.rejected720',{token:owned.token,at:Date.now(),started:owned.started,epoch:owned.epoch})
   batchV53(owned.token,Date.now(),origin,d?.id===owned.token?
     {registered:d.at,verified:Date.now(),part:d.partAt,full:d.basic}:{rejected:true})
 }
 return id
}

function registerV53(origin:Origin546){
 const b=previousBase(),at=Date.now(),tick=get('tick518')
 const ready=readyDelivery562
 if(!maintenanceOn()||!tick?.token||ready?.token!==tick.token||ready.origin!==origin||
    ready.epoch!==epoch525()||beforeReset(ready.started)||hidden521(ready.started)||
    tick.version!==radarVersion||!recent(tick.at,300000)||get(deliveryKey546)?.id===tick.token)return ''
 readyDelivery562=null
 const part=get('manual451.part553')
 if(part?.token===tick.token&&tick.version===radarVersion&&part.tickAt===tick.at&&part.at>=tick.at&&part.epoch===epoch525()&&
    recent(part.at,300000)&&!hidden521(part.at)&&!beforeReset(part.at)&&!(b?.started>=part.at)){
   const p=peer521(null)
   if(p?.started!==part.at||p.st.startedAt!==part.tunnel||get('tick518')?.token!==tick.token||
      ready.started!==p.started||ready.scope!==scopeKey(p.st)||ready.tunnel!==p.st.startedAt)return ''
   const entry={id:tick.token,version:radarVersion,revision:2,origin,at,basic:0,partAt:part.at,statsAt:p.times.stats||0,epoch:part.epoch,tunnel:part.tunnel,scope:scopeKey(p.st)}
   if(!memo(deliveryKey546,entry)||get(deliveryKey546)?.id!==tick.token)return ''
   if(origin==='外部维护')memo('manual451.shortcut546',entry)
   return tick.token
 }
 if(!recent(b?.started,300000)||!recent(b?.when,300000)||!b?.stats||!b.st||!Array.isArray(b.rows)||!b.mm||
    !(b.started>=ready.started&&b.started<=b.when)||b.stats.at510!==b.started||
    ready.scope!==scopeKey(b.st)||ready.tunnel!==b.st.startedAt||
    ready.ne!=null&&ready.ne!==b.stats.neId||ready.kind&&ready.kind!==b.stats.kind525)return ''
 if(b.stats.epoch525&&b.stats.epoch525!==epoch525()||get('partial520')?.at>Number(b.started??b.when))return ''
 const id=tick.token
 const entry={id,version:radarVersion,revision:2,origin,at,basic:b.when,started:b.started,split:!!b.stats.split553,epoch:epoch525(),tunnel:b.st.startedAt,scope:scopeKey(b.st),kind:b.stats.kind525,ne:b.stats.neId}
 if(tick.version!==radarVersion||!recent(tick.at,300000)||get('tick518')?.token!==id||!recent(b.started,300000))return ''
 if(!memo(deliveryKey546,entry)||get(deliveryKey546)?.id!==id)return ''
 if(origin==='外部维护')memo('manual451.shortcut546',entry)
 return id
}

// The dispatch window can never make a sample valid for more than five minutes.
export function deliveryFor546(size:string,slot:string){
 if(!sizes501.includes(size)||!maintenanceOn())return null
 const d=versioned(deliveryKey546)
 if(!d?.id||d.revision!==2||d.epoch!==epoch525()||!recent(d.at,300000)||!recent(d.partAt||d.started||d.basic,300000)||beforeReset(d.partAt||d.started||d.basic))return null
 // Only match identity here. frame() and latest502() still read current data.
 if(!d.partAt&&!fits546(d,get('basic451')))return null
 if(d.partAt){
   if(hidden521(d.partAt)||get('partial520')?.at!==d.partAt)return null
   // The complete generation may have arrived between reloadAll and this wake.
   // Keep the original ticket and deadline. frame() validates the cache again.
   if(get('basic451')?.started>=d.partAt&&!recoveredPart560(d,previousBase()))return null
 }
 const key=tapKey533(size,slot)
 const previous=get('manual451.received546.'+key)
 // A prepared view can be interrupted before Widget.present returns.
 if(previous?.id===d.id&&previous.ok&&['提交返回','分项返回','恢复后完整返回'].includes(previous.stage)&&!recent(previous.first650??previous.at,12000)){
   // A partial return isn't a receipt for a newer complete snapshot.
   if(previous.stage!=='分项返回'||!d.partAt||!recoveredPart560(d,previousBase()))return null
 }
 return d
}

export function recoveredPart560(d:any,b:any){
 return !!(d?.partAt&&b?.stats&&b.mm&&b.st?.startedAt&&Array.isArray(b.rows)&&
   b.started>d.partAt&&b.st.startedAt<=b.started&&b.started<=b.when&&b.stats.at510===b.started&&
   b.st.startedAt===d.tunnel&&scopeKey(b.st)===d.scope&&d.epoch===epoch525()&&b.stats.epoch525===d.epoch&&
   !beforeReset(d.partAt)&&!hidden521(d.partAt)&&!beforeReset(b.started)&&!hidden521(b.started)&&
   !(get('partial520')?.at>b.started))
}

export function fits546(d:any,b:any){
 return !!(d&&!d.partAt&&b?.stats&&b.st&&Array.isArray(b.rows)&&b.when>=d.basic&&b.when<=Date.now()&&
  d.epoch===epoch525()&&d.tunnel===b.st.startedAt&&d.kind===b.stats.kind525&&d.ne===b.stats.neId&&
  (!d.scope||d.scope===scopeKey(b.st))&&(!d.started||b.started>=d.started)&&
  !hidden521(d.started||d.basic)&&!beforeReset(d.started||d.basic)&&
  (!b.stats.epoch525||b.stats.epoch525===d.epoch))
}
export const pendingDelivery562=new WeakMap<Run,any>()

export function recordDelivery546(run:Run,stage:string,basic:number,ok:boolean){
 const d=run.handoff546
 if(!d?.id||d.revision!==2||versioned(deliveryKey546)?.id!==d.id)return
 const key='manual451.received546.'+run.tapKey,prior=get(key)
 const record={id:d.id,tag:run.tag,begin:run.begin,at:Date.now(),stage,basic,ok,withTap:run.source==='基础按钮'&&!!run.tapAt}
 const returned=ok&&stage.endsWith('返回')
 if(ok&&!returned)pendingDelivery562.set(run,record)
 else pendingDelivery562.delete(run)
 // Successful returns outrank attempts. Never replace a newer confirmed
 // generation with an older one, even if their callbacks arrive in reverse.
 if(prior?.id===d.id&&prior.tag!==run.tag){
   const confirmed=prior.ok&&prior.stage?.endsWith('返回')
   if(confirmed&&(!returned||prior.basic>basic||prior.basic===basic&&prior.begin>run.begin))return
   if(!returned&&(prior.begin>run.begin||prior.ok&&!ok))return
 }
 // Keep the first successful return fixed even across multiple host echoes.
 // A recovered complete handoff gets its own window after a partial return.
 if(returned&&prior?.id===d.id&&prior.ok&&prior.stage===stage){
   const first=prior.first650??prior.at
   if(first>=d.at&&first<=record.at)Object.assign(record,{first650:first})
 }
 memo(key,record)
 if(d.origin==='外部维护'&&get('manual451.shortcut546')?.id===d.id)memo('manual451.shortcut546.'+run.tapKey,record)
}

// The diagnostic screen can request one replay of an already valid full sample.
// The API reloads all Scripting widgets. Only the selected large slot gets a temporary code.
export function reusable531(b:any){
 return !!(b?.stats&&b.mm&&b.st?.startedAt&&b.st.startedAt<=b.started&&b.started<=b.when&&
   b.stats.at510===b.started&&b.stats.epoch525===epoch525()&&recent(b.started,300000)&&recent(b.when,300000)&&
   !beforeReset(b.started)&&!hidden521(b.started)&&!(get('partial520')?.at>b.started))
}
