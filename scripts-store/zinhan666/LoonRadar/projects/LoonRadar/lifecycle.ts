// 组件启动、原生操作和提交回执
import { speedStamp491 } from './client'
import { deliveryFor546, fits546, pendingDelivery562, recordDelivery546, recoveredPart560, reusable531, tapKey533 } from './delivery'
import { cached535, finishRegular562, flightV53, journalV53, ownDiagV53, pendingWake, priorRuns531, recordRegular, regularHistory, rowV53, stepV53, targetV53, updateWake } from './journal'
import { newerResult } from './platforms'
import { schedule } from './schedule'
import { fastNext } from './snapshots'
import { radarVersion, beforeReset, epoch525, get, hidden521, memo, recent, scopeKey, sizes501, slot527, stamp451, trial540, versioned } from './storage'
import { changedStatus535, flowScope, previousBase } from './traffic'

function family535(f:string){
 return f==='systemSmall'?'小':f==='systemMedium'?'中':f==='systemLarge'?'大':f==='systemExtraLargePortrait'?'竖屏':''
}

export function queue532(family:string,source:string,tag:string,display?:{slot?:string,scope?:number,stamp?:number,frame?:number,ipStart560?:number}){
 const size=family535(family)
 if(!size)return false
 const slot=slot527(String(display?.slot||'').trim().toLowerCase())
 const key='tap532.'+tapKey533(size,slot)
 // One IP result must not displace a pending base or download operation.
 if(source==='IP 检测'){
   const other=queued532(tapKey533(size,slot))
   if(other&&other.source!==source)return true
 }
 // Use the slot journal for both the header and the independently timed ranking.
 const board=source==='节点流量'
 const cards=size==='大'||size==='竖屏'?journalV53(size+'.'+slot).filter(x=>
   x.post&&x.card&&!x.failed&&!x.fallback&&(board?!x.chart?.error&&x.board&&x.chart?.scope===display?.scope:x.basic)):[]
 const last=cards[0]
 const stamp=Number(display?.stamp)||0,frame=Number(display?.frame)||0
 const newer=board?(display?.scope===flowScope()?last?.board:0):last?.basic
 const stale=!!(source!=='切换统计范围'&&Number.isSafeInteger(frame)&&Number.isSafeInteger(stamp)&&frame>0&&stamp>0&&last?.at>frame&&newer>stamp&&(last.end||last.post)<=Date.now()-3000)
 const visible=frame>0&&stamp>0&&newer&&source!=='切换统计范围'?cards.find(x=>x.at===frame&&(board?x.board:x.basic)===stamp):null
 const newerFrame=visible&&cards.find(x=>x.at>frame&&x.bridge&&x.end>=x.bridge&&x.end<=Date.now()-3000)
 const priorFrame=stale||newerFrame?{from:stamp,to:newer,board,older:visible&&newerFrame?frame:undefined,returned:newerFrame?.end}:undefined
 const q={version:radarVersion,source,when:Date.now(),id:tag,slot,stamp,frame,stale,latest:newer,priorFrame,...(display?.ipStart560?{ipStart560:display.ipStart560}:{})}
 return memo(key,q)&&get(key)?.id===tag
}

// Keep speed and basic/board receipts separate. A failed attempt never re-dates a good measurement.
function lightKey549(family:string,slot?:string){
 const size=family535(family)
 return size&&size!=='小'?tapKey533(size,slot||'默认'):''
}

