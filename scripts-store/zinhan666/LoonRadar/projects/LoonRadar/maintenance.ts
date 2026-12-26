// 外部与前台维护入口
import { lightLatency, measurement } from './client'
import { armDelivery562, fits546, recoveredPart560, type Origin546 } from './delivery'
import { batchV53, deliveryKey546, triggerV53 } from './journal'
import { autoRefresh, backlog, cachedRoutes, due, item, lightCheckAt } from './platforms'
import { hold536, inactive528, overdue535, peerPaused } from './schedule'
import { basic, peer521, sharedBase562 } from './snapshots'
import { radarVersion, beforeReset, epoch525, get, hidden521, latencyAuto, maintenanceOn, memo, period523, recent, scopeKey, sizes501, versioned, watched527, within } from './storage'
import { flowScope, previousBase, savedBoard, widgetBoard526 } from './traffic'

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
 if(d?.id!==last.token||d.revision!==2||d.epoch!==epoch525()||!recent(d.partAt||d.basic,300000)||beforeReset(d.partAt||d.basic))return false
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
 if(get('tick518')?.token!==last.token||!memo('tick518',{...last,token,retry548:true})||get('tick518')?.token!==token)return false
 if(part&&(get('tick518')?.token!==token||!memo('manual451.part553',{...part,token})))return false
 batchV53(token,now,'外部维护',{event:'重载失败后重试',retryOf:last.token})
 recordRun524({at:now,token,note:part?'复用已验证分项，重试重载':'复用已验证快照，重试重载',source:'外部维护'})
 event538(now,'完成')
 memo('trigger527',{at:now,note:'上次重载失败，仅重试重载'})
 return armDelivery562(token,'外部维护',base,d.epoch)
}

