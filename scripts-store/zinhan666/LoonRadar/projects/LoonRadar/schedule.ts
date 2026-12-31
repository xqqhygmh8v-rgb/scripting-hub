// 下次目标、逾期检测与尺寸协同
import { fits546 } from './delivery'
import { deliveryKey546, ownDiagV53, priorRuns531 } from './journal'
import type { Run } from './lifecycle'
import { newerResult } from './platforms'
import { radarVersion, beforeReset, epoch525, get, helpers526, hidden521, hour, maintenanceOn, memo, priority527, recent, scopeKey, sizes501, versioned, watched527 } from './storage'
import { previousBase, savedBoard } from './traffic'

export function schedule(run:Run){
  const d=ownDiagV53.get(run)||get('diag452'+run.size),priorTarget=versioned('next454'+run.size)
  const context=priorRuns531.get(run)
  const discarded=context?.discarded801
  const last=priorTarget?.version===run.version&&(!discarded||priorTarget.at!==discarded)&&
    (priorTarget.slot||'默认')===(run.slot||'默认')?
    priorTarget:context?.plan||null
  const now=Date.now()
  const auth=/授权|配置|先运行设置/.test(d?.mcp||'')
  const failed=!auth&&(d?.mcp!=='正常'||d?.stage==='执行异常'||d?.fallback&&['大','竖屏'].includes(run.size)||d?.cache==='写入失败')
  // A new display-only wake can arrive milliseconds before the old target.
  // Coalesce that tail once into the normal five-minute check. Keep useful
  // absolute targets (including true module checks) through subsequent echoes.
  const background=!run.tapAt&&d?.tag===run.tag&&sizes501.includes(run.size)
  const complete=background&&!auth&&!failed&&d.basic>0
  const imminent=(at:number)=>at>now&&at<now+60000
  const inherit=(at:number)=>complete&&imminent(at)?now+300000:at
  const previous=inherit(last?.date)
  // Direct reads also copy run.targetAt to retryAt. An old date in that
  // field must not undo the same guard via the module or retry branch.
  const retryAt=d?.skipFill?inherit(d.retryAt):d?.retryAt
  // A verified partial handoff is a cache read, not another failed network attempt.
  if(!auth&&d?.tag===run.tag&&(d.echo750||d.part553&&d.part553===run.handoff546?.partAt)&&
     d.stage!=='执行异常'&&d.cache!=='写入失败'&&d.mcp==='部分成功'&&!d.fallback){
    if(d.echo750&&context?.timeoutEcho792){
      const plan=context.plan
      return {date:Math.max(now+60000,plan.date),rounds:plan.rounds||0,delays:plan.delays||0,
        failures:plan.failures,why:'统计超时复查',preserved:true}
    }
    const date=Math.min(now+300000,previous>now?Math.max(background?now+60000:now,previous):Infinity)
    return {date,delays:0,rounds:0,failures:0,why:'分项复查'}
  }
  // Respect the returned slot's absolute deadline even across another
  // slot's wake, a maintenance echo or a second wake close to expiry.
  const prior=context?.previous
  // A bridge checkpoint may preserve this slot's sampling deadline only.
  // It is deliberately not counted as a receipt or a desktop update.
  const checkpoint813=prior?.terminal810&&run.size==='竖屏'&&run.source==='常规'&&
    !run.id&&!run.trial&&!run.handoff546&&context?.plan?.date>=now+60000&&context.plan.date<=now+300000
  const attempted813=prior?.returnedAt||(checkpoint813&&prior.bridgeAt)
  const same=!!(d?.basic&&d.skipFill&&prior?.card&&prior.basic===d.basic&&
    attempted813>=prior.at&&attempted813<=run.begin)
  if(!auth&&!failed&&!run.tapAt&&d?.tag===run.tag&&(d.repeat600||same)){
    const at=inherit(context?.plan?.date)
    const keep=Math.min(previous>now?previous:Infinity,at>now?at:Infinity)
    // A timeline due during local assembly still needs a sampling wake.
    if(run.targetAt>run.begin&&run.targetAt<=now&&keep>now+60000)
      return {date:now+60000,delays:last?.delays||0,rounds:last?.rounds||0,failures:0,why:'检测复查',preserved:true}
    if(keep<=now+1800000){
      const retry=retryAt>now&&retryAt<keep
      return {date:retry?retryAt:keep,delays:last?.delays||0,rounds:last?.rounds||0,failures:0,
        why:retry?'检测复查':last?.why||'同代保留目标',preserved:true}
    }
  }
  const count=failed?Math.min(5,1+(recent(last?.at,hour)?Number(last?.failures||0):0)):0
  // One bounded recovery target after a real loss of all inputs.
  // Duplicate requests for an identical failure do not move the deadline.
  if(failed&&background&&d.outage812&&!run.id&&!d.fallback&&
     last?.why==='基础缺失复查'&&last.date>now+60000&&last.date<=now+120000)
    return {date:Math.max(now+60000,last.date),delays:0,rounds:0,failures:1,why:last.why,preserved:true}
  if(failed&&background&&d.outage812&&!run.id&&!d.fallback&&count===1){
    const date=Math.min(now+120000,previous>now?Math.max(now+60000,previous):Infinity)
    return {date,delays:0,rounds:0,failures:count,why:'基础缺失复查'}
  }
  // A healthy tunnel with a slow statistics scan should not back off
  // every module for 30 minutes. Keep the original target if still useful.
  if(failed&&d?.tag===run.tag&&d.statsOnly650&&d.mcp==='部分成功'&&!d.fallback&&
     d.stage!=='执行异常'&&d.cache!=='写入失败'&&!run.tapAt&&!run.handoff546){
    const target=now+(count<=2?5:count===3?10:15)*60000
    const date=previous>now?Math.min(target,Math.max(now+60000,previous)):target
    return {date,delays:0,rounds:last?.rounds||0,failures:count,why:'统计超时复查'}
  }
  const slow=/延后|失败|超时|预算|中断/.test(d?.note||'')||run.source==='版本升级'||run.source==='快照逾期'||run.source==='保存授权'
  const delays=slow&&!failed&&!auth?Math.min(4,1+(recent(last?.at,hour)?Number(last?.delays||0):0)):0
  const minutes=run.size==='竖屏'&&!get('post452竖屏')?.card&&!auth?5:auth?30:failed?[5,5,5,10,15,30][count]:d?.changed?5:slow?[5,5,10,15,30][delays]:15
  const behind=Number(d?.untested||0)
  const prevRounds=recent(last?.at,hour)?Number(last?.rounds)||0:0
  const eligible=behind>0&&!failed&&!auth
  const attempted=!d?.budgetSkip&&!!(d?.mediaBatch||d?.aiBatch)
  const rounds=d?.changed||d?.progress||!behind&&!d?.unresolved&&!d?.skipFill?0:
    attempted?Math.min(4,prevRounds+1):prevRounds
  const wait=rounds>=3?15:rounds>=2?10:5
  const fill=eligible||!!d?.unresolved&&!failed&&!auth
  const delay=d?.budgetSkip&&!auth&&!failed?5:fill?(eligible?wait:Math.min(15,Math.max(5,slow?minutes:10))):minutes
  let date=now+delay*60000
  if(!failed&&!auth&&d?.unresolved&&['大','竖屏'].includes(run.size)&&slow&&delays<3)date=Math.min(date,now+300000)
  if(run.tapAt&&run.size==='竖屏'&&!auth&&run.source==='基础按钮'&&!recent(savedBoard()?.at,600000))date=Math.min(date,now+120000)
  // Keep a 10-minute floor on 15-minute cadence to respect WidgetKit budget, and never cancel >15-minute backoff.
  if(!failed&&!auth&&delay<=15&&d?.basic>0&&d.basic<=now)date=Math.min(date,Math.max(now+600000,d.basic+900000))
  if(run.cold&&failed&&!auth&&!d?.basic)date=Math.min(date,now+60000)
  if((run.id||d?.skipFill&&(run.cold||run.interrupted))&&!failed&&!auth&&previous>0&&Number.isFinite(previous)&&previous<=now+900000&&!(d?.basic>0&&recent(d.basic,300000)))
    date=Math.min(date,previous>now?previous:now+60000)
  const rank=run.tapAt&&run.size==='竖屏'&&['节点流量','切换统计范围'].includes(run.source)?savedBoard():undefined
  if(!auth&&rank&&(rank.partial||rank.retryMissing))date=Math.min(date,now+120000)
  if(run.tapAt&&run.source!=='下载轻测'&&!d?.ipRead560&&!auth&&(failed||!d?.basic||d.basic<run.tapAt||run.size==='竖屏'&&run.source!=='基础按钮'&&!(((rank||savedBoard())?.at??0)>=run.tapAt)))date=Math.min(date,now+60000)
  // Do not drop a still-future module deadline just because base stats are new.
  if(!auth&&!failed&&previous>now&&previous<date&&d?.skipFill&&
     ['检测复查','待测补齐','预算补测','线路复核','补测退避'].includes(last?.why))
    return {date:Math.min(previous,Math.max(now+60000,retryAt>0?retryAt:Infinity)),delays,rounds,failures:count,why:'检测复查',preserved:true}
  const retry=!auth&&!failed&&retryAt>0&&retryAt<date
  if(retry)date=Math.min(date,Math.max(now+60000,retryAt))
  // Keep normal updates at least ten minutes apart.
  const regular=!auth&&!failed&&!retry&&!fill&&!d?.changed&&!slow&&!d?.budgetSkip&&d?.basic>0&&
    d.basic<=now&&now-d.basic<900000&&delay===15&&date>=d.basic+900000&&
    (!run.id||!previous||previous>=d.basic+900000||recent(d.basic,300000))
  if(regular&&run.begin&&sizes501.includes(run.size)){
    const order=['竖屏','大','中','小'].indexOf(run.size)
    const phase=order*225000
    const slot=Math.floor((date-phase)/900000)*900000+phase
    // A missed phase must never extend the data deadline. Stagger backwards
    // within the available window. An existing same-slot plan can be earlier.
    date=slot>=now+600000?slot:Math.max(now+600000,date-order*60000)
    if(!run.tapAt&&last?.why==='错峰刷新'&&previous>now)date=Math.min(date,previous)
    return {date,delays,rounds,failures:count,why:'错峰刷新'}
  }
  if(!failed&&!auth&&!slow&&!run.tapAt&&last?.why==='错峰刷新'&&previous>now&&previous<=date)
    return {date:previous,delays,rounds,failures:count,why:'错峰刷新',preserved:true}
  const ceiling710=retry&&!slow&&!run.tapAt&&last?.why==='错峰刷新'&&previous>date?previous:undefined
  return {date,delays,rounds,failures:count,ceiling710,why:retry?'检测复查':d?.budgetSkip&&!failed&&!auth?'预算补测':fill?(eligible?(rounds>=2?'补测退避':'待测补齐'):'线路复核'):auth?'等待授权':failed?'基础异常退避':d?.changed?'策略变化':slow?'诊断恢复':run.id?'快速刷新':'常规'}
}

