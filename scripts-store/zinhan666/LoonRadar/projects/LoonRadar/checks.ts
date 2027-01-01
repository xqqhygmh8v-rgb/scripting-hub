// 组件取数、快照选择与提交前对齐
import { speedReading } from './client'
import { fits546, recoveredPart560, reusable531 } from './delivery'
import { deliveryKey546, priorRuns531, stepV53 } from './journal'
import { markWidget, routine539, type Run } from './lifecycle'
import { autoRefresh, backlog, cachedRoutes, context, due, ipPlan580, matchedIP780, mediumIP558, primaryReady, readSites548, report, retryTarget, route, sites, workState, type Context } from './platforms'
import { targets } from './probes'
import { basic, peer521, repairHandoff710, sharedBase562 } from './snapshots'
import { radarVersion, readFrame780, beforeReset, epoch525, full525, get, helpers526, hidden521, hour, maintenanceOn, memo, priority527, recent, scopeKey, selection, sizes501, versioned, watched527, within } from './storage'
import { historicalRef836, subtotal570, boardTurn812, overdue817, boardNeed814, changedStatus535, flowScope, previousBase, repairBoard814, savedBoard, widgetBoard526 } from './traffic'

// A presentation-only copy. Never update basic451, merge a prior tunnel,
// issue an action from it or make this a successful maintenance receipt.
// Use the previous complete counters as a single labelled generation.
// Only the view may pair them with a separately validated cached ranking.
function expiredCounters839(b:any){
 const t=b?.started
 if(!t||b.complete||b.stats||b.when||!Array.isArray(b.rows)||b.times?.rows!==t||b.times?.st!==t)return
 const p=get('partial520'),q=p?.sample816
 if(!q||p.times?.rows!==t)return
 const busy=q.busy818==='统计占用'&&q.outcome==='统计查询占用'
 if(!busy&&(!q.chain||!['读取异常','读取超时','查询超时','RPC超时','工具超时','正文超时','等待响应超时','预算耗尽'].includes(q.outcome)))return
 const reference=historicalRef836(b,p)
 if(!reference||recent(reference.at,hour/2))return
 // A failed read cannot advance this generation. Memory and the current
 // policy selection are independent of the historical cumulative counters.
 const old=get('basic451'),r=get('part520.rows')
 if(old?.started!==reference.at||!old.mm||!(old.when>=old.started&&old.when<t)||
    !Array.isArray(old.rows)||r?.at!==t||r.tunnel!==reference.tunnel||
    r.scope!==reference.scope||!Array.isArray(r.value)||selection(r.value)!==selection(b.rows))return
 return {at510:reference.at,count:reference.count,downloadBytes:reference.down,uploadBytes:reference.up,
   active:undefined,reference}
}
export function history812(b:any){
 if(!b?.outage812)return expiredCounters839(b)
 if(b.complete||b.stats||b.st||b.mm||b.rows||b.when||b.partAt||
    !recent(b.started,15000)||beforeReset(b.started))return
 const old=previousBase(),s=old?.stats,at=s?.at510
 if(!s||!old.st?.startedAt||old.st.startedAt>at||!recent(at,1800000)||at!==old.started||
    old.when>=b.started||!s.epoch525||s.epoch525!==epoch525()||s.undated525||s.neId==null||
    ![s.count,s.downloadBytes,s.uploadBytes].every(v=>Number.isSafeInteger(v)&&v>=0))return
 const part=get('part520.stats'),state=get('part520.st'),latest=get('partial520')
 if(!part?.value||part.at!==at||part.value.at510!==at||part.value.epoch525!==s.epoch525||part.value.neId!==s.neId||part.tunnel!==old.st.startedAt||
    part.scope!==scopeKey(old.st)||!state||state.at!==at||state.tunnel!==old.st.startedAt||
    !latest||latest.at!==b.started||latest.version!==radarVersion||beforeReset(at)||hidden521(at))return
 return {at510:at,count:s.count,downloadBytes:s.downloadBytes,uploadBytes:s.uploadBytes,active:undefined,reference:undefined}
}

export function expired541(b:any){
 const s=b?.stats
 return !!b&&(beforeReset(b.started)||changedStatus535(b)||
   !!s&&(s.epoch525&&s.epoch525!==epoch525()||hidden521(s.at510||b.started)))
}

// Check the actual route + sample as one unit. A sibling can revoke a region
// without advancing basic451, or replace the sample in the same millisecond.
export function alignIP780(b:any){
  const prev=b?.report
  if(!b?.st||!b.rows||prev?.routeUnverified)return b
  const sample=readFrame780('ip')
  // A report produced by report() or mediumIP558 is bound even when ip was
  // subsequently removed. Standalone reports have no cache to invalidate.
  if(!sample&&!prev?.bound780)return b
  const match=sample?matchedIP780(b,sample):null
  const fresh=match?.view
  if(!fresh&&!prev?.ip&&!prev?.ipWhen)return b
  const data=fresh||{ip:undefined,ipWhen:0,ipChecked:0,ipRechecked:undefined,failed570:undefined,
    verification:undefined,source:undefined,ipError:'线路待核',matched570:false,cached:true,ipNode780:''}
  const same=prev&&['ipWhen','ipChecked','ipRechecked','failed570','cached','matched570','verification','source','ipError']
    .every(k=>prev[k]===(data as any)[k])&&JSON.stringify(prev.ip)===JSON.stringify(data.ip)
  // Only rebind regions inferred from the exit. Platform and egress evidence are independent.
  let entries=prev?.entries,regions=prev?.regions
  if(entries&&regions)for(let i=0;i<entries.length;i++){
    const v=entries[i]
    if(!v?.via?.startsWith('同一最终节点的 IP 样本'))continue
    const full=match?.platform
    const usable=fresh?.matched570&&!fresh.cached&&!fresh.ipError&&fresh.ip?.code&&
      !/冲突|分歧|待检测/.test((fresh.verification||'')+(fresh.ip.kind||''))&&
      fresh.ipNode780&&fresh.ipNode780===b.paths?.[i]&&full&&full.paths[i]===fresh.ipNode780&&
      v.path===route(full,'site'+i,v)
    const area=usable?'≈'+fresh.ip.code:'—'
    if(v.area===area&&regions[i]===area)continue
    if(entries===prev.entries){entries=entries.slice();regions=regions.slice()}
    entries[i]={...v,area,via:usable?v.via:'出口待核对'}
    regions[i]=area
  }
  if(same&&entries===prev.entries)return b
  return {...b,report:{...prev,...data,bound780:true,entries,regions}}
}

function alignModules580(run:Run,b:any){
  if(!b?.st||!b.rows||b.report?.routeUnverified||!['大','竖屏'].includes(run.size)||run.trial==='F')return b
  const prev=b.report
  const others=(get('dns')?.when||0)>(prev?.dnsWhen||0)||
    ['ai','media'].some(k=>get('write5300.'+k)?.at>=run.begin)
  const match=others?cachedRoutes(b):null
  const next=match?report(match):null
  const newer=next&&((next.dnsWhen||0)>(prev?.dnsWhen||0)||
    next.entries.some((e,i)=>e&&e.when>(prev?.entries?.[i]?.when||0)))
  return alignIP780(newer?{...b,report:next,paths:match!.paths}:b)
}

