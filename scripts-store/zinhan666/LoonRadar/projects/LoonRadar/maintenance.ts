// 外部与前台维护入口
import { lightLatency, measurement } from './client'
import { armDelivery562, fits546, recoveredPart560, type Origin546 } from './delivery'
import { batchV53, deliveryKey546, rowV53, slotsV53, triggerV53 } from './journal'
import { type AuxWindow8310, autoRefresh, backlog, cachedRoutes, due, ipPlan580 } from './platforms'
import { upgradeHeld801, canRequestUpgrade792, hold536, inactive528, overdue535, peerPaused } from './schedule'
import { peer521, sharedBase562 } from './snapshots'
import { claim526, selection, priority527, radarVersion, beforeReset, epoch525, get, hidden521, latencyAuto, maintenanceOn, memo, period523, recent, scopeKey, sizes501, versioned, watched527, within } from './storage'
import { boardNeed814, dueBoard812, repairBoard814, flowScope, previousBase, savedBoard, subtotal570, widgetBoard526 } from './traffic'

export function choosePeriod523(n:number){
 if([10,15,30].includes(n)&&n!==period523()&&memo('period523',n))reset538()
 return period523()
}

function event538(at:number,state:string){
 const key='manual451.events538',prev=get(key)
 memo(key,[{at,state},...(Array.isArray(prev)?prev:[]).filter(x=>(state==='去重'||x.at!==at||x.state==='去重')&&recent(x.at,86400000))].slice(0,300))
}

function reset538(){
 const at=Date.now(),prior:Record<string,number[]>={}
 for(const k of sizes501){
   const log=get('wake500'+k)
   prior[k]=(Array.isArray(log)?log:[]).filter(w=>w?.version===radarVersion&&!w.fast&&recent(w.at,43200000)).map(w=>w.at)
 }
 memo('manual451.baseline538',{at,period:period523(),on:maintenanceOn(),prior})
}
export function toggleMaintenance(){memo('allow518',!maintenanceOn());reset538();return maintenanceOn()}
export function toggleLatencyAuto(){memo('latencyOpt5216',!latencyAuto());return latencyAuto()}

function recordRun524(x:any){
 memo('maint5300',x)
 memo(x.source==='手动维护'?'manualRun527':x.source==='前台维护'?'foreground546':'external527',x)
}

export function maintenanceResult(ok:boolean,source?:Origin546,token?:string){
 const key=source==='手动维护'?'manualRun527':source==='前台维护'?'foreground546':source?'external527':'maint5300'
 const x=get(key)
 if(!token&&source&&get('maint5300')?.source!==source)return
 if(!x||source&&x.source!==source||token&&x.token!==token||!recent(x.at,30000))return
 const updated={...x,reload:ok?'重载已返回':'重载失败'}
 batchV53(x.token,x.at,x.source,{reply:Date.now(),reload:updated.reload})
 if(key==='maint5300'||get('maint5300')?.token===x.token)recordRun524(updated)
 else memo(key,updated)
}

function retryDelivery548(last:any,now:number){
 const x=get('maint5300')
 if(!last?.token||last.retry548||last.version!==radarVersion||recent(last.at,15000)||
    x?.token!==last.token||x.reload!=='重载失败')return false
 const d=versioned(deliveryKey546),b=previousBase()
 if(d?.id!==last.token||d.revision!==2||d.epoch!==epoch525()||!recent(d.partAt||d.started||d.basic,300000)||beforeReset(d.partAt||d.started||d.basic))return false
 const recovered=d.partAt&&recoveredPart560(d,b)
 const part=d.partAt&&!recovered?get('manual451.part553'):null
 let base=b
 if(d.partAt&&!recovered){
   const p=peer521(null)
   if(part?.token!==last.token||part.tickAt!==last.at||part.at!==d.partAt||part.epoch!==d.epoch||
      hidden521(d.partAt)||b?.started>=d.partAt||p?.started!==d.partAt||p.st?.startedAt!==d.tunnel)return false
   base=p
 }else if(!recovered&&(!fits546(d,b)||get('partial520')?.at>Number(b?.started??b?.when)))return false
 // Keep the original collection clock. Only this failed reload can be retried, once.
 const token=now+'-'+Math.random()
 // A reload changes the dispatch id but does not consume the collection
 // retry for an unresolved partial. Keep the debt identity on this tick.
 const tick={...last,token,retry548:true,retryFrom730:part?last.token:undefined}
 if(get('tick518')?.token!==last.token||!memo('tick518',tick)||get('tick518')?.token!==token)return false
 if(part&&(get('tick518')?.token!==token||!memo('manual451.part553',{...part,token})))return false
 batchV53(token,now,'外部维护',{event:'重载失败后重试',retryOf:last.token})
 recordRun524({at:now,token,note:part?'复用已验证分项，重试重载':'复用已验证快照，重试重载',source:'外部维护'})
 event538(now,'完成')
 memo('trigger527',{at:now,note:'上次重载失败，仅重试重载'})
 return armDelivery562(token,'外部维护',base,d.epoch)
}