export function finishLight549(display:{family:string,slot?:string,stamp?:number,frame?:number},id:string,started:number,msg:string){
 const key=lightKey549(display.family,display.slot)
 if(!key)return false
 const ref=speedStamp491()
 const ok=msg.startsWith('轻测均速 ')&&ref?.ok&&!ref.deep&&ref.at>=started&&ref.rev===ref.at
 const outcome=ok?'已写入':msg==='正在测速'?'测速中':msg==='请稍后再测'?'冷却中':
   msg.includes('选定')?'需选组':msg.includes('策略已变化')?'线路变化':msg.includes('权限不足')?'权限不足':
   msg.includes('超时')?'超时':msg.includes('缓存')?'存储异常':msg.includes('本机 MCP')?'检查连接':'未完成'
 const prior=versioned('manual451.light549.'+key)
 // An extra tap inside the lock must not discard the original size's pending receipt.
 if(prior?.rev&&prior.rev===ref?.rev&&ref?.ok&&
    (prior.started>started||((outcome==='冷却中'||outcome==='测速中')&&recent(prior.at,3500))))return true
 const item={id,version:radarVersion,key,started,at:Date.now(),outcome,rev:ok?ref!.rev:0}
 const saved=memo('manual451.light549.'+key,item)
 if(saved)memo('manual451.lastLight549',item)
 return queue532(display.family,'下载轻测',id,display)&&saved
}

function lightTime551(at:number){
 const d=new Date(at)
 return [d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':')
}

export function lightHint549(family:string,slot:string,speed:any){
 const key=lightKey549(family,slot)
 const a=key&&versioned('manual451.light549.'+key)
 // All download tiles use the route-validated sample as the time source.
 // A sibling can read it before the initiating widget gets its own timeline.
 const fresh=!!(speed?.ok&&!speed.failed&&!speed.deep&&recent(speed.revision,600000)&&(!speed.old||speed.reason==='已读取'))
 const shared=()=>{
   if(!fresh)return speed?.reason==='沿用历史'?(speed.time?speed.time+' ':'')+'历史 · 重试 ›':''
   return lightTime551(speed.revision)+' · 轻测 ›'
 }
 if(!a||!recent(a.at,600000)||speed?.revision>a.at)return shared()
 const attempt=lightTime551(a.at)+' '
 if(a.rev){
   if(speed?.revision===a.rev&&speed.ok)return shared()
   return attempt+(speed?.reason==='线路不符'?'线路变化 ›':'待核对 ›')
 }
 if(a.outcome==='冷却中'||a.outcome==='测速中'){
   if(fresh&&recent(speed.revision,3500)||!recent(a.at,a.outcome==='测速中'?45000:speed?.deep?10000:3000))return shared()
   return attempt+(a.outcome==='冷却中'?'冷却':'忙碌')+' · 稍后重试 ›'
 }
 return attempt+(speed?.ok?'历史 · ':'')+a.outcome+' ›'
}

function lightReceipt549(run:Run,info:any){
 const a=versioned('manual451.light549.'+run.tapKey)
 if(!a||a.id!==run.id)return '轻测记录待核对'
 if(!a.rev)return '轻测 · '+a.outcome+'，未取得新值'
 if(info.speed?.rev>a.rev)return ['沿用历史','测速未完成'].includes(info.speed?.reason)?'后续测速未完成，核对上次有效值':'已读取较新的测速结果，待核对桌面'
 if(info.fallback||!info.speed||info.speed.rev!==a.rev)return '未读到本次轻测，检查线路与缓存'
 return '已读取本次轻测，待核对桌面'
}

export function queued532(size:string,q=versioned('tap532.'+size)){
 if(!q?.id||!recent(q.when,120000))return null
 const done=get('tap532.done.'+size)
 return done?.id!==q.id||done.failed?q:null
}

function advanced537(q:any,post:any){
 const old=q?.baseline
 return !old||post.basic>Number(old.basic||0)||post.boardAt>Number(old.boardAt||0)||newerResult(post,old)
}