export function latest502(run:Run,b:any,final=false){
  const switched535=final&&changedStatus535(b)
  if(final&&!switched535&&b?.complete&&b.stats&&(!b.stats.epoch525||b.stats.epoch525===epoch525())){
    const fresh=get('basic451')
    if(fresh?.when===b.when&&fresh?.started===b.started&&fresh?.stats?.neId===b.stats.neId&&
       !beforeReset(b.started)&&!hidden521(b.stats.at510??b.started)&&!(get('partial520')?.at>b.started))return alignModules580(run,b)
  }
  const n=previousBase()
  if(b?.stats?.epoch525&&b.stats.epoch525!==epoch525()){
    markWidget(run,'统计来源已切换',{basic:0,mcp:'部分成功'})
    return {...b,stats:null,complete:false,when:0,partAt:0,times:{}}
  }
  const peer=peer521(b)
  // The counter can advance inside the same partial while a view is being
  // built. Re-open only this generation and preserve all four sample clocks.
  if(!peer&&!switched535&&!b?.complete&&(b?.statsOnly||b?.issue==='请求统计读取超时')&&n&&n.started<b.started&&
     n.started>(b.times?.stats||0)&&!beforeReset(b.started)){
    const updated=peer521(null)
    if(updated?.statsOnly&&updated.started===b.started&&updated.times.stats===n.started&&
       updated.st?.startedAt===b.st?.startedAt&&scopeKey(updated.st)===scopeKey(b.st)&&
       Array.isArray(b.rows)&&selection(updated.rows)===selection(b.rows)&&
       selection(n.rows)===selection(b.rows)&&updated.stats?.neId!=null&&updated.stats.at510===n.started&&
       !updated.stats.undated525&&(!b.stats||updated.stats.neId===b.stats.neId&&updated.stats.kind525===b.stats.kind525)){
      markWidget(run,'对齐分项',{basic:0,statsOnly650:true,mcp:'部分成功',cache:'分项读取'})
      return alignModules580(run,{...b,stats:updated.stats,partAt:n.started,times:{...b.times,stats:n.started}})
    }
  }
  if(peer&&(!n||peer.started>n.started)){
    const routes=cachedRoutes(peer)
    markWidget(run,'对齐分项',{basic:0,statsOnly650:!!peer.statsOnly&&!hidden521(peer.started),mcp:'部分成功',cache:'分项读取'})
    // A partial published while this widget was being assembled does not
    // perform the work intentionally deferred by the original render.
    const direct540=!!(b?.direct540&&peer.statsOnly&&b.st?.startedAt===peer.st.startedAt&&
      b.stats?.epoch525===epoch525()&&peer.times.stats===b.stats.at510)
    return {...peer,direct540,report:routes&&['大','竖屏'].includes(run.size)?report(routes):null,paths:routes?.paths||[]}
  }
  if((!n||n.started<b?.started)&&b&&(switched535||beforeReset(b.started??b.when))){markWidget(run,'隧道已切换',{basic:0,mcp:'降级',note:'等待当前线路快照'});return {...b,complete:false,rows:null,st:null,stats:null,mm:null,report:null,paths:[],when:0,partAt:0,times:{}}}
  if((!n||n.started<b?.started)&&b?.stats&&hidden521(b.stats.at510??b.started??0)){
    markWidget(run,'统计停用',{basic:0,mcp:'部分成功'})
    return {...b,stats:null,complete:false,when:0,partAt:b.times?.st||b.started||0,times:{st:b.started}}
  }
  if(final&&b&&!b.complete&&!switched535&&!beforeReset(b.started)&&
     (!n||n.started<b.started)&&b.times?.st===b.started&&b.times?.rows===b.started)return alignModules580(run,b)
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&['小','中'].includes(run.size)&&!b.report?.routeUnverified){
    const paths=cachedRoutes(n)?.paths
    if(paths&&[6,4,1,9].some(i=>paths[i]!==b.paths?.[i]))return {...b,paths}
  }
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&n.stats?.neId===b.stats?.neId&&['大','竖屏'].includes(run.size)&&!b.report?.routeUnverified&&n.rows&&b.rows&&scopeKey(n.st)===scopeKey(b.st)&&selection(n.rows)===selection(b.rows)){
    const routes=cachedRoutes(n)
    if(routes){
      // Keep a fresh read before assembly. Skip rebuilding unchanged location
      // details and egress metadata when all evidence times are unchanged.
      const samples=readSites548(routes)
      if(b.report?.entries?.length===sites.length&&Array.isArray(b.report.why)){
        const ip=get('ip'),dns=get('dns')
        if(!((ip?.failedAt||0)>(b.report.failed570||0)||(ip?.checked||ip?.when||0)>(b.report.ipChecked||0)||(dns?.when||0)>(b.report.dnsWhen||0)||
          samples.frameSites548!.some((e,i)=>e&&e.when>(b.report.entries[i]?.when||0))))return b
      }
      const current=report(samples)
      if((current.failed570||0)>(b.report?.failed570||0)||(current.ipChecked||0)>(b.report?.ipChecked||0)||(current.dnsWhen||0)>(b.report?.dnsWhen||0)||current.entries.some((e,i)=>e&&e.when>(b.report?.entries?.[i]?.when||0))){
        const q=backlog(samples)
        markWidget(run,'对齐检测结果',{retryAt:retryTarget(samples),untested:q.pending,unresolved:q.missing>0,pending:q.pending+q.missing})
        return {...b,report:current,paths:routes.paths}
      }
    }
  }
  if(!n||!b||b.waiting562&&n.started<b.waiting562||n.when<Number(b.when||0)||n.started<(b.started||0)||n.started===b.started&&n.when<=b.when)return b
  const changed=n.stats?.neId!==b.stats?.neId||scopeKey(n.st)!==scopeKey(b.st)||!Array.isArray(b.rows)||selection(n.rows)!==selection(b.rows)
  const large=['大','竖屏'].includes(run.size)
  // A compact tile needs policy paths too, including when a peer published
  // routes during this render. Never carry the old path across a policy change.
  const matched=cachedRoutes(n)
  const routes=large&&matched?readSites548(matched):matched
  const sync=large&&routes?report(routes):null
  const q=large?backlog(routes):null
  markWidget(run,'对齐最新快照',{basic:n.when,statsOnly650:false,mcp:'正常',cache:'复用共享快照',...(q?{retryAt:retryTarget(routes),untested:routes?q.pending:12,unresolved:q.missing>0,pending:q.pending+q.missing}:{}),...(changed?{changed:true,note:'提交前线路变化'}:{})})
  // basic451 stores a complete generation without transient per-part metadata.
  // Retaining b.times here could pair a new uptime with an older status clock.
  const times=n.times||{st:n.started,stats:n.stats?.at510||n.started,mm:n.started,rows:n.started}
  return {...b,...n,outage812:false,times,partAt:times.stats||n.started,issue:'',reused:true,fresh:true,complete:true,...(changed||routes?{report:sync,paths:routes?.paths}:{})}
}

async function widgetBase562(run:Run,end:number,known:number,launch?:(st:any,rows:any[],at:number)=>void){
 // An upgrade token is passive. Join the in-flight reader without delaying
 // a real button action or reusing the result of an unrelated intent.
 const passive=run.source==='版本升级'||!run.id&&['常规','打开脚本'].includes(run.source)
 if(run.tapAt||!sizes501.includes(run.size)||!passive)
   return basic(end,run.size)
 // Collapse duplicate portrait wakes after consecutive real failures.
 // Never renew a partial, skip a due target or compete with an active producer.
 if(run.size==='竖屏'&&run.source==='常规'&&!run.id&&!run.trial&&!run.handoff546&&
    !(run.targetAt&&run.targetAt<=run.begin)&&!priority527()){
   const p=peer521(null),q=p?.sample816
   if(p?.statsOnly&&p.stats&&p.stats.at510===p.times.stats&&p.stats.epoch525===epoch525()&&q?.owner==='竖屏'&&q.streak>=2&&q.at===p.started&&
      q.epoch===epoch525()&&q.scope===scopeKey(p.st)&&q.tunnel===p.st.startedAt&&
      ['查询超时','读取超时','预算耗尽'].includes(q.outcome)&&recent(q.at,60000)&&
      !hidden521(q.at)&&!(get('basic451')?.started>=q.at)&&!(get('manual451.primary818')?.until>Date.now())){
     const begin=Date.now(),limit=Math.min(end,begin+1200)
     let result='重复唤醒复用'
     let reason822=begin-q.at<15000?'距失败不足15秒':flowScope()!==0?'非当前隧道范围':
       recent(savedBoard(0,true)?.at,300000)?'已有近期排行':limit-begin<950?'剩余窗口不足':''
     if(!reason822){
       const active=()=>Date.now()<limit&&!priority527()&&!(get('basic451')?.started>=q.at)&&
         !(get('manual451.primary818')?.until>Date.now())&&get('diag452'+run.size)?.tag===run.tag
       const attempt='manual451.rankAttempt821'
       if(!active())reason822='主查或优先任务占用'
       else if(get(attempt)?.at===q.at)reason822='本代已尝试'
       else if(!memo(attempt,{at:q.at}))reason822='登记失败'
       else{
         const sub=await within(subtotal570(q.at,limit,active).catch(()=>undefined),limit)
         reason822=sub?.at===q.at?'已保存':Date.now()>=limit?'窗口截止':'未取得有效结果'
         result=sub?.at===q.at?'重复唤醒独立小计':'重复唤醒小计未齐'
       }
     }
     if(get('partial520')?.at===q.at&&get('part520.stats')?.at===p.times.stats&&get('part520.st')?.at===q.at&&!(get('basic451')?.started>=q.at)&&q.epoch===epoch525()&&!beforeReset(q.at)&&!hidden521(q.at)){
       ;(run as any).rank817={scope:flowScope(),result,reason822,age822:begin-q.at,ms:Date.now()-begin}
       return {...p,joinedStatsOnly:true,partAt:p.times.stats||0,fresh:false,reused:true}
     }
   }
 }
 return sharedBase562(run.size,end,known,stage=>markWidget(run,stage,{joined562:true}),launch,
   run.size==='竖屏'&&run.source==='常规'&&!run.trial&&!run.id?run.slot:undefined)
}

// A data generation is independent of the host's callback lifetime. Only
// routine, recent full portrait samples are eligible for this shortcut.
function portraitSample813(run:Run,b:any){
 const producer=b?.producer813,s=b?.stats
 if(run.size!=='竖屏'||run.source!=='常规'||run.trial||run.handoff546||!routine539(run)||
    b?.owner!=='竖屏'||producer?.version!==radarVersion||!['默认','p1','p2','p3','p4'].includes(producer.slot)||
    !recent(b.started,90000)||b.when>run.begin||run.targetAt>b.when&&run.targetAt<=run.begin||
    !reusable531(b)||expired541(b)||s.undated525||!['all','regular'].includes(s.kind525)||!Number.isSafeInteger(s.neId)||
    ![s.count,s.downloadBytes,s.uploadBytes].every(x=>Number.isSafeInteger(x)&&x>=0))return false
 const stats=get('part520.stats'),rows=get('part520.rows'),scope=scopeKey(b.st)
 if(![stats,rows,get('part520.st')].every(p=>p?.at===b.started&&p.tunnel===b.st.startedAt&&p.scope===scope))return false
 if(stats.disabled||stats.value?.neId!==s.neId||stats.value?.epoch525!==s.epoch525||
    stats.value?.kind525!==s.kind525||stats.value?.at510!==s.at510||stats.value?.count!==s.count)return false
 if(!Array.isArray(rows.value)||selection(rows.value)!==selection(b.rows))return false
 return true
}