export function nextRefresh(run:Run,confirmed813=0,reuse813=false){
 const plan=schedule(run),context=priorRuns531.get(run)
 // Compare the duration before applying the family offset. Once a
 // deadline has an owner, a later echo must not add this phase again.
 const rawDate814=plan.date
 // Phase only shared, non-urgent retry deadlines. Keep the earliest data check.
 if(!run.tapAt&&!run.handoff546&&!plan.preserved&&!ownDiagV53.get(run)?.repeat600&&plan.why==='检测复查'&&plan.date>=Date.now()+60000&&
    ownDiagV53.get(run)?.retryAt===plan.date&&sizes501.includes(run.size)){
   // Give named portrait slots a chance to reuse the default slot's result.
   const offset=run.size==='竖屏'&&run.slot&&run.slot!=='默认'?6000:(3-sizes501.indexOf(run.size))*12000
   const ceiling=plan.ceiling710||Infinity
   plan.date=Math.min(plan.date+offset,ceiling)
 }
 // Do not slide an existing five-minute check on a same-sample burst.
 // Preserve a more urgent check, the normal five-minute window and all
 // longer backoffs. Keep the reason and counters of the selected plan.
 if(confirmed813>0&&!plan.preserved&&plan.date>confirmed813&&
    (plan.why==='待测补齐'||plan.why==='预算补测'||plan.why==='检测复查')){
   const now=Date.now()
   // A later repeat can keep a known, still-pending five-minute check.
   // Do not advance work after a failed request, a backoff or a new input.
   const last=context?.plan
   const held=reuse813&&last?.date===confirmed813&&!last.failures&&
     (last.why==='待测补齐'||last.why==='预算补测'||last.why==='检测复查')&&
     last.at<=run.begin&&confirmed813>last.at&&confirmed813-last.at<=301000
   if(confirmed813>=now+60000&&(held?rawDate814:plan.date)<=now+301000&&
      (held||plan.date>=now+299000&&plan.date-confirmed813<=30000)){
     // Diagnostic only. This records the difference between two proposed
     // deadlines and says nothing about when the OS will draw the widget.
     if(held)Object.assign(plan,{held814:plan.date-confirmed813})
     plan.date=confirmed813
     plan.preserved=true
   }
 }
 // Only the synchronous present path can consume this decision, once.
 if(context&&ownDiagV53.get(run)?.stage==='调用界面提交')context.presentPlan=plan
 return plan.date
}

