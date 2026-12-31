// 节点排行、直连过滤及两种图表布局
import { rankRead818 as read } from './statistics'
import { filter525 } from './statistics'
import { beforeReset, claim526, epoch525, fault520, full525, get, hidden521, hiddenByGate562, hour, memo, priority527, radarVersion, recent, release526, scopeKey, waitForOwner660, within } from './storage'

export function changedStatus535(b:any){
  const current=get('part520.st')
  return !!(current?.at>b?.started&&current.tunnel&&b?.st?.startedAt&&(current.tunnel!==b.st.startedAt||current.scope!==scopeKey(b.st)))
}

export function previousBase(){
  const b=get('basic451')
  if(!b||hidden521(b.started??b.when??0))return null
  if(changedStatus535(b))return null
  if(!recent(b?.when,2*hour)||beforeReset(b.started??b.when)||!Array.isArray(b.rows)||
     b.started>b.when||b.stats?.epoch525&&b.stats.epoch525!==epoch525()||
     b.stats?.epoch525&&b.stats.at510&&b.started&&b.stats.at510!==b.started)return null
  // A board can amend bytes only at the exact same, already authorized cutoff.
  const t=b.stats?.at510===b.started&&b.stats?.neId!=null?(get('nodeBoard510v5.0')||rawBoardV53(0,true)):null
  const verified=t&&t.scope===0&&Array.isArray(t.rows)&&t.at===b.started&&t.kind525===b.stats?.kind525&&
    !t.partial&&!t.drift&&t.id===b.stats.neId&&Number.isSafeInteger(t.down)&&Number.isSafeInteger(t.up)&&t.down>=0&&t.up>=0
  if(verified)return {...b,stats:{...b.stats,downloadBytes:t.down,uploadBytes:t.up}}
  return b
}

// The same in-memory statistics object can advise this ranking pass only.
// No duration is persisted, inherited by siblings or mixed across cutoffs.
export const scanCost750=new WeakMap<object,number>()

export async function widgetBoard526(base:any,end:number,scope:number,size:string,groupOnly=false,
 repair?:{q:BoardNeed814,early?:Early810,onClaim?:(release:()=>void)=>void,active:()=>boolean,allowed:()=>boolean},external?:()=>boolean){
 if(repair&&!repair.allowed())return
 // Only a concurrent, current-tunnel batch for this cutoff is safe to join.
 const shared=groupOnly&&scope===0&&base?.at510>0
 const lock='boardLease526.'+scope,tag=claim526(lock,end,shared?base.at510:undefined)
 const started=Date.now()
 const active=()=>Date.now()<end&&(!external||external())&&(!repair||repair.active())
 const valid=()=>active()&&(!repair||repair.allowed())&&get(lock)?.tag===tag&&Date.now()<end
 const profile={external:!!external,mode:'缓存',ms:0,groups:0,auto750:true,active,valid,repair810:!!repair,early810:repair?.early}
 const record=(note:string)=>memo('flow526.'+size,{at:Date.now(),note:ranges[scope]+' · '+note+' · '+profile.mode+(profile.groups?' '+profile.groups+' 项':'')+(profile.ms?' · 分组查询 '+profile.ms+' ms':'')+' · 总耗时 '+(Date.now()-started)+' ms'})
 if(!tag){
   const peer=!repair?.early&&shared&&size==='竖屏'?get(lock):null
   if(peer?.tag&&peer.boardAt===base.at510&&recent(peer.at,2200)&&peer.until>started){
     // The owner releases the lease only after saving the board. No extra
     // network call or new deadline. Stop waiting before the caller expires.
     const stop=Math.min(end-50,peer.until-200)
     for(const delay of [140,280,420,420,420,420]){
       if(repair&&!repair.allowed())break
       const wait=Math.min(delay,stop-Date.now())
       if(!await waitForOwner660(wait)||get(lock)?.tag!==peer.tag)break
     }
     if(!active())return
     if(flowScope()!==scope||base.epoch525!==epoch525()||hidden521(base.at510)||beforeReset(base.at510)){
       record('已有任务 · 范围变化');return
     }
     const board=savedBoard(scope)
     if(board&&board.id===base.neId&&board.kind525===base.kind525&&board.at<=base.at510){
       record(board.at===base.at510?'已有任务 · 同轮复用':'已有任务 · 沿用缓存')
       return board
     }
     record('已有任务 · 等待复核');return
   }
   record('已有任务或时间不足');return savedBoard(scope)
 }
 try{
   repair?.onClaim?.(()=>release526(lock,tag))
   // A peer may have finished between the initial cache check and claim.
   if(repair){
     const cached=savedBoard(scope,true)
     if(!valid()||end-Date.now()<=420)return
     if(cached&&belongs814(cached,repair.q)&&cached.at>=base.at510&&
        (cached.at>base.at510||repair.q.phase!=='verify'||complete814(cached))){
       progress814(scope)
       return cached
     }
   }
   const collected=await nodeBoard(base,end,scope,profile,groupOnly)
   if(!valid())return
   // Keychain.set can silently decline a write. Prefer the persisted rows
   // when settling a pending pass, including a full maintenance follow-up.
   const receipt=progress814(scope,repair?.q)
   const board=receipt?receipt.stored:collected
   if(!board||board.at!==base.at510)record('待复核')
   else record(board.partial||board.retryMissing?'待复核':board.miss?'部分匹配':'已核对')
   return board
 }catch{
   if(valid()){
     if(repair)progress814(scope,repair.q)
     record('读取失败')
   }
   return
 }
 finally{if(!repair||repair.active())release526(lock,tag)}
}
type FlowRow={kind?:"residual"|"review"|"group",name:string,down:number,up:number}
type Board={independent570?:boolean,tunnel570?:number,scope570?:string,directCount?:number,unverifiedDirect?:boolean,rawDown?:number,rawUp?:number,kind525?:string,epoch525?:string,drift:boolean,reasons:string[],partial:boolean,at:number,id:number,rows:FlowRow[],retryMissing?:number,miss:number,total:number,down:number,up:number,scope:number,from:number}
export const ranges=['当前隧道','今日','近24h']
export function flowScope(){const n=get('nodeBoard510Range');return n===1||n===2?n:0}
export function chooseScope(n:number){return Number.isInteger(n)&&n>=0&&n<3&&memo('nodeBoard510Range',n)}

export function rangeFrom(n:number,at:number){
 if(n===2)return at-86400000
 if(n===1){const d=new Date(at);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()}
 return 0
}

// One small record per range, shared by every family and slot. The tunnel
// and the local date can invalidate a task. A rolling 24 h start cannot.
type BoardNeed814={
 scope:number,id:number,kind:string,epoch:string,tunnel:number|string,day:number,
 since:number,target:number,after:number,verifyAt?:number,phase:'rows'|'verify'
}
const retry814=30000
const needKey814=(scope:number)=>'manual451.board814.'+scope
const sameRange814=(a:BoardNeed814|undefined,b:BoardNeed814)=>!!a&&a.scope===b.scope&&
 a.id===b.id&&a.kind===b.kind&&a.epoch===b.epoch&&a.tunnel===b.tunnel&&a.day===b.day
const belongs814=(b:Board|undefined,q:BoardNeed814)=>!!b&&b.scope===q.scope&&b.id===q.id&&
 (typeof q.tunnel!=='number'||b.at>=q.tunnel)&&
 b.epoch525===q.epoch&&b.kind525===q.kind&&b.from===rangeFrom(q.scope,b.at)