function promote600(last:any,now:number){
 const d=versioned(deliveryKey546)
 if(!d?.partAt||d.id!==last.token||last.republished600||
    d.origin!=='外部维护'||d.revision!==2||!recent(d.partAt,300000)||!recent(d.at,300000)||
    recent(d.at,45000)||priority527()||get('maint5300')?.reload!=='重载已返回'||
    get('maint5300')?.token!==d.id||get('partial520')?.at!==d.partAt)return false
 // A successful reissue delivered the partial card, not its eventual
 // replacement. Preserve this same-batch handoff only within the original
 // window, using the exact debt, sample and reload receipt. No second scan.
 if(last.retry548){
   const debt=get('manual451.work551')
   if(!debt?.retry||!ownsDebt730(last,debt))return false
 }
 const b=previousBase()
 if(!recoveredPart560(d,b)||!recent(b.when,300000)||b.started<=d.at||recent(b.when,12000)||
    recent(versioned('quick451')?.when,15000)||recent(versioned('manual451.reload534')?.when,12000)||
    recent(versioned('manual451.sync535')?.when,12000))return false
 // A second timeout consumes the one collection retry, not the right
 // to publish a later complete sample once inside the original window.
 // A return is sufficient to suppress a replay, never proof of a repaint.
 const missing=['大','竖屏'].filter(watched527).some(size=>slotsV53.some(slot=>{
   const x=rowV53(size+'.'+slot)
   return x&&recent(x.at,86400000)&&!recent(x.at,12000)&&x.trial!=='F'&&
     !(x.card&&(x.end||x.terminal810===true)&&x.bridge&&!x.failed&&!x.fallback&&x.basic>=b.when)
 }))
 if(!missing||!claim526('manual451.republish600',now+5000)||get('tick518')?.token!==last.token||
    priority527()||!maintenanceOn()||!recoveredPart560(d,previousBase()))return false
 const token=now+'-'+Math.random()
 if(!memo('tick518',{...last,token,republished600:true})||get('tick518')?.token!==token)return false
 batchV53(token,now,'外部维护',{event:'分项恢复后补发',retryOf:last.token,sample:b.started,readBackFull:b.when,saved:now})
 if(!armDelivery562(token,'外部维护',b,d.epoch))return false
 recordRun524({at:now,token,note:'统计已恢复，补发完整快照，原采样时间不变',source:'外部维护'})
 event538(now,'完成')
 memo('trigger527',{at:now,note:'分项恢复后补发一次'})
 return true
}

// The widget validates its maintenance token again before committing.
// Do not replace that token while its bounded repair still owns the lease.
function activeRepair730(last:any,epoch:string,now:number){
 const owner=get('manual451.repair710')
 if(!owner?.tag||owner.id!==last.token||owner.epoch!==epoch||
    !(owner.partAt>=last.at&&owner.at>=owner.partAt)||!recent(owner.at,2700))return false
 const lock=get('manual451.base562')
 return lock?.tag===owner.tag&&lock.at<=owner.at&&lock.until>now&&lock.until<=lock.at+2700
}

// Only a successful reissue of the same partial inherits its original
// recovery opportunity. Never adopt another batch or repeat a failed reload.
function ownsDebt730(last:any,debt:any){
 if(!last.retry548)return debt.token===last.token
 if(!last.retryFrom730||last.retryFrom730!==debt.token||last.at!==debt.at)return false
 const d=versioned(deliveryKey546),part=get('manual451.part553'),run=get('maint5300')
 return d?.id===last.token&&d.revision===2&&d.partAt===debt.sample&&d.epoch===debt.epoch&&
   d.at>=d.partAt&&recent(d.at,300000)&&!recent(d.at,15000)&&part?.token===d.id&&
   part.at===d.partAt&&part.tickAt===last.at&&part.epoch===d.epoch&&part.tunnel===d.tunnel&&
   run?.token===d.id&&run.reload==='重载已返回'
}

