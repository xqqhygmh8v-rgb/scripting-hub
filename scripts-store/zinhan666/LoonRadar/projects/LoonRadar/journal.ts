// 按尺寸与实例记录启动、提交和返回
import type { Run } from './lifecycle'
import { radarVersion, radarBuild, get, hour, memo, packWake, patchWake750, raw525, recent, sizes501, unpackWake, versioned, wakeKey } from './storage'

export const pendingWake=new WeakMap<Run,{snapshot?:boolean,direct562?:boolean}>()

export function updateWake(run:Run,flags:{before812?:boolean,stat812?:number,returned?:boolean,snapshot?:boolean,direct562?:boolean,skip?:boolean}){
 const key='wake500'+run.size,packed=wakeKey(key)
 if(patchWake750(packed,run.tag,flags))return
 const data=raw525(packed)
 if(data?.version===radarVersion&&Number.isSafeInteger(data.anchor)&&Array.isArray(data.rows)){
   const i=data.rows.findIndex((w:any)=>Array.isArray(w)?data.anchor+w[0]+'-'+w[3]===run.tag:w?.tag===run.tag)
   if(i<0)return
   const row=unpackWake(data.rows[i],data.version,data.anchor)
   data.rows[i]=packWake({...row,...flags},data.anchor)
   memo(packed,data)
   return
 }
 const rows=get(key),row=Array.isArray(rows)&&rows.find(w=>w?.tag===run.tag)
 if(row){Object.assign(row,flags);memo(key,rows)}
}

// A maintenance run requests one reload before the widget extension starts.
// This short-lived record points to the existing authenticated, epoch-scoped cache.
// A size change on one widget must not consume the handoff for another family.
export const deliveryKey546='manual451.delivery546'

// Compact on-device event journal. Each logical slot has its own bounded
// history. No tunnel names, policy names, IPs, raw parameters or response bodies.
export const slotsV53=['默认','p1','p2','p3','p4']
export const priorRuns531=new WeakMap<Run,any>()
export const flightV53=new WeakMap<Run,any>()
export const ownDiagV53=new WeakMap<Run,any>()
export const logPrefixV53='manual451.trace530.'
export const validKeyV53=(key:string)=>/^(小|中|大|竖屏)\.(默认|p[1-4])$/.test(key)
export const timeV53=(at:number)=>Number.isFinite(at)&&at>0?new Date(at).toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'})+'.'+String(at%1000).padStart(3,'0'):'—'
export const shortV53=(id:string)=>id?String(id).replace(/\D/g,'').slice(-5):'—'

// Store one current row and rotate it only once when a new run starts.
// Updating an older callback must never move the latest row backwards.
const depthV53=(key:string)=>key==='batch'?12:8

export function rowV53(key:string){
 const r=get(logPrefixV53+key)?.[0]
 return r?.v===radarVersion&&recent(r.at,48*hour)&&typeof r.id==='string'&&Number.isSafeInteger(r.seq)&&r.seq>=0?r:null
}
const prevKeyV53=(key:string,n:number)=>key+'.r'+n%(depthV53(key)-1)

export function targetV53(key:string){
 const r=rowV53(key)
 return Number(r?.end?r.next:r?.target)||0
}

export function journalV53(key:string,head=rowV53(key)):any[]{
 if(!head)return []
 const rows=[head]
 for(let n=head.seq-1;n>=0&&n>head.seq-depthV53(key);n--){
    const r=rowV53(prevKeyV53(key,n))
    if(r?.seq===n&&r.at<=head.at&&r.id!==head.id)rows.push(r)
 }
 return rows
}

function writeV53(key:string,x:any,head=rowV53(key)){
 if(!recent(x.at,48*hour))return false
 if(head?.id===x.id)x.seq=head.seq
 else if(x.seq!=null){
   if(!head||head.seq<=x.seq||head.seq-x.seq>=depthV53(key))return false
   const prior=prevKeyV53(key,x.seq)
   return rowV53(prior)?.id===x.id&&memo(logPrefixV53+prior,[x])
 }else{
   if(head?.at>x.at)return false
   if(head)memo(logPrefixV53+prevKeyV53(key,head.seq),[head])
   x.seq=head?head.seq+1:0
 }
 return memo(logPrefixV53+key,[x])
}