const complete814=(b:Board)=>!b.partial&&!b.drift&&!b.retryMissing&&!b.unverifiedDirect
function liveRange814(q:BoardNeed814,strict=false){
 if(q.scope!==flowScope()||q.epoch!==epoch525()||beforeReset(q.target)||
    q.scope===1&&q.day!==rangeFrom(1,Date.now()))return false
 const part=get('part520.stats'),status=get('part520.st')
 if(hiddenByGate562(q.target,part)||strict&&part?.at>q.target||part?.at>=q.target&&
    (part.value?.neId!==q.id||part.value?.kind525!==q.kind||part.tunnel!==q.tunnel))return false
 return !(status?.at>=q.target&&status.tunnel!==q.tunnel)
}

// Only the shared, read-back cache can retire a request. In particular a
// validated grouped subtotal is useful immediately, but still needs totals.
function progress814(scope:number,failed?:BoardNeed814){
 const key=needKey814(scope),q=get(key) as BoardNeed814|null
 if(!q||failed&&!sameRange814(q,failed)||!liveRange814(q))return
 const board=savedBoard(scope)
 const receipt={stored:board&&belongs814(board,q)?board:undefined}
 const covered=board&&receipt.stored&&board.at>=q.target
 // Back off only after an owned read against this exact cutoff.
 if(!covered&&failed?.target!==q.target)return receipt
 const verified=covered&&complete814(board)
 if(covered&&!verified&&q.phase==='verify'&&!failed&&q.verifyAt)return receipt
 const after=covered?0:Date.now()+retry814
 const last=get(key)
 if(!sameRange814(last,q)||last.target!==q.target||last.since!==q.since)return
 memo(key,verified?null:{...q,after,verifyAt:covered?Date.now():undefined,phase:covered?'verify':'rows'})
 return receipt
}

// undefined = keep ordinary collection. null = skip this old/unsafe cutoff.
// A warm provisional board can still be verified by normal full collection.
export function boardNeed814(s:any,scope:number,tunnel:number|string,trackWarm=false):BoardNeed814|null|undefined{
 if(!s||!scope&&!s.nodes||s.undated525||!Number.isSafeInteger(s.neId)||!s.kind525||!tunnel||
    !recent(s.at510,600000)||s.epoch525!==epoch525())return null
 const now=Date.now(),key=needKey814(scope)
 const q:BoardNeed814={scope,id:s.neId,kind:s.kind525,epoch:s.epoch525,tunnel,
    day:scope===1?rangeFrom(1,s.at510):0,since:now,target:s.at510,after:0,phase:'rows'}
 if(!liveRange814(q))return null
 const board=savedBoard(scope,true),prev=get(key) as BoardNeed814|undefined
 const keep=prev&&sameRange814(prev,q)&&prev.since>0&&prev.since<=now&&!beforeReset(prev.since)&&!hidden521(prev.target)
 if(keep&&prev.target>q.target)return null
 if(keep){q.since=prev.since;q.after=prev.after<=now+retry814?prev.after:0}
 const matched=board&&belongs814(board,q)?board:undefined
 if(matched&&matched.at>q.target)return null
 if(matched&&matched.at===q.target){
   if(complete814(matched)){
     if(keep)progress814(scope)
     return
   }
   q.phase='verify';q.after=0
   q.verifyAt=keep&&prev.target===q.target&&prev.phase==='verify'&&prev.verifyAt&&prev.verifyAt<=now?prev.verifyAt:now
 }else if(matched&&recent(matched.at,600000)&&!keep&&!trackWarm)return
 // Keep the earliest missing time across new primary samples and retries.
 if(!keep||prev.target!==q.target||prev.phase!==q.phase||prev.after!==q.after||prev.verifyAt!==q.verifyAt){
   const last=get(key)
   if(sameRange814(last,q)&&last.since<=now){
     if(last.target>q.target)return null
     if(last.since>0&&!beforeReset(last.since)&&!hidden521(last.target)){
       q.since=Math.min(q.since,last.since)
       if(q.phase==='rows'&&last.after<=now+retry814)q.after=Math.max(q.after,last.after||0)
     }
   }
   if(!memo(key,q))return null
 }
 if(q.after>now)return null
 // A provisional subtotal needs another grouped read plus a total, with
 // a shared cooldown. Do not wait for the target timestamp to change.
 if(q.phase==='verify')return now-(q.verifyAt??now)>=retry814?q:null
 // Newer cutoffs within the original warm window retain the ordinary
 // full pass. A succession of cheap group reads must not displace it.
 if(matched&&recent(matched.at,600000)&&!trackWarm)return
 return q
}

// A single earlier timeline opportunity, never a reload or a background
// promise. The primary deadline stays in the slot's normal plan. Only a
// matching callback with ample time before that deadline can spend it.
const turnKey812=(scope:number)=>'manual451.boardTurn812.'+scope
export function dueBoard812(b:any,scope:number){
 const q=get(needKey814(scope)) as BoardNeed814|undefined
 if(!q||!b?.stats||q.target!==b.started||q.target!==b.stats.at510||q.id!==b.stats.neId||
    q.kind!==b.stats.kind525||q.tunnel!==b.st?.startedAt||!liveRange814(q,true)||
    q.after>Date.now()||!(q.since>0&&q.since<=Date.now())||!recent(q.target,300000))return
 const last=savedBoard(scope,true)
 if(last&&belongs814(last,q)&&last.at>=q.target&&(last.at>q.target||complete814(last)))return
 return q
}
export function planBoard812(b:any,slot:string,primary:number){
 const now=Date.now(),scope=flowScope(),q=dueBoard812(b,scope)
 if(!q||priority527()||!Number.isSafeInteger(primary)||primary-now<150000||now-q.since<60000||
    !recent(q.target,120000)||previousBase()?.when!==b.when)return
 const key=turnKey812(scope),prior=get(key)
 if(prior?.epoch===q.epoch&&recent(prior.at,900000)){
   // A host echo must not slide an earlier request, or move it to a sibling.
   if(prior.slot===slot&&prior.target===q.target&&prior.primary===primary&&prior.at>0&&prior.at<=now&&prior.wake>now)
     return prior.wake as number
   return
 }
 const wake=now+65000
 const turn={at:now,slot,epoch:q.epoch,target:q.target,primary,wake}
 if(!memo(key,turn))return
 const saved=get(key)
 if(saved?.slot===slot&&saved.wake===wake&&saved.target===q.target&&saved.primary===primary)return wake
}
export function boardTurn812(b:any,slot:string,primary:number,wake:number){
 const now=Date.now()
 if(!wake||now<wake||primary-now<=65000||!recent(wake,120000)||priority527())return false
 const scope=flowScope(),turn=get(turnKey812(scope))
 return !!(turn&&turn.slot===slot&&turn.primary===primary&&turn.target===b?.started&&
   turn.wake===wake&&turn.epoch===epoch525()&&dueBoard812(b,scope))
}