export function receipt532(run:Run,base?:any){
 const returned=Date.now(),x=flightV53.get(run)
 // Only compare compatible snapshots. A native return cannot confirm a desktop repaint.
 if(base?.stats?.neId!=null&&x?.card&&x.basic&&x.bridge&&!x.failed&&!x.fallback)try{
   const b=get('basic451')
   if(b?.when>x.basic&&b.when<=returned&&b.started>x.sample&&b.stats?.neId===base.stats.neId&&b.stats.kind525===x.kind&&
      b.st?.startedAt===base.st?.startedAt&&scopeKey(b.st)===scopeKey(base.st)&&Array.isArray(b.rows)&&
      reusable531(b)&&!changedStatus535(b))x.newer535=b.when
 }catch{}
 stepV53(run,'提交返回',{returned})
 if(run.tapAt){
   const key='tap532.done.'+run.tapKey,done=get(key)
   if(done?.id===run.id&&done.tag===run.tag&&!done.failed)memo(key,{...done,returned:Date.now()})
 }
 const p=get('post452'+run.size)
 if(p?.tag===run.tag)memo('post452'+run.size,{...p,preparedOnly:false,returnedAt:returned})
 if(p?.tag===run.tag&&p.preparedOnly&&p.peerValid){
   const key='peer5300'+run.size,q=get(key)
   if(q?.waiting&&q.at<=run.begin&&advanced537(q,p))memo(key,{...q,waiting:false,attempts:0,answers:(q.answers||0)+1,answered:Date.now()})
 }
 if(run.handoff546){
   const sent=pendingDelivery562.get(run)
   pendingDelivery562.delete(run)
   if(sent?.tag===run.tag&&sent.id===run.handoff546.id&&sent.ok)recordDelivery546(run,sent.stage==='已发起恢复后完整提交'?'恢复后完整返回':run.handoff546.partAt?'分项返回':'提交返回',sent.basic,true)
 }
 updateWake(run,{...pendingWake.get(run),returned:true})
 pendingWake.delete(run)
 if(!run.id&&!run.foreground562&&sizes501.includes(run.size))finishRegular562(run,p?.tag===run.tag&&p.fallback)
 return !!x?.newer535
}

export function routine539(run:Run|null|undefined){
  return !!run&&!run.tapAt&&!run.id&&!run.cold&&!run.interrupted&&!(run as any).repair527&&
    !['强制重读','保存授权','基础按钮','节点流量','下载轻测','下载深测','节点延迟','更换测速组','版本升级','快照逾期'].includes(run.source)
}

// An ordinary opening of Settings may reload all timelines with maintenance
// disabled. Preserve the foreground action without counting it as background.
export function noteForeground562(){
 const key='manual451.open562'
 if(recent(get(key)?.at,15000))return false
 memo(key,{at:Date.now(),version:radarVersion})
 return true
}