function log526(run:Run,note:string){
 const key='coop526.'+run.size
 if(!(get(key)?.begin>run.begin))memo(key,{begin:run.begin,note})
}

// The collector must not open a second budget after a range switch.
export const handledBoard814=new WeakMap<Run,'deferred'|'waited'>()
// A short post receipt may have no stat. It must still be a completed
// receipt from this version, slot and exact full snapshot.
function sameBoardBase810(run:Run,p:any,b:any){
  // Only the same slot's validated journal can identify an unchanged
  // generation after a terminal attempt. This grants no return receipt.
  const seen=p?.returnedAt||(p?.terminal810===true&&p.bridgeAt)
  if(!p?.card||p.fallback||p.preparedOnly||!seen||seen<p.at||seen>run.begin||
     p.slot&&p.slot!==run.slot||!b?.when||p.basic!==b.when||b.stats?.at510!==b.started)return false
  return p.stat!=null?p.stat===b.started:!!p.peerValid&&p.version===run.version&&p.slot===run.slot
}
function regularBoard814(run:Run){
  return run.source==='常规'&&routine539(run)&&!run.handoff546&&!run.trial&&!priority527()
}
function boardDue526(b:any){
 if(!b.complete||!b.stats?.at510||!recent(b.stats.at510,600000)||hidden521(b.stats.at510))return false
 if(!watched527('竖屏'))return false
 if(!recent(get('post452竖屏')?.at,86400000)&&!recent(get('diag452竖屏')?.begin,86400000))return false
 const t=savedBoard()
 return !t||t.id!==b.stats.neId||t.at<b.stats.at510&&!recent(t.at,t.partial||t.retryMissing?300000:600000)
}

function needs526(c:Context|null){
 if(!c)return true
 const q=backlog(c)
 return !!(q.pending||q.missing||ipPlan580(c).ready||due(c,'dns'))
}

// A reload can wake every family. The 12 s window identifies the actual
// request, not the age of the complete sample that triggered the reload.
// A regular wake may follow a partial handoff after its five-minute window.
// Only consume a NEW, complete generation once. Neither extend the ticket
// nor count this as a maintenance receipt or a new network collection.
function recovered559(run:Run,b:any){
  if(run.source!=='常规'||run.id||run.tapAt||run.handoff546||!b?.stats||!b.mm||
     !b.st?.startedAt||b.st.startedAt>b.started||b.stats.at510!==b.started||b.started>b.when||
     !recent(b.started,300000)||!recent(b.when,300000)||beforeReset(b.started)||hidden521(b.started))return false
  const d=versioned(deliveryKey546)
  if(!d?.partAt||d.revision!==2||!recent(d.at,600000)||!maintenanceOn()||beforeReset(d.partAt)||b.started<=d.at||
     d.epoch!==epoch525()||b.stats.epoch525!==d.epoch||d.tunnel!==b.st.startedAt||d.scope!==scopeKey(b.st))return false
  // A different slot or an earlier full return cannot consume this generation.
  const ctx=priorRuns531.get(run)
  const p=ctx?ctx.previous:versioned('post452'+run.size)
  if(p?.card&&!p.fallback&&(!p.version||p.version===run.version)&&
     (ctx|| (p.slot||'默认')===(run.slot||'默认'))&&(!p.tapKey||p.tapKey===run.tapKey)&&
     p.returnedAt>=p.at&&p.returnedAt<=run.begin&&p.basic>=b.when)return false
  return !!cachedRoutes(b)?.paths?.slice(0,targets.length).some(Boolean)
}

function syncRead558(run:Run,b:any){
  if(run.source!=='尺寸协同'||run.tapAt||run.handoff546||!run.id||!b?.stats||
    !b.st?.startedAt||!b.mm||b.stats.at510!==b.started||b.st.startedAt>b.started||
    b.started>b.when||!recent(b.started,300000)||!recent(b.when,300000))return false
  const link=versioned('manual451.sync535'),sync=get('sync5300')
  if(link?.id!==run.id||sync?.tag!==run.id||link.when!==sync.at||!recent(link.when,12000)||
    !['已申请','请求返回'].includes(sync.state)||!link.basic||
    link.basic>link.when||link.epoch!==epoch525()||b.stats.epoch525!==link.epoch||
    beforeReset(b.started)||hidden521(b.started))return false
  // A second writer may finish a more recent full read during reloadAll.
  // Never accept a different earlier sample or an unresolved policy change.
  if(link.basic!==b.when&&!(link.basic<b.when&&b.started>link.when&&link.tunnel===b.st.startedAt&&
     link.ne!=null&&link.ne===b.stats.neId&&link.kind===b.stats.kind525&&link.scope===scopeKey(b.st)))return false
  return !!cachedRoutes(b)?.paths?.slice(0,targets.length).some(Boolean)
}

// A host can end the JS context inside present(). Only use a recent
// bridge start to coalesce the burst, never as a delivery receipt.
const burst740=(run:Run,p:any)=>!!(p&&(p.returnedAt>=p.at&&p.returnedAt<=run.begin||
    !p.returnedAt&&p.bridgeAt>=p.at&&p.bridgeAt<=run.begin&&recent(p.bridgeAt,30000)))

// A second family can time out between our full submission and its host
// echo. Only reuse the exact counter already shown in this slot, together
// with the newer verified status. Never prolong the original burst.
function partialEcho750(run:Run,full:any,at:number,large:boolean){
  // A second ordinary wake can land a few seconds after this very slot
  // submitted a statistics timeout. Reuse only its original partial and
  // timeline. Never extend the window from the new submission clock.
  const prior=priorRuns531.get(run),card=prior?.previous,plan=prior?.plan
  if(run.source==='常规'&&!run.id&&!run.trial&&recent(at,run.size==='竖屏'?30000:12000)&&card?.state620===at&&
     card.card&&!card.fallback&&card.basic===0&&card.at>=at&&card.returnedAt>=card.at&&card.returnedAt<=run.begin&&
     plan?.at===card.at&&plan.why==='统计超时复查'&&plan.failures>0&&plan.date===run.targetAt&&
     plan.date>run.begin&&plan.date<=run.begin+900000&&!hidden521(at)&&!beforeReset(at)&&!priority527()){
    const p=peer521(null),stamp=p?.times?.stats||0
    if(p?.statsOnly&&p.started===at&&p.st?.startedAt&&p.st.startedAt<=at&&Array.isArray(p.rows)&&stamp===card.stat&&
       (stamp?stamp===full?.started&&stamp<=full.when&&stamp<at&&stamp===p.stats?.at510&&p.stats.epoch525===epoch525()&&
         p.stats.neId===full.stats?.neId&&p.stats.kind525===full.stats?.kind525&&
         p.st.startedAt===full.st?.startedAt&&scopeKey(p.st)===scopeKey(full.st)&&
         Array.isArray(full.rows)&&selection(p.rows)===selection(full.rows):!p.stats)&&
       (p.st.flowMode!=='rule'||cachedRoutes(p)?.paths?.slice(0,targets.length).some(Boolean))){
      prior.timeoutEcho792=true
      return p
    }
  }
  if(!large)return
  if(!full?.stats||!full.mm||!full.st?.startedAt||full.started!==full.stats.at510||
     full.started>full.when||full.st.startedAt>full.started||!recent(full.started,300000)||
     !(at>full.when)||!recent(at,12000)||full.stats.epoch525!==epoch525()||
     !['常规','短时再启动','尺寸协同'].includes(run.source)||run.targetAt>0&&run.targetAt<=run.begin)return
  const ctx=priorRuns531.get(run),prev=ctx?.previous
  if(!prev?.card||prev.fallback||!burst740(run,prev)||!recent(prev.at,12000)||
     prev.at<full.when||prev.stat!==full.started||ctx.plan?.date>0&&ctx.plan.date<=run.begin||
     !(prev.basic===full.when&&at>=prev.at||prev.basic===0&&prev.state620===at&&at<=prev.at))return
  const p=peer521(null)
  if(!p?.statsOnly||p.started!==at||p.times.stats!==full.started||p.stats?.at510!==full.started||
     p.stats.epoch525!==full.stats.epoch525||p.stats.neId!==full.stats.neId||p.stats.kind525!==full.stats.kind525||
     p.st?.startedAt!==full.st.startedAt||scopeKey(p.st)!==scopeKey(full.st)||
     !Array.isArray(p.rows)||selection(p.rows)!==selection(full.rows)||hidden521(at))return
  if(p.st.flowMode==='rule'&&!cachedRoutes(p)?.paths?.slice(0,targets.length).some(Boolean))return
  return p
}