// Missed turns do not renew the debt. Reuse only the existing primary
// producer and its cutoff. No early query on a new tunnel or a warm board.
export function overdue817(prior:any,scope:number){
 const s=prior?.stats,q=get(needKey814(scope)) as BoardNeed814|undefined
 if(!q||!s||q.scope!==scope||q.target>s.at510||q.id!==s.neId||q.epoch!==s.epoch525||
    q.kind!==s.kind525||q.tunnel!==prior.st?.startedAt||q.after>Date.now()||
    !(q.since>0&&q.since<=Date.now()-60000)||!liveRange814(q,true)||
    beforeReset(q.since)||hidden521(q.target))return false
 const last=savedBoard(scope,true)
 return !last||!belongs814(last,q)||!recent(last.at,600000)
}

// Read only during a slow or overdue primary scan. This object is private to one
// producer. Never persist unvalidated groups, even on a timeout or reset.
type Early810={failure?:string,onReady?:()=>void,scope:number,at:number,id:number,kind:string,epoch:string,tunnel:number|string,reply:any,close:()=>void}
export function overlap810(prior:any,st:any,at:number,limit:number,scope=0){
 const s=prior?.stats,tunnel=st?.startedAt
 if(!tunnel||prior?.st?.startedAt!==tunnel||scopeKey(prior.st)!==scopeKey(st)||
    !s?.nodes||s.undated525||!Number.isSafeInteger(s.at510)||!Number.isSafeInteger(s.neId)||!s.kind525||s.epoch525!==epoch525()||
    s.at510>=at||at>Date.now()||priority527()||flowScope()!==scope||hidden521(at)||beforeReset(at)||
    scope!==0&&!overdue817(prior,scope))return
 const q=get(needKey814(scope))
 if(q?.after>Date.now()||q?.target>at||recent(savedBoard(scope,true)?.at,600000))return
 const end=Math.min(limit,Date.now()+1200)
 if(end-Date.now()<=420)return
 const key='boardLease526.'+scope,tag=claim526(key,end,at)
 if(!tag)return
 let active=true
 const close=()=>{if(active){active=false;release526(key,tag)}}
 const early:Early810={scope,at,id:s.neId,kind:s.kind525,epoch:s.epoch525,tunnel,reply:undefined,close}
 // No dependency from the primary to this promise. Reacquire and check
 // the lease on admission after the authoritative counters have arrived.
 void (async()=>{
   try{
     const since=rangeFrom(scope,at)
     const args={...filter525(early.kind),...(since?{since:new Date(since).toISOString()}:{}),until:new Date(at).toISOString(),groupBy:'node',limit:50}
     const data=await within(read('loon_request_top',args,undefined,end).catch(e=>{early.failure=fault520(e);return null}),end)
     if(active&&data&&!data.error&&Date.now()<end&&get(key)?.tag===tag&&!priority527()&&flowScope()===scope)
       early.reply=data
     else if(!early.failure)early.failure=Date.now()>=end?'分组超时':data?.error?'分组响应异常':'分组取消'
   }catch{early.failure='分组异常'}finally{close()}
   if(early.reply)early.onReady?.()
 })().catch(()=>{})
 return early
}
export function ready810(e:Early810|undefined,q:BoardNeed814){
 return e&&e.reply&&e.scope===q.scope&&q.phase==='rows'&&e.at===q.target&&e.id===q.id&&
   e.kind===q.kind&&e.epoch===q.epoch&&e.tunnel===q.tunnel?e:undefined
}

// Execute only inside the caller's remaining network window. A fresh
// primary never waits for this operation. Closing the window also fences
// writes if the underlying HTTP call outlives its Promise.race.
export function repairBoard814(s:any,q:BoardNeed814,size:string,limit:number,early?:Early810,full=false){
 const end=Math.min(limit,Date.now()+1200)
 if(end-Date.now()<=420||q.target!==s?.at510||early&&!ready810(early,q))return
 if(q.phase==='verify'&&!q.scope&&(s.split553||s.slowAt700)&&end-Date.now()<800)return
 let open=true
 const allowed=()=>{
   if(!open||Date.now()>=end||priority527()||!liveRange814(q,true))return false
   const current=get(needKey814(q.scope))
   return sameRange814(current,q)&&current.target===q.target&&current.phase===q.phase&&current.verifyAt===q.verifyAt&&current.after<=Date.now()
 }
 let release:(()=>void)|undefined
 const onClaim=(stop:()=>void)=>{release=stop}
 const work=widgetBoard526(s,end,q.scope,size,q.phase==='rows'&&(!full||!!early),{q,early,onClaim,active:()=>open,allowed})
   .catch(()=>undefined).finally(()=>{release=undefined})
 // Only wait on a confirmed repeat. Yield to a primary published by
 // another owner, even when this HTTP call is still suspended.
 const wait=async()=>{
   const done=work.then(()=>true)
   while(open&&Date.now()<end){
     const now=Date.now()
     if(await within(done,Math.min(end,now+160)))return
     if(Date.now()<=now||Date.now()>=end||priority527()||get('part520.stats')?.at>q.target||
        get('partial520')?.at>q.target||get('basic451')?.started>q.target)return
   }
 }
 return {work,wait,close:()=>{if(open){open=false;release?.();release=undefined}}}
}

// Keep MCP totals intact for tunnel counters and consistency checks.
// Compose both layouts and the details page from the same local view.
export function includeDirectV53(){return get('manual451.includeDirect530')===true}

export function setDirectV53(on:boolean){
 return memo('manual451.includeDirect530',on)&&includeDirectV53()===on
}
const isDirectV53=(s:string)=>/^DIRECT$/i.test(typeof s==='string'?s.trim():'')

function visibleBoardV53(b:Board|undefined):Board|undefined{
 if(!b||!Array.isArray(b.rows)||!b.rows.every(r=>r&&typeof r.name==='string'&&Number.isFinite(r.down)&&Number.isFinite(r.up)))return
 if(includeDirectV53())return b
 const direct=b.rows.filter(r=>!r.kind&&isDirectV53(r.name))
 if(!direct.length&&(b.directCount===0||b.directCount==null&&!b.rows.some(x=>x.kind)))return b
 const keep=b.rows.filter(r=>r.kind||!isDirectV53(r.name))
 const sum=(a:FlowRow[],k:'up'|'down')=>a.reduce((n,r)=>n+r[k],0)
 const down=b.down-sum(direct,'down'),up=b.up-sum(direct,'up')
 const exact=direct.length===(b.directCount??direct.length)&&direct.length>0&&!b.drift&&!b.partial&&
   down===sum(keep,'down')&&up===sum(keep,'up')&&down>=0&&up>=0
 const rows=exact?keep:keep.filter(r=>!r.kind)
 const d=sum(rows,'down'),u=sum(rows,'up')
 const reasons=[...(b.reasons||[]),exact?'已扣除直连':'直连差额待核，仅列已核对节点']
 return {...b,rows,down:d,up:u,total:d+u,reasons,partial:!exact||b.partial,
   unverifiedDirect:!exact,rawDown:b.down,rawUp:b.up}
}
// A grouped subtotal never enters the verified ranking or total-counter store.
const subKey570='nodeBoard510v570.0'
export function savedBoard(scope=flowScope(),partial=false,compare816=false){
 const normal=rawBoardV53(scope)
 if(partial&&!scope){
   const x=get(subKey570)
   if(x?.independent570&&x.partial&&x.scope===0&&Array.isArray(x.rows)&&x.rows.length&&recent(x.at,2*hour)&&validSubtotal818(x)&&
     (compare816||!normal||x.at>normal.at)&&x.epoch525===epoch525()&&!hidden521(x.at)&&!beforeReset(x.at)){
     const ref=get('part520.stats'),st=get('part520.st')
     if(ref?.value&&recent(ref.at,2*hour)&&ref.at===ref.value.at510&&ref.value.epoch525===x.epoch525&&!ref.value.undated525&&
        !beforeReset(ref.at)&&!hiddenByGate562(ref.at,ref)&&ref.value.neId===x.id&&ref.value.kind525===x.kind525&&ref.tunnel===x.tunnel570&&
        ref.scope===x.scope570&&st?.scope===ref.scope&&st?.tunnel===ref.tunnel&&st?.at>=x.at&&(ref.at<x.at||
          ref.at>=x.at&&ref.at<=st.at&&ref.at<=Date.now()&&x.down<=ref.value.downloadBytes&&x.up<=ref.value.uploadBytes))
       return visibleBoardV53(x)
   }
 }
 return visibleBoardV53(normal)
}