export function startWidget(family='systemLarge',slot='默认'){
  const size=family==='safe'?'精简':family535(family)||'中'
  slot=slot527(slot)
  const tapKey=tapKey533(size,slot)
  const begin=Date.now(),ticket=versioned('tap532.'+tapKey),global=versioned('quick451'),last=get('post452'+size)
  // WidgetKit may request a second timeline immediately after the explicit reload.
  const echo=ticket&&ticket.source==='基础按钮'&&recent(ticket.when,12000)&&!(global?.when>ticket.when)&&get('tap532.done.'+tapKey)?.id===ticket.id
  const click=size==='竖屏'&&ticket?.slot!==slot?null:queued532(tapKey,ticket)||(echo?ticket:null),q=click||global
  const key531=size+'.'+slot,heavy531=size==='大'||size==='竖屏'
  // Read before the new start rotates the journal. Never borrow a different slot's receipt.
  const prior531=heavy531?rowV53(key531):null
  // Keep the latest plan separate from the last returned card.
  const validCard=(r:any)=>r?.post&&r.card&&!r.failed&&!r.fallback
  const priorCard=prior531?.end&&validCard(prior531)?prior531:prior531?
    journalV53(key531,prior531).find(r=>r.end&&validCard(r))||(validCard(prior531)?prior531:null):null
  const lastPlan=prior531?.post&&!prior531.failed?prior531:priorCard
  const matching531=last&&(!last.slot||slot===last.slot)&&(!last.tapKey||last.tapKey===tapKey)
  const expected=prior531?Number(prior531.post&&!prior531.failed?prior531.next:prior531.target)||0:
     slot==='默认'&&(!last||matching531)?Number(versioned('next454'+size)?.date)||0:targetV53(key531)
  // Only a full sample started after a base tap can satisfy it.
  let dispatch=click&&!['下载轻测','基础按钮'].includes(click.source)?null:deliveryFor546(size,slot)
  const coalesced=dispatch&&click?.source==='基础按钮'&&!dispatch.partAt&&dispatch.at>click.when&&dispatch.basic>click.when&&dispatch.started>=click.when
  if(dispatch&&click?.source==='基础按钮'&&!coalesced)dispatch=null
  const afterDispatch=(x:any)=>!dispatch||x?.when>=dispatch.at
  const direct=!!click||q?.id&&afterDispatch(q)&&recent(q.when,15000)&&q.id!==last?.id
  const reload=versioned('manual451.reload534')
  const linked=versioned('manual451.sync535')
  const automatic=!direct&&linked?.id&&afterDispatch(linked)&&recent(linked.when,12000)&&linked.when>Number(reload?.when||0)
  const peer=!direct&&!automatic&&reload?.id&&afterDispatch(reload)&&recent(reload.when,12000)
  // One WidgetKit wake may satisfy a download and a maintenance publication.
  // Preserve the tap ID, and acknowledge the maintenance ID only after validating the actual base.
  // A reload from a sibling can also deliver an outstanding maintenance frame.
  // Real base and ranking clicks still own their timeline.
  const handoff546=(!direct||coalesced||q?.source==='下载轻测'||q?.source==='节点延迟')?dispatch:null
  const idle531=!direct&&!peer&&!automatic&&!handoff546
  const replay531=!direct&&!peer&&!automatic?versioned('manual451.reshow531'):null
  // A delayed wake of the selected slot can still use the original request once.
  // Never renew its expiry. Ordinary peers are only attributed in the 12-second window.
  const explicit531=replay531?.id&&!replay531.failed&&recent(replay531.started,300000)&&
    (recent(replay531.when,12000)||replay531.key===key531&&recent(replay531.when,300000)&&
      prior531?.id===replay531.lastId&&replay531.epoch===epoch525()&&get('basic451')?.started===replay531.started)?replay531:null
  const duplicate531=idle531&&!explicit531&&prior531?.protected531&&prior531.card&&prior531.basic&&prior531.post&&
      !prior531.fallback&&!prior531.failed&&recent(prior531.protected531,12000)?prior531:null
  const foreground562=idle531&&!explicit531&&!duplicate531&&recent(versioned('manual451.open562')?.at,15000)
  const fast=direct||peer||automatic||!!handoff546||foreground562||!!explicit531||!!duplicate531
  const source=direct?q.source:automatic?'尺寸协同':peer?'疑似点击联动':handoff546?'维护同步':explicit531?(explicit531.key===key531?'手动重提':'重提联动'):duplicate531?'短时再启动':foreground562?'打开脚本':'常规'
  const tag=begin+'-'+Math.floor(Math.random()*2**53).toString(36)
  if(sizes501.includes(size)){
    const a=get('wake500'+size)
    const history=[{at:begin,tag,targetAt:!fast&&expected||undefined,fast:fast||undefined,peer:peer||undefined,auto535:automatic||undefined,version:radarVersion},...(Array.isArray(a)?a:[])]
    let quick=0,regular=0
    memo('wake500'+size,history.filter(w=>recent(w?.at,86400000)&&(w.fast?++quick<=12:++regular<=120)))
  }
  const prev=get('diag452'+size)
  const cold=!versioned('boot500'+size)
  const interrupted=prev?.version===radarVersion&&prev.stage!=='已提交'&&prev.stage!=='启动卡'&&prev.begin<=begin-15000&&prev.begin>=begin-86400000
  const targetAt=fast?0:expected
  const lightTicket=click?.source==='下载轻测'?versioned('manual451.light549.'+tapKey):null
  const lightRev551=lightTicket?.id===click?.id?Number(lightTicket?.rev)||0:0
  const ipStart560=source==='IP 检测'&&recent(q?.ipStart560,150000)?q.ipStart560:0
  const trial=trial540()
  const run={trial:trial==='B'?undefined:trial,slot,tapKey,foreground562,ipStart560,lightRev551,staleTap:!!click?.stale,tapAt:click?.when||0,cold,interrupted,targetAt,version:radarVersion,begin,tag,source,size,id:direct?q.id:automatic?linked.id:peer?reload.id:handoff546?.id||explicit531?.id||duplicate531?.id||'',handoff546}
  if(explicit531?.key===key531)(run as any).reshow531=true
  if(heavy531||explicit531)priorRuns531.set(run,{
    plan:lastPlan?{at:lastPlan.post,date:lastPlan.next,why:lastPlan.why,
      rounds:lastPlan.rounds,delays:lastPlan.delays,failures:lastPlan.failures}:null,
    previous:priorCard?{at:priorCard.post,basic:priorCard.basic,card:true,direct540:priorCard.direct540}:matching531?last:null,
    sibling:!matching531&&last?.version===radarVersion&&last.slot&&slot527(last.slot)===last.slot&&last.slot!==slot&&last.peerValid&&!last.fallback&&
      last.card&&last.returnedAt>=last.at&&last.returnedAt<=begin&&last.at>=last.basic?last.basic:0,
    anchor:duplicate531?.protected531,repeat:idle531&&!explicit531&&priorCard?.end&&recent(priorCard.newer535,300000)?priorCard.newer535:duplicate531?.basic,replay:explicit531,stale:click?.priorFrame||(click?.stale?{from:click.stamp,to:click.latest,board:click.source==='节点流量'}:null)})
  const first={...run,stage:'已启动'}
  memo('diag452'+size,first)
  ownDiagV53.set(run,first)
  stepV53(run,'启动')
  if(handoff546)recordDelivery546(run,'已启动',0,false)
  return run
}
export type Run=ReturnType<typeof startWidget>