export async function maintain518(manual=false,foreground=false){
 if(!maintenanceOn())return false
 const now=Date.now(),last=get('tick518'),scope=flowScope()
 const external=!manual&&!foreground
 const origin=manual?'手动维护':foreground?'前台维护':'外部维护'
 const initialEpoch=epoch525(),window551=last?.window551??last?.at
 // One recovery admission per failed five-minute window. Normal triggers,
 // active owners, pending reload retries and user operations keep priority.
 const debt551=!manual&&!foreground&&last?.version===radarVersion&&!last.recovery&&
   recent(window551,300000)&&now-last.at>=75000?get('manual451.work551'):null
 const repair551=!!(debt551?.retry&&debt551.epoch===initialEpoch&&ownsDebt730(last,debt551)&&
   !beforeReset(last.at)&&!hidden521(last.at)&&!priority527()&&get('maint5300')?.reload!=='重载失败'&&
   !(get('basic451')?.started>=last.at)&&get('partial520')?.at===debt551.sample&&get('tick518')?.token===last.token)
 // A failed registration produced no reload. A subsequent external
 // trigger can retry once without clearing the normal deduplication window.
 const rejected=!manual&&!foreground&&!repair551&&last?.version===radarVersion&&
   !last.retry720&&!last.retry548&&!last.republished600&&recent(window551,300000)
     ?get('manual451.rejected720'):null
 const retry720=!!(rejected?.token&&rejected.token===last.token&&rejected.epoch===initialEpoch&&
   rejected.at>=last.at&&recent(rejected.at,300000)&&now-rejected.at>=15000&&
   !hidden521(rejected.started)&&!beforeReset(rejected.started)&&!priority527()&&
   get(deliveryKey546)?.id!==last.token&&get('tick518')?.token===last.token)
 const busy=!manual&&last?.version===radarVersion&&recent(last.at,300000)&&activeRepair730(last,initialEpoch,now)
 const duplicate=manual?recent(last?.at,15000):busy||!repair551&&!retry720&&recent(window551,300000)&&(last.version===radarVersion||recent(last.at,15000))
 if(duplicate&&!busy&&!manual&&!foreground&&(retryDelivery548(last,now)||
    last?.version===radarVersion&&promote600(last,now)))return true
 if(!manual&&!foreground)event538(now,duplicate?'去重':'执行中')
 if(!manual&&!foreground)memo('trigger527',{at:now,note:duplicate?'5 分钟内去重':'已进入维护'})
 if(duplicate){
   if(!manual&&!foreground)triggerV53('5 分钟内去重')
   return false
 }
 const token=now+'-'+Math.random()
 batchV53(token,now,origin,{event:'进入维护'})
  if(!memo('tick518',{at:now,token,version:radarVersion,...(repair551?{recovery:true,window551}:retry720?{retry720:true,window551}:{})})||get('tick518')?.token!==token){
   batchV53(token,now,origin,{event:'未取得执行权'})
   if(!manual&&!foreground)event538(now,'异常')
   if(!manual&&!foreground)memo('trigger527',{at:now,note:'未取得执行权，请重试'})
   return false
 }
 let aux8310:AuxWindow8310|undefined
 const phases:any={total:15000}
 const phasePatch=()=>external?{phases819:{...phases,elapsed:Date.now()-now}}:{}
 const note=(s:string,state='异常')=>{if(get('tick518')?.token!==token)return;if(!manual&&!foreground)event538(now,state);if(state!=='执行中')batchV53(token,now,origin,{event:state,...phasePatch()});recordRun524({at:now,token,note:s,...(aux8310?{aux8310:{...aux8310}}:{}),source:manual?'手动维护':foreground?'前台维护':'外部维护'})}
 note('读取基础信息','执行中')
 try{
  const prior=previousBase()
  const prev=get('partial520')?.at>Number(prior?.started??prior?.when??0)?null:prior
  const work=prev&&cachedRoutes(prev),board=savedBoard(scope)
  const ipPlan=work&&ipPlan580(work)
  const todo=work&&backlog(work)
  const fresh542=Math.min(300000,Math.max(60000,period523()*60000-90000))
  const needBoard=!board||board.retryMissing||board.kind525!==prev?.stats?.kind525||board.id!==prev?.stats?.neId||!recent(board.at,fresh542)||board.partial
  const latencyDue=(rows:any[])=>latencyAuto()&&!recent(get('bench5216'),1800000)&&measurement(rows).age>=0.5
  if(!manual&&prev&&recent(prev.started,fresh542)&&recent(prev.when,fresh542)&&work&&!needBoard&&!latencyDue(prev.rows)&&!ipPlan?.ready&&!todo?.pending&&!todo?.missing&&!due(work,'dns')){
    const delayed=sizes501.filter(watched527).some(size=>{
      const p=get('post452'+size)
      const d=get('diag452'+size)
      if(d?.version===radarVersion&&d.stage!=='已提交'&&recent(d.begin,15000))return false
      const plan=versioned('next454'+size)
      if(hold536(size,p,now,plan)||peerPaused(size,p,d)||!recent(p?.at,86400000)&&!recent(d?.begin,86400000))return false
      if(inactive528(size,p,d))return foreground&&!upgradeHeld801()&&canRequestUpgrade792(size,p,d)
      return !p?.card||p.version!==radarVersion||d?.stage!=='已提交'&&d?.begin>=p.begin||(overdue535(size,p,now,plan)||!recent(p.basic,1200000))&&prev.when>Number(p.basic||0)
    })
    const last=versioned(deliveryKey546)
    const changed=!foreground&&(!last||prev.when>last.basic||last.epoch!==epoch525()||last.tunnel!==prev.st?.startedAt)
    const sync=delayed||changed
    // The sample may expire during the slot checks. Fall through to the
    // normal, budgeted read if that happens. Never claim a failed handoff.
    // Spend only otherwise-idle maintenance time on an existing debt.
    // A new delivery, including foreground sync, always takes precedence.
    if(!sync&&recent(prev.started,fresh542-1500)&&!priority527()&&dueBoard812(prev,scope)){
      const q=boardNeed814(prev.stats,scope,prev.st.startedAt,true)
      const job=q&&repairBoard814(prev.stats,q,'维护',now+1200,undefined,true)
      if(job)try{await job.wait()}finally{job.close()}
      if(get('tick518')?.token!==token||!maintenanceOn()||initialEpoch!==epoch525()||
         previousBase()?.when!==prev.when||beforeReset(prev.started))return false
    }
    const armed=sync&&armDelivery562(token,origin,prev,initialEpoch)
    if(armed||!sync&&recent(prev.started,fresh542)){
      phases.main='快照复用'
      batchV53(token,now,origin,{collected:Date.now(),sample:prev.started,result:'复用完整',saved:Date.now(),readBackFull:prev.when})
      note(armed?'已有更新快照，申请同步':'共享数据仍有效','完成')
      return armed
    }
    if(get('tick518')?.token!==token||!maintenanceOn()||initialEpoch!==epoch525()||
       hidden521(prev.started)||beforeReset(prev.started)||recent(prev.started,fresh542)){
      note('共享快照交接已失效')
      return false
    }
  }
  // Reserve 800 ms for publication. Each individual lease stays below 12 s.
  const collectionEpoch=epoch525(),end=now+(external?14200:5500)
  const baseEnd=now+(external?8200:3500)
  const batch:number[]=[]
  let idle559='',network551:Promise<any>|undefined,latency551:Promise<any>|undefined
  let active551=false
  const ledger:any={at:now,token,epoch:collectionEpoch,recovery:repair551}
  const owned551=()=>get('tick518')?.token===token&&collectionEpoch===epoch525()&&maintenanceOn()&&!beforeReset(now)
  const store551=(b:any,retry:boolean)=>{
   if(!owned551())return
   memo('manual451.work551',{...ledger,sample:b.started,retry,
     ai:batch.filter(i=>i>=6).length,media:batch.filter(i=>i<6).length,idle:idle559})
  }
  const skipped559=()=> '平台及 AI 未派发 · '+(idle559||(Date.now()>=end?'本轮时间已用完':'检测未就绪'))
  let closed819=false,catchup839=false
  const start551=(st:any,rows:any[],sample:number,partial=false)=>{
    const limit=external?Math.min(end,Date.now()+3400):end
    if(external){
      aux8310={available:Math.max(0,limit-Date.now())}
      if(end-Date.now()<600||!owned551()||priority527()||hidden521(sample)){phases.extras='让路';return}
      phases.extras='检查到期项'
    }
    if(active551||Date.now()>=end||!owned551()||hidden521(sample)||priority527())return
    const valid=()=>{
      if(closed819||!owned551()||priority527()||hidden521(sample)||Date.now()>=limit)return false
      const a=get('part520.st'),g=get('part520.rows')
      return !(a?.at>sample&&(a.tunnel!==st.startedAt||a.scope!==scopeKey(st))||
        g?.at>sample&&Array.isArray(g.value)&&selection(g.value)!==selection(rows))
    }
    active551=true
    const changed=!!(prior&&(prior.st?.startedAt!==st.startedAt||scopeKey(st)!==scopeKey(prior.st)||selection(rows)!==selection(prior.rows)))
    ledger.changed=changed
    const later=Date.now()
    const checkDue=changed||!work||todo?.pending||todo?.missing||ipPlan?.ready||due(work,'dns')
    if(manual||checkDue){
      network551=within(autoRefresh(st,rows,limit,ids=>batch.push(...ids),partial,'维护',reason=>{idle559=reason},valid,aux8310).catch(()=>null),limit)
    }
    // A failed benchmark has its own cooldown. Only successful values earn the 30 minute hold.
    if(!catchup839&&!repair551&&latencyAuto()&&end-later>=1800&&
       (changed||latencyDue(rows))&&
       !recent(get('manual451.latency551'),changed?60000:300000)&&memo('manual451.latency551',later)){
      const stop=Math.min(end,later+2150)
      latency551=within(lightLatency(stop,valid).catch(()=>'失败'),stop).then(v=>{
        ledger.benchmark=v||'超时'
        if(v==='完成'&&owned551())memo('bench5216',Date.now())
        return v
      })
    }
  }
  const launch551=(st:any,rows:any[],stamp:number)=>{
    if(!manual&&(!prior||prior.st?.startedAt===st.startedAt)&&get('access521')?.disabled!==true)
     start551(st,rows,stamp,repair551||end-Date.now()<3300)
  }
  const owns=()=>owned551()&&!priority527()&&scope===flowScope()&&!hidden521(now)
  const trace:import('./client').Read819={guard:()=>owned551()&&!priority527()}
  // A due board can reuse a newer complete cutoff. Never postpone a
  // primary refresh to re-query a board already at that exact cutoff.
  const rankOnly=external&&needBoard&&prev?.stats&&prev.mm&&work&&
    recent(prev.started,fresh542-15000)&&recent(prev.when,fresh542-15000)&&
    (!board||board.at<prev.started)&&!get('access521')?.disabled&&!get('part520.stats')?.disabled
  const reusable=!manual&&prev&&(recent(prev.when,15000)||rankOnly)
  if(external){phases.main='基础读取中';batchV53(token,now,origin,phasePatch())}
  const b=reusable?{...prev,complete:true,reused:true,fresh:true,issue:''}:await sharedBase562('维护',baseEnd,prev?.when||0,undefined,manual||external?undefined:launch551,undefined,external?trace:undefined)
  if(external){
    const {guard,tunnel820,scope820,ne820,restored820,...timing}=trace
    Object.assign(phases,timing,{window820:b.sample816?.budget,base:Date.now()-now,main:b.reused?(b.complete?'快照复用':'共享未完成'):b.sample816?.outcome||'未齐',
      scan:b.reused?undefined:b.sample816?.ms,streak:b.sample816?.streak,chain:b.reused?'':b.sample816?.chain})
  }
  const auxiliary=async(st:any,rows:any[],at:number,partial:boolean)=>{
    const begin=Date.now()
    try{start551(st,rows,at,partial);await within(Promise.all([network551,latency551]),Math.min(end,begin+3400))}
    catch{phases.extras='检测异常'}
    closed819=true
    phases.extraMs=Date.now()-begin
    if(begin+phases.extraMs>=Math.min(end,begin+3400))phases.extras='检测截止'
  }
  const recoveredStats=!!(!b.complete&&b.writtenV53&&b.times?.stats>=now&&
    b.stats?.at510===b.times.stats&&b.times.stats<b.started)
  ledger.stats=b.complete?'完整':recoveredStats?'已补齐，分项同步':b.issue==='请求统计读取超时'?'超时':'分项不全'
  if(get('tick518')?.token!==token){batchV53(token,now,origin,{event:'已被另一轮维护接替'});return false}
  // A timed-out counter must not cancel fresh state, IP and platform work.
  // Publish only the verified parts. No re-dating of cached totals or ranking.
  // The maintenance lease is acquired before Keychain and route lookups.
  // Bind the generation to the actual read, even when those steps take several ms.
  const sampled=b.started
  const persisted=!!sampled&&(b.complete?get('basic451')?.started===sampled:get('partial520')?.at===sampled)
  batchV53(token,now,origin,{...phasePatch(),collected:Date.now(),sample:sampled,written:(b as any).writtenV53||0,result:b.issue==='快照写入失败'?'写入失败':
    b.complete?(b.reused?'复用完整':b.stats?.split553?'分来源合并':'完整'):(recoveredStats?'统计已补齐，分项同步':b.issue==='请求统计读取超时'?'统计超时':'分项不全'),
    ...(persisted?{saved:Date.now(),readBackFull:b.complete?b.when:0,readBackPart:b.complete?0:sampled}:{})})
  const partial=!b.complete&&b.issue==='请求统计读取超时'&&b.st?.startedAt&&
    sampled>=now&&sampled<=Date.now()&&sampled<baseEnd&&
    b.times?.st===sampled&&b.times?.rows===sampled&&b.times?.mm===sampled&&
    !hidden521(sampled)&&!beforeReset(sampled)&&get('partial520')?.at===sampled
  if(!maintenanceOn()||!partial&&(!b.complete||b.issue)){note(b.issue||'基础不全或维护已关闭');return false}
  // Keep the dispatch reason local to this maintenance run. A zero-sized
  // batch is not a set of failed probes. Do not read another widget's queue.
  if(partial){
    if(!external)start551(b.st,b.rows,sampled,true)
    // A local abort has no server completion acknowledgement. Wait for
    // another wake before issuing a new heavy query against that database.
    const last=trace.path820?.[trace.path820.length-1]
    const uncertain=external&&last&&['等待响应超时','正文超时','预算耗尽','执行中'].includes(last.outcome)
    const groupOnly=!uncertain&&!scope&&end-Date.now()>=950&&flowScope()===scope&&(!board||!recent(board.at,300000))
    const begin=Date.now()
    const boardJob=groupOnly&&(!external||owns())?subtotal570(sampled,Math.min(end-80,begin+(external?5000:2350)),()=>owned551()&&!priority527(),external).catch(()=>undefined):undefined
    const [partialRank]=await Promise.all([boardJob,network551,latency551])
    if(external){
      phases.rank=uncertain?'本地超时，保留缓存':partialRank?.at===sampled?'独立小计':boardJob?'小计未齐':'主统计未齐，保留缓存'
      phases.rankMs=Date.now()-begin
      // Do not starve both lanes for the duration of a stats outage.
      // Only use the existing post-rank slot after acknowledged timeouts.
      // No extra benchmark, wake or retry on an in-flight transport.
      const sustained=(b.sample816?.streak||0)>=3
      catchup839=sustained&&!uncertain&&!!last&&['查询超时','RPC超时','工具超时'].includes(last.outcome)&&
        end-Date.now()>=2100&&owns()&&get('partial520')?.at===sampled&&
        !(get('basic451')?.started>=sampled)&&!(get('manual451.primary818')?.until>Date.now())
      if(!b.reused&&(!sustained||catchup839)){
        await auxiliary(b.st,b.rows,sampled,true)
        if(catchup839&&phases.extras==='检查到期项')phases.extras=idle559||'分项补测 '+batch.length
      }else phases.extras='连续失败让路'
    }
    if(partialRank?.at===sampled){ledger.board=sampled;ledger.provisional=sampled}
    store551(b,!recoveredStats)
    if(!maintenanceOn()||get('tick518')?.token!==token||collectionEpoch!==epoch525()||beforeReset(sampled)||hidden521(sampled)||!recent(sampled,300000))return false
    const done=batch.filter(i=>{const v=get('site'+i);return v?.collector==='维护'&&v.collectedVersion===radarVersion&&v.when>=now})
    // A peer can replace every part while platform probes are still in flight.
    // The old parts no longer join, but a verified newer base is publishable.
    const restored=previousBase()
    const pending={partAt:sampled,tunnel:b.st.startedAt,scope:scopeKey(b.st),epoch:collectionEpoch}
    if(recent(restored?.started,300000)&&recent(restored?.when,300000)&&
       recoveredPart560(pending,restored)&&get('tick518')?.token===token){
      note('统计超时，同隧道已恢复完整快照 · 复用共享数据 · '+(batch.length?'平台写入 '+done.length+'/'+batch.length:skipped559()),'完成')
      return armDelivery562(token,origin,restored,collectionEpoch)
    }
    const valid=peer521(null)
    if(!valid||valid.started!==sampled||valid.st?.startedAt!==b.st.startedAt){note('分项已变化，等待重读');return false}
    if(!memo('manual451.part553',{at:sampled,tickAt:now,token,epoch:epoch525(),tunnel:b.st.startedAt})){note('分项登记失败');return false}
    const ai=batch.filter(i=>i>=6).length
    const progress=batch.length?'平台写入 '+done.length+'/'+batch.length+(ai?' · AI 写入 '+done.filter(i=>i>=6).length+'/'+ai:' · AI 未派发'):skipped559()
    note((recoveredStats?'统计已补齐':'统计超时')+'，分项同步 · '+(ledger.provisional?'排行独立采样，待核对':savedBoard(scope,true)?.independent570?'复用分组小计，待核对':'排行未更新')+' · '+progress,'分项')
    return armDelivery562(token,origin,b,collectionEpoch)
  }
  if(!b.reused&&b.st?.startedAt)memo('sample527',{at:b.when,tunnel:b.st.startedAt})
  note('基础完成，复核分项','执行中')
  if(!external)start551(b.st,b.rows,sampled)
  else ledger.changed=!!(prior&&(prior.st?.startedAt!==b.st.startedAt||scopeKey(b.st)!==scopeKey(prior.st)||selection(b.rows)!==selection(prior.rows)))
  const runBoard=manual||needBoard||ledger.changed||repair551||board?.kind525!==b.stats.kind525||board?.id!==b.stats.neId
  if(runBoard)ledger.board=Date.now()
  const rankEnd=Math.min(end,Date.now()+(external?5200:2350))
  const allowed=!external||owns()&&rankEnd-Date.now()>420
  const flow=runBoard&&allowed?within(widgetBoard526(b.stats,rankEnd,scope,'维护',false,undefined,external?owns:undefined),external?rankEnd:end):Promise.resolve(board)
  const [traffic]=await Promise.all([flow,network551,latency551])
  ledger.boardOK=!!(traffic&&traffic.at===b.stats.at510&&!traffic.partial&&!traffic.retryMissing)
  if(external){
    phases.rankMs=ledger.board?Date.now()-ledger.board:0
    phases.rank=!runBoard?'复用':!allowed?'让路':ledger.boardOK?'完整':traffic?.at===b.stats.at510?'待核对':'未更新'
    await auxiliary(b.st,b.rows,sampled,false)
  }
  store551(b,false)
  const written=batch.filter(i=>{const v=get('site'+i);return v?.collector==='维护'&&v.collectedVersion===radarVersion&&v.when>=now})
  const count=written.length
  const ai=batch.filter(i=>i>=6).length
  const aiDone=written.filter(i=>i>=6).length
  let msg=(traffic?.at===b.stats.at510?(traffic?.partial||traffic?.retryMissing?'流量部分完成':'流量已复核'):manual||needBoard?'流量待复核':'流量复用')+' · '+(batch.length?'平台写入 '+count+'/'+batch.length:skipped559())
  if(b.stats.split553)msg+=' · 统计分来源合并'
  if(ai)msg+=' · AI 写入 '+aiDone+'/'+ai
  else if(batch.length)msg+=' · AI 未派发'
  if(latency551)msg+=' · 延迟 '+(await latency551||'延后')
  const ipLog=get('write5300.ip')
  if(ipLog?.origin==='维护'&&ipLog.at>=now)msg+=' · '+ipLog.name+' '+ipLog.state
  else if(ipPlan?.pause&&!ledger.changed)msg+=' · IP 超时退避'
  else if(ipPlan?.ready)msg+=' · IP 未确认写入'
  if(get('tick518')?.token!==token)return false
  note(msg,'完成')
  return armDelivery562(token,origin,b,collectionEpoch)
 }catch{
   note('维护异常，保留已有结果')
   const saved=previousBase()
   return !!(saved?.started>=now&&saved.owner==='维护'&&armDelivery562(token,origin,saved,initialEpoch))
 }
}