function validSubtotal818(x:Board){
 const ok=(n:number)=>Number.isSafeInteger(n)&&n>=0
 return ok(x.at)&&ok(x.id)&&ok(x.down)&&ok(x.up)&&x.rows.every(r=>r&&typeof r.name==='string'&&ok(r.down)&&ok(r.up))
}

// The floor describes accepted data, never desktop adoption. Partition by
// display filter and range. The moving 24 h start is not a new identity.
function floor818(scope:number,base:any,board?:Board){
 const s=base?.stats||get('part520.stats')?.value,t=base?.st?.startedAt
 if(!t||!s||!Number.isSafeInteger(s.neId)||!s.kind525||s.undated525||s.epoch525!==epoch525())return
 const key='nodeBoard510v818.'+scope+'.'+Number(includeDirectV53())
 const identity=JSON.stringify([t,s.neId,s.kind525,scopeKey(base.st),scope===1?rangeFrom(1,Date.now()):0])
 const prior=get(key)
 const floor=prior?.identity===identity&&recent(prior.at,2*hour)&&!beforeReset(prior.at)&&!hidden521(prior.at)?prior.at:0
 if(!board||floor>board.at)return {floor,blocked:!!board&&floor>board.at}
 // Do not let an obsolete family overwrite the active tunnel's floor.
 const state=get('part520.st'),ref=get('part520.stats')
 if(board.at>floor&&state?.tunnel===t&&state.scope===scopeKey(base.st)&&ref?.value?.neId===s.neId&&
    ref.value.kind525===s.kind525&&ref.tunnel===t&&ref.scope===state.scope&&
    !beforeReset(board.at)&&!hidden521(board.at)&&board.epoch525===epoch525()){
    const current=get(key)
    if(current?.identity===identity&&current.at>board.at&&recent(current.at,2*hour)&&!beforeReset(current.at)&&!hidden521(current.at))
      return {floor:current.at,blocked:true}
    if(!memo(key,{identity,at:board.at}))return {floor,writeFailed:true}
    const actual=get(key)
    if(actual?.identity===identity&&actual.at>board.at)return {floor:actual.at,blocked:true}
    return {floor:board.at,writeFailed:actual?.identity!==identity||actual.at!==board.at}
 }
 return {floor}
}

export function selectBoard816(scope:number,base:any,live?:Board,lookup=savedBoard){
 const best=lookup(scope,true,true),sub=best?.independent570?best:undefined
 const normal=sub?lookup(scope,false):best
 const stats=base?.stats,tunnel=base?.st?.startedAt
 const epoch=epoch525()
 let board:Board|undefined
 for(const b of [normal,live?.independent570?undefined:live,sub]){
   if(!b||!Array.isArray(b.rows)||b.scope!==scope||scope===1&&b.from!==rangeFrom(1,Date.now())||!recent(b.at,2*hour)||
      b===live&&(beforeReset(b.at)||hidden521(b.at))||
      b.epoch525&&b.epoch525!==epoch||stats?.epoch525&&stats.epoch525!==epoch||
      tunnel&&b.at<tunnel||stats&&(b.id!==stats.neId||b.kind525!==stats.kind525))continue
   const independent=!!b.independent570
   if(independent&&(!tunnel||scope!==0||!b.partial||b.tunnel570!==tunnel||b.scope570!==scopeKey(base.st)))continue
   if(!stats||b.at>stats.at510){
     if(!independent||!(base.times?.st>=b.at))continue
   }else if(!scope&&(b.at<stats.at510||independent)&&
     ((b.rawDown??b.down)>stats.downloadBytes||(b.rawUp??b.up)>stats.uploadBytes))continue
   if(!board||b.at>board.at||b.at===board.at&&complete814(b)&&!complete814(board))board=b
 }
 const guard=floor818(scope,base,board)
 const rejected=guard?.blocked?board?.at:undefined
 if(guard?.blocked)board=undefined
 const raw=!scope&&!sub?get(subKey570):undefined
 const exclusion=raw?.at&&!hidden521(raw.at)&&!beforeReset(raw.at)?(!recent(raw.at,2*hour)?'小计过期':
   raw.tunnel570!==tunnel?'隧道变化':raw.scope570!==scopeKey(base.st)?'范围变化':'小计校验未通过'):undefined
 return {board,normalAt:normal?.at,independentAt:sub?.at,selected:board?.at,liveAt:live?.at,
   floor:guard?.floor,rejected,exclusion:guard?.blocked?'禁止回退':guard?.writeFailed?'下限写入失败':exclusion,
   reason:!board?'无适用榜':board.independent570?'独立小计':board===normal?'常规缓存':'本轮排行'}
}

// Strictly presentation-only. No writes to the floor, board store, repair
// queue or receipts. Never infer an identity from an outage or a range total.
// Display-only identity. A policy group's selected node can change inside
// a tunnel. Never use it to identify aggregate request counters or an IP.
export function historicalRef836(base:any,p=get('partial520')){
 const t=base?.started,st=base?.st
 if(!t||!st?.startedAt||base.complete||base.stats||base.outage812||base.when||
    base.times?.st!==t||!recent(t,hour/2)||beforeReset(t)||hidden521(t))return
 const state=get('part520.st'),part=get('part520.stats'),s=part?.value
 const at=part?.at,scope=scopeKey(st),tunnel=st.startedAt,epoch=epoch525()
 const q=p?.sample816
 if(p?.version!==radarVersion||p.at!==t||p.times?.st!==t||q?.at!==t||q.epoch!==epoch||
    q.tunnel!==tunnel||q.scope!==scope||p.times.stats!=null&&p.times.stats!==at)return
 if(!state||state.at!==t||state.tunnel!==tunnel||state.scope!==scope||
    state.value?.startedAt!==tunnel||scopeKey(state.value)!==scope||
    !s||part.disabled||part.tunnel!==tunnel||part.scope!==scope||s.at510!==at||
    !Number.isSafeInteger(at)||at<tunnel||at>=t||!recent(at,2*hour)||beforeReset(at)||hidden521(at)||
    s.epoch525!==epoch||s.undated525||s.kind525!==(full525()?'all':'regular')||
    ![s.neId,s.count,s.downloadBytes,s.uploadBytes].every(v=>Number.isSafeInteger(v)&&v>=0))return
 const latest=get('basic451')
 if(latest?.started>at)return
 if(latest?.started===at&&(latest.st?.startedAt!==tunnel||scopeKey(latest.st)!==scope||
    latest.stats?.undated525||!['at510','epoch525','kind525','neId','count','downloadBytes','uploadBytes'].every(k=>s[k]===latest.stats?.[k])))return
 return {at,ne:s.neId,kind:s.kind525,epoch,tunnel,scope,down:s.downloadBytes,up:s.uploadBytes,count:s.count}
}