export function markWidget(run:Run,stage:string,info:any={}){
  const context=priorRuns531.get(run)
  const cached=context?.presentPlan
  if(cached)delete context.presentPlan
  let submitted:ReturnType<typeof schedule>|undefined
  if(stage==='已提交'){
    const plan=cached&&!info.fallback?cached:schedule(run)
    const date=info.date||plan.date
    submitted={...plan,date,why:date<plan.date-1500?(info.trigger||'提前调度'):plan.why}
  }
  stepV53(run,stage,submitted?{...info,date:submitted.date,plan:submitted}:info)
  if(info.chart){const {chart:_chart,...rest}=info;info=rest}
  if(stage==='实例读毕'||stage==='实例组装'||stage==='桥接调用')return
  const key='diag452'+run.size
  const live=get(key),owns=live?.tag===run.tag
  const prior=owns?live:ownDiagV53.get(run)
  if(prior?.tag===run.tag)ownDiagV53.set(run,{...prior,...info,stage})
  const now=Date.now()
  if(run.tapAt&&(stage==='简化提交失败'||stage==='已提交'&&info.fallback)){
    const receipt='tap532.done.'+run.tapKey,done=get(receipt)
    if(versioned('tap532.'+run.tapKey)?.id===run.id&&(!done||done.id!==run.id||done.tag===run.tag||done.failed))
      memo(receipt,{id:run.id,tag:run.tag,at:now,failed:true,state:'正式界面提交异常，等待重载'})
  }
  if(!run.id&&!run.foreground562&&stage==='已提交'&&info.fallback){
    const h=regularHistory(run.size)
    const failed=h.find(x=>x.tag===run.tag&&x.pending)
    if(failed){failed.failed=true;memo('regularLog474'+run.size,h)}
  }
  if(stage==='简化提交失败'&&run.handoff546)recordDelivery546(run,'提交异常',0,false)
  if(stage==='已提交'){
    if(prior?.tag===run.tag&&info.tapBasic!=null&&prior.basic&&info.tapBasic!==prior.basic){
      prior.basic=0
      prior.mcp='部分成功'
    }
    if(run.handoff546){
      const own=prior?.tag===run.tag
      const basic=own?prior.basic:info.tapBasic
      const valid=own?!prior.fallback&&prior.mcp==='正常'&&prior.cache!=='写入失败':run.size==='竖屏'&&!!basic
      const part=run.handoff546.partAt
      // Another widget can finish a full generation between reading the
      // maintenance parts and presenting. Acknowledge the actual posted frame.
      const fresh560=part&&basic&&valid&&own&&info.card&&!info.fallback&&info.tapBasic===basic?previousBase():null
      const restored560=fresh560?.when===basic&&recoveredPart560(run.handoff546,fresh560)
      const partOK=part&&!basic&&own&&prior.part553===part&&info.card&&!info.fallback&&!prior.fallback&&
        run.handoff546.epoch===epoch525()&&!beforeReset(part)&&!hidden521(part)&&get('partial520')?.at===part
      const matching=!part&&fits546(run.handoff546,get('basic451'))&&
        (info.tapBasic==null||basic===info.tapBasic)
      const ok=matching&&!!info.card&&!info.fallback&&valid&&basic>=run.handoff546.basic&&
        run.handoff546.epoch===epoch525()&&!beforeReset(run.handoff546.basic)&&!hidden521(basic)
      recordDelivery546(run,restored560?'已发起恢复后完整提交':partOK?'已发起分项提交':ok?'已发起提交':info.fallback?'简化提交':'未取得本轮快照',basic||0,!!(restored560||partOK||ok))
    }
    if(run.tapAt&&info.card&&!info.fallback&&versioned('tap532.'+run.tapKey)?.id===run.id){
      const own=prior?.tag===run.tag
      if(!own&&!info.tapBasic)return
      const updated=(owns||own&&prior.mcp!=null)?prior.basic>=run.tapAt&&prior.mcp==='正常'&&prior.cache!=='写入失败':info.tapBasic>=run.tapAt
      const board=run.source==='节点流量'||run.source==='切换统计范围'
      const ipReceipt=run.ipStart560?(info.ipSample560>=run.ipStart560?'IP 复查结果已读取 '+stamp451(info.ipSample560)+'，待核对桌面':'IP 复查未读到新样本，请核对出口与授权'):''
      const state=ipReceipt||(run.source==='下载轻测'?lightReceipt549(run,info):!updated?'基础未更新，检查读取与授权':board&&(info.boardPending||!(info.boardAt>=run.tapAt))?'基础已更新，排行待复核':'已有新采样，待核对桌面')
      const key='tap532.done.'+run.tapKey
      const pending=run.lightRev551>0&&!(info.speed?.rev>=run.lightRev551)
      const last=get(key)
      // Do not consume the tap on a stale read or regress a concurrent success.
      if(!pending||last?.id!==run.id||last.failed)memo(key,{id:run.id,tag:run.tag,at:now,state,failed:pending})
    }
    const clean=prior?.tag===run.tag&&prior.mcp==='正常'&&prior.cache!=='写入失败'&&!prior.fallback&&!info.fallback
    const card=clean&&!!info.card
    const skip=prior?.budgetSkip&&prior.tag===run.tag||undefined
    const flags={
      snapshot:card&&prior.basic&&recent(prior.basic,900000)||undefined,
      direct562:prior?.tag===run.tag&&prior.skipFill&&cached535(prior)||undefined
    }
    if(info.preparedOnly){
      pendingWake.set(run,flags)
      if(skip)updateWake(run,{skip})
    }else updateWake(run,{...flags,skip,returned:true})
    if(!info.preparedOnly&&card&&recent(prior.basic,1200000)){
      const key='peer5300'+run.size,p=get(key)
      if(p?.waiting&&p.at<=run.begin&&advanced537(p,{...info,basic:prior.basic}))memo(key,{...p,waiting:false,attempts:0,answers:(p.answers||0)+1,answered:now})
    }
    if(!owns)return
    memo('next454'+run.size,{...submitted,slot:run.slot,version:run.version,at:now})
    if(sizes501.includes(run.size)&&prior?.tag===run.tag){
      const ok=clean&&(!!info.card||['小','中'].includes(run.size))
      if(!run.id&&!run.foreground562&&!info.fallback)recordRegular(now,ok,prior,!!info.preparedOnly)
      if(!run.id&&!run.foreground562&&!info.preparedOnly&&ok&&!cached535(prior))memo('regular474'+run.size,{at:now,version:run.version})
    }
    const prev=get('post452'+run.size)
    if((!prev||prev.begin<=run.begin)&&get(key)?.tag===run.tag)memo('post452'+run.size,{
      size:run.size,slot:run.slot,tag:run.tag,version:run.version,begin:run.begin,source:run.source,tapKey:run.tapKey,cold:run.cold,
      handoff546:run.handoff546?{id:run.handoff546.id}:undefined,peerValid:card&&recent(prior.basic,1200000),preparedOnly:!!info.preparedOnly,fallback:!!info.fallback,at:now,basic:prior.basic||0,
      protected531:flightV53.get(run)?.protected531,sync558:!!prior.sync558&&prior.basic===info.tapBasic,afterPart559:!!prior.afterPart559&&prior.basic===info.tapBasic,
      ipSample560:info.ipSample560||0,part558:!prior.basic&&info.card&&!info.fallback&&!prior.fallback?info.part558||0:0,boardAt:info.boardAt||0,timing555:info.timing555,catchup555:!!prior.catchup555,coverageAt:info.coverageAt||0,coverage:info.coverage,latencyAt:info.latencyAt,speed:info.speed,card:info.card||'',id:run.id||prev?.id||''})
  }
  if(!owns)return
  memo(key,{...prior,...info,stage,ms:now-run.begin})
  if(info.note&&info.note!=='正常'&&!(info.skipFill&&info.mcp==='正常'&&info.cache))memo('lastIssue451',{at:now,note:info.note})
}