export async function maintain518(manual=false,foreground=false){
 if(!maintenanceOn())return false
 const now=Date.now(),last=get('tick518'),scope=flowScope()
 const origin=manual?'手动维护':foreground?'前台维护':'外部维护'
 const initialEpoch=epoch525()
 const duplicate=manual?recent(last?.at,15000):recent(last?.at,300000)&&(last.version===radarVersion||recent(last.at,15000))
 if(duplicate&&!manual&&!foreground&&retryDelivery548(last,now))return true
 if(!manual&&!foreground)event538(now,duplicate?'去重':'执行中')
 if(!manual&&!foreground)memo('trigger527',{at:now,note:duplicate?'5 分钟内去重':'已进入维护'})
 if(duplicate){
   if(!manual&&!foreground)triggerV53('5 分钟内去重')
   return false
 }
 const token=now+'-'+Math.random()
 batchV53(token,now,origin,{event:'进入维护'})
  if(!memo('tick518',{at:now,token,version:radarVersion})||get('tick518')?.token!==token){
   batchV53(token,now,origin,{event:'未取得执行权'})
   if(!manual&&!foreground)event538(now,'异常')
   if(!manual&&!foreground)memo('trigger527',{at:now,note:'未取得执行权，请重试'})
   return false
 }
 const note=(s:string,state='异常')=>{if(get('tick518')?.token!==token)return;if(!manual&&!foreground)event538(now,state);if(state!=='执行中')batchV53(token,now,origin,{event:state});recordRun524({at:now,token,note:s,source:manual?'手动维护':foreground?'前台维护':'外部维护'})}
 note('读取基础信息','执行中')
 try{
  const prior=previousBase()
  const prev=get('partial520')?.at>Number(prior?.started??prior?.when??0)?null:prior
  const work=prev&&cachedRoutes(prev),board=savedBoard(scope)
  const check=work&&lightCheckAt(item(work,'ip'))
  const fresh542=Math.min(300000,Math.max(60000,period523()*60000-90000))
  const needBoard=!board||board.retryMissing||board.kind525!==prev?.stats?.kind525||board.id!==prev?.stats?.neId||!recent(board.at,fresh542)||board.partial
  const latencyDue=(rows:any[])=>latencyAuto()&&!recent(get('bench5216'),1800000)&&measurement(rows).age>=0.5
  if(!manual&&prev&&recent(prev.when,fresh542)&&work&&!needBoard&&!latencyDue(prev.rows)&&(!check||check>now)&&!backlog(work).pending&&!backlog(work).missing&&!due(work,'ip')&&!due(work,'dns')){
    const delayed=sizes501.filter(watched527).some(size=>{
      const p=get('post452'+size)
      const d=get('diag452'+size)
      if(d?.version===radarVersion&&d.stage!=='已提交'&&recent(d.begin,15000))return false
      const plan=versioned('next454'+size)
      if(hold536(size,p,now,plan)||inactive528(size,p,d)||peerPaused(size,p,d)||!recent(p?.at,86400000)&&!recent(d?.begin,86400000))return false
      return !p?.card||p.version!==radarVersion||d?.stage!=='已提交'&&d?.begin>=p.begin||(overdue535(size,p,now,plan)||!recent(p.basic,1200000))&&prev.when>Number(p.basic||0)
    })
    const last=versioned(deliveryKey546)
    const changed=!foreground&&(!last||prev.when>last.basic||last.epoch!==epoch525()||last.tunnel!==prev.st?.startedAt)
    const sync=delayed||changed
    batchV53(token,now,origin,{collected:Date.now(),sample:prev.started,result:'复用完整',saved:Date.now(),readBackFull:prev.when})
    note(sync?'已有更新快照，申请同步':'共享数据仍有效','完成');return sync&&armDelivery562(token,origin,prev,initialEpoch)
  }
  const collectionEpoch=epoch525()
  const b=!manual&&prev&&recent(prev.when,15000)?{...prev,complete:true,reused:true,fresh:true,issue:''}:await (manual?basic(now+3500,'维护'):sharedBase562('维护',now+3500,prev?.when||0))
  if(get('tick518')?.token!==token){batchV53(token,now,origin,{event:'已被另一轮维护接替'});return false}
  // A timed-out counter must not cancel fresh state, IP and platform work.
  // Publish only the verified parts. No re-dating of cached totals or ranking.
  // The maintenance lease is acquired before Keychain and route lookups.
  // Bind the generation to the actual read, even when those steps take several ms.
  const sampled=b.started
  const persisted=!!sampled&&(b.complete?get('basic451')?.started===sampled:get('partial520')?.at===sampled)
  batchV53(token,now,origin,{collected:Date.now(),sample:sampled,written:(b as any).writtenV53||0,result:b.issue==='快照写入失败'?'写入失败':
    b.complete?(b.reused?'复用完整':b.stats?.split553?'分来源合并':'完整'):(b.issue==='请求统计读取超时'?'统计超时':'分项不全'),
    ...(persisted?{saved:Date.now(),readBackFull:b.complete?b.when:0,readBackPart:b.complete?0:sampled}:{})})
  const partial=!b.complete&&b.issue==='请求统计读取超时'&&b.st?.startedAt&&
    sampled>=now&&sampled<=Date.now()&&sampled<now+3500&&
    b.times?.st===sampled&&b.times?.rows===sampled&&b.times?.mm===sampled&&
    !hidden521(sampled)&&!beforeReset(sampled)&&get('partial520')?.at===sampled
  if(!maintenanceOn()||!partial&&(!b.complete||b.issue)){note(b.issue||'基础不全或维护已关闭');return false}
  // Keep the dispatch reason local to this maintenance run. A zero-sized
  // batch is not a set of failed probes. Do not read another widget's queue.
  let idle559=''
  const idleReason559=(reason:string)=>{idle559=reason}
  const skipped559=()=> '平台及 AI 未派发 · '+(idle559||(Date.now()>=now+5500?'本轮时间已用完':'检测未就绪'))
  if(partial){
    const end=now+5500
    const batch:number[]=[]
    await within(autoRefresh(b.st,b.rows,end,ids=>batch.push(...ids),true,'维护',idleReason559).catch(()=>null),end)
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
    note('统计超时，分项同步 · 排行未更新 · '+progress,'分项')
    return armDelivery562(token,origin,b,collectionEpoch)
  }
  if(!b.reused&&b.st?.startedAt)memo('sample527',{at:b.when,tunnel:b.st.startedAt})
  note('基础完成，复核分项','执行中')
  const end=now+5500
  const flow=manual||needBoard||board?.kind525!==b.stats.kind525||board?.id!==b.stats.neId?within(widgetBoard526(b.stats,Math.min(end,Date.now()+2100),scope,'维护'),end):Promise.resolve(board)
  const batch:number[]=[]
  const [traffic]=await Promise.all([flow,within(autoRefresh(b.st,b.rows,end,ids=>batch.push(...ids),false,'维护',idleReason559).catch(()=>null),end)])
  const written=batch.filter(i=>{const v=get('site'+i);return v?.collector==='维护'&&v.collectedVersion===radarVersion&&v.when>=now})
  const count=written.length
  const ai=batch.filter(i=>i>=6).length
  const aiDone=written.filter(i=>i>=6).length
  let msg=(traffic?.at===b.stats.at510?(traffic?.partial||traffic?.retryMissing?'流量部分完成':'流量已复核'):manual||needBoard?'流量待复核':'流量复用')+' · '+(batch.length?'平台写入 '+count+'/'+batch.length:skipped559())
  if(b.stats.split553)msg+=' · 统计分来源合并'
  if(ai)msg+=' · AI 写入 '+aiDone+'/'+ai
  else if(batch.length)msg+=' · AI 未派发'
  if(maintenanceOn()&&latencyDue(b.rows)&&Date.now()<end-1800&&memo('bench5216',Date.now())){
    msg+=' · 延迟 '+(await within(lightLatency(end).catch(()=>'失败'),end)||'延后')
  }
  const ipLog=get('write5300.ip')
  if(ipLog?.origin==='维护'&&ipLog.at>=now)msg+=' · '+ipLog.name+' '+ipLog.state
  else if(check&&check<=now||work&&due(work,'ip'))msg+=' · IP 未确认写入'
  if(get('tick518')?.token!==token)return false
  note(msg,'完成')
  return armDelivery562(token,origin,b,collectionEpoch)
 }catch{
   note('维护异常，保留已有结果')
   const saved=previousBase()
   return !!(saved?.started>=now&&saved.owner==='维护'&&armDelivery562(token,origin,saved,initialEpoch))
 }
}