export function historicalBoard8311(scope:number,base:any,ref?:{at:number,ne:number,kind:string,epoch:string,tunnel:number,scope:string,down:number,up:number}){
 if(scope!==0||base?.complete||base?.stats||base?.outage812)return
 ref=ref??historicalRef836(base)
 if(!ref||ref.tunnel!==base?.st?.startedAt||
    scopeKey(base.st)!==ref.scope||ref.epoch!==epoch525()||!recent(ref.at,2*hour)||hidden521(ref.at)||beforeReset(ref.at))return
 const b=savedBoard(scope)
 if(!b||b.independent570||b.from!==0||b.epoch525!==ref.epoch||b.id!==ref.ne||b.kind525!==ref.kind||
    b.at<ref.tunnel||b.at>ref.at||!b.rows.length||!validSubtotal818(b)||!Number.isSafeInteger(b.total)||
    b.total!==b.down+b.up||![b.rawDown??b.down,b.rawUp??b.up].every(Number.isSafeInteger)||
    (b.rawDown??b.down)<b.down||(b.rawDown??b.down)>ref.down||(b.rawUp??b.up)<b.up||(b.rawUp??b.up)>ref.up||
    b.rows.reduce((n,r)=>n+r.down,0)>b.down||b.rows.reduce((n,r)=>n+r.up,0)>b.up)return
 const gate=floor818(scope,base)
 if(!gate||gate.floor>b.at)return
 return b
}

// After a full scan timed out, allow one current-cutoff group read. The
// previous counter supplies identity only. Never add its bytes to these rows.
export async function subtotal570(at:number,end:number,owns:()=>boolean,external=false){
 const ref=get('part520.stats'),s=ref?.value,kind=s?.kind525,epoch=epoch525()
 if(!Number.isSafeInteger(s?.neId)||!['all','regular'].includes(kind)||s.undated525||
    s.epoch525!==epoch||s.at510!==ref.at||!recent(ref.at,2*hour)||ref.at>=at||beforeReset(ref.at)||hidden521(ref.at))return
 const guard=()=>{
   if(!owns()||Date.now()>=end||epoch525()!==epoch||flowScope()!==0||hidden521(at)||beforeReset(at))return false
   const st=get('part520.st'),r=get('part520.stats')
   return st?.at===at&&st.tunnel===ref.tunnel&&st.scope===ref.scope&&r?.at===ref.at&&
     r.value?.neId===s.neId&&r.value?.kind525===kind&&get('partial520')?.at===at
 }
 if(!guard()||recent(savedBoard(0,true)?.at,300000))return
 const lock='boardLease526.0',tag=claim526(lock,end)
 if(!tag)return
 try{
   const out=await within(read('loon_request_top',{...filter525(kind),until:new Date(at).toISOString(),groupBy:'node',limit:50},undefined,end,external?guard:undefined,external)
     .catch(e=>{
       if(['检查授权','检查权限','请求留存关闭','先运行设置'].includes(fault520(e))&&guard()&&!(get('access521')?.at>at)){
         memo('access521',{at,disabled:true,cutoff:at})
         memo('part520.stats',{at,disabled:true})
       }
       return null
     }),end)
   const ok=(x:any)=>Number.isSafeInteger(x)&&x>=0
   if(!out||out.error||out.groupBy!=='node'||out.neId!==s.neId||!ok(out.count)||!Array.isArray(out.items)||
      out.items.length!==out.returnedCount||out.returnedCount>50||!out.returnedCount||
       out.groupCount!=null&&(!ok(out.groupCount)||out.groupCount<out.returnedCount))return
   const names=new Set<string>(),rows:FlowRow[]=[]
   let down=0,up=0,count=0
   for(const x of out.items){
     const name=x?.key
     if(typeof name!=='string'||!name.trim()||name.length>256||names.has(name.trim())||!ok(x.count)||!x.count||!ok(x.downloadBytes)||!ok(x.uploadBytes))return
     names.add(name.trim())
     count+=x.count
     if(count>out.count)return
     if(/^REJECT(?:-DROP)?$/i.test(name.trim()))continue
     rows.push({name,down:x.downloadBytes,up:x.uploadBytes})
     down+=x.downloadBytes;up+=x.uploadBytes
   }
   if(!rows.length||!ok(down+up)||!guard()||get(lock)?.tag!==tag||get(subKey570)?.at>=at||(rawBoardV53(0)?.at||0)>=at)return
   const result:Board={independent570:true,partial:true,drift:false,reasons:['独立分组小计'],id:s.neId,kind525:kind,epoch525:epoch,
      at,tunnel570:ref.tunnel,scope570:ref.scope,scope:0,from:0,down,up,total:down+up,miss:0,
      directCount:rows.filter(r=>isDirectV53(r.name)).length,rows:rows.sort((a,b)=>b.down+b.up-a.down-a.up)}
   if(memo(subKey570,result)&&get(subKey570)?.at===at)return result
 }finally{release526(lock,tag)}
}

function rawBoardV53(scope=flowScope(),legacyOnly=false){
 const current=legacyOnly?null:get('nodeBoard510v5.'+scope)
 const old=current?null:get('nodeBoard510v4.'+scope)
 // Only recover old rows whose identity cannot be confused with legacy summary labels.
 const b=(current||(Array.isArray(old?.rows)&&old.rows.every((r:FlowRow)=>r.name!=='待复核'&&r.name!=='其他 / 未归属')?old:undefined)) as Board|undefined
 if(!b)return
 const part=get('part520.stats'),latest=part?.value
 if(latest?.kind525&&b.kind525!==latest.kind525)return
 return !hiddenByGate562(b.at,part)&&!beforeReset(b.at)&&b.scope===scope&&recent(b.at,7200000)&&Array.isArray(b.rows)&&(scope!==1||b.from===rangeFrom(1,Date.now()))?b:undefined
}

export function flowBytes(n:number){
 if(!Number.isFinite(n)||n<0)return '—'
 const i=Math.min(4,Math.floor(Math.log2(Math.max(n,1))/10)),v=n/1024**i
 return v.toFixed(i===0||v>=100?0:v>=10?1:2)+' '+['B','KB','MB','GB','TB'][i]
}

export async function nodeBoard(base:any,end:number,scope=flowScope(),profile={mode:'缓存',ms:0,groups:0},groupOnly=false):Promise<Board|undefined>{
 return visibleBoardV53(await collectBoardV53(base,end,scope,profile,groupOnly))
}

