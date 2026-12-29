// 组件启动、原生操作和提交回执
import { speedStamp491 } from './client'
import { deliveryFor546, fits546, pendingDelivery562, recordDelivery546, recoveredPart560, reusable531, tapKey533 } from './delivery'
import { cached535, checkpoint812, finishRegular562, flightV53, journalV53, ownDiagV53, pendingWake, priorRuns531, recordRegular, regularHistory, rowV53, stepV53, targetV53, updateWake } from './journal'
import { newerResult } from './platforms'
import { schedule, samePlan803 } from './schedule'
import { fastNext } from './snapshots'
import { prependWake740, portraitMode527, radarVersion, beforeReset, epoch525, get, hidden521, memo, recent, scopeKey, selection, sizes501, slot527, stamp451, trial540, versioned } from './storage'
import { changedStatus535, flowScope, previousBase } from './traffic'

function family535(f:string){
 return f==='systemSmall'?'小':f==='systemMedium'?'中':f==='systemLarge'?'大':f==='systemExtraLargePortrait'?'竖屏':''
}

// Full frames carry their write time in the intent, while partial frames
// carry a counter timestamp (or zero). Compare the actual samples first.
// null keeps the legacy comparison for journals without both state clocks.
export function clockOrder730(next:any,old:any){
 const a=next.state620||next.sample,b=old.state620||old.sample
 if(!a||!b)return null
 const x=next.stat||0,y=old.stat||0
 if(![a,b,x,y].every(Number.isSafeInteger)||a<0||b<0||x<0||y<0||
    a>next.bridge||b>old.bridge||x>next.bridge||y>old.bridge||
    a<b||x<y||x&&y&&next.kind!==old.kind)return -1
 return a>b||x>y?1:0
}

