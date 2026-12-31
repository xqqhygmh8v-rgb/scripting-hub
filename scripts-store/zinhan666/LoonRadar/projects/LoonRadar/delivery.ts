// 维护交接、共享快照复用和手动重提
import { batchV53, deliveryKey546, flightV53, journalV53, rowV53 } from './journal'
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

// Each delivery lookup decodes a new ticket. Carry recovered evidence only for
// this lookup, without mutating the persisted ticket or sharing it across slots.
const recoveredFirst814=new WeakMap<object,number>()

function completeEvidence814(r:any,jKey:string,d:any,now:number){
 if(!r||r.v!==radarVersion||r.key!==jKey||r.source!=='维护同步'||r.batch!==d.id||
    !r.card||r.failed||r.fallback||r.chart?.error||r.trial||r.tap)return 0
 if(r.basic!==d.basic||d.started&&r.stat!==d.started)return 0
 if(!Number.isSafeInteger(r.bridge)||!(r.post>=r.at&&r.bridge>=r.post&&r.bridge>=d.at&&r.bridge<=now))return 0
 // A normal bridge without a confirmed return may have been interrupted.
 if(r.terminal810===true)return r.bridge
 return r.stage==='提交返回'&&!r.prepared&&Number.isSafeInteger(r.end)&&r.end>=r.bridge&&r.end<=now?r.end:0
}

function receiptTime814(r:any,d:any,now:number){
 if(!r?.ok||r.id!==d.id||!Number.isSafeInteger(r.at)||r.at<d.at||r.at>now)return 0
 const first=r.first650??r.at
 return Number.isSafeInteger(first)&&first>=d.at&&first<=r.at?first:0
}

// The dispatch window can never make a sample valid for more than five minutes.
export function deliveryFor546(size:string,slot:string,head?:any){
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
 // A complete pre-bridge registration (`调用前登记`) intentionally has no
 // post-present callback; end its maintenance match after the 12 s echo window.
 const done813=previous?.id===d.id&&previous.ok&&
   (['提交返回','分项返回','恢复后完整返回'].includes(previous.stage)||previous.stage==='调用前登记'&&!d.partAt)
 const now=Date.now()
 let firstDone814=done813?receiptTime814(previous,d,now):0
 if(!d.partAt){
   const jKey=size+'.'+slot527(slot)
   const latest=head===undefined?rowV53(jKey):head
   const local=completeEvidence814(latest,jKey,d,now)
   // The normal receipt already carries the first confirmed time. Only walk
   // the ring for missing, legacy or conflicting evidence from this batch.
   const trusted=firstDone814&&previous.basic===d.basic&&previous.first650===firstDone814&&
     (!local||local>=firstDone814)
   if(!trusted&&latest&&(latest.at>=d.at||latest.bridge>=d.at)){
     for(const r of journalV53(jKey,latest)){
       const at=completeEvidence814(r,jKey,d,now)
       if(at&&(!firstDone814||at<firstDone814))firstDone814=at
     }
   }
   if(firstDone814)recoveredFirst814.set(d,firstDone814)
 }
 if(firstDone814>0&&!recent(firstDone814,12000)){
   // A partial return isn't a receipt for a newer complete snapshot.
   if(!done813||previous.stage!=='分项返回'||!d.partAt||!recoveredPart560(d,previousBase()))return null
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
 if(!d?.id||d.revision!==2||versioned(deliveryKey546)?.id!==d.id)return false
 const key='manual451.received546.'+run.tapKey,prior=get(key)
 const record={id:d.id,tag:run.tag,begin:run.begin,at:Date.now(),stage,basic,ok,withTap:run.source==='基础按钮'&&!!run.tapAt}
 const returned=ok&&stage.endsWith('返回')
 const bridged813=ok&&stage==='调用前登记'
 if(ok&&!returned&&!bridged813)pendingDelivery562.set(run,record)
 else if(!ok)pendingDelivery562.delete(run)
 // Successful returns outrank pre-bridge registrations and attempts.
 // Never replace a newer confirmed generation or lose first650 on an echo.
 if(prior?.id===d.id&&prior.tag!==run.tag){
   const confirmed=prior.ok&&prior.stage?.endsWith('返回')
   const registered=prior.ok&&prior.stage==='调用前登记'
   if(confirmed&&(!returned||prior.basic>basic||prior.basic===basic&&prior.begin>run.begin))return true
   if(registered&&(!returned&&!bridged813||bridged813&&(prior.basic>basic||prior.basic===basic&&prior.begin>run.begin)))return true
   if(!returned&&!bridged813&&(prior.begin>run.begin||prior.ok&&!ok))return false
 }
 // Keep the earliest valid complete registration fixed across echoes and stage
 // upgrades (`调用前登记` -> `提交返回`). Partial -> recovered complete gets its own window.
 const completeStages=['调用前登记','提交返回']
 const sameWindow814=prior?.id===d.id&&prior.ok&&
   (d.partAt?prior.stage===stage:prior.basic===basic&&completeStages.includes(prior.stage)&&completeStages.includes(stage))
 if(returned||bridged813){
   let first=sameWindow814?receiptTime814(prior,d,record.at):0
   if(!d.partAt&&completeStages.includes(stage)&&basic===d.basic){
     const recovered=recoveredFirst814.get(d)
     const current=completeEvidence814(flightV53.get(run),run.size+'.'+run.slot,d,record.at)
     first=Math.min(first||record.at,recovered||record.at,current||record.at)
   }
   if(first>=d.at&&first<=record.at)Object.assign(record,{first650:first})
 }
 const saved=memo(key,record)
 let verified=saved
 if(saved&&(returned||bridged813)){
   const back=get(key)
   verified=!!(back&&back.id===d.id&&back.tag===run.tag&&back.begin===run.begin&&
     back.stage===stage&&back.ok===ok&&back.basic===basic&&back.at===record.at&&back.first650===(record as any).first650)
 }
 if(verified){
   if(d.origin==='外部维护'&&get('manual451.shortcut546')?.id===d.id)memo('manual451.shortcut546.'+run.tapKey,record)
   if(returned||bridged813)pendingDelivery562.delete(run)
 }
 return verified
}

// The diagnostic screen can request one replay of an already valid full sample.
// The API reloads all Scripting widgets. Only the selected large slot gets a temporary code.
export function reusable531(b:any){
 return !!(b?.stats&&b.mm&&b.st?.startedAt&&b.st.startedAt<=b.started&&b.started<=b.when&&
   b.stats.at510===b.started&&b.stats.epoch525===epoch525()&&recent(b.started,300000)&&recent(b.when,300000)&&
   !beforeReset(b.started)&&!hidden521(b.started)&&!(get('partial520')?.at>b.started))
}