// A foreground recovery can replace the very record the user came to inspect.
// The size-wide plan and receipt are separate writes. An interrupted write
// can leave a different slot's plan even when the last receipt is missing.
export function samePlan803(plan:any,slot?:string){
 return !!plan&&(plan.slot||'默认')===(slot||'默认')
}

export function overdue535(size:string,p:any,now=Date.now(),plan?:any){
 if(!p?.card||p.version!==radarVersion||!p.basic||p.basic>now-300000)return false
 if(plan===undefined)plan=versioned('next454'+size)
 if(!samePlan803(plan,p.slot)||!Number.isFinite(plan?.at)||!Number.isFinite(plan?.date)||plan.date<=0||plan.date<p.basic||plan.at<p.begin)return false
 return plan.date<=now
}

export function hold536(size:string,p:any,now:number,n=versioned('next454'+size)){
 return p?.version===radarVersion&&samePlan803(n,p.slot)&&n?.at>=p.begin&&n.date>now&&n.date<=now+1800000&&
   (n.why==='等待授权'||n.why==='基础异常退避'||n.failures>0)
}

export function inactive528(k:string,p=get('post452'+k),d=get('diag452'+k)){
 return (k==='小'||k==='中')&&!!p?.version&&p.version!==radarVersion&&!recent(Math.max(d?.begin||0,p.at||0),3600000)
}