export function queue532(family:string,source:string,tag:string,display?:{slot?:string,scope?:number,stamp?:number,frame?:number,ipStart560?:number},received=Date.now()){
 const size=family535(family)
 if(!size)return false
 const requested=String(display?.slot||'').trim().toLowerCase(),slot=slot527(requested)
 const key='tap532.'+tapKey533(size,slot)
 // One IP result must not displace a pending base or download operation.
 if(size==='竖屏'&&source==='基础按钮'&&display?.frame){
   const live=dataReceipt620(slot,dataMode620(slot))
   if(live&&!live.seen&&live.frame===display.frame&&live.stamp===display.stamp&&live.at<=received)
     memo(returnKey620(slot),{...live,seen:received})
 }
 if(source==='IP 检测'){
   const other=queued532(tapKey533(size,slot))
   if(other&&other.source!==source)return true
 }
 // Use the slot journal for both the header and the independently timed ranking.
 const board=source==='节点流量'
 const cutoff=received-3000
 const instance=size+'.'+slot
 const stamp=Number(display?.stamp)||0,frame=Number(display?.frame)||0
 const latency=source==='节点延迟'
 // All four native headers carry the original sample and launch time.
 // Compact latency buttons have no frame identity and cannot prove adoption.
 const screen=source==='基础按钮'||(size==='大'||size==='竖屏')&&(latency||['下载轻测','IP 检测'].includes(source))
 const valid=(screen||board)&&(!requested||requested===slot)&&Number.isSafeInteger(frame)&&frame>0&&frame<=received&&
   Number.isSafeInteger(stamp)&&stamp>=0&&stamp<=received&&stamp<=frame+15000&&recent(frame,172800000)&&!beforeReset(frame)
 const clock=(x:any)=>board?x.board:x.basic||x.part||0
 const history=valid?journalV53(instance).filter(x=>x.key===instance):[]
 const cards=valid?history.filter(x=>x.card&&!x.failed&&!x.fallback&&!x.chart?.error&&
   Number.isSafeInteger(x.at)&&Number.isSafeInteger(x.post)&&x.post>=x.at&&Number.isSafeInteger(x.bridge)&&
   x.bridge>=x.post&&x.bridge<=received&&(!board||x.board&&x.chart?.scope===display?.scope)):[]
 // A click can witness the old frame even when JS stopped at present().
 // Only a completed bridge call before the click can establish a successor.
 // A zero-stamp tap is meaningful only on a unique, bridged state-only
 // frame. Missing parameters and ambiguous same-ms launches prove nothing.
 const matches=cards.filter(x=>x.at===frame&&clock(x)===stamp)
 const hit=matches.length===1?matches[0]:null
 const stateOnly=!!(screen&&display?.stamp===0&&hit&&!hit.stat&&!hit.basic&&!hit.part&&
   Number.isSafeInteger(hit.state620)&&hit.state620>0&&hit.state620===hit.sample&&hit.state620<=hit.bridge)
 const observed=hit&&(stamp>0||stateOnly)?hit:null
 const witness=stamp||observed?.state620||0
 const since=valid?Number(String(epoch525()).split('-')[0])||0:0
 const first=Math.min(frame,witness,observed?.stat||witness)
 const usable=!!(valid&&witness&&first>=since&&!beforeReset(first)&&!hidden521(first))
 const consistent=usable&&(observed||!history.some(x=>x.at===frame))
 // An earlier run can collect for longer and bridge a newer generation
 // after the observed one. Require strictly newer samples in that case.
 const returned=(x:any)=>Number.isSafeInteger(x.end)&&x.end>=x.bridge&&x.end<=cutoff&&(
   x.at>frame||observed&&x.bridge>observed.bridge&&(screen&&clockOrder730(x,observed)===1||
     board&&x.at<frame&&x.board>stamp&&x.kind===observed.kind))
 // A rescue can return to an empty standard page before a state sample
 // exists. Its own code can still confirm the layout, never a data update.
 if(size==='竖屏'&&screen&&hit&&(observed&&usable||display?.stamp===0&&hit.code))
   confirmStandard630(slot,hit,received)
 // Older versions can lack a journal row. Keep their full-snapshot path,
 // but require an exact match before relying on partial or identical clocks.
 const later=consistent&&(!board||display?.scope===flowScope())&&cards.find(x=>{
   const at=clock(x)
   if(!returned(x)||!Number.isSafeInteger(at)||at>x.bridge||at<0)return false
   if(screen&&observed){
     const order=clockOrder730(x,observed)
     if(order!==null)return order>0||order===0&&x.bridge>observed.bridge
   }
   return stamp>0&&at>stamp&&(board||x.basic||observed)||screen&&observed&&stamp>0&&at===stamp
 })
 if(size==='竖屏'&&screen&&consistent){
   // Keep the pre-upgrade same-clock layout fallback separate from a
   // verified old-frame interaction. It cannot certify a particular card.
   const layout=standardFrame630(later)?later:!observed&&cards.find(x=>
     standardFrame630(x)&&returned(x)&&clock(x)===stamp)
   if(layout)noteOld630(slot,layout,received)
 }
 const stale=!!later,newer=later?clock(later):undefined
 // Two empty counter clocks do not identify the same state-only generation.
 // Do not publish a status sample as a new request counter to the tap reader.
 const nextState740=stateOnly&&later&&!newer&&later.state620>witness?later.state620:undefined
 const sameClock650=stale&&!nextState740&&(newer===stamp||screen&&observed?.stat&&observed.stat===later.stat)||undefined
 const partial700=stale&&screen&&!later.basic||undefined
 const priorFrame=stale?{from:witness,to:sameClock650?witness:nextState740||newer,board,partial700,older:observed?frame:undefined,returned:observed?later.end:undefined}:undefined
 if(screen&&usable&&(stamp>0||stateOnly)){
   const signal='manual451.visible600.'+instance
   // Latency already has a quick451 request. Observe that exact dispatch
   // without queuing another action or replacing an outstanding base tap.
   const quick=latency&&stale?versioned('quick451'):null
   const quick700=quick?.source===source&&quick.when>=received&&recent(quick.when,1500)?quick.id:undefined
   if(!(versioned(signal)?.at>received))memo(signal,{version:radarVersion,at:received,frame,stamp,source,
     ...(stateOnly?{state730:witness,nextState740}:{}),matched:observed?.id,latest:sameClock650?undefined:newer,returned:later?.end,sameClock650,partial700,quick700})
 }
 if(latency)return true
 const q={version:radarVersion,source,when:Date.now(),id:tag,slot,stamp,frame,stale,sameClock650,partial700,latest:newer,priorFrame,...(stateOnly?{state730:witness,nextState740}:{}),...(display?.ipStart560?{ipStart560:display.ipStart560}:{})}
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
 return queue532(display.family,'下载轻测',id,display,started)&&saved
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

// More than one timeline can service the same user action. Retain the
// speculative result per invocation until that exact native call returns.
type Tap730={id:string,tag:string,at:number,state:string,failed:boolean,proof730:number,ipRead580?:boolean}
const pendingTap730=new WeakMap<Run,Tap730>()

export function receipt532(run:Run,base?:any){
 const returned=Date.now(),x=flightV53.get(run)
 // Only compare compatible snapshots. A native return cannot confirm a desktop repaint.
 // A partial frame may carry an older counter, or none on a verified handoff.
 // Record a compatible successor for the next wake, never a second present().
 if(x?.card&&x.bridge&&!x.failed&&!x.fallback&&(x.basic||x.state620)&&
    base?.st?.startedAt&&Array.isArray(base.rows))try{
   const b=get('basic451')
   if(b?.when>x.basic&&b.when<=returned&&b.started>x.sample&&b.stats?.neId!=null&&
      b.st?.startedAt===base.st.startedAt&&scopeKey(b.st)===scopeKey(base.st)&&Array.isArray(b.rows)&&
      (base.stats?b.stats.neId===base.stats.neId&&b.stats.kind525===x.kind&&b.stats.epoch525===base.stats.epoch525:
        run.handoff546?.partAt===x.sample&&recoveredPart560(run.handoff546,b))&&
      reusable531(b)&&!changedStatus535(b)&&selection(b.rows)===selection(base.rows)){
     x.newer535=b.when
     // The older launch writes its receipt to a rotated row. If a newer
     // launch already returned for this slot, the next wake sees only that
     // head. Bind one local replay to its ID without rewriting a live row.
     if(sizes501.includes(run.size)&&!run.trial&&!x.chart?.error){
       let head=rowV53(x.key)
       // A wake can end before creating a submission. Only cross contiguous
       // empty starts. Never skip a posted, failed or pending bridge call.
       const empty=(row:any)=>row?.key===x.key&&row.id!==x.id&&row.at>=x.at&&row.at<=returned&&
         !row.post&&!row.bridge&&!row.end&&!row.failed&&!row.fallback&&!row.trial&&!row.chart?.error
       if(empty(head)){
         for(const row of journalV53(x.key,head).slice(1)){
           if(row.seq!==head.seq-1||row.key!==x.key||row.at>head.at)break
           head=row
           if(!empty(head))break
         }
       }
       if(head?.key===x.key&&head.id!==x.id&&head.at>=x.at&&head.post>=head.at&&
          head.bridge>=head.post&&head.end>=head.bridge&&head.end<returned&&head.end>=x.bridge&&
          head.card&&!head.failed&&!head.fallback&&!head.chart?.error&&!head.trial&&
          head.basic===b.when&&head.stat===b.started&&head.kind===b.stats.kind525&&clockOrder730(head,x)===1)
         memo('manual451.overlap760.'+x.key,{version:radarVersion,at:returned,id:head.id,basic:b.when,
           sample:b.started,epoch:b.stats.epoch525,tunnel:b.st.startedAt,ne:b.stats.neId,kind:head.kind})
     }
   }
 }catch{}
 stepV53(run,'提交返回',{returned})
 if(run.tapAt){
   const key='tap532.done.'+run.tapKey,done=get(key)
   const sent=pendingTap730.get(run)
   pendingTap730.delete(run)
   if(sent&&!sent.failed&&sent.id===run.id&&sent.tag===run.tag&&x?.card&&x.bridge>=x.post&&
      !x.failed&&!x.fallback&&done?.id===run.id&&versioned('tap532.'+run.tapKey)?.id===run.id&&
      (!done.returned||sent.proof730>Number(done.proof730||0))&&
      (!done.ipRead580||sent.ipRead580))memo(key,{...sent,returned})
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
 if(recent(versioned(key)?.at,15000))return false
 memo(key,{at:Date.now(),version:radarVersion})
 return true
}

// A short check belongs to this slot, snapshot and layout. Use only an
// actual script return. Neither a submitted view nor a peer can claim it.
function deadlineOwner814(x:any,size:string){
 if(!x||x.v!==radarVersion||!x.card||x.failed||x.fallback||x.trial||x.tap||
    x.outage812||x.failures||x.chart?.error||!(x.basic>0&&x.stat>0&&x.stat<=x.basic)||
    !(x.post>=x.at&&x.bridge>=x.post&&(x.end>=x.bridge||x.terminal810===true&&!x.end&&x.source==='常规')&&x.next>x.post&&x.next-x.post<=301000)||
    !['待测补齐','预算补测','检测复查'].includes(x.why))return ''
 if(x.source==='维护同步'){
   if(!x.batch||x.expected!==x.basic||x.aligned)return ''
 }else if(x.source!=='常规'||x.batch)return ''
 if(size==='大'&&!x.render760?.used&&!x.chart&&x.layout)return '大'
 if(size!=='竖屏')return ''
 const chart=x.chart
 if(chart?.layout811==='标准布局'&&chart.route630==='原生')return '标准布局'
 if(chart?.layout811==='轻量数据'&&!chart.route630&&x.layout==='轻量数据')return '轻量数据'
 return ''
}

export function startWidget(family='systemLarge',slot='默认'){
  const size=family==='safe'?'精简':family535(family)||'中'
  slot=slot527(slot)
  const tapKey=tapKey533(size,slot)
  const begin=Date.now(),ticket=versioned('tap532.'+tapKey),global=versioned('quick451'),last=get('post452'+size)
  // WidgetKit may request a second timeline immediately after the explicit reload.
  const echo=ticket&&ticket.source==='基础按钮'&&recent(ticket.when,12000)&&!(global?.when>ticket.when)&&get('tap532.done.'+tapKey)?.id===ticket.id
  const foreign=size==='竖屏'?ticket?.slot!==slot:size==='大'&&(ticket?.slot??'默认')!==slot
  const key531=size+'.'+slot,heavy531=size==='大'||size==='竖屏'
  // Read before the new start rotates the journal. Never borrow a different slot's receipt.
  const prior531=sizes501.includes(size)?rowV53(key531):null
  // A host can stop JS inside present(). Carry the work deferred by the
  // latest bridged card independently of its return and of desktop adoption.
  // A preparation cancelled before the bridge cannot consume that turn.
  const bridged=(r:any)=>r?.key===key531&&r.post>=r.at&&Number.isSafeInteger(r.bridge)&&
    r.bridge>=r.post&&r.bridge<=begin
  const validCard=(r:any)=>r?.key===key531&&r.post&&r.card&&!r.failed&&!r.fallback&&!r.chart?.error&&
    (bridged(r)||!r.prepared&&r.end>=r.post&&r.end<=begin)
  const priorCard=validCard(prior531)?prior531:prior531?
    journalV53(key531,prior531).find(validCard):null
  const unbridged=!!(prior531?.prepared&&!bridged(prior531))
  // A receipt is reserved before present(). If that run stopped before
  // the bridge, allow the next real wake one attempt at the same view.
  // Never repeat the AppIntent itself, or replay a call with a missing JS return.
  const queued=foreign?null:queued532(tapKey,ticket)||(echo?ticket:null)
  let retry750=false
  if(!queued&&!foreign&&unbridged&&ticket?.id&&ticket.slot===slot&&recent(ticket.when,120000)&&
     prior531.key===key531&&prior531.card&&!prior531.failed&&!prior531.fallback&&!prior531.chart?.error&&
     !prior531.retry750&&!prior531.bridge&&!prior531.end&&prior531.tap===ticket.when&&
     prior531.source===ticket.source&&prior531.post>=prior531.at&&begin-prior531.post>=15000&&
     !(global?.when>prior531.post)&&!beforeReset(ticket.when)&&!hidden521(ticket.when)&&
     ticket.when>=(Number(String(epoch525()).split('-')[0])||0)){
    const done=get('tap532.done.'+tapKey)
    retry750=done?.id===ticket.id&&done.tag===prior531.id&&!done.failed&&!done.returned&&
      !journalV53(key531,prior531).some(x=>x.tap===ticket.when&&bridged(x))
  }
  const click=queued||(retry750?ticket:null),q=click||global
  const lastPlan=prior531?.post&&!prior531.failed&&!unbridged?prior531:priorCard
  const matching531=last&&(!last.slot||slot===last.slot)&&(!last.tapKey||last.tapKey===tapKey)
  const orphanPlan=!prior531&&slot==='默认'&&(!last||matching531)?versioned('next454'+size):null
  const expected=prior531?Number(prior531.post&&!prior531.failed&&!unbridged?prior531.next:prior531.target||lastPlan?.next)||0:
     slot==='默认'?(samePlan803(orphanPlan,slot)?Number(orphanPlan.date)||0:0):targetV53(key531)
  // Only a full sample started after a base tap can satisfy it.
  let dispatch=click&&!['下载轻测','基础按钮'].includes(click.source)?null:deliveryFor546(size,slot)
  const coalesced=dispatch&&click?.source==='基础按钮'&&!dispatch.partAt&&dispatch.at>click.when&&dispatch.basic>click.when&&dispatch.started>=click.when
  if(dispatch&&click?.source==='基础按钮'&&!coalesced)dispatch=null
  const afterDispatch=(x:any)=>!dispatch||x?.when>=dispatch.at
  const direct=!!click||q?.id&&afterDispatch(q)&&recent(q.when,15000)&&q.id!==last?.id
  const seen=heavy531&&direct&&!click&&q.source==='节点延迟'?versioned('manual451.visible600.'+key531):null
  const latencyFrame=seen?.quick700&&seen.quick700===q.id&&seen.source===q.source&&seen.returned&&seen.at<=q.when?
    {from:seen.state730||seen.stamp,to:seen.nextState740??seen.latest??seen.state730??seen.stamp,board:false,partial700:seen.partial700,
     older:seen.matched?seen.frame:undefined,returned:seen.matched?seen.returned:undefined}:null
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
  const duplicate531=idle531&&!explicit531&&!unbridged&&prior531?.protected531&&prior531.card&&prior531.basic&&prior531.post&&
      !prior531.fallback&&!prior531.failed&&recent(prior531.protected531,12000)?prior531:null
  const foreground562=idle531&&!explicit531&&!duplicate531&&recent(versioned('manual451.open562')?.at,15000)
  const fast=direct||peer||automatic||!!handoff546||foreground562||!!explicit531||!!duplicate531
  const source=direct?q.source:automatic?'尺寸协同':peer?'疑似点击联动':handoff546?'维护同步':explicit531?(explicit531.key===key531?'手动重提':'重提联动'):duplicate531?'短时再启动':foreground562?'打开脚本':'常规'
  const tag=begin+'-'+Math.floor(Math.random()*2**53).toString(36)
  if(sizes501.includes(size)){
    prependWake740('wake500'+size,{at:begin,tag,targetAt:!fast&&(prior531?.rankWake812&&begin<expected-65000?prior531.rankWake812:expected)||undefined,fast:fast||undefined,maintenance570:source==='维护同步'||undefined,interaction570:direct||!!peer||!!explicit531||undefined,peer:peer||undefined,auto535:automatic||undefined,version:radarVersion})
  }
  // A sibling slot may have replaced the size-wide diagnostic. Prefer the
  // already loaded slot journal; a missing return alone is not an interruption.
  const local=prior531?.key===key531?prior531:null
  const prev=local?null:get('diag452'+size)
  const cold=!versioned('boot500'+size)
  const pending=local?(!local.post||unbridged||local.doubleFail?local.at:0):
    prev?.version===radarVersion&&(prev.slot||'默认')===slot&&prev.stage!=='已提交'&&prev.stage!=='启动卡'?prev.begin:0
  const interrupted=pending>0&&pending<=begin-15000&&pending>=begin-86400000
  const targetAt=fast?0:expected
  const lightTicket=click?.source==='下载轻测'?versioned('manual451.light549.'+tapKey):null
  const lightRev551=lightTicket?.id===click?.id?Number(lightTicket?.rev)||0:0
  const ipStart560=source==='IP 检测'&&recent(q?.ipStart560,150000)?q.ipStart560:0
  const trial=trial540()
  const run={trial:trial==='B'?undefined:trial,slot,tapKey,foreground562,ipStart560,lightRev551,staleTap:!!click?.stale||!!latencyFrame,tapAt:click?.when||0,cold,interrupted,targetAt,version:radarVersion,begin,tag,source,size,id:direct?q.id:automatic?linked.id:peer?reload.id:handoff546?.id||explicit531?.id||duplicate531?.id||'',handoff546}
  if(sizes501.includes(size)&&!priorCard?.trial&&priorCard?.key===key531)Object.defineProperty(run,'priorView760',{value:{
    attempt810:priorCard.terminal810===true&&!priorCard.failed?priorCard.bridge:undefined,
    owner814:priorCard===prior531?deadlineOwner814(priorCard,size):'',
    batch805:priorCard===prior531&&priorCard.source==='维护同步'&&priorCard.batch,
    sameTap805:priorCard===prior531&&source==='基础按钮'&&!!run.tapAt&&priorCard.tap===run.tapAt&&
      priorCard.source===source&&priorCard.end>=priorCard.bridge&&priorCard.end<=begin&&begin-priorCard.end<=2000,
    deadline805:priorCard.next,trace805:priorCard.trace805,
    native804:priorCard===prior531&&priorCard.chart?.route630==='原生',latest803:priorCard===prior531&&priorCard.source==='常规',at:priorCard.at,stat:priorCard.stat,basic:priorCard.basic,render:priorCard.render760,bridge:priorCard.bridge,end:priorCard.end}})
  if(explicit531?.key===key531)(run as any).reshow531=true
  if(sizes501.includes(size)||explicit531)priorRuns531.set(run,{
    retry750:retry750||undefined,
    // The size-wide plan is reserved before present. Ignore only the
    // interrupted reservation, never another slot or a later writer.
    discarded801:(unbridged||prior531?.failed)&&matching531&&last.version===radarVersion&&
      last.tag===prior531.id&&last.preparedOnly&&!last.returnedAt?last.at:undefined,
    plan:lastPlan?{at:lastPlan.post,date:lastPlan.next,why:lastPlan.why,
      rounds:lastPlan.rounds,delays:lastPlan.delays,failures:lastPlan.failures}:null,
    previous:priorCard?{rankWake812:priorCard===prior531?priorCard.rankWake812:undefined,burst802:priorCard===prior531&&!priorCard.trial&&priorCard.burst802,id:priorCard.id,at:priorCard.post,basic:priorCard.basic,stat:priorCard.stat,state620:priorCard.state620,card:true,direct540:priorCard.direct540,
      terminal810:priorCard===prior531&&priorCard.terminal810===true&&bridged(priorCard)&&priorCard.source==='常规',
      bridgeAt:bridged(priorCard)?priorCard.bridge:undefined,returnedAt:priorCard.end}:matching531&&!unbridged&&last.version===radarVersion?last:null,
    sibling:!matching531&&last?.version===radarVersion&&last.slot&&slot527(last.slot)===last.slot&&last.slot!==slot&&last.peerValid&&!last.fallback&&
      last.card&&last.returnedAt>=last.at&&last.returnedAt<=begin&&last.at>=last.basic?last.basic:0,
    anchor:duplicate531?.protected531,repeat:heavy531&&idle531&&!explicit531&&priorCard?.end&&recent(priorCard.newer535,300000)?priorCard.newer535:duplicate531?.basic,replay:explicit531,stale:latencyFrame||click?.priorFrame||(click?.stale?{from:click.stamp,to:click.latest,board:click.source==='节点流量'}:null)})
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
  if(stage==='桥接调用'&&info.terminal810)checkpoint812(run,true)
  if(info.chart){const {chart:_chart,...rest}=info;info=rest}
  if(stage==='实例读毕'||stage==='实例组装'||stage==='桥接调用')return
  const key='diag452'+run.size
  const live=get(key),owns=live?.tag===run.tag
  const prior=owns?live:ownDiagV53.get(run)
  if(prior?.tag===run.tag)ownDiagV53.set(run,{...prior,...info,stage})
  const now=Date.now()
  if(run.tapAt&&(stage==='简化提交失败'||stage==='已提交'&&info.fallback)){
    pendingTap730.delete(run)
    const receipt='tap532.done.'+run.tapKey,done=get(receipt)
    if(versioned('tap532.'+run.tapKey)?.id===run.id&&(!done||done.id!==run.id||!done.returned&&(done.tag===run.tag||done.failed)))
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
      const ipReceipt=run.ipStart560?(info.ipSample560>=run.ipStart560?'IP 复查结果已读取 '+stamp451(info.ipSample560)+'，待核对桌面':info.ipHistory580?'IP 复查未读到新样本，保留历史采样 '+stamp451(info.ipHistory580):'IP 复查未读到新样本，请核对出口与授权'):''
      const state=ipReceipt||(run.source==='下载轻测'?lightReceipt549(run,info):!updated?'基础未更新，检查读取与授权':board&&(info.boardPending||!(info.boardAt>=run.tapAt))?'基础已更新，排行待复核':'已有新采样，待核对桌面')
      const key='tap532.done.'+run.tapKey
      const pending=run.lightRev551>0&&!(info.speed?.rev>=run.lightRev551)
      const last=get(key)
      const protect=last?.id===run.id&&last?.ipRead580&&!(info.ipSample560>=run.ipStart560)
      const proof730=run.ipStart560?info.ipSample560:run.source==='下载轻测'?info.speed?.rev:
        board?(updated&&!info.boardPending?info.boardAt:0):updated?info.tapBasic:0
      const sent={id:run.id,tag:run.tag,at:now,state,failed:pending,proof730:Number(proof730)||0,
        ...(run.ipStart560&&info.ipSample560>=run.ipStart560?{ipRead580:true}:{})}
      pendingTap730.set(run,sent)
      // A later preparation or rejection cannot erase a successful callback.
      if(!protect&&(!pending||last?.id!==run.id||last.failed)&&
         !(last?.id===run.id&&last.returned))memo(key,sent)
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
      ipSample560:info.ipSample560||0,ipHistory580:info.ipHistory580||undefined,state551:info.state551||0,stat551:info.stat551||0,part558:!prior.basic&&info.card&&!info.fallback&&!prior.fallback?info.part558||0:0,boardAt:info.boardAt||0,timing555:info.timing555,catchup555:!!prior.catchup555,coverageAt:info.coverageAt||0,coverage:info.coverage,latencyAt:info.latencyAt,speed:info.speed,card:info.card||'',id:run.id||prev?.id||''})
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

// Portrait rescue uses its own receipt. It must never count as a completed dashboard,
// retire a pending handoff or create artificial successful refreshes in the journal.
const cardKey610=(slot:string)=>'manual451.rescue610.'+slot
export function rescueState610(slot:string,activeOnly=false){
 const x=get(cardKey610(slot))
 if(!x||x.slot!==slot||slot527(slot)!==slot||!recent(x.at,172800000)||beforeReset(x.at))return null
 // Keep old buttons usable for 48h. Ordinary wakes must stop rewriting
 // the rescue receipt after 20 minutes. A real retry opens a new window.
 if(activeOnly&&(!x.first||x.failed||x.confirmed||!recent(Math.max(x.first,x.seen||0,x.retry||0,x.reissued||0),1200000)))return null
 if(x.version===radarVersion)return x
 // Only import a previously rendered, well-formed older card for this slot.
 if(!['6.1.0','6.2.0','6.3.0','6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','6.9.0','7.0.0','7.1.0','7.2.0','7.3.0','7.4.0','7.5.0','7.6.0','7.7.0','7.8.0','7.9.0','7.9.1','7.9.2','8.0.0','8.0.1','8.0.2','8.0.3','8.0.4','8.0.5','8.0.6','8.0.7','8.0.8','8.0.9','8.0.10','8.0.11','8.0.12','8.0.13','8.0.14','8.0.15','8.1.0','8.1.1'].includes(x.version)||x.failed||!Number.isSafeInteger(x.at)||typeof x.id!=='string'||
    !x.id.startsWith(x.at+'-')||!/^\d{4}$/.test(x.code)||!(x.first>=x.at&&x.posted>=x.first)||
    !recent(x.posted,172800000))return null
 if(x.seen!=null&&!(x.seen>=x.first&&recent(x.seen,172800000)))return null
 if(x.retry!=null&&!(x.seen&&x.retry-x.seen>=45000&&recent(x.retry,172800000)))return null
 if(x.restored!=null&&!(x.restored>=x.first&&recent(x.restored,172800000)))return null
 return x
}

function standardFrame630(x:any){
 return !!(x?.card&&x.bridge&&x.post&&x.chart?.route630&&!x.chart.error&&!x.failed&&!x.fallback)
}
export function confirmStandard630(slot:string,x:any,at:number,manual=false){
 if(!standardFrame630(x)||x.key!=='竖屏.'+slot||!x.code||x.bridge>at||beforeReset(x.at))return
 const r=rescueState610(slot)
 if(!r||r.failed||r.confirmed||!r.first||r.id!==x.chart.rescue630||
    x.at<Math.max(r.first,r.seen||0,r.reissued||0,r.retry||0))return
 // Acknowledging an older frame only establishes what was on screen.
 // It cannot certify a later standard submission, even at the same sample time.
 // A slow earlier launch can present a newer sample after this frame.
 // Keep its confirmation pending even when its JS callback is missing.
 if(r.standard620?.frame>x.at||journalV53(x.key).some(n=>n.key===x.key&&
    standardFrame630(n)&&n.bridge<=at&&(n.at>x.at||
      n.bridge>x.bridge&&n.bridge>=n.post&&n.post>=n.at&&clockOrder730(n,x)===1)))return
 recordCard610(r,{confirmed:at,confirmedCode630:x.code,manual630:manual})
}
const routeKey630=(slot:string)=>'manual451.layout630.'+slot
function noteOld630(slot:string,x:any,at:number){
 if(!standardFrame630(x)||x.key!=='竖屏.'+slot||beforeReset(x.at)||x.end>at-3000||!x.end)return
 const key=routeKey630(slot),old=versioned(key)
 if(old&&(old.at>at||old.frame>=x.at))return
 // Only an actual old-view interaction after a different standard submission
 // can change the next render path. A missing return is never enough.
 memo(key,{version:radarVersion,frame:x.at,at,prior:x.chart.route630,
   mixed:!!x.chart.layers620&&x.chart.layers620!=='原生重试'&&x.chart.route630!=='混合'})
}
export function mixed630(slot:string){
 const m=versioned(routeKey630(slot))
 return !!(m?.mixed&&recent(m.at,1800000)&&!beforeReset(m.at))
}
function repeated630(slot:string,at:number,after:number){
 const last=journalV53('竖屏.'+slot).find(x=>standardFrame630(x)&&x.end>=x.bridge&&x.end<=at-3000&&x.bridge>=after)
 if(last)noteOld630(slot,last,at)
}

// Only an explicit choice in settings can select the separate text view.
const layoutKey620=(slot:string)=>'manual451.data620.'+slot
const returnKey620=(slot:string)=>'manual451.dataReturn620.'+slot
// A slot name is not a layout. Keep both explicit states (including off).
// A receipt describes a past view and is never consulted as a preference.
const shadow811=(slot:string)=>'manual451.layout811.'+slot
export function layout811(slot:string,seed=false){
 const valid=(x:any)=>x?.slot===slot&&slot527(slot)===slot&&typeof x.enabled==='boolean'&&
   typeof x.id==='string'&&x.id.length>0&&Number.isSafeInteger(x.at)&&x.at>0&&x.at<=Date.now()
 const x=get(layoutKey620(slot))
 if(valid(x)){
   // Migrate a verified pre-8.0.11 selection once, without inferring it
   // from a stale visible card. A later user action always wins.
   if(seed&&!x.via811&&get(shadow811(slot))?.id!==x.id&&get(layoutKey620(slot))?.id===x.id)
     memo(shadow811(slot),x)
   return {choice:x,via:'已保存'}
 }
 const copy=get(shadow811(slot))
 return valid(copy)?{choice:copy,via:'备用记录'}:{choice:null,via:x||copy?'记录无效':'未单独设置'}
}
const choice620=(slot:string)=>layout811(slot).choice
function writeChoice811(x:any){
 const key=layoutKey620(x.slot)
 if(!memo(key,x)||get(key)?.id!==x.id)return false
 // Settings writes only. Do not duplicate any samples or touch peer slots.
 if(!memo(shadow811(x.slot),x)||get(shadow811(x.slot))?.id!==x.id){
   if(get(key)?.id===x.id)memo(shadow811(x.slot),null)
 }
 return get(key)?.id===x.id
}
export function dataMode620(slot:string){
 const x=choice620(slot)
 return x?.enabled?x:null
}
export function dataReceipt620(slot:string,mode:any){
 const x=get(returnKey620(slot))
 const built=x?.built??x?.frame
 return mode&&x?.id===mode.id&&built>=mode.at&&built>=x.frame&&x.at>=built&&
   recent(x.at,172800000)&&!beforeReset(x.frame)?x:null
}
// The user can choose light data while a normal invocation is collecting.
export function noteData620(slot:string,mode:any,frame:number,code:string,base:any,stamp:number,built=frame){
 if(!mode||!(built>=mode.at&&built>=frame&&built<=Date.now())||dataMode620(slot)?.id!==mode.id||beforeReset(frame))return
 const prev=dataReceipt620(slot,mode)
 if(prev?.frame>=frame)return
 const state=base?.complete?base.started:base?.times?.st
 const stat=base?.stats?.at510||base?.times?.stats
 memo(returnKey620(slot),{id:mode.id,frame,built,code,at:Date.now(),stamp,state,stat,
    kind:base?.complete?'完整':state||stat?'分项':'无数据'})
}
// Only an explicit settings action changes both slots. Do not guess from a
// slot name or a previously displayed frame, and never fan out two reloads.
export async function restorePair812(reload:()=>any){
 if(portraitMode527()!==0||trial540()!=='B')return '请先选择标准模式和对照 B'
 const main=choice620('默认'),light=choice620('p1')
 if(!main?.enabled&&light?.enabled)return '默认标准、p1 轻量已设置'
 const at=Date.now()
 const set=(slot:string,enabled:boolean)=>({slot,enabled,via811:'设置',at,id:at+'-'+Math.random()})
 const p=set('p1',true),a=set('默认',false)
 if(!light?.enabled&&!writeChoice811(p))return 'p1 保存失败，请核对布局'
 if(main?.enabled&&(choice620('默认')?.id!==main.id||!writeChoice811(a))){
   if(!light?.enabled&&choice620('p1')?.id===p.id){
     if(light)writeChoice811(light)
     else {memo(layoutKey620('p1'),null);memo(shadow811('p1'),null)}
   }
   return '默认布局未保存，请核对两项选择'
 }
 if(dataMode620('默认')||!dataMode620('p1'))return '选择已变化，请核对两项布局'
 try{await reload();return '已选择默认标准、p1 轻量，请核对桌面'}catch{return '布局已保存，等待系统启动'}
}
export async function chooseData620(slot:string,on:boolean,reload:()=>any,expected?:string){
 if(slot527(slot)!==slot)return '竖屏编号无效'
 if(on&&(portraitMode527()!==0||trial540()!=='B'))return '请选择标准模式和对照 B 后再试'
 const prev=choice620(slot),at=Date.now(),id=at+'-'+Math.random()
 // A visible text page retains its original exit intent until the host replaces it.
 // Keep just that predecessor. An intervening choice invalidates the old intent.
 const retry=!!expected&&!on&&prev&&!prev.enabled&&prev.from===expected
 if(expected&&!retry&&(!prev?.enabled||prev.id!==expected))return '布局已变更'
 if(retry&&!prev.failed&&at-prev.at<45000)return '已申请标准页，请稍后核对'
 const choice={slot,at,id,enabled:on,via811:expected?'卡片':'设置',from:on?undefined:prev?.enabled?prev.id:prev?.from}
 if(!writeChoice811(choice))return '保存失败，未请求重载'
 if(retry)repeated630(slot,at,prev.at)
 const msg='竖屏.'+slot+(on?' 已选择轻量数据':' 已申请标准页')
 try{await reload();return msg+'，请核对桌面'}catch{
   if(choice620(slot)?.id===id)writeChoice811({...choice,failed:true})
   return msg+'，重载请求异常'
 }
}
// Use one validated local sample per new transition. A host can end the JS
// context at present(), so the checkpoint is the bridge, not its return.
export function standardRequest630(slot:string,card:any){
 const c=choice620(slot)
 if(c?.enabled)return 0
 const at=Math.max(c?.at||0,card&&!card.confirmed&&!card.failed&&card.first?
    Math.max(card.first,card.seen||0,card.retry||0,card.reissued||0):0)
 if(!at||!recent(at,card?.first&&at>=card.first?1200000:300000)||beforeReset(at))return 0
 if(card?.standard620?.frame>at&&card.standard620.version===radarVersion)return 0
 return journalV53('竖屏.'+slot).some(x=>x.bridge>=at&&x.card&&!x.failed&&!x.fallback&&x.chart?.route630&&!x.chart.error&&(x.at>at||x.chart.request630===at))?0:at
}
function saveCard610(slot:string){
 const key=cardKey610(slot),at=Date.now(),id=at+'-'+Math.random()
 const item={id,version:radarVersion,slot,at,code:String(Math.floor(1000+Math.random()*9000)),
    source:'手动'}
 return memo(key,item)&&get(key)?.id===id?item:null
}
export function recordCard610(item:any,values:any){
 const state=rescueState610(item.slot)
 if(!state||state.id!==item.id||(state.seen||state.first)&&values.posted||
    values.restored&&(state.retry!==item.retry||state.fullFrame>values.fullFrame)||
    values.standard620&&(state.retry!==item.retry||state.reissued!==item.reissued||
        state.seen!==item.seen||state.standard620?.frame>values.standard620.frame||values.standard620.frame<Math.max(state.seen||0,state.retry||0,state.reissued||0)))return false
 return memo(cardKey610(item.slot),{...state,...values})
}
export async function askCard610(slot:string,reload:()=>any){
 if(slot527(slot)!==slot||portraitMode527()!==0||trial540()!=='B')return '请选择标准模式和对照 B 后再试'
 if(dataMode620(slot))return '已选轻量数据，先切回标准布局再申请恢复卡'
 const last=rescueState610(slot)
 if(last&&!last.failed&&(recent(last.at,60000)||!last.seen&&recent(last.first,120000)))return '已申请，请先核对竖屏画面'
 const item=saveCard610(slot)
 if(!item)return '保存失败，未请求重载'
 try{await reload();return '已申请竖屏.'+slot+' 恢复卡 '+item.code+'，请回桌面核对'}
 catch{recordCard610(item,{failed:Date.now()});return '重载异常，未确认送达'}
}
// A diagnostic card is a deliberate one-shot request, never a side effect of
// an old-screen tap, an upgrade, or an automatic refresh. Keep old buttons valid.
export function portraitCard610(slot:string){
 const x=rescueState610(slot)
 if(!x||x.version!==radarVersion||x.failed||x.seen||x.first||
    choice620(slot)?.at>=x.at||!recent(x.at,1200000))return null
 return x
}
export async function resume610(slot:string,id:string,reload:()=>any){
 if(slot527(slot)!==slot)return false
 const x=rescueState610(slot)
 if(!x||x.id!==id||!x.first||x.failed||x.confirmed||trial540()!=='B'||portraitMode527()!==0)return false
 if(dataMode620(slot))return false
 // A repeat on this exact card proves it was still tappable. A bridge return
 // cannot clear that evidence. Reissue only on a human tap after the cooldown.
 const now=Date.now(),again=!!x.seen&&!x.reloadFailed
 if(again&&now-(x.reissued||x.retry||x.seen)<45000)return false
 const changes=x.seen?(x.retry||x.reloadFailed?{reissued:now}:{retry:now}):{}
 if(!recordCard610(x,{seen:x.seen||now,reloadFailed:false,...changes}))return false
 if(again)repeated630(slot,now,x.reissued||x.retry||x.seen)
 try{await reload();return true}catch{recordCard610(x,{reloadFailed:true});return false}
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
   x=>x.at>=a.at&&x.post&&(!x.prepared||x.bridge>=x.post)&&x.card&&!x.fallback&&!x.failed&&!x.chart?.error)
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