async function collectBoardV53(base:any,end:number,scope:number,profile:{external?:boolean,mode:string,ms:number,groups:number,auto750?:boolean,early810?:Early810,repair810?:boolean,active?:()=>boolean,valid?:()=>boolean},groupOnly:boolean):Promise<Board|undefined>{
 if(!Number.isFinite(base?.neId)||!Number.isFinite(base?.at510))return
 const epoch=epoch525(),kind=base.kind525||(full525()?'all':'regular')
 if(base.epoch525&&base.epoch525!==epoch||base.undated525)return
 const at=base.at510,id=base.neId,from=rangeFrom(scope,at)
 if(hidden521(at)||beforeReset(at)||scope===1&&from!==rangeFrom(1,Date.now()))return
 const args={...filter525(kind),until:new Date(at).toISOString(),...(from?{since:new Date(from).toISOString()}:{})}
 const prev=rawBoardV53(scope)
 const fallback=prev&&(!prev.kind525||prev.kind525===kind)&&prev.id===id&&(scope!==0||prev.at>=at||prev.down<=base.downloadBytes&&prev.up<=base.uploadBytes)?prev:undefined
 if(fallback&&(fallback.at>at||fallback.at===at&&!fallback.partial&&!(fallback.retryMissing??fallback.miss)))return fallback
 const ok=(n:any)=>Number.isSafeInteger(n)&&n>=0
 const valid=(x:any)=>x?.neId===id&&x.nodes&&ok(x.downloadBytes)&&ok(x.uploadBytes)&&ok(x.count)
 let groupDenied=false,preempted818=false
 const denied=(e:any)=>{
   if(fault520(e)==='统计查询占用'){preempted818=true;return true}
   if(!['检查授权','检查权限','请求留存关闭','先运行设置'].includes(fault520(e)))return false
   if(profile.valid&&!profile.valid())return false
   groupDenied=true
   const gate=get('access521')
   if(epoch===epoch525()&&!beforeReset(at)&&!(gate?.at>at)&&!(gate?.cutoff>at)&&!(get('part520.stats')?.at>at)){
     memo('access521',{at,disabled:true,cutoff:at})
     memo('part520.stats',{at,disabled:true})
   }
   return true
 }
 const invalid=()=>preempted818||groupDenied||epoch!==epoch525()||hidden521(at)||beforeReset(at)||!!profile.active&&!profile.active()
 const fetchTotal=(until=end)=>until<=Date.now()||invalid()?undefined:
   within(read('loon_request_stats',args,undefined,until,profile.active).catch(e=>{denied(e);return undefined}),until)
 const s=scope?await fetchTotal(groupOnly?end-110:end):base
 if(invalid()||scope&&(groupOnly||profile.repair810)&&profile.valid&&!profile.valid())return
  if(!valid(s)||Date.now()>=end)return fallback
 const reject533=/^REJECT(?:-DROP)?$/i
 const rankedKeys740=Object.keys(s.nodes)
 const names=rankedKeys740.filter(n=>n&&s.nodes[n]>0&&!reject533.test(n)).sort((a,b)=>s.nodes[b]-s.nodes[a])
 // Only force DIRECT into the capped verification set if it would otherwise be lost.
 const directIndex=names.findIndex(isDirectV53)
 if(directIndex>=12)names.unshift(...names.splice(directIndex,1))
 const reasons=new Set<string>()
 if(names.length>12)reasons.add('超出12节点上限')
 if(rankedKeys740.some(n=>reject533.test(n)&&s.nodes[n]>0))reasons.add('排除拒绝请求')
 const rows:FlowRow[]=[]
 let i=0,ambiguous=0
 async function worker(){
  while(i<Math.min(12,names.length)&&Date.now()<end-120&&!invalid()){
   const name=names[i++]
   try{
    const r=await read('loon_request_stats',{...args,policy:name},undefined,end-100,profile.external?profile.active:undefined)
    if(Date.now()>=end-100)return
    if(!valid(r)||Object.keys(r.nodes).length!==1||r.nodes[name]!==s.nodes[name]||r.count!==s.nodes[name]){if(valid(r)&&Object.keys(r.nodes).length>1)ambiguous++;reasons.add('筛选结果不唯一或计数变化');continue}
    rows.push({name,down:r.downloadBytes,up:r.uploadBytes})
   }catch(e){if(denied(e))return;reasons.add('分项超时或读取失败')}
  }
 }
 // A single node grouping avoids up to twelve policy lookups. Never mix different cutoffs.
 const limit=Math.min(12,names.length)
 // Top groups are ordered by count. A low-volume DIRECT can be outside
 // the first 14, and tied counts can be returned in a different order.
 // Cover the exact candidate window in one call. Keep the same 12 rows
 // and validate the same snapshot, per-node counts and byte totals.
 let groupLimit740=14
 if(limit&&names.length>=12){
   const floor=Math.min(s.nodes[names[0]],s.nodes[names[limit-1]])
   let n=0
   for(const k of rankedKeys740){
     if(s.nodes[k]>=floor&&++n===50)break
   }
   groupLimit740=Math.max(14,n)
 }
 let groupTimeout=false
 async function grouped(snapshot:any,deadline:number){
   const start=Date.now()
   const t=profile.early810?profile.early810.reply:await within(read('loon_request_top',{...args,groupBy:'node',limit:groupLimit740},undefined,deadline,profile.active,profile.external).catch(e=>{
     const fault=fault520(e)
     groupTimeout=fault==='读取超时'
     denied(e)
     return null
   }),deadline)
   if(t?.error==='request_query_timeout')groupTimeout=true
   profile.ms+=Date.now()-start
   if(t?.error||t?.neId!==id||t.count!==s.count||t.groupBy!=='node'||!Array.isArray(t.items)||t.items.length!==t.returnedCount||
      t.groupCount!=null&&(!ok(t.groupCount)||t.groupCount<t.returnedCount))return
   const batch:FlowRow[]=[]
   for(const name of names.slice(0,limit)){
     const matches=t.items.filter((x:any)=>x?.key===name)
     const x=matches[0]
     if(matches.length!==1||x.count!==s.nodes[name]||!ok(x.downloadBytes)||!ok(x.uploadBytes))return
     batch.push({name,down:x.downloadBytes,up:x.uploadBytes})
   }
   if(batch.reduce((a,r)=>a+r.down,0)<=snapshot.downloadBytes&&batch.reduce((a,r)=>a+r.up,0)<=snapshot.uploadBytes)return batch
 }
 // A short platform-reservation pass used to abort even a 640 ms grouping.
 // Bound every branch by the caller's existing deadline. After a hard timeout
 // don't queue twelve policy queries against the same busy request database.
 const left561=end-Date.now()
 // Do not turn a window too short for a grouped read into three
 // concurrent policy scans. Leave the last valid board on its own clock.
 if(profile.auto750&&limit>=2&&left561<=420){
   profile.mode='分组预算不足'
   return fallback
 }
 const groupEnd561=Math.min(end-110,Date.now()+(profile.external?5000:2350))
 const attempt561=(limit>=2||(groupOnly||profile.repair810)&&limit>0)&&left561>420
 const batch=attempt561?await within(grouped(s,groupEnd561),groupEnd561):undefined
 // A server-side timeout may arrive long before our local alarm. Do not
 // turn it into twelve policy reads. A denied query cannot reuse old rows.
 if(preempted818){profile.mode='主统计优先';return fallback}
 if(invalid()){profile.mode='批量不可用';return}
 if(attempt561&&!batch&&(groupTimeout||Date.now()>=groupEnd561-20)){
   profile.mode='批量超时'
   if(!profile.ms)profile.ms=Math.max(0,Date.now()-(end-left561))
   if(epoch!==epoch525()||hidden521(at)||beforeReset(at))return
   const newest=rawBoardV53(scope)
   return newest&&newest.id===id&&newest.at>=at&&newest.kind525===kind?newest:fallback
 }
 if(batch){rows.push(...batch);profile.mode='批量';profile.groups=batch.length}
 else if(limit&&(groupOnly||profile.repair810)){profile.mode='分组待复核';return fallback}
 else if(limit){profile.mode='逐项';await within(worker(),end-100);profile.groups=rows.length}
 if(invalid())return
  const list=rows.slice().sort((a,b)=>b.down+b.up-a.down-a.up)
 
 if(list.length<Math.min(names.length,12))reasons.add('分项未齐')
 const spare=end-Date.now()
 // Save the validated rows as provisional when the remaining slice is
 // shorter than a verification request. Keep the actual time on old data.
 // After a slow tunnel scan the grouped rows are already checked against
 // its cutoff and per-node counts. Leave totals provisional when a second
 // full scan cannot get its normal 2 s budget. The explicit repair
 // exception below is limited to a single bounded totals query.
 // A bounded second pass can afford one totals read only after a
 // validated group. Never run the settlement loop on that budget.
 const single812=!!(profile.repair810&&!groupOnly&&!scope&&batch&&(s.split553||s.slowAt700))
 const slowTunnel710=!scope&&(s.split553||s.slowAt700)&&spare<(single812?650:2000)
 const verifyEnd=spare>1250?end-240:end-35
 const measured=profile.auto750&&!scope&&batch&&profile.ms>=750?scanCost750.get(s):undefined
 // Skip only a clearly undersized repeat of this exact query. Keep the
 // existing partial flag. A measured scan is never evidence for a total.
 const tooShort=!!measured&&verifyEnd-Date.now()<Math.min(1500,measured)*0.85
 const short561=!!batch&&(groupOnly||spare<=300||slowTunnel710||tooShort)
 if(profile.repair810&&profile.valid&&!profile.valid())return
 let final=!names.length?s:short561?undefined:await fetchTotal(verifyEnd)
 const drifted=(v:any)=>v.downloadBytes!==s.downloadBytes||v.uploadBytes!==s.uploadBytes
 const same=(v:any)=>valid(v)&&v.count===s.count&&Object.keys(v.nodes).length===Object.keys(s.nodes).length&&Object.keys(s.nodes).every(k=>s.nodes[k]===v.nodes[k])
 if(invalid()||final&&!same(final))return
 const drift=!!final&&drifted(final)
 // A fixed request start cutoff does not freeze the counters of live connections.
 let settled=false
 if(!single812&&batch&&drift&&end-Date.now()>=650&&scope===flowScope()){
   const check=await grouped(final,Math.min(end-260,Date.now()+650))
   if(preempted818){profile.mode='主统计优先';return fallback}
 if(invalid()){profile.mode='批量不可用';return}
   if(check){
     const confirm=await fetchTotal()
     if(invalid()||confirm&&!same(confirm))return
     if(confirm&&confirm.downloadBytes===final.downloadBytes&&confirm.uploadBytes===final.uploadBytes){
       list.splice(0,list.length,...check.sort((a,b)=>b.down+b.up-a.down-a.up))
       settled=true
       profile.mode='批量复核'
     }
     final=confirm||final
   }
 }
 else if(!single812&&!short561&&(!final||drift)&&end-Date.now()>=(final?150:450)&&scope===flowScope())final=(await fetchTotal(end-35))||final
 if(invalid()||final&&!same(final))return
 if(Date.now()>end)return
 const totals=final||s
 const down=totals.downloadBytes-list.reduce((v,x)=>v+x.down,0),up=totals.uploadBytes-list.reduce((v,x)=>v+x.up,0)
 const moving=!settled&&(drift||!!final&&drifted(final))||down<0||up<0
 if(!final)reasons.add('总量待复核')
 if(moving)reasons.add('统计期间字节变化')
 if(down<0||up<0){list.length=0;reasons.add('分项超过总量，暂不分配')}
 if((down||up)&&!reasons.size)reasons.add('未匹配到节点')
 if(kind==='all'&&s.count>Object.values(s.nodes).reduce<number>((a,n)=>a+Number(n),0)&&(down||up))reasons.add('部分请求无节点信息，可能包含 DoH')
 const result:Board={directCount:names.filter(isDirectV53).length,kind525:kind,epoch525:epoch,drift:moving,reasons:Array.from(reasons),partial:!final||moving,at,id,scope,from,rows:list,retryMissing:Math.max(0,Math.min(12,names.length)-list.length-ambiguous),miss:names.length-list.length,total:totals.downloadBytes+totals.uploadBytes,down:totals.downloadBytes,up:totals.uploadBytes}
 if(down<0||up<0)list.push({kind:'review',name:'待复核',down:totals.downloadBytes,up:totals.uploadBytes})
 else if(down+up)list.push({kind:'residual',name:'未归属',down,up})
 if(epoch!==epoch525())return
 const statsKind=get('part520.stats')?.value?.kind525
 if(statsKind&&statsKind!==kind)return
 const last=rawBoardV53(scope)
 if(last&&last.at>at)return last.id===id?last:undefined
 if(last&&last.id===id&&last.at===at){
  if(!last.partial&&result.partial||last.partial===result.partial&&last.miss<=result.miss&&(!last.drift||result.drift))return last
 }
 if(!list.some(r=>!r.kind)&&names.length&&fallback?.rows.some(r=>!r.kind))return fallback
 const latest=previousBase()
 if(latest?.stats?.neId!==undefined&&latest.stats.neId!==id&&latest.stats.at510>=at)return
 if(invalid()||scope===1&&from!==rangeFrom(1,Date.now())||profile.valid&&!profile.valid())return
 if(!memo('nodeBoard510v5.'+scope,result))return fallback
 return result
}