// Device measures the extension process, including other scripts, not Loon.
// One bounded pair at the two existing submission checkpoints, no polling.
// Values use tenths of MiB. Zero headroom can also mean unavailable.
function extensionFootprint813(){
 let used=-1,remaining=-1
 try{
   const n=Device.processMemoryUsage
   if(typeof n==='number'&&Number.isSafeInteger(n)&&n>0&&n<=1099511627776)used=Math.round(n/104857.6)
 }catch{}
 try{
   const n=Device.availableMemory
   if(typeof n==='number'&&Number.isSafeInteger(n)&&n>0&&n<=1099511627776)remaining=Math.round(n/104857.6)
 }catch{}
 return used<0&&remaining<0?undefined:[used,remaining]
}
export function stepV53(run:Run,stage:string,i:any={}){
 try{
  if(!sizes501.includes(run.size))return
  const now=Date.now()
  let x=flightV53.get(run)
  if(!x){
   if(stage!=='启动')return
   x={v:radarVersion,build810:radarBuild,id:run.tag,at:run.begin,key:run.size+'.'+run.slot,source:['常规','打开脚本','维护同步','节点流量','切换统计范围','基础按钮','下载轻测','下载深测','IP 检测','节点延迟','尺寸协同','疑似点击联动','版本升级','快照逾期','保存授权','强制重读','流媒体分区','AI 分区','更换测速组','竖屏恢复','手动重提','重提联动','短时再启动'].includes(run.source)?run.source:'其他',
      batch:run.handoff546?.id,expected:run.handoff546?.basic||run.handoff546?.partAt,
      tap:run.tapAt||undefined,target:run.targetAt||undefined,cold:run.cold||undefined}
   const context=priorRuns531.get(run)
   if(run.trial)x.trial=run.trial
   if(context?.retry750)x.retry750=true
   if(context?.stale)x.stale531=context.stale
   if(context?.replay)x.replay531=context.replay.id
   flightV53.set(run,x)
  }
  if(x.end)return
  if(stage==='基础读取')x.read=now
  else if(stage==='分项补采'){
    x.repair710=i.mode+(i.complete?' · 已读回完整统计':' · 未取得同批完整统计')
    return // Emit with the next normal checkpoint, no extra keychain write.
  }
  else if(stage==='实例读毕'){
    x.readEnd=now;x.readAt=i.basic||0;x.origin=['小','中','大','竖屏','维护','手动','分项','完整'].includes(i.path)?i.path:'其他';x.sample=i.sample||0
    x.kind=i.kind==='all'||i.kind==='regular'?i.kind:undefined;x.stat=i.stat||0;x.split=i.split||undefined;x.reuse=i.reuse||undefined
  }else if(stage==='实例组装'){
    x.build=now;x.basic=i.basic||0;x.sample=i.sample||0;x.stat=i.stat||0
    x.kind=i.kind==='all'||i.kind==='regular'?i.kind:undefined;x.board=i.board||0;x.split=i.split||undefined
    x.reuse=i.reuse||x.reuse;x.aligned=i.rebuilt||x.basic!==x.readAt||undefined
    x.ip=i.ip||undefined;x.speed=i.speed||undefined;x.latency=i.latency||undefined
    x.repeat600=i.repeat600||undefined;x.rankWait600=i.rankWait600||undefined;x.dataReady600=i.dataReady600
    x.direct540=i.direct540||undefined;x.layout=i.layout;x.platform=i.platform||undefined;x.pending=i.pending||undefined
  }else if(stage==='已提交'){
    // A rejected composite and its native retry share a run. No retry
    // may inherit a bridge checkpoint made for another layout or sample.
    if(x.post){
      if(i.fallback)x.originalPost=x.post
      x.bridge=undefined;x.rankWake812=undefined;x.terminal810=undefined
    }
    x.ip=i.ipSample560||i.ipHistory580||x.ip;x.speed=i.speed?.rev||x.speed;x.latency=i.latencyAt||x.latency
    x.speedSample710=i.speed?.sampleAt710
    x.speedFailed710=['测速未完成','沿用历史'].includes(i.speed?.reason)||undefined
    x.post=now;x.next=i.date||0;x.fallback=!!i.fallback
    x.held814=!i.fallback&&i.plan?.date===x.next&&x.target===x.next&&i.plan.held814>0?i.plan.held814:undefined
    // Another slot may replace the size-wide plan before this one wakes.
    if(i.plan){
      x.why=i.plan.why;x.rounds=i.plan.rounds||undefined
      x.delays=i.plan.delays||undefined;x.failures=i.plan.failures||undefined
    }
    x.outage812=!i.fallback&&i.card&&i.outage812||undefined
    x.history812=x.outage812?i.history812:undefined
    x.chart=i.fallback?undefined:i.chart
    x.ip808=(run as any).ip808
    x.render760=i.fallback?undefined:i.render760
    // Preserve the first cooldown cause and the last stale-header response
    // through ring rotation. No extra storage operations, images or payloads.
    const large807=run.size==='大'
    if(!run.trial&&i.card&&!i.fallback&&!i.chart?.error&&(large807||run.size==='竖屏'&&i.chart?.route630)){
      const prior=(run as any).priorView760?.trace805
      const d=x.render760
      const cause=d?.until>now&&d.until<=now+900000?
        prior?.cause?.until===d.until?prior.cause:
        d.stage&&d.stage!=='暂用原生'?{at:now,until:d.until,stage:d.stage,attempts:d.attempts,reject806:d.reject806,repeat807:d.repeat807,issue809:d.issue809}:undefined:
        !d?.attempts&&prior?.cause?.stage==='异步返回'&&prior.cause.until<=now&&now-prior.cause.until<900000?prior.cause:undefined
      const tap=run.staleTap&&run.source==='基础按钮'&&run.tapAt&&run.tapAt!==prior?.tap?.at?
        {at:run.tapAt,post:now,route:large807?(d?.used?'分层':'原生'):i.chart.route630,reason:i.chart?.note630,attempts:d?.attempts||0,
          used:d?.used}:prior?.tap&&recent(prior.tap.at,hour)?prior.tap:undefined
      x.trace805=cause||tap?{cause,tap}:undefined
    }
    const context=priorRuns531.get(run)
    // A normal layout can catch up via the routine cache or at final alignment.
    // Use the actual submitted clock and the previous slot's clock, not the layout label.
    const prev=context?.previous
    // Only a completed predecessor in this slot can identify a host burst.
    // A repeat outside two seconds consumes the hint, never a sliding lease.
    x.burst802=i.card&&!i.fallback&&i.tapBasic&&prev?.basic===i.tapBasic&&prev.card&&
      !run.trial&&!run.tapAt&&!run.id&&run.source==='常规'&&['大','竖屏'].includes(run.size)&&
      prev.returnedAt>=prev.at&&prev.returnedAt<=run.begin&&run.begin-prev.returnedAt<=2000||undefined
    const advance531=run.source==='常规'&&['大','竖屏'].includes(run.size)&&x.build&&
      prev?.card&&recent(prev.at,86400000)&&prev.basic>0&&run.begin-prev.basic>=900000&&
      i.tapBasic>prev.basic&&i.tapBasic<run.begin&&recent(i.tapBasic,300000)&&
      x.stat>0&&x.stat<=i.tapBasic&&recent(x.stat,300000)
    x.protected531=i.card&&!i.fallback&&i.tapBasic?context?.anchor||
        (advance531||context?.repeat===i.tapBasic||ownDiagV53.get(run)?.catchup555||run.staleTap||(run as any).reshow531?now:undefined):undefined
    x.state620=i.card&&!i.fallback?(i.tapBasic?x.sample:i.state551)||0:0
    x.card=!!i.card;x.basic=i.fallback?0:i.tapBasic||0;x.part=i.part558||0;x.board=i.boardAt||x.board
    x.code=!i.fallback&&!i.chart?.error&&i.card&&/^\d{4}$/.test(i.displayCode)?i.displayCode:undefined
    x.buildMs=i.timing555?.build;x.ready=i.readyAt||now
    // Ignore rapid sibling returns and passive diagnostics. The same
    // execution may rebuild once, so drop any earlier checkpoint first.
    x.ext813=undefined
    if(run.size==='竖屏'&&!run.trial&&x.card&&!x.fallback&&!x.chart?.error&&
       x.chart?.layout811&&x.stat>0&&i.preparedOnly){
      const last=(run as any).priorView760
      if(!(last?.end>0&&last.end<=now&&now-last.end<60000&&last.stat===x.stat&&last.basic===x.basic)){
        x.ext813=extensionFootprint813()
      }
    }
    x.prepared=!!i.preparedOnly
    if(!x.prepared)x.end=now
  }else if(stage==='桥接调用'){
    // Persist the final checkpoint before entering Widget.present. A host can end here.
    x.bridge=i.at;x.rankWake812=i.rankWake812;x.terminal810=i.terminal810||undefined
  }else if(stage==='提交返回'){
    if(!x.post)return
    x.end=i.returned??now;x.prepared=false
    if(x.ext813?.length===2){
      const after=extensionFootprint813()
      if(after)x.ext813.push(...after)
    }
    if(x.trace805?.tap&&x.trace805.tap.at===run.tapAt&&x.trace805.tap.post===x.post&&!x.trace805.tap.end)
      x.trace805.tap={...x.trace805.tap,end:x.end}
  }else if(stage==='执行异常'||stage==='简化提交失败'){
    x.failed=x.failed||now
    if(stage==='简化提交失败')x.doubleFail=true
  }else if(stage!=='启动')return
  x.stage=stage
  writeV53(x.key,x)
 }catch{}
}