export function probeText(){
 const r=get('manual451.probe')
 return r?'收到 '+r.count+' 次 · '+new Date(r.at).toTimeString().slice(0,8):'尚未收到自检点击'
}

export function recordProbe(){
 const key='manual451.probe'
 const count=(Number(get(key)?.count)||0)+1
 return memo(key,{at:Date.now(),count})&&get(key)?.count===count
}

export function request527(){
 const at=Date.now()
 // Explicit recovery is independent of the automatic retry counters.
 if(!memo('portrait528.ask',{at}))return '恢复请求未保存'
 fastNext('竖屏恢复')
 return '已登记竖屏恢复，等待系统启动'
}

export function wants527(slot:string){
 const a=get('portrait528.ask')
 return recent(a?.at,1200000)&&!journalV53('竖屏.'+slot527(slot)).some(
   x=>x.at>=a.at&&x.post&&x.card&&!x.fallback&&!x.failed&&!x.chart?.error)
}

export function noteTap(tag:string,name:string,phase:string,detail=''){
 // reloadAll can also wake the three untapped families. Tag the short window as inferred.
 if(phase==='请求重载')memo('manual451.reload534',{id:tag,when:Date.now(),version:radarVersion})
 if(phase==='桌面重载失败'&&get('manual451.reload534')?.id===tag)memo('manual451.reload534',null)
 const prior=get('manual451.tap')
 if(phase!=='收到点击'&&prior?.tag!==tag)return
 const at=Date.now()
 const steps=phase==='收到点击'?[]:(prior?.steps||[])
 memo('manual451.tap',{tag,name,phase,detail,at,steps:[...steps,{at,phase}].slice(name==='下载轻测'?-10:-6)})
}