// Keep the legacy optional strip preference independent of the layout selection.
export function classic561(){return get('manual451.flowClassic561')===true}

export function setClassic561(on:boolean){
 return memo('manual451.flowClassic561',on)&&classic561()===on
}
export function distribution529(){return get('manual451.showDistribution')===true}

export function setDistribution529(on:boolean){
 return memo('manual451.showDistribution',on)&&distribution529()===on
}

export function trafficPercent(v:number,total:number){
 if(!Number.isFinite(total)||total<=0||!Number.isFinite(v)||v<0||v>total)return '—'
 if(!v)return '0%'
 if(v===total)return '100%'
 const pct=100*v/total
 return pct<0.1?'<0.1%':pct>=99.95?'>99.9%':pct.toFixed(1)+'%'
}

export function boardStamp(b:Board,stamp:number,subtotal=false){
 const age=Date.now()-b.at
 const state=!Number.isFinite(age)||age<0||!b.at?'时间待核':age>=3600000?'历史':age>=1200000?'待刷新':age>=600000?Math.floor(age/60000)+' 分钟前':b.independent570||!stamp||Math.abs(b.at-stamp)>60000?'独立采样':''
 const diff=b.independent570?'小计·总量待核':b.unverifiedDirect?(subtotal?'小计·总量待核':'仅已核对'):b.rows.some(r=>r.kind==='review')?'变化中·待复核':b.drift?'变化中':b.partial?'待复核':b.miss?'部分':residualLabel(b)
 return [state,diff==='微量未归属'?'':diff].filter(Boolean).join('·')
}