export function batchV53(token:string,at:number,source:string,patch:any){
 try{
   if(!token||!recent(at,48*hour))return
   const head=rowV53('batch')
   const opening=patch.event==='分项恢复后补发'||patch.event==='进入维护'||patch.event==='重载失败后重试'||patch.event==='5 分钟内去重'||patch.event==='未配置授权'||patch.event==='维护未开启'
   const old=head?.id===token?head:head&&!opening?journalV53('batch').find(b=>b.id===token):null
   if(head&&!old&&!opening)return
   writeV53('batch',{v:radarVersion,id:token,at,source,...old,...patch},head)
 }catch{}
}

export function triggerV53(reason:string){
 const at=Date.now()
 batchV53(String(at)+'-'+Math.random(),at,'外部维护',{event:reason})
}

export function reloadV53(token:string){
 try{
  const d=get(deliveryKey546),t=get('tick518')
  if(token&&d?.id===token&&t?.token===token)batchV53(token,t.retry548||t.republished600?d.at:t.at,d.origin,{request:Date.now()})
 }catch{}
}
export function cached535(p:any){return ['首屏复用','复用共享快照','优先渲染'].includes(p.cache)}

export function recordRegular(now:number,ok:boolean,prior:any,pending=false){
  const h=regularHistory(prior.size).filter(x=>!prior.tag||x.tag!==prior.tag)
  const next=[{at:now,tag:prior.tag,pending,candidate:ok,mem:prior.cache==='已写入'?prior.mem:undefined,version:prior.version,ok:ok&&!pending,reused:cached535(prior),basic:prior.basic||0},...h]
  if(!pending)savePoints514(prior.size,next)
  memo('regularLog474'+prior.size,next.slice(0,12))
}