export async function frame(run:Run,large:boolean,onStats?:(s:any,reserve:boolean)=>void,restore620=0){
  markWidget(run,'基础读取')
  const initial=!run.tapAt&&(run.cold||run.interrupted||!!(run as any).repair527)
  const quick=initial||!!run.id&&!['快照逾期','版本升级'].includes(run.source)
  // Select again from persisted generations after ownership or joining. The
  // return of the request itself is insufficient to promote the ticket.
  const repaired=run.handoff546?.partAt&&!restore620&&await repairHandoff710(run)
  const priorFull=previousBase()
  if(repaired)stepV53(run,'分项补采',{mode:repaired,complete:recoveredPart560(run.handoff546,priorFull)})
  const partialAt=get('partial520')?.at
  const old=partialAt>Number(priorFull?.started??priorFull?.when??0)?null:priorFull
  // E/F never fall through to a producer, even on empty or revoked storage.
  if(large&&(run.trial==='E'||run.trial==='F')){
    const full=!!(old?.stats&&old.st?.startedAt&&old.mm&&old.stats.at510===old.started&&old.st.startedAt<=old.started)
    const b=full?old:peer521(null)
    const match=run.trial==='E'&&b?cachedRoutes(b):null
    const routes=match?readSites548(match):null
    markWidget(run,'本地对照',{basic:full?b.when:0,mcp:full?'正常':'部分成功',cache:'优先渲染',
      skipFill:true,note:'只读共享数据，不采集'})
    return {...(b||{}),waiting562:full?0:Math.max(partialAt||0,priorFull?.started?priorFull.started+1:0),when:full?b.when:0,complete:full,reused:true,quick:true,paths:routes?.paths,report:routes?report(routes):null}
  }
  const reuseFrame=(routes:Context|null|undefined,data:any)=>({
    ...old,complete:true,reused:true,fresh:true,report:data,quick:true,paths:routes?.paths
  })
  const partial=run.handoff546?.partAt
  const echo750=!partial&&!run.handoff546&&!initial&&!restore620&&!run.tapAt&&partialAt>Number(priorFull?.started||0)?
    partialEcho750(run,priorFull,partialAt,large):null
  if(echo750||partial&&!hidden521(partial)&&run.handoff546.epoch===epoch525()&&!(priorFull?.started>=partial)){
    const p=echo750||peer521(null)
    if((echo750||p?.started===partial&&p.st?.startedAt===run.handoff546.tunnel)&&
       (run.source!=='下载轻测'||speedReading(p.rows).reason!=='线路不符')){
      const cached=cachedRoutes(p),routes=cached&&readSites548(cached)
      const q=large||helpers526()?backlog(routes):{pending:0,missing:0}
      const restored=!!(partial&&p.times.stats===priorFull?.started&&priorFull?.when>=partial&&
        priorFull.started<partial&&partial-priorFull.started<=4000&&p.stats?.at510===priorFull.started)
      markWidget(run,echo750?'同轮分项直读':'维护分项直读',{part553:partial,echo750:!!echo750,basic:0,mcp:'部分成功',cache:'分项读取',
        skipFill:true,untested:q.pending,unresolved:q.missing>0,pending:q.pending+q.missing,note:restored?'统计已补齐，分项同步':'统计超时，分项同步'})
      log526(run,restored?'分项同步 · 统计已补齐':'分项同步 · 统计待重试')
      // Receiving another partial frame cannot consume the last deferred
      // platform turn. Carry only the flag, never the old route or values.
      const direct540=!!(large&&!run.tapAt&&priorRuns531.get(run)?.previous?.direct540)
      return {...p,direct540,partAt:p.times.stats||0,report:large&&routes?report(routes):null,quick:true,paths:routes?.paths}
    }
  }
  if(repaired&&(!maintenanceOn()||versioned(deliveryKey546)?.id!==run.handoff546.id||!recoveredPart560(run.handoff546,old))){
    // A revoked permission, reset or competing writer may have invalidated
    // the ticket while we were reading. Do not start a second scan.
    const b=peer521(priorFull)||old
    const safe=b&&!expired541(b)&&!hidden521(b.started)?b:null
    const full=!!(safe&&safe===old&&reusable531(safe))
    const routes=safe?cachedRoutes(safe):null
    markWidget(run,'分项交接已变化',{basic:full?safe.when:0,mcp:full?'正常':'部分成功',
      cache:'优先渲染',skipFill:true,note:'按当前线路和权限重新核对'})
    return {...(safe||{}),complete:full,when:full?safe.when:0,quick:true,reused:true,
      paths:routes?.paths,report:large&&routes?report(routes):null}
  }
  // First presentation after leaving a rescue card. If maintenance has just
  // sampled the current tunnel, do not queue a second stats timeout before
  // the dashboard. Reuse is bounded by the sample itself, never by the click.
  // A pending older header click may be replayed for up to two minutes. A
  // newer explicit layout request takes priority, without swallowing new taps.
  const earlierHeader=run.source==='基础按钮'&&run.tapAt<restore620
  if(restore620&&run.size==='竖屏'&&(run.trial||'B')==='B'&&(!run.tapAt||earlierHeader)&&!run.handoff546){
    const full=reusable531(old)
    const b=full?old:peer521(priorFull,true)
    if(b?.st?.startedAt&&b.st.startedAt<=b.started&&Array.isArray(b.rows)&&recent(b.started,300000)&&!expired541(b)&&
       !hidden521(b.started)&&(!b.stats||b.stats.at510===(full?b.started:b.times?.stats)&&b.stats.epoch525===epoch525())){
      const cached=cachedRoutes(b),routes=cached&&readSites548(cached)
      markWidget(run,'标准页直读',{basic:full?b.when:0,mcp:full?'正常':'部分成功',cache:full?'优先渲染':'分项读取',
        skipFill:true,note:'标准页先呈现，保留各项采样时间',retryAt:Date.now()+180000})
      const info=routes?report(routes):null
      return full?reuseFrame(routes,info):{...b,report:info,quick:true,reused:true,paths:routes?.paths}
    }
  }
  if(run.staleTap&&run.source==='基础按钮'&&run.tapAt&&partialAt>=run.tapAt&&
     recent(partialAt,15000)&&get('partial520')?.owner==='手动'){
    const signal=versioned('manual451.visible600.'+run.size+'.'+run.slot)
    const p=peer521(null)
    if(signal?.latest&&(!signal.source||signal.source==='基础按钮')&&signal.at<=run.tapAt&&run.tapAt-signal.at<2000&&p?.stats&&p.started===partialAt&&
       p.times.stats>signal.stamp&&p.times.stats<partialAt&&recent(p.times.stats,300000)&&
       p.stats.at510===p.times.stats&&p.stats.epoch525===epoch525()){
       const cached=cachedRoutes(p),routes=large&&cached?readSites548(cached):cached
       markWidget(run,'点击分项直读',{basic:0,mcp:'部分成功',cache:'分项读取',
         skipFill:true,note:'点击时仍为旧画面，保留较新的同隧道统计，待复查'})
       return {...p,partAt:p.times.stats,report:large&&routes?report(routes):null,quick:true,paths:routes?.paths}
    }
  }
  // IPRefreshIntent verified the route both before and after sampling. A
  // successful IP-only operation need not start another heavy stats query.
  // A stale selection, profile, or tunnel still requires a new base.
  let recheckIP560=false
  if(run.ipStart560&&old){
    const route=get('manual451.ipRoutes558')
    recheckIP560=!!(route?.when>=run.ipStart560&&!cachedRoutes(old,route))
    if(!recheckIP560&&route?.when>=run.ipStart560&&old.mm&&old.stats?.at510===old.started&&
       old.stats?.epoch525===epoch525()&&old.st?.startedAt&&old.st.startedAt<=old.started&&
       old.started<=old.when&&recent(old.started,300000)&&recent(old.when,300000)){
      const ip=mediumIP558({...old,complete:true})
      if(ip?.matched570&&ip.ip&&(!ip.cached&&ip.ipWhen>=run.ipStart560||(ip.failed570??0)>=run.ipStart560)){
        const cached=cachedRoutes(old),routes=cached&&readSites548(cached)
        const report560=large?{...(routes?report(routes):{}),...ip}:null
        const q=backlog(routes)
        markWidget(run,'IP 复查直读',{ipRead560:true,basic:old.when,mcp:'正常',cache:'优先渲染',
            retryAt:Math.min(retryTarget(routes)||Infinity,Date.now()+300000),skipFill:true,untested:q.pending,
            unresolved:q.missing>0,pending:q.pending+q.missing,note:ip.cached?'IP 复查失败，保留同线路历史采样':'IP 独立计时，保留完整统计原采集时间'})
        return reuseFrame(routes,report560)
      }
    }
  }
  // Refresh the base once on the initiating widget if the successful measurement
  // crossed a minute boundary. Peers and repeated deliveries only read the result.
  const changedMedium558=run.size==='中'&&run.source==='下载轻测'&&run.tapAt&&old&&
    ['线路不符','线路待核对'].includes(speedReading(old.rows).reason)
  const nextMinute551=run.lightRev551&&old?.when&&old.when<run.lightRev551&&
    Math.floor(old.when/60000)<Math.floor(run.lightRev551/60000)&&
    !(run.handoff546?.basic>=run.lightRev551&&fits546(run.handoff546,old))
  const resample=!!((nextMinute551||changedMedium558)&&
    get('manual451.lightBase551.'+run.tapKey)?.id!==run.id)
  if(resample)memo('manual451.lightBase551.'+run.tapKey,{id:run.id,at:Date.now()})
  if(!resample&&!changedMedium558&&run.source==='下载轻测'&&old?.st&&old.stats&&recent(old.when,300000)&&
     (!large||speedReading(old.rows).reason!=='线路不符')){
    const cached=cachedRoutes(old)
    const help=large||helpers526()
    const routes=help&&cached?readSites548(cached):cached
    const data=large&&routes?report(routes):null
    const queue=help?backlog(routes):{pending:0,missing:0}
    markWidget(run,'轻测结果直读',{basic:old.when,mcp:'正常',cache:'复用共享快照',
      retryAt:retryTarget(routes),skipFill:true,untested:queue.pending,unresolved:queue.missing>0,
      pending:queue.pending+queue.missing,note:'测速与基础快照独立计时'})
    return reuseFrame(routes,data)
  }
  // An overdue large layout must be able to consume a fresh generation even
  // when a maintenance ticket is absent. Never turn a tap into a cache read.
  const context531=priorRuns531.get(run)
  const replay531=context531?.replay
  // A second timeline can arrive in the same short burst after a sibling
  // committed a NEW complete generation. Never start another stats scan
  // solely because the newer generation superseded the protected frame.
  let matchedRoutes:Context|null|undefined
  const newerEcho740=run.source==='短时再启动'&&!run.tapAt&&context531?.anchor&&
    old?.when>context531.repeat&&old.started>=context531.anchor&&reusable531(old)&&
    (old.st.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean))
  // A full replacement following a partial within this same burst is
  // another render. Keep the original pending turn, even if it was empty.
  const prev740=context531?.previous
  const restored750=!!(large&&routine539(run)&&run.source==='常规'&&prev740?.card&&
    prev740.basic===0&&prev740.stat>0&&prev740.stat<prev740.state620&&
    recent(prev740.state620,12000)&&burst740(run,prev740)&&(!run.targetAt||run.targetAt>run.begin)&&
    !beforeReset(prev740.stat)&&!hidden521(prev740.stat)&&
    old?.started>prev740.state620&&reusable531(old)&&
    (old.st.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean)))
  const protected531=!!(newerEcho740||restored750||context531&&(context531.repeat||replay531)&&reusable531(old)&&
    (context531.repeat?old.when===context531.repeat:
      replay531.epoch===epoch525()&&replay531.started===old.started&&replay531.basic===old.when&&
      versioned('manual451.reshow531')?.id===replay531.id))
  const prior555=large&&!run.tapAt&&!run.handoff546&&['常规','尺寸协同','疑似点击联动','快照逾期','版本升级'].includes(run.source)
    ?context531?context531.previous:get('post452'+run.size):null
  const behind730=!!(!restored750&&prior555?.card&&recent(prior555.at,86400000)&&
    (!prior555.basic||!recent(prior555.basic,900000))&&old?.stats&&old.st?.startedAt&&old.mm&&
    old.when>Number(prior555.basic||0)&&recent(old.when,300000)&&recent(old.started,300000)&&
    (old.owner!==run.size||context531?.sibling===old.when)&&['小','中','大','竖屏','维护','手动'].includes(old.owner)&&
    old.started<=old.when&&old.stats.at510===old.started&&old.st.startedAt<=old.started&&
    (!old.stats.epoch525||old.stats.epoch525===epoch525())&&!hidden521(old.started)&&
    !!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean))
  // A delayed slot may receive a new sibling snapshot every 15+ minutes.
  // Render the first one immediately, then use the next verified generation
  // for deferred platform/board work, without another statistics query.
  const recovered730=!restored750&&!behind730&&recovered559(run,old)
  const resume730=!!((behind730||recovered730)&&prior555?.direct540&&routine539(run)&&reusable531(old))
  const catchup555=behind730&&!resume730
  // An intervening delivery is still render-only. A newer complete
  // generation cannot by itself satisfy a pending turn for this slot.
  const priorClock750=prev740?.basic||prev740?.state620
  const carry730=!!(prev740?.direct540&&(restored750||prev740.basic===old?.when||
    !run.tapAt&&priorClock750>0&&old?.when>priorClock750&&burst740(run,prev740)&&
    (newerEcho740||(run.handoff546||run.source==='尺寸协同')&&reusable531(old))))
  // Consume a new generation once per slot. An unchanged generation must leave
  // a path to autonomous sampling and deferred platform checks on the next wake.
  // Use the generation's sample time as a fixed limit. Repeated launches never
  // reset it. A due timeline, explicit action or changed route must still run.
  const prior600=large?prior555:run.source==='常规'?(context531?context531.previous:versioned('post452'+run.size)):null
  const fresh813=!restore620&&portraitSample813(run,old)
  const maintFresh813=!restore620&&run.size==='竖屏'&&run.source==='常规'&&!run.trial&&!run.handoff546&&
    routine539(run)&&['维护','手动','大','中','小'].includes(old?.owner)&&recent(old.started,90000)&&old.when<=run.begin&&
    !(run.targetAt>old.when&&run.targetAt<=run.begin)&&old.stats?.at510===old.started&&!old.stats.undated525&&
    reusable531(old)&&!expired541(old)
  const samePrior=!!((burst740(run,prior600)||(fresh813||maintFresh813)&&prior600?.terminal810&&prior600.stat===old.started)&&
    prior600.card&&!prior600.fallback&&(!prior600.slot||prior600.slot===run.slot)&&
    prior600.basic===old?.when&&run.source==='常规'&&routine539(run)&&!run.handoff546&&
    (!run.targetAt||run.targetAt>run.begin))
  // Two near-identical host callbacks can be followed by another early wake
  // minutes later. Keep the absolute deadline. No reuse in the final minute,
  // after a partial update, or past reusable531's five-minute sample limit.
  const early802=!!(samePrior&&!run.trial&&prior600.burst802&&prior600.returnedAt&&
    run.targetAt>Date.now()+60000&&run.targetAt<=old.started+360000&&
    !prior600.direct540&&!expired541(old))
  const turn812=!!(prior600?.rankWake812&&onStats&&!restore620&&!protected531&&
    run.size==='竖屏'&&regularBoard814(run)&&sameBoardBase810(run,prior600,old)&&
    boardTurn812(old,run.slot,run.targetAt,prior600.rankWake812))
  const repeat600=!!((turn812||samePrior&&(recent(old?.started,90000)||early802))&&reusable531(old)&&
    (old.st.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean)))
  // An old native callback can finish last. Only the immediate successor
  // of the returned, newer frame may replay its still-current generation.
  // No extra read on ordinary handoffs, rapid echoes, taps or expired data.
  const late=!run.trial&&!repeat600&&!protected531&&samePrior&&prior600.id&&
    recent(old?.started,300000)?versioned('manual451.overlap760.'+run.size+'.'+run.slot):null
  const overlap760=!!(late&&late.id===prior600.id&&late.at>prior600.returnedAt&&recent(late.at,300000)&&
    late.basic===old?.when&&late.sample===old.started&&late.tunnel===old.st?.startedAt&&
    late.ne===old.stats?.neId&&late.kind===old.stats?.kind525&&late.epoch===old.stats?.epoch525&&reusable531(old)&&
    (old.st.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean)))
  // Legacy snapshots have no producer. Use the historical peer check for
  // those only. A newer sibling can serve a full frame without any JS return.
  const sibling813=old?.producer813?fresh813&&old.producer813.slot!==run.slot:context531?.sibling===old?.when
  const peer811=run.size==='竖屏'&&!run.trial&&run.source==='常规'&&old?.owner==='竖屏'&&
    sibling813&&old.when>0&&!expired541(old)&&
    (old.st?.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean))
  const direct540=!!(prior555?.card&&!prior555.direct540&&routine539(run)&&!catchup555&&!protected531&&prior555.basic>0&&
    old?.when>prior555.basic&&(old.owner!==run.size||peer811)&&recent(old.started,90000)&&
    (!run.targetAt||run.targetAt<=old.when||run.targetAt>run.begin)&&
    ['维护','手动','大','竖屏','中','小'].includes(old.owner)&&reusable531(old))
  const sync558=!catchup555&&!direct540&&syncRead558(run,old)
  // The pending ticket was partial at startWidget(), but a full writer may
  // have committed before frame(). Do not launch a second counter read.
  const promoted560=!!(partial&&!run.tapAt&&['维护同步','尺寸协同','疑似点击联动','节点延迟'].includes(run.source)&&recent(old?.started,300000)&&
      recent(old?.when,300000)&&maintenanceOn()&&versioned(deliveryKey546)?.id===run.handoff546.id&&
      recoveredPart560(run.handoff546,old))
  const afterPart559=promoted560||recovered730&&!resume730
  // A foreground version handoff already has a complete, recent sample.
  // Do not fan out a new collection when multiple families receive the reload.
  const upgrade792=run.source==='版本升级'&&!run.tapAt&&!run.handoff546&&
    recent(old?.started,60000)&&reusable531(old)&&
    (old.st.flowMode!=='rule'||!!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean))
  if(upgrade792||overlap760||repeat600||direct540||protected531||afterPart559||sync558||catchup555||run.handoff546&&run.source!=='下载轻测'&&fits546(run.handoff546,old)&&
      (run.source!=='基础按钮'||old.started>=run.tapAt)){
    // The intent already collected this generation. No second stats/board/network
    // job on the display path, even without routes or during a family change.
    const match=matchedRoutes===undefined?cachedRoutes(old):matchedRoutes
    const routes=large&&match?readSites548(match):match
    let data=null as ReturnType<typeof report>|null
    let pending=0,missing=0,retryAt=0
    if(large||helpers526()){
      try{
        // Compact widgets only schedule a follow-up; never probe during delivery.
        if(large&&routes)data=report(routes)
        const queueRoutes=!large&&routes?readSites548(routes):routes
        const q=backlog(queueRoutes)
        pending=q.pending;missing=q.missing
        retryAt=retryTarget(queueRoutes)
        if(!routes||due(routes,'dns')||due(routes,'ip')||onStats&&boardDue526({...old,complete:true}))
          retryAt=Math.min(retryAt||Infinity,Date.now()+300000)
      }catch{missing=12;retryAt=Date.now()+300000}
    }
    if(upgrade792||overlap760||direct540||protected531||catchup555||sync558||afterPart559)retryAt=Math.min(retryAt||Infinity,Date.now()+300000)
    // Direct handoffs serve the new primary immediately. A later callback
    // for an already submitted primary can spend one short, shared slice.
    const boardStart=Date.now()
    const retryBoard=repeat600&&(!early802||turn812)&&!protected531&&!afterPart559&&onStats&&!priority527()
    if(onStats&&run.size==='竖屏'&&(retryBoard||old.stats?.nodes)&&watched527('竖屏')){
      const scope=flowScope()
      const catchup817=!!(retryBoard&&!turn812&&regularBoard814(run)&&overdue817(old,scope))
      const owed=boardNeed814(old.stats,scope,old.st?.startedAt,turn812||catchup817)
      if(owed!==undefined)handledBoard814.set(run,'deferred')
      if(owed&&retryBoard&&!restore620&&!run.trial&&sameBoardBase810(run,prior600,old)){
        const job=repairBoard814(old.stats,owed,run.size,Math.min(run.begin+3650,boardStart+(scope?950:1200)),undefined,turn812||catchup817)
        if(job){
          handledBoard814.set(run,'waited')
          try{await job.wait()}finally{job.close()}
          const last=savedBoard(scope,true)
          ;(run as any).rank817={scope,since:owed.since,target:owed.target,phase:owed.phase,due:catchup817,
            ms:Date.now()-boardStart,turn:turn812,result:last?.at===owed.target?(last.partial||last.drift||last.retryMissing||last.unverifiedDirect?'已存待核':'已存排行'):'同代复查未更新'}
        }
      }
    }
    if(repeat600)retryAt=Math.min(run.targetAt||old.started+300000,retryAt||Infinity)
    const kind=upgrade792?'升级快照直读':overlap760?'旧帧较晚返回后直读':repeat600?'同一快照直读':direct540?(peer811?'同尺寸跨实例直读':'新代次直读'):protected531?'重复启动直读':afterPart559?'分项后直读':sync558?'协同快照直读':catchup555?'落后尺寸直读':'维护快照直读'
    const note=early802&&repeat600?'连续启动后复用，按原目标复查':afterPart559?'统计已恢复，读取完整新快照':catchup555?'先提交共享快照，排行和平台另行复查':'复用共享快照，分项按期复查'
    markWidget(run,kind,{repeat600,afterPart559,sync558,catchup555,basic:old.when,mcp:'正常',cache:'优先渲染',
      skipFill:true,untested:pending,unresolved:missing>0,pending:pending+missing,retryAt,note})
    if(turn812&&repeat600)(run as any).rankRepeat812=old.when
    if(routes&&large&&ipPlan580(routes).ready)(run as any).ip808='到期 · '+kind+'，本次不联网'
    log526(run,kind+' · '+note)
    // Re-reading the same frame must not reset the turn owed to platform checks.
    const deferred730=direct540||carry730||(catchup555||afterPart559)&&routine539(run)
    return {...reuseFrame(routes,data),repeat600,direct540:deferred730,afterPart559,sync558,catchup555}
  }
  // Only reuse a fresh, complete snapshot when no work is pending.
  const target539=Number((run as any).targetAt)||0
  const covered539=target539>0&&!!old&&old.when>=target539&&recent(old.when,900000)
  const grace539=!!old&&recent(old.when,120000)&&(!target539||target539<=old.when||target539>run.begin)
  const eligible539=routine539(run)&&old?.stats&&old.st&&old.rows&&old.when>0&&(covered539||grace539)
  const cached539=eligible539?cachedRoutes(old):null
  const routes539=large&&cached539?readSites548(cached539):cached539
  const idle542=eligible539&&(priority527()||!large&&!helpers526()||!!routes539&&!needs526(routes539)&&
    (!onStats&&!helpers526()||!boardDue526({...old,complete:true})))
  if(idle542&&(routes539||!large&&old.st.flowMode!=='rule')){
    const data539=large&&routes539?report(routes539):null
    // Reusing an unchanged generation must not push its original target
    // forward when the narrower 90 s direct-read window has just expired.
    const repeat=!!(samePrior&&target539>run.begin)
    markWidget(run,'快照直读',{repeat600:repeat,retryAt:large?retryTarget(routes539):undefined,basic:old.when,mcp:'正常',cache:'优先渲染',skipFill:true,note:'快照已覆盖本轮目标或刚更新，仅渲染共享快照'})
    log526(run,'常规启动复用已覆盖本轮目标的共享快照，不发起网络采集')
    return {...reuseFrame(routes539,data539),repeat600:repeat,direct540:carry730}
  }
  if(run.tapAt&&run.source==='基础按钮'&&old?.started>=run.tapAt&&old?.stats&&recent(old.when,45000)){
    const match=cachedRoutes(old),routes=large&&match?readSites548(match):match
    const data=large&&routes?report(routes):null
    markWidget(run,'点击快照直读',{retryAt:retryTarget(routes),basic:old.when,mcp:'正常',cache:'复用共享快照',skipFill:true,note:'本轮不等待排行与联网检测'})
    log526(run,'点击复用本次采集，排行独立更新')
    return reuseFrame(routes,data)
  }
  if(initial&&old&&recent(old.when,['版本升级','快照逾期'].includes(run.source)?(onStats?300000:60000):300000)&&!['强制重读','保存授权','基础按钮','节点流量','下载轻测','下载深测','节点延迟','IP 检测'].includes(run.source)){
    const match=cachedRoutes(old),cached=large&&match?readSites548(match):match
    const data=large&&cached?report(cached):null
    const q=large?backlog(cached):null
    markWidget(run,'本地首屏',{basic:old.when,mcp:'正常',cache:'首屏复用',retryAt:retryTarget(cached),skipFill:true,untested:q?(cached?q.pending:12):0,unresolved:!!q?.missing,note:'优先显示正式布局'})
    log526(run,'首屏复用，暂缓补测')
    return {...old,complete:true,report:data,quick,paths:cached?.paths}
  }
  const budgetKey='budget5300'+run.size
  const priorBudget=get(budgetKey)
  const misses=recent(priorBudget?.at,hour)?Number(priorBudget.skips||0):0
  const aiRetry=misses>0&&priorBudget?.aiDeferred&&recent(old?.when,600000)
  const rescue=(large||helpers526())&&!run.id&&!quick&&(aiRetry||misses>=2&&recent(old?.when,300000))
  const reuse=rescue&&old&&recent(old.when,aiRetry?600000:300000)&&old.st&&old.stats&&old.rows
  const resumed=['快照逾期','版本升级'].includes(run.source)&&old&&recent(old.when,30000)
  const cross=!resample&&!recheckIP560&&old&&(!run.id||['疑似点击联动','尺寸协同'].includes(run.source)&&old.started>=run.begin-12000||['流媒体分区','AI 分区','IP 检测','下载轻测','下载深测','节点延迟','更换测速组','版本升级'].includes(run.source))&&old.owner&&(old.owner!==run.size||run.source==='尺寸协同')&&recent(old.when,['疑似点击联动','尺寸协同'].includes(run.source)?12000:8000)
  const fromIntent=!changedMedium558&&!recheckIP560&&run.tapAt&&old&&old.started>=run.tapAt&&recent(old.when,45000)
  // Resizing with pending platform work should not generate a fresh base every few seconds.
  // Retain the real sample time, permission boundary, due target and independent supplement jobs.
  const shared549=resume730||routine539(run)&&old?.stats&&old.st&&['小','中','大','竖屏','维护','手动'].includes(old.owner)&&
    recent(old.when,90000)&&(!target539||target539<=old.when||target539>run.begin)&&
    (old.owner!==run.size||(old.producer813?sibling813:context531?.sibling===old.when)||sizes501.some(k=>{
       if(k===run.size)return false
       const seen=versioned('post452'+k)
       return !!seen?.peerValid&&seen.basic===old.when&&recent(seen.at,90000)
    }))
  const end=run.begin+(onStats?3900:large?4800:3600)
  let mediaBatch=0,aiBatch=0,attempted:number[]=[]
  const capture551=(ids:number[])=>{attempted=ids;mediaBatch=ids.filter(i=>i<6).length;aiBatch=ids.length-mediaBatch}
  let advance551:Promise<any>|undefined
  // A new primary must have room for assembly. A recovery already running
  // alongside collection retains the larger verification window.
  const bounded813=!!onStats&&run.size==='竖屏'&&!initial&&!quick&&!restore620&&regularBoard814(run)
  const ownerEnd813=bounded813?end-250:end
  let open813=true
  // Ordinary owner only. A render, handoff, waiter or manual intent never
  // opens a second queue. Recovery stays inside the existing widget deadline.
  // A due light check or expired exit can be the only outstanding task. Waiting for
  // the counters first leaves a portrait owner <1970 ms after a slow scan.
  // Use the existing owner callback and lease, never a second collection.
  const candidate808=large&&routine539(run)&&!run.trial&&run.source==='常规'&&
    priorFull?.st&&priorFull.rows&&!expired541(priorFull)?cachedRoutes(priorFull):null
  const due808=candidate808&&ipPlan580(candidate808)
  const recover808=!!(due808?.ready&&due808.ip&&
    !recent(get('manual451.ip538')?.at,300000))
  // A successful AI write can otherwise mask a media timeout in the
  // same batch. Reuse the existing owner lease, only after a real miss.
  const missed811=candidate808&&!recover808&&!misses?get('skip518.batch'):null
  const parallel811=!!missed811&&[0,1,2,3,4,5,6,7,8,9,10,11].some(i=>{
    const m=missed811[i]
    return m?.at>candidate808!.tunnel!&&recent(m.at,1200000)&&/预算不足，保留|未获得完整响应/.test(m.note||'')&&
      primaryReady(candidate808!,i)&&due(candidate808!,'site'+i)
  })
  const failure818=get('partial520')?.sample816
  const previous818=Math.max(priorFull?.stats?.at510||0,get('part520.stats')?.value?.at510||0)
  const rescue818=!!(regularBoard814(run)&&!quick&&!run.tapAt&&(
    previous818&&run.begin-previous818>=900000||
    failure818?.epoch===epoch525()&&failure818.tunnel===priorFull?.st?.startedAt&&failure818.scope===scopeKey(priorFull?.st)&&failure818.at>(previous818||0)&&recent(failure818.at,1800000)&&
    (failure818.streak>=2||failure818.outcome==='查询超时')))
  const launch551=!rescue818&&large&&!initial&&!quick&&!run.tapAt&&!run.id&&
    (recover808||parallel811||misses>0||partialAt>Number(priorFull?.started||0))?(st:any,rows:any[],at:number)=>{
      if(ownerEnd813-Date.now()<2200||priority527()||get('diag452'+run.size)?.tag!==run.tag||
         priorFull?.st?.startedAt&&st.startedAt!==priorFull.st.startedAt)return
      const last=get('batch526'),same=priorFull&&selection(rows)===selection(priorFull.rows)&&scopeKey(st)===scopeKey(priorFull.st)
      if(last?.tunnel===st.startedAt&&recent(last.at,60000)&&same&&!recover808)return
      if((recover808||parallel811)&&!misses&&!(partialAt>Number(priorFull?.started||0))&&!same)return
      const epoch=epoch525()
      const valid=()=>open813&&epoch===epoch525()&&!hidden521(at)&&!beforeReset(at)&&get('diag452'+run.size)?.tag===run.tag
      if(recover808)(run as any).ip808='到期 · 与统计并行'
      advance551=within(autoRefresh(st,rows,ownerEnd813,capture551,true,run.size,undefined,valid).catch(()=>null),ownerEnd813)
    }:undefined
  const start810=launch551
  const b=fromIntent||shared549||reuse||resumed||cross||(!run.tapAt&&quick&&['强制重读','基础按钮','节点流量'].includes(run.source)&&old&&recent(old.when,10000)&&get('manual451')?.message==='基础数据已更新')
    ?{...old,complete:true,fresh:true,issue:'',reused:true}:await widgetBase562(run,run.begin+(resample?1600:run.tapAt?2600:initial&&old?2000:2450),old?.when||0,start810)
  const queue=large&&b.complete&&onStats&&!quick?backlog(cachedRoutes(b)):null
  const board518=onStats?savedBoard():undefined
  const reserve=!!(queue&&(queue.pending||queue.missing)&&!quick)
  const alreadyCounted=run.source==='下载轻测'||(!!run.tapAt&&run.source==='基础按钮')||run.source==='节点流量'&&board518&&!board518.partial&&!board518.retryMissing&&board518.id===b.stats?.neId&&board518.at===b.stats?.at510
  const boardStart=Date.now()
  const assist=!onStats&&!priority527()&&helpers526()&&!quick&&end-boardStart>=1700&&boardDue526(b)
  const readyStats=(b.complete||b.fresh&&b.stats&&b.times?.stats===b.started)&&(!rescue818||b.complete)
  const regular=(onStats||assist)&&!restore620&&!quick&&readyStats&&regularBoard814(run)
  const rankScope=regular||assist?flowScope():0
  // Incomplete primary data must never start an extra network job.
  const owed=!regular?undefined:b.complete&&b.fresh?
    boardNeed814(b.stats,rankScope,b.st?.startedAt,true):null
  const routineChart812=!!onStats&&run.source==='常规'&&!run.tapAt
  if(owed!==undefined||routineChart812)handledBoard814.set(run,'deferred')
  if(!routineChart812&&owed===undefined&&(run.tapAt||!priority527())&&!initial&&!alreadyCounted&&readyStats&&(!rescue||boardDue526(b))&&(!reserve||!board518||board518.id!==b.stats.neId||!recent(board518.at,Date.now()-run.begin>=1930?600000:300000)))onStats?.(b.stats,reserve)
  const compact=!large&&helpers526()&&b.complete&&b.fresh&&!quick
  // One grouped read for both families. A compact helper must not take
  // the short lease away from a portrait that is already collecting.
  const helpScope=assist?rankScope:0
  const peer=assist&&!helpScope?get('diag452竖屏'):null
  const now=Date.now()
  const share=!!(peer?.version===run.version&&peer.stage!=='已提交'&&peer.begin<=now&&
    peer.begin+3650>now+1250&&!recent(savedBoard(0,true)?.at,600000))
  const stop=share?Math.min(end-400,now+2150,peer.begin+3650):Math.min(end-400,now+1250)
  const helper=assist&&(!share||large)
  const flowJob=helper&&run.source!=='常规'&&owed===undefined?widgetBoard526(b.stats,stop,helpScope,run.size,share):null
  const priorRoutes=get('routes451')
  const changed=!!(b.fresh&&priorRoutes&&(priorRoutes.key!==scopeKey(b.st)||priorRoutes.selection!==selection(b.rows)))
  // Preserve the cause before a later platform note replaces it.
  const statsOnly650=!!(!b.complete&&(b.joinedStatsOnly&&b.reused&&recent(b.started,4000)||
     b.issue==='请求统计读取超时'&&b.fresh&&b.started>=run.begin)&&b.started<=Date.now()&&b.times?.st===b.started&&
     b.times?.rows===b.started&&b.times?.mm===b.started&&b.st?.startedAt&&
     !beforeReset(b.started)&&!hidden521(b.started))
  const info={outage812:!!b.outage812,statsOnly650,mem:b.complete&&!b.reused?b.mm?.usedBytes:undefined,basic:b.when,changed,cache:b.issue==='快照写入失败'?'写入失败':!b.complete?'分项读取':b.reused?'复用共享快照':'已写入',mcp:b.complete?'正常':b.fresh||statsOnly650?'部分成功':'降级',note:b.issue||'正常'}
  markWidget(run,quick?'快速读取':'读取缓存',info)
  let missed=false
  let routes=cachedRoutes(b,priorRoutes)
  if(!run.tapAt&&!initial&&large&&quick&&(!routes||changed||run.source==='强制重读')&&b.complete&&Date.now()-run.begin<1500){
    const stop=Math.min(end,Date.now()+1500)
    const checked=await within(context(b.st,b.rows,false,stop).catch(()=>null),stop)
    if(checked&&checked.paths.slice(0,targets.length).some(Boolean)){routes=checked;checked.saveRoutes?.()}
    else {missed=true;markWidget(run,'线路待核对',{note:'线路核对超时'})}
  }
  let data=large&&routes?report(routes):null
  if(data&&missed)data={...data,old:sites.map(()=>true),regions:sites.map(()=>'—'),cached:true,routeUnverified:true}
  if(data&&!b.fresh){data={...data,cached:true,routeUnverified:true,dnsOld:true,old:sites.map(()=>true)}}
  if(large&&quick&&routes)workState(routes,missed?'线路核对超时，历史结果':'快速刷新，仅核对缓存')
  const primary813=bounded813&&b.complete&&b.fresh&&!b.reused&&b.stats?.at510!==prior600?.stat
  const probeEnd813=primary813&&!advance551?Math.min(ownerEnd813,boardStart+2450):ownerEnd813
  const minimal=!!advance551||!large||rescue||misses>=2||probeEnd813-Date.now()<=2700
  const ipPlan=routes&&ipPlan580(routes)
  // Admission uses the original envelope. A smaller hard stop must not
  // turn a formerly parallel rank read into a new serial fallback.
  const skip=!advance551&&end-Date.now()<=(ipPlan?.light?1800:1970)
  if(large&&!quick&&b.complete&&skip)markWidget(run,'优先基础数据',{note:'基础读取较慢，诊断延后'})
  const lastHelp=get('batch526')
  const blocked=!!(!advance551&&!changed&&!ipPlan?.ready&&(compact||large&&routes&&!changed)&&b.st?.startedAt&&lastHelp?.tunnel===b.st.startedAt&&recent(lastHelp?.at,60000))
  const cooperate=compact&&!blocked&&needs526(routes)
  const wouldCheck822=!!advance551||!rescue818&&!blocked&&(large||cooperate)&&b.fresh&&!quick&&!skip
  // Reuse only the generation already chosen by the ordinary reader. Never
  // A new complete primary can reach the screen before an older board.
  // Preserve outstanding rank work and the next eligible probe turn.
  const ordinary822=wouldCheck822&&large&&routineChart812&&regular&&run.size==='竖屏'&&!run.id&&!advance551
  const key822='manual451.probe822.'+run.slot
  const debt822=ordinary822?get(key822):null
  const ready823=owed===undefined&&board518&&board518.at===b.started&&board518.scope===rankScope
  const first823=ordinary822&&prior600?.stat!==b.started&&!run.handoff546&&!run.cold&&!run.interrupted&&
    !priority527()&&(!board518||board518.at<=b.started&&board518.id===b.stats?.neId&&
    board518.kind525===b.stats?.kind525&&board518.scope===rankScope)
  const fast822=!!(ordinary822&&!changed&&b.reused&&b.complete&&b.fresh&&b.mm&&b.owner==='维护'&&
    b.stats?.at510===b.started&&recent(b.started,600000)&&!hidden521(b.started)&&!beforeReset(b.started)&&
    (ready823||first823)&&
    !(partialAt>b.started)&&get('basic451')?.started===b.started&&
    !debt822?.pending&&get('diag452'+run.size)?.tag===run.tag&&
    memo(key822,{pending:true,at:run.begin,stat:b.started}))
  let completed823=false
  const runChecks=wouldCheck822&&!fast822
  if(ipPlan?.ready&&!advance551)(run as any).ip808=fast822?'到期 · 快照优先，后续核对':runChecks?'到期 · 进入线路核对':quick?'到期 · 首屏或快速展示':skip?'到期 · 预算不足':!b.fresh?'到期 · 基础数据未就绪':'到期 · 本次不协同'
  // Reuse existing probe time on a new primary, never await ranking
  // after it. Only a previously submitted, unchanged primary may wait.
  const unchanged=!!owed&&sameBoardBase810(run,prior600,b)
  // Preserve the shorter range and helper windows. Leave 250 ms of the
  // portrait's 3900 ms budget free for assembly and submission.
  const rangeEnd=reserve?Math.min(run.begin+2800,boardStart+850):boardStart+950
  const rankEnd=Math.min(run.begin+3650,boardStart+1200,!onStats?stop:rankScope?rangeEnd:Infinity)
  const due817=!!owed&&boardStart-owed.since>=60000
  const warm812=!!(board518&&recent(board518.at,600000)&&board518.id===b.stats?.neId&&
    board518.kind525===b.stats?.kind525&&board518.scope===rankScope)
  // Only an already registered primary may spend time waiting for a board.
  const recovery=owed&&(onStats||helper)&&(runChecks||unchanged)?
    repairBoard814(b.stats,owed,run.size,rankEnd,undefined,warm812||unchanged):undefined
  try{
    if(runChecks){
      markWidget(run,'核对线路')
      const result=await (advance551||within(autoRefresh(b.st,b.rows,probeEnd813,capture551,minimal,run.size,
        undefined,bounded813?()=>open813&&Date.now()<probeEnd813:undefined).catch(()=>null),probeEnd813))
      completed823=!!result
      if(ordinary822&&debt822?.pending&&get(key822)?.at===debt822.at)memo(key822,null)
      if(bounded813)open813=false
      if(result&&b.fresh){data=result;routes=cachedRoutes(b)||routes;const note=get('work451')?.note;if(/延后|失败|超时|预算|中断/.test(note))markWidget(run,'部分降级',{note})}
      else {
        routes=cachedRoutes(b)||routes
        if(routes&&!beforeReset(run.begin))data=report(routes)
        markWidget(run,'限时降级',{note:get('manual451.routeTimeout600')?.at>=run.begin?'线路核对超时，保留缓存':result===null?'诊断读取失败':'限时结束，重读已保存分项'})
      }
    }
    if(recovery&&unchanged)await recovery.wait()
  }finally{recovery?.close()}
  if(routineChart812&&owed){
    const stored=savedBoard(rankScope,true)
    const advanced=!!stored&&stored.at===owed.target&&stored.id===owed.id&&stored.kind525===owed.kind
    ;(run as any).rank817={scope:rankScope,since:owed.since,target:owed.target,phase:owed.phase,
      due:due817,rescue818,ms:Date.now()-boardStart,
      result:advanced?(stored?.partial||stored?.drift||stored?.retryMissing||stored?.unverifiedDirect?'已存待核':'已存排行'):
        rescue818?'主统计优先':!recovery?'无可用窗口':'窗口结束未更新'}
  }
  if(flowJob)await within(flowJob,end)
  if(routineChart812&&!owed&&!(run as any).rank817)(run as any).rank817={scope:rankScope,rescue818,ms:Date.now()-boardStart,
    result:!b.complete?'主统计未齐':!regular?'本轮不补采':owed===null?'冷却或范围失效':'无需补采'}
  const rank822=(run as any).rank817
  if(rank822){
    if(fast822)rank822.fast823=ready823?'同代榜':'统计先行'
    if(ordinary822&&debt822?.pending){
      rank822.deferred823=debt822.stat
      rank822.finished823=completed823
    }
    rank822.probe822=fast822?'完整快照优先，辅助核对延后':ordinary822&&debt822?.pending?'执行延后核对':runChecks?'执行辅助核对':undefined
    if(!rank822.reason822&&!b.complete&&routineChart812&&!run.handoff546&&!run.id){
      rank822.reason822=run.targetAt&&run.targetAt<=run.begin?'主目标到期，优先主查':
        priority527()||get('manual451.primary818')?.until>Date.now()?'优先任务占用':
        !failure818?'无先前失败样本':failure818.streak<2?'连续失败不足两次':
        !recent(failure818.at,60000)?'复用窗口外':'未命中可复用分项'
    }
  }
  const own=attempted.filter(i=>{const v=get('autoSites5300.'+i);return v?.at>=run.begin&&v.size===run.size})
  const ipLog=get('write5300.ip')
  if(rank822?.deferred823){
    rank822.jobs823=attempted.length
    rank822.saved823=own.length
    rank822.ip823=!!(ipLog?.at>=run.begin&&ipLog.origin===run.size)
  }
  const ipNote=ipLog?.at>=run.begin&&ipLog.origin===run.size?' · '+ipLog.name+' '+ipLog.state:runChecks&&ipPlan?.light?' · IP 等待复核':''
  const note526=fast822?'完整快照优先，辅助核对延后':initial?'首屏保护':quick?'快速刷新':!b.fresh?'基础读取未完成':!large&&!helpers526()?'小中号协同已关':blocked?'近期已有检测':skip?'时间不足':!runChecks?'无需补测':attempted.length?'平台写入 '+own.length+'/'+attempted.length+(minimal?' · 单项':''):get('work451')?.when>=run.begin?get('work451').note||'无需派发':'未派发或时间不足'
  if((run as any).ip808){
    const attempt=get('manual451.ip538')
    if(attempt?.at>=run.begin&&attempt.origin===run.size)
      (run as any).ip808+=' · '+(attempt.basic845?'基础定位':attempt.light?'轻查':'完整采样')
    else (run as any).ip808+=' · 本实例未登记采样'
  }
  log526(run,note526+ipNote)
  if(large||compact&&(runChecks||skip)){
    // Re-read once after all awaits. Never reuse samples across a probe.
    if(routes)routes=readSites548(routes)
    const {pending:untested,missing}=backlog(routes)
    const progress=attempted.filter(i=>{const v=routes?.frameSites548?.[i];return v?.ok&&v.when>=run.begin&&routes&&!due(routes,'site'+i)}).length
    const skippedAI=get('skip518.batch')||{}
    const aiDeferred=!!routes&&[6,7,8,9,10,11].some(i=>skippedAI[i]?.at>=run.begin&&/预算|较长窗口/.test(skippedAI[i]?.note||'')&&primaryReady(routes!,i)&&due(routes!,'site'+i))
    const incompleteBatch=attempted.length>0&&!progress&&attempted.every(i=>((routes?routes.frameSites548?.[i]:get('site'+i))?.when||0)<run.begin)&&
      (Date.now()>=end-1600||/复核超时|检测超时|预算不足/.test(get('work451')?.note||''))
    const budgetSkip=!quick&&(b.complete||!!old&&Date.now()-run.begin>=2100)&&(!attempted.length||incompleteBatch)&&!!(untested||missing||!routes)&&(incompleteBatch||!b.complete||skip||Date.now()>=end-1600||/预算不足/.test(get('work451')?.note||''))
    if(!fast822&&!quick&&(b.complete||budgetSkip||advance551&&progress)&&get('diag452'+run.size)?.tag===run.tag){
      if(aiDeferred||budgetSkip||attempted.length||!untested&&!missing&&routes)
        memo(budgetKey,{at:Date.now(),aiDeferred,skips:budgetSkip||aiDeferred?Math.min(6,misses+1):0})
    }
    markWidget(run,'待渲染',{retryAt:retryTarget(routes),budgetSkip,untested:routes?untested:12,progress,unresolved:missing>0,mediaBatch,aiBatch,skipFill:quick||skip||!b.complete,pending:untested+missing})
  }
  return {...b,report:data,quick,paths:routes?.paths}
}