// Never use display strings as identities. Synthetic rows carry an explicit kind.
export function flowLayout(board:Board|undefined,width:number,room:number,allowBar=false,single=false){
 const valid=(n:number)=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n:0
 width=Math.min(1600,Math.max(100,valid(width)||300))
 room=Math.min(1800,Math.max(0,valid(room)))
 const rows:FlowRow[]=(Array.isArray(board?.rows)?board.rows:[]).filter(r=>r&&typeof r.name==='string').map(r=>({...r,down:valid(r.down),up:valid(r.up)})),total=valid(board?.total??0)
 const sum=(r:FlowRow)=>r.down+r.up
 const nodes=rows.filter(r=>!r.kind).sort((a,b)=>sum(b)-sum(a))
 const other=rows.filter(r=>r.kind)
 const compact=width<274||room<211
 // Compact legend and its header share the same numeric column widths.
 const amount=Math.min(compact?44:52,Math.floor(width*.195))
 const share=Math.min(compact?32:37,Math.floor(width*.135))
 const gutter=compact?3:4,dot=compact?5:6
 const leading=compact?14:room>=252?17:16,space=compact?3:room>=252?5:4
 const barHeight=compact?7:9
 const columns={amount,share,gutter,dot,leading,space,barHeight}
 const budget=Math.max(24,room-(single?(compact?62:70)+space*3:compact?44:52))
 const size=compact?9:single?9.5:10,unit=single?leading+space:compact?23:26
 const nameWidth=Math.max(32,single?width-amount*2-share-4*gutter-dot-3:width-5)
 function fit(r:FlowRow,rank=99){
   // Allow for two regional indicators in a single flag glyph.
   const widthOf=(text:string)=>Array.from(text).reduce((a,c)=>a+(/[il1.,: |]/.test(c)?.39:/[a-z0-9-]/.test(c)?.64:/[A-Z]/.test(c)?.8:/[\u{1F1E6}-\u{1F1FF}]/u.test(c)?.7:1.05),0)
   const widths=r.name.split(/\r\n|[\n\r]/).map(widthOf)
   const linesAt=(font:number)=>widths.reduce((n,w)=>n+Math.max(1,Math.ceil(w*font/nameWidth)),0)
   // Reserve a second line before reducing type for an exceptionally long name.
   let font=size
   while(font>8&&linesAt(font)>(rank<2?3:2))font=Math.max(8,font-1)
   // Never trade a node identifier for the optional row total.
   const showTotal=!single&&width>=230&&widths.length===1&&widths[0]*font<=nameWidth-67
   return {...r,font,lines:linesAt(font),rank,showTotal}
 }
 const candidates=nodes.map(fit).filter(x=>x.lines<=(x.rank<2?3:2))
 let shown:ReturnType<typeof fit>[]=[],used=0
 // Keep the highest ranked rows first. Never shorten an identifier to make it fit.
 const cost=(xs:typeof shown)=>(xs.some(x=>x.kind)&&xs.some(x=>!x.kind)?(single?space+1:3):0)+xs.reduce((a,x)=>a+unit+(x.lines-1)*12,0)
 function assemble(chosen:typeof shown){
   const slice=chosen.slice(),kept=new Set(slice.map(x=>x.rank))
   const rest=nodes.filter((_,i)=>!kept.has(i))
   if(rest.length)slice.push(fit({kind:'group',name:'其余 '+rest.length+' 个节点',down:rest.reduce((a,x)=>a+x.down,0),up:rest.reduce((a,x)=>a+x.up,0)}))
   for(const x of other)if(single||!nodes.length||!total||sum(x)/total>=.001||x.kind==='review')slice.push(fit(x))
   return slice
 }
 const selected:typeof shown=[]
 for(const x of candidates){
   const rows=assemble([...selected,x])
   const maxRows=room>=(single?221:238)?7:6
   if(rows.length<=maxRows&&cost(rows)<=budget-(!single&&allowBar&&width>=240&&selected.length>=2?10:0))selected.push(x)
 }
 shown=assemble(selected)
 used=cost(shown)
 const scale=Math.max(1,...shown.map(sum))
 const amounts=shown.map(sum)
 const pct=amounts.map(x=>trafficPercent(x,total))
 // A capped list still accounts for the full byte total via its residual.
 // Require all twelve verified nodes, including a separately deducted DIRECT.
 const whole=amounts.reduce((a,b)=>a+b,0)===total
 const covered=!!board&&!board.partial&&!board.drift&&!board.retryMissing&&!board.unverifiedDirect&&
   (!board.miss||board.retryMissing===0&&board.reasons?.includes('超出12节点上限')&&
    nodes.length+(board.rawDown!=null?board.directCount||0:0)===12)
 // A filtered subtotal can balance even when the tunnel total is provisional.
 // Its bar uses only verified, non-DIRECT rows. Do not promote the raw board.
 const subtotal=single&&board?.unverifiedDirect&&board.partial&&Number.isSafeInteger(total)&&
   Number.isSafeInteger(board.rawDown)&&(board.rawDown??-1)>=board.down&&Number.isSafeInteger(board.rawUp)&&(board.rawUp??-1)>=board.up&&
   !other.length&&nodes.every(r=>r.name.trim()&&!isDirectV53(r.name))&&new Set(nodes.map(r=>r.name)).size===nodes.length
 const independent=board?.independent570&&board.partial&&!other.length&&nodes.every(r=>r.name.trim())&&new Set(nodes.map(r=>r.name)).size===nodes.length
 const balanced=whole&&(covered||subtotal||independent)
 if(total>0&&balanced&&amounts.every(x=>x/total>=.001&&x/total<.9995)){
   const raw=amounts.map(x=>1000*x/total),parts=raw.map(Math.floor)
   const order=raw.map((x,i)=>({i,frac:x-parts[i]})).sort((a,b)=>b.frac-a.frac||a.i-b.i)
   for(let i=0,left=1000-parts.reduce((a,b)=>a+b,0);i<left;i++)parts[order[i].i]++
   parts.forEach((x,i)=>pct[i]=(x/10).toFixed(1)+'%')
 }
 // Only the classic row meters use the largest row as their denominator.
 const matched=!!board&&Array.isArray(board.rows)&&board.rows.length===rows.length&&
   board.rows.every(x=>Number.isSafeInteger(x.down)&&x.down>=0&&Number.isSafeInteger(x.up)&&x.up>=0)&&
   (!single&&board.down==null&&board.up==null||
     shown.reduce((a,x)=>a+x.down,0)===board.down&&shown.reduce((a,x)=>a+x.up,0)===board.up)
 const pendingResidual=rows.reduce((n,x)=>n+(x.kind==='residual'?sum(x):0),0)>=total*.05
 const distribution=allowBar&&total>0&&balanced&&matched&&!pendingResidual&&amounts.filter(x=>x>0).length>=(single?1:2)&&
   !shown.some(x=>x.kind==='review')&&
   (single||budget-used>=10&&width>=240)?amounts.map(x=>x/total):[]
 return {shown,scale,pct,compact,distribution,single,columns,spacious:budget-used>=(distribution.length?10:0)+shown.length*2}
}

export function residualLabel(b:Board){
 if(b.rows.some(x=>x.kind==='review'))return '待复核'
 const bytes=b.rows.reduce((n,x)=>n+(x.kind==='residual'?x.down+x.up:0),0)
 const ratio=b.total>0?bytes/b.total:0
 return ratio>=.05?'待复核':ratio>=.01?'部分':ratio>=.001?'微量未归属':''
}