// A terminal bridge deliberately has no return observer. Never promote it
// to a successful receipt or add it to the completed snapshot series.
export function checkpoint812(run:Run,before812:boolean){
  const stat812=before812?flightV53.get(run)?.stat:undefined
  updateWake(run,{before812,stat812})
  const rows=regularHistory(run.size)
  const row=rows.find(x=>x.tag===run.tag&&x.version===run.version)
  if(!row||row.ok)return
  if(before812){delete row.pending;row.before812=true}
  else {delete row.before812;row.pending=true}
  memo('regularLog474'+run.size,rows)
}

// Concurrent presentations of the same size can return in the opposite order.
export function finishRegular562(run:Run,fallback:boolean){
  const rows=regularHistory(run.size)
  const row=rows.find(x=>x.tag===run.tag&&x.version===run.version&&x.pending)
  if(!row)return
  row.ok=!!row.candidate&&!row.failed&&!fallback
  delete row.tag
  delete row.pending
  delete row.candidate
  const reused=row.reused
  delete row.reused
  memo('regularLog474'+run.size,rows)
  if(!row.ok)return
  savePoints514(run.size,rows)
  const key='regular474'+run.size
  if(!reused&&!(versioned(key)?.at>=row.at))memo(key,{at:row.at,version:run.version})
}

export function regularHistory(size='大'):any[]{
  const h=get('regularLog474'+size)
  return Array.isArray(h)?h.filter(x=>x&&recent(x.at,86400000)).slice(0,12):[]
}

export function points514(k:string,version:string,rows:any[],old=get('regularLog474.points.'+version+'.'+k)){
 const points:number[]=(Array.isArray(old)?old:[]).concat(rows.filter(x=>x?.version===version&&x.ok).map(x=>x.basic))
 return Array.from(new Set(points.filter(v=>v>0&&recent(v,86400000)))).sort((a,b)=>b-a).slice(0,120)
}

function savePoints514(k:string,rows:any[]){
 for(const version of new Set(rows.filter(x=>x?.ok&&/^(?:[5-9]|[1-9][0-9]+)[.][0-9]+[.][0-9]+$/.test(x.version)).map(x=>x.version))){
  const key='regularLog474.points.'+version+'.'+k, old=get(key)
  const next=points514(k,version,rows,old)
  if(!Array.isArray(old)||old.length!==next.length||next.some((n,i)=>old[i]!==n))memo(key,next)
 }
}