// A quiet compact family could have been removed. Give it one opportunity
// per installed version in the foreground only. Never turn the old receipt
// into a live background peer or a fresh sample.
export const upgradeKey792=(size:string)=>'manual451.compactUpgrade.'+size
export function quietUpgrade792(k:string,p:any,d:any){
  if(!p?.card||p.fallback||!recent(p.at,24*hour)||!inactive528(k,p,d)||
     !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(p.version)||beforeReset(p.at)||hidden521(p.at)||
     versioned(upgradeKey792(k)))return false
  const order=(v:string)=>v.split('.').reduce((n,s)=>n*1000+Number(s),0)
  return order(p.version)<order(radarVersion)
}

// Old installs stored only a timestamp. Keep a short overlap guard for
// those writes and rejected reloads, not an entire five-minute cooldown.
export function upgradeHeld801(){
  const p=get('upgrade5300')
  return recent(p?.when,p?.version===radarVersion&&!p.rejected?300000:15000)
}

export function canRequestUpgrade792(k:string,p:any,d:any){
  return quietUpgrade792(k,p,d)&&!priority527()&&
      !recent(versioned('quick451')?.when,15000)&&!recent(versioned('manual451.reload534')?.when,15000)&&
      !recent(versioned(deliveryKey546)?.at,15000)&&!recent(versioned('manual451.sync535')?.when,15000)
}

export function peerWait536(size:string,state=get('peer5300'+size),post=get('post452'+size),diag=get('diag452'+size)){
 if(!(state?.attempts>=2))return 0
 const last=Math.max(post?.begin||0,diag?.begin||0),submitted=post?.version
 const stale=post?.basic&&Date.now()-post.basic>=1200000
 const urgent=stale&&submitted===radarVersion&&watched527(size)&&state?.waiting===true
 const delay=urgent||submitted&&submitted!==radarVersion?(state?.attempts===2?10:state?.attempts===3?15:30)*60000:state?.attempts===2?900000:state?.attempts===3?1800000:hour
 return last<=state.observed&&recent(state.at,delay)?Math.max(0,state.at+delay-Date.now()):0
}

export function peerPaused(size:string,post?:any,diag?:any){return peerWait536(size,get('peer5300'+size),post,diag)>0
}

function peerNote538(run:Run,note:string){
 const key='manual451.peer538.'+run.size
 if(!(get(key)?.begin>run.begin))memo(key,{begin:run.begin,at:Date.now(),note})
 return false
}

export function requestPeers(run:Run){
 const skip=(note:string)=>peerNote538(run,note)
 const reasons:string[]=[]
 const reject=(k:string,note:string)=>{reasons.push(k+' '+note);return false}
 // A late sibling may see that one large family never even started. One
 // bounded repair per complete maintenance generation, only after present returns.
 const dispatch=run.handoff546
 if(dispatch&&(run.source!=='维护同步'||run.tapAt||dispatch.partAt||!dispatch.basic||
   !maintenanceOn()||dispatch.epoch!==epoch525()||hidden521(dispatch.basic)||beforeReset(dispatch.basic)||
   !recent(dispatch.started||dispatch.basic,300000)||recent(dispatch.at,90000)||!recent(dispatch.at,300000)||
   versioned(deliveryKey546)?.id!==dispatch.id||get('manual451.help555')?.id===dispatch.id))
   return skip('本轮维护已请求全部尺寸')
 if(run.source==='尺寸协同'||run.source==='疑似点击联动')return skip('联动防循环')

 // Explicit recovery already requested a reload of all sizes.
 if(recent(get('portrait528.ask')?.at,15000))return skip('已申请全尺寸恢复')
 const now=Date.now(),p=versioned('post452'+run.size),sync=get('sync5300')
 if(!sizes501.includes(run.size)||!p?.card||p.tag!==run.tag||!recent(p.basic,900000)||p.fallback)return skip('本轮快照无效或已被替换')
 if(dispatch&&(!p.returnedAt||!p.peerValid||p.basic<dispatch.basic||!fits546(dispatch,previousBase())||get('partial520')?.at>p.basic))return skip('本轮维护未确认提交')
 if(recent(sync?.at,60000))return skip('全局一分钟去重')
 // reloadAll also targets this very widget. Do not issue a second global
 // request from a catch-up presentation or from its immediate sibling wake.
 if(priorRuns531.get(run)?.replay)return skip('手动重提已申请全局重载')
 if(!dispatch&&(p.catchup555||recent(p.protected531,12000)||run.staleTap||['短时再启动','手动重提','重提联动'].includes(run.source)))return skip('优先显示本次画面，不追加全局重载')
 const detailed=['大','竖屏']
 const due=sizes501.filter(k=>{
   if(k===run.size)return false
   const a=get('post452'+k),d=get('diag452'+k)
   if(inactive528(k,a,d)||!watched527(k))return reject(k,'未参与')
   const q=get('peer5300'+k),wait=peerWait536(k,q,a,d)
   if(wait)return reject(k,'退避 '+Math.ceil(wait/60000)+'分')
   // A partial frame can recover after its hold expires.
   const partial559=dispatch&&!a?.basic&&a?.version===run.version&&a?.returnedAt&&!a.fallback&&
     (a.part558>0||d?.tag===a.tag&&d?.mcp==='部分成功')
   if(dispatch&&(!detailed.includes(k)||!a?.card||(!partial559&&(!a.basic||recent(a.basic,1200000)))||
      !recent(a.at,86400000)||Math.max(d?.begin||0,a.begin||0,a.at||0)>=dispatch.at||
      a.basic>=dispatch.basic))return reject(k,'本轮已启动或无需协助')
   const oldVersion=!!a?.version&&a.version!==run.version
   const hasAnswer=q?.waiting===false&&!q?.failed&&q?.answered>=q?.at&&detailed.includes(k)&&newerResult(p,a)
   const cooldown=q?.failed?60000:oldVersion?300000:hasAnswer?300000:600000
   const plan=versioned('next454'+k)
   if(hold536(k,a,now,plan))return reject(k,'等待授权或异常退避')
   if(recent(q?.at,cooldown))return reject(k,'申请冷却')
   if(!recent(a?.at,86400000)&&!recent(d?.begin,86400000))return reject(k,'近24小时无启动')
   const active=d?.stage!=='已提交'&&d?.begin>=Number(a?.begin||0)
   if(active&&d?.version===run.version&&recent(d.begin,15000))return reject(k,'执行中')
   const freshResults=detailed.includes(k)&&(detailed.includes(run.size)||helpers526())&&newerResult(p,a)
   const board=k==='竖屏'&&helpers526()?savedBoard():undefined
   const newerBoard=!!board&&recent(board.at,120000)&&board.at>Number(a?.boardAt||0)&&board.at<=p.basic
   const overdue=!!a?.card&&(overdue535(k,a,now,plan)||!recent(a.basic,1200000))&&recent(p.basic,900000)&&p.basic>Number(a.basic||0)
   return overdue||newerBoard||freshResults||oldVersion&&recent(p.basic,900000)||recent(p.basic,60000)&&(active||a?.version!==run.version||!a?.card||!recent(a.basic,1200000)||!recent(a.at,1200000))||reject(k,'未到期或无更新')
 })
 if(!due.length)return skip(reasons.join(' · ')||'无待恢复尺寸')
 if(!dispatch&&detailed.some(k=>{
   if(k===run.size)return false
   const a=versioned('post452'+k)
   return !!(a?.card&&!a.fallback&&a.basic>=p.basic&&recent(a.protected531,12000))
 }))return skip('刚提交追赶快照，暂不追加全局重载')
 if(run.id&&!dispatch&&!due.some(k=>{const a=get('post452'+k);return a?.basic&&now-a.basic>=1200000&&p.basic>a.basic}))return skip('快速操作，无超过20分钟的旧快照')
 due.sort((x,y)=>Number(get('post452'+x)?.basic||0)-Number(get('post452'+y)?.basic||0))
 if(!memo('sync5300',{at:now,tag:run.tag,state:'已申请',sizes:due.join('、')})||get('sync5300')?.tag!==run.tag)return skip('其他尺寸已接管')
 if(dispatch&&(versioned(deliveryKey546)?.id!==dispatch.id||get('manual451.help555')?.id===dispatch.id||
   !memo('manual451.help555',{id:dispatch.id,tag:run.tag,at:now,sizes:due.join('、')})||
   get('manual451.help555')?.tag!==run.tag||get('sync5300')?.tag!==run.tag))return skip('本轮已协助或记录已变')
 peerNote538(run,(dispatch?'维护后补申请 ':'申请 ')+due.join('、')+' '+reasons.join(' · '))
 // The receiving family may use the sample already returned by the sender.
 // Keep a reference only. The receiving process rechecks the live cache.
 const ref559=p.peerValid&&p.returnedAt?previousBase():null
 const match559=ref559?.when===p.basic&&ref559?.stats&&ref559.st&&ref559.stats.epoch525===epoch525()
 memo('manual451.sync535',{id:run.tag,when:now,version:run.version,
   basic:match559?p.basic:0,epoch:epoch525(),...(match559?{tunnel:ref559.st.startedAt,
     ne:ref559.stats.neId,kind:ref559.stats.kind525,scope:scopeKey(ref559.st)}:{})})
 for(const k of due){
   const key='peer5300'+k,q=get(key)
   const target=get('post452'+k)
   const observed=Math.max(target?.begin||0,get('diag452'+k)?.begin||0)
   const baseline=target?.version===run.version&&target.card&&!target.fallback?target:null
   memo(key,{...q,tag:run.tag,at:now,observed,baseline:baseline?{basic:baseline.basic,boardAt:baseline.boardAt,coverage:baseline.coverage,coverageAt:baseline.coverageAt}:null,waiting:true,failed:false,requests:(q?.requests||0)+1,
     attempts:observed===q?.observed?Number(q.attempts||0)+1:1})
 }
 return true
}

export function peerResult(run:Run,ok:boolean){
 const s=get('sync5300')
 if(s?.tag!==run.tag||s.state!=='已申请')return
 if(!ok&&get('manual451.sync535')?.id===run.tag)memo('manual451.sync535',null)
 for(const size of s.sizes.split('、')){
   const key='peer5300'+size,q=get(key)
   if(q?.tag===run.tag)memo(key,{...q,...(!ok&&q.waiting?{waiting:false,attempts:Math.max(0,q.attempts-1)}:{}),failed:!ok,returns:(q.returns||0)+Number(ok)})
 }
 memo('sync5300',{...s,state:ok?'请求返回':'请求失败'})
}
