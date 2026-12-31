// 基础快照、分项恢复和手动刷新
import { policies, read } from './client'
import type { Run } from './lifecycle'
import { label525, slow560, stats525, remember820 } from './statistics'
import { radarVersion, beforeReset, claim526, counter520, epoch525, fault520, get, hidden521, hour, maintenanceOn, memo, period523, priority527, recent, release526, scopeKey, selection, sizes501, stamp451, versioned, waitForOwner660, within } from './storage'
import { flowScope, nodeBoard, previousBase, scanCost750 } from './traffic'

export function healthLevel(stamp:number,incomplete:boolean){
  const age=Date.now()-stamp
  return !stamp||age<0||age>=3600000?2:age>=1800000||incomplete?1:0
}

export function fastNext(source:string,ipStart560=0){
  const q={...(ipStart560?{ipStart560}:{}),version:radarVersion,source,when:Date.now(),id:String(Date.now())+'-'+Math.random()}
  memo('quick451',q)
}

// Intent handoff is local, scoped to the tapped family and expires independently.
export async function capture532(){
 const start=Date.now(),end=start+2150
 try{
   const b=await within(basic(end,'手动'),end+50)
   if(!b?.complete||b.issue)return b?.issue||'本轮未取齐，组件接续读取'
   const stamp=previousBase()?.when
   if(!(stamp>=start))return '缓存待核对，组件接续读取'
   memo('manual451',{message:'基础数据已更新',when:Date.now()})
   return '基础已更新 '+stamp451(stamp)
 }catch(e){return fault520(e)}
}

// Only merge a coherent set of module snapshots, never promote it to a complete sample.
export function peer521(b:any,fromCard620=false){
  const p=get('partial520')
  if(!p?.times||p.version!==radarVersion&&!(fromCard620&&['6.1.0','6.2.0','6.3.0','6.4.0','6.5.0','6.6.0','6.7.0','6.8.0','6.9.0','7.0.0','7.1.0','7.2.0','7.3.0','7.4.0','7.5.0','7.6.0','7.7.0','7.8.0','7.9.0','7.9.1','7.9.2','8.0.0','8.0.1','8.0.2','8.0.3','8.0.4','8.0.5','8.0.6','8.0.7','8.0.14','8.0.15','8.1.0','8.1.1','8.1.2','8.1.3','8.1.4','8.1.5','8.1.6','8.1.7','8.1.8','8.1.9','8.1.10','8.1.11','8.1.12','8.2.0','8.2.1','8.2.2','8.2.3'].includes(p.version))||!recent(p.at,1800000)||p.at<=(b?.started??b?.when??0)||beforeReset(p.at))return
  const data:any={},times={...p.times}
  for(const k of ['st','rows','stats','mm']){
    if(!times[k])continue
    // A cached counter may expire between collection and the next widget wake.
    // Never lose a newer verified status, policy list and memory just for that.
    if(k==='stats'&&times.stats<p.at&&!recent(times.stats,1800000)){
      delete times.stats
      continue
    }
    const x=get('part520.'+k)
    if(k==='stats'&&x?.disabled){delete times.stats;continue}
    if(!x?.value||x.at!==p.times[k]||beforeReset(x.at)||!recent(x.at,1800000))return
    if(k!=='st'&&(!data.st?.startedAt||x.tunnel!==data.st.startedAt||x.scope!==scopeKey(data.st)))return
    data[k]=x.value
  }
  if(!data.st||!data.rows||p.times.st!==p.at||p.times.rows!==p.at)return
  if(data.stats&&(hidden521(times.stats)||data.stats.epoch525&&data.stats.epoch525!==epoch525()||data.stats.at510!=null&&data.stats.at510!==times.stats)){delete data.stats;delete times.stats}
  const statsOnly=!!(p.statsOnly&&p.version===radarVersion&&times.mm===p.at&&times.stats!==p.at&&data.mm)
  return merge551({...data,sample816:p.sample816,started:p.at,partAt:times.stats||(p.owner==='维护'?0:p.at),times,when:0,
    complete:false,issue:statsOnly?'请求统计读取超时':p.tip,statsOnly})
}

export function local481(){
  return previousBase()
}

export function boot481(run:Run){
  memo('boot500'+run.size,{when:Date.now(),version:run.version})
}

export async function basic(end:number,owner='手动',launch?:Start551,repair?:()=>boolean,slot813?:string,external?:import('./client').Read819){
  const started=Date.now(),manual=owner==='手动'
  const prior=previousBase(),got:any={},errors:any={}
  let statsMs750=0
  const collect=async(k:string,job:Promise<any>)=>{
    const t=Date.now()
    try{
      const data=await job
      if(Date.now()<end){
        got[k]=data
        if(k==='stats')statsMs750=Date.now()-t
      }
    }
    catch(e){errors[k]=fault520(e)}
    finally{if(k==='stats'&&open)statsMs750=Date.now()-t}
  }
  const epoch=epoch525()
  // Do not serialize unrelated work behind a long request database scan.
  // startServices gets only this generation's light inputs, never cached policy rows.
  const lightEnd=external?Math.min(end,started+1500):end
  const light=[collect('st',read('loon_status',{},undefined,lightEnd)),collect('rows',policies(lightEnd))]
  const memory=collect('mm',read('loon_memory',{},undefined,lightEnd))
  const check=manual||get('part520.stats')?.disabled||get('access521')?.disabled||!recent(get('access521')?.at,600000)
  if(check)light.push(collect('access',read('loon_request_status',{},undefined,lightEnd)))
  // A delayed ordinary wake can outlive the 20-minute strategy hint.
  // Verify the preceding timeout against this run's existing light jobs.
  // Keep room for a full single scan even when validation is inconclusive.
  const regular750=!repair&&sizes501.includes(owner)
  const confirm740=owner==='维护'||regular750?async(at:number,firstAfter?:number)=>{
    const p=get('partial520')
    if(p?.version!==radarVersion||!p.statsOnly||p.at!==at||
       p.times?.st!==at||p.times.rows!==at||p.times.mm!==at||
       (regular750?!p.shortSingle750||!sizes501.includes(p.owner):p.owner!=='维护'))return false
    const deadline=regular750?Math.min(end-2050,started+175):Math.min(end-3150,started+300)
    if(!await within(Promise.all(light),deadline))return false
    if(got.access?.accessAllowed===false||got.access?.retentionEnabled===false)throw Error('检查权限')
    const st=get('part520.st'),groups=get('part520.rows'),part=get('part520.stats')
    // Give the last good whole read one more turn after an isolated miss.
    // A widget's persisted end includes status, policies and storage. Trust
    // the scan's own slow marker rather than charging it for those jobs.
    // A second missed cycle puts the previous success outside the window.
    if((!regular750||firstAfter===part?.at)&&prior?.started===part?.at&&prior?.stats?.at510===part?.at&&part?.value&&
       prior.stats.kind525==='all'&&prior.stats.epoch525===epoch&&
       prior.st?.startedAt===got.st?.startedAt&&scopeKey(prior.st)===scopeKey(got.st)&&
       !prior.stats.undated525&&!prior.stats.split553&&!prior.stats.slowAt700&&
       prior.when>prior.started&&prior.when-prior.started<=(regular750?2450:1800)&&
       at>prior.when&&at-prior.started<2100000)return false
    return !!(got.st?.startedAt&&st?.at===at&&st.tunnel===got.st.startedAt&&
      st.scope===scopeKey(got.st)&&groups?.at===at&&groups.tunnel===st.tunnel&&
      groups.scope===st.scope&&Array.isArray(groups.value)&&Array.isArray(got.rows)&&
      selection(groups.value)===selection(got.rows)&&(!check||got.access?.retentionEnabled&&got.access.accessAllowed)&&
      !(part?.at>=at)&&!(get('basic451')?.started>=at)&&get('partial520')?.at===at&&
      (regular750||maintenanceOn()&&period523()===30)&&epoch525()===epoch&&!beforeReset(at)&&!hidden521(at))
  }:undefined
  // Only a real scan can change the failure history. A sibling reusing a
  // partial snapshot must not advance the streak or renew the sample.
  const partial816=get('partial520'),prev816=partial816?.sample816
  const active816=!!(prev816&&Number.isSafeInteger(prev816.streak)&&prev816.streak>=0&&partial816.version===radarVersion&&prev816.at===partial816.at&&
    prev816.at<started&&recent(prev816.at,1800000)&&prev816.at>(prior?.started||0)&&
    prev816.epoch===epoch&&!beforeReset(prev816.at)&&!hidden521(prev816.at)&&
    !(get('part520.stats')?.at>=prev816.at))
  const recover=!!(!repair&&active816&&prior?.st?.startedAt&&prev816.tunnel===prior.st.startedAt&&
     prev816.scope===scopeKey(prior.st)&&typeof prev816.chain==='string'&&prev816.chain.endsWith('分组')&&
     ['分组标识冲突','字段缺失','分组来源重叠','分组总量异常','统计响应异常'].includes(prev816.outcome))
  // After a failed split, spend the next routine slot on one primary.
  // During a sustained outage only every third miss can reopen the
  // existing split heuristic. Success resets the genuine failure streak.
  // No extra retries on a fast error, no changes to manual or handoff paths.
  const retry821=!!(slot813&&regular750&&active816&&prev816.streak>=2&&
    prev816.tunnel===prior?.st?.startedAt&&prev816.scope===scopeKey(prior?.st)&&
    (prev816.chain?.endsWith?.('分组')||prev816.streak>=3&&prev816.streak%3!==2)&&['读取超时','查询超时','预算耗尽'].includes(prev816.outcome))
  // External misses do not set the widget's slow-scan hint. On an
  // already eligible routine turn, reuse evidence of a fast grouped
  // read, never its counters. Keep failed splits and repairs on their
  // existing paths. This alternate has no same-turn fallback.
  // A scheduled shortcut can be absent longer than the ordinary hint.
  // At a stale cutoff only the current failed generation may authorize a
  // serial recovery. A failed pair or a fresh full sample closes this path.
  const gap836=!!(active816&&partial816.statsOnly&&prev816.chain==='单查'&&
    ['读取超时','查询超时','等待响应超时','正文超时','预算耗尽'].includes(prev816.outcome)&&
    prior?.stats?.kind525==='all'&&prior.stats.epoch525===epoch&&!prior.stats.undated525&&
    prior.stats.at510===prior.started&&recent(prior.started,2*hour)&&
    // Only external maintenance may use a stale cache after two actual single
    // timeouts. Never advance the widget retry or use an unconfirmed generation.
    (!recent(prior.started,hour/2)||external&&prev816.streak>=2&&!recent(prior.started,hour/4)&&
      ['读取超时','查询超时'].includes(prev816.outcome)&&get('part520.st')?.at===prev816.at)&&
    prior.st?.startedAt&&prev816.tunnel===prior.st.startedAt&&prev816.scope===scopeKey(prior.st)&&
    Number.isSafeInteger(prior.stats.neId)&&get('part520.stats')?.at===prior.started&&
    !hidden521(prior.started)&&!priority527())
  const alternate839=slot813&&regular750&&!external&&active816&&partial816.statsOnly&&
    (prev816.owner==='维护'||gap836)&&prev816.streak%3===2&&prev816.chain==='单查'&&
    ['读取超时','查询超时','等待响应超时','正文超时','预算耗尽'].includes(prev816.outcome)&&
    prior?.stats?.split553&&prior.stats.kind525==='all'&&!prior.stats.longSplit740&&
    prior.stats.epoch525===epoch&&prior.stats.at510===prior.started&&prior.when>=prior.started&&
    prior.when-prior.started<=1800&&prior.st?.startedAt&&prev816.tunnel===prior.st.startedAt&&
    prev816.scope===scopeKey(prior.st)&&!priority527()
      ?{tunnel820:prev816.tunnel,scope820:prev816.scope,guard:()=>!priority527()&&
         get('partial520')?.at===prev816.at&&get('basic451')?.started===prior.started&&
         get('part520.stats')?.at===prior.started&&get('part520.st')?.at===prev816.at}
      :undefined
  const probe={external,alternate839,gap836:0,busy818:undefined as string|undefined,split:false,oneShot:!!repair,priorWrite730:prior?.when,confirm740,chain:[] as string[],query:false,recover:recover||retry821}
  // Only Shortcuts separates light inputs from the exclusive counter scan.
  if(external){
    await within(Promise.all([...light,memory]),Math.min(end,started+1500))
    external.light=Date.now()-started
    external.restored820=!!(got.access?.retentionEnabled&&got.access?.accessAllowed)
    external.tunnel820=counter520(got.st?.startedAt)
    external.scope820=scopeKey(got.st)
    external.ne820=prior?.stats?.neId
    if(gap836&&external.tunnel820===prev816.tunnel&&external.scope820===prev816.scope&&
       (prev816.streak>=2||prior.stats.split553&&!prior.stats.longSplit740))
      probe.gap836=prev816.at
  }
  const canScan=!external||Date.now()<end&&got.st?.startedAt&&Array.isArray(got.rows)&&got.mm&&
    (!check||errors.access==='接口不支持'||got.access?.retentionEnabled&&got.access?.accessAllowed)&&epoch===epoch525()&&!beforeReset(started)
  if(external&&!canScan)external.stage='基础或权限未齐'
  const statsJob=canScan?collect('stats',stats525(started,end,owner==='维护',probe,prior?.stats)):Promise.resolve()
  let open=true
  const inputs=Promise.all(light).then(async()=>{
    if(!launch)return
    if(Date.now()<started+180)await within(statsJob,Math.min(end,started+180))
    if(got.stats||errors.stats||!open||!got.st?.flowMode||!got.st.startedAt||!Array.isArray(got.rows)||
       check&&(!got.access?.retentionEnabled||!got.access?.accessAllowed)||Date.now()>=end||
       epoch!==epoch525()||beforeReset(started)||hidden521(started)||get('part520.st')?.at>started)return
    try{launch(got.st,got.rows,started)}catch{}
  })
  await within(Promise.all([inputs,memory,statsJob]),external&&!canScan?lightEnd:end)
  open=false
  if(Object.values(errors).includes('先运行设置'))throw Error('先运行设置')
  if(errors.st==='检查授权'){
    if(!(get('access521')?.at>started)&&!(get('part520.stats')?.at>started)&&!beforeReset(started)){
      memo('access521',{at:started,disabled:true,cutoff:started})
      memo('part520.stats',{at:started,disabled:true})
    }
    throw Error('检查授权')
  }
  if(!external&&!manual&&!got.stats&&!got.access&&!errors.access&&end-Date.now()>350)
    await within(collect('access',read('loon_request_status',{},undefined,end)),end)
  if(epoch!==epoch525())return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'统计来源已切换'}
  const s=got.st,a=got.stats,m=got.mm,access=got.access
  const st=s?.flowMode?{startedAt:counter520(s.startedAt),uptimeSeconds:counter520(s.uptimeSeconds),flowMode:s.flowMode,activeProfile:s.activeProfile,globalPolicy:s.globalPolicy?.name??s.globalPolicy??s.policy,
    totalBytes:counter520(s.traffic?.totalBytes),connections:counter520(s.connections?.total),
    downloadBytes:counter520(s.traffic?.downloadBytes),uploadBytes:counter520(s.traffic?.uploadBytes)}:null
  const neId=counter520(a?.neId)
  const last=get('part520.st')
  const baseline=last?.at>Number(prior?.started||0)?last.value:prior?.st
  const restart=!!((st?.startedAt&&baseline?.startedAt&&st.startedAt!==baseline.startedAt)||
    (st?.uptimeSeconds!=null&&baseline?.uptimeSeconds!=null&&st.uptimeSeconds+2<baseline.uptimeSeconds)||
    (neId!=null&&prior?.stats?.neId!=null&&neId!==prior.stats.neId))
  if(restart&&!beforeReset(started)&&!(last?.at>started))memo('reset523',started)
  const rows=Array.isArray(got.rows)?got.rows.map((r:any)=>({name:r.name,selected:r.selected})):null
  const count=counter520(a?.count,a?.requestCount),downloadBytes=counter520(a?.downloadBytes,a?.downloadedBytes),uploadBytes=counter520(a?.uploadBytes,a?.uploadedBytes)
  const active=counter520(a?.statuses?.active,a?.activeCount)??(a?.statuses&&a.statuses.active==null?0:undefined)
  const gate=get('access521')
  const deniedBefore=gate?.disabled||get('part520.stats')?.disabled
  const waiting=deniedBefore&&!(access?.retentionEnabled===true&&access?.accessAllowed===true)&&!(errors.access==='接口不支持'&&count!=null&&downloadBytes!=null&&uploadBytes!=null)
  const blocked=waiting||['检查授权','检查权限','请求留存关闭'].includes(errors.access)||errors.stats==='检查权限'||errors.stats==='检查授权'||errors.stats==='请求留存关闭'||access?.retentionEnabled===false||access?.accessAllowed===false
  const stats=!blocked&&count!=null&&downloadBytes!=null&&uploadBytes!=null?{kind525:a.kind525,epoch525:epoch,split553:!!a.split553,...(a.longSplit740&&a.split553&&!restart?{longSplit740:true}:{}),slowAt700:restart?undefined:a.slowAt700,undated525:a.undated525,neId,nodes:a.nodes,at510:started,count,downloadBytes,uploadBytes,statuses:active==null||active>count?undefined:{active}}:null
  if(stats&&statsMs750>=900&&!stats.split553&&!stats.undated525)
    scanCost750.set(stats,statsMs750)
  const usedBytes=counter520(m?.usedBytes,m?.memoryUsedBytes)
  const mm=usedBytes!=null?{usedBytes,availableBytes:counter520(m?.availableBytes)}:null
  if(blocked)errors.stats=access?.retentionEnabled===false?'请求留存关闭':access?.accessAllowed===false?'诊断访问关闭':errors.stats||errors.access||'访问状态待确认'
  const complete=!!(st&&rows&&stats&&mm)
  const newer=previousBase()
  // Two families can start in the same millisecond. Do not publish a timeout
  // over an already complete snapshot at the same cutoff on the same tunnel.
  const same=!!(newer&&newer.started===started&&!complete&&!blocked&&!restart&&
    newer.stats?.at510===started&&st?.startedAt===newer.st?.startedAt&&scopeKey(st)===scopeKey(newer.st))
  if(newer&&(same||newer.started>started&&newer.started<=Date.now())){
    if(manual&&!(get('env520')?.at>started))memo('env520',{at:started,version:radarVersion,lines:['其他尺寸已写入更新快照，请重试环境检查。']})
    return {...newer,complete:true,reused:true,fresh:true,issue:''}
  }
  // A concurrent status-only update is not evidence that access was
  // restored. Honor explicit denial unless a newer permission or successful
  // counter superseded it. Timeouts alone never revoke the previous sample.
  if(last?.at>started&&blocked&&!restart&&st?.startedAt&&last.tunnel===st.startedAt&&
     last.scope===scopeKey(st)&&!beforeReset(started)&&!deniedBefore&&!(gate?.at>started)&&
     !(gate?.cutoff>=started)&&!(get('part520.stats')?.at>started)&&!(get('basic451')?.started>started)){
    memo('access521',{at:started,disabled:true,cutoff:started})
    if(!(get('part520.stats')?.at>started))memo('part520.stats',{at:started,disabled:true})
    return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'权限状态已变化'}
  }
  // A shorter deadline can publish a newer status while this scan is still
  // running. Retain the older complete sample separately. Never overwrite
  // the four part keys, or stamp the counter with the later status time.
  if(last?.at>started&&last.at<=Date.now()&&recent(started,4000)&&!repair&&!manual&&
     complete&&st?.startedAt&&st.startedAt<=started&&rows&&mm&&stats&&stats.neId!=null&&
     !stats.undated525&&!restart&&!deniedBefore&&!beforeReset(started)&&!hidden521(started)&&
     !(gate?.at>started)&&(!newer||newer.started<started)){
    const part=peer521(null),counter=get('part520.stats')
    const compatible=(b:any)=>b?.st?.startedAt===st.startedAt&&scopeKey(b.st)===scopeKey(st)&&
      Array.isArray(b.rows)&&selection(b.rows)===selection(rows)&&b.stats?.neId===stats.neId&&
      b.stats.kind525===stats.kind525&&b.stats.epoch525===epoch&&b.stats.at510===b.started
    const raw=get('partial520'),stored=get('basic451')
    const stable=prior&&newer?prior.started===newer.started&&compatible(prior)&&compatible(newer):
      !newer&&(!prior&&!stored||stored?.when>0&&stored.when<=Date.now()-2*hour&&
        compatible(stored)&&(!prior||prior.started===stored.started&&compatible(prior)))
    // peer521 may already have overlaid a successful counter on the raw
    // partial. Validate the unmodified reference, including an expired one.
    const ref=raw?.times?.stats
    const sameCounter=counter?counter.at<started&&(ref?ref===counter.at:counter.at<=Date.now()-hour/2)&&
      counter.tunnel===st.startedAt&&counter.scope===scopeKey(st)&&counter.value?.at510===counter.at&&
      counter.value?.neId===stats.neId&&counter.value.kind525===stats.kind525&&counter.value.epoch525===epoch:!ref
    if(stable&&sameCounter&&raw?.at===last.at&&part?.statsOnly&&part.started===last.at&&part.st?.startedAt===st.startedAt&&
       scopeKey(part.st)===scopeKey(st)&&Array.isArray(part.rows)&&selection(part.rows)===selection(rows)&&
       epoch525()===epoch&&!beforeReset(started)&&!hidden521(started)&&get('partial520')?.at===last.at&&
       !(get('basic451')?.started>=started)){
      const when=Date.now()
      if(memo('basic451',{started,owner,st,rows,stats,mm,when})){
        const saved=get('basic451'),joined=peer521(null)
        if(saved?.when===when&&saved.started===started&&compatible(saved)&&joined?.statsOnly&&
           joined.started===last.at&&joined.times.stats===started&&joined.stats?.neId===stats.neId&&
           joined.stats.at510===started&&joined.stats.epoch525===epoch&&epoch525()===epoch&&
           joined.st?.startedAt===st.startedAt&&scopeKey(joined.st)===scopeKey(st)&&
           selection(joined.rows)===selection(rows)&&!beforeReset(started)&&!hidden521(started))
          return {...joined,owner,fresh:true,reused:true,writtenV53:when}
      }
    }
  }
  if(beforeReset(started)||last?.at>started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'隧道已切换'}
  if(gate?.at>started||gate?.cutoff>=started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'权限状态已变化'}
  // An abort can race the outer timer. The fetch may even resolve normally
  // after collect() stopped accepting values. In that case no catch block ran.
  if(!blocked&&!restart&&st&&rows&&mm&&!got.stats&&!errors.stats&&Date.now()>=end&&
     (owner==='维护'||end-started<=3000)&&end>started)slow560(started,epoch,probe.split,!!repair,
       probe.split&&end-started<=2600?'short':!probe.split&&owner==='维护'&&end-started>=2000?'long':undefined)
  // A failed handoff repair must leave all four part keys untouched. Revocation
  // and tunnel changes still invalidate the old generation in the normal path.
  const changed=repair&&st&&(scopeKey(st)!==scopeKey(baseline)||
    rows&&selection(rows)!==selection(get('part520.rows')?.value||[]))
  if(repair&&!blocked&&!restart&&(!repair()||!complete&&!changed))
    return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'分项补采未完成'}
  // Partial data remains the valid handoff until the replacement can
  // actually be read back. Never orphan its four parts on a failed write.
  // Record the producer atomically with the complete data, independently of
  // any later view, presentation attempt or receipt. Readers check this record.
  const producer813=owner==='竖屏'&&slot813?{slot:slot813,version:radarVersion}:undefined
  const continued816=active816&&!restart&&!blocked&&st?.startedAt&&prev816.tunnel===st.startedAt&&prev816.scope===scopeKey(st)
  const expired816=!got.stats&&(!errors.stats||errors.stats==='读取超时')&&Date.now()>=end
  const attempts=external?.path820
  const lastAttempt=attempts?.[attempts.length-1]
  if(expired816&&lastAttempt?.outcome==='执行中'){
    lastAttempt.outcome='预算耗尽'
    lastAttempt.ms=Math.max(0,statsMs750||end-started-(external?.light||0))
  }
  const lastFault=lastAttempt?.outcome
  const outcome=stats?'成功':blocked?errors.stats:expired816?'预算耗尽':
    lastFault&&['RPC超时','工具超时','RPC错误','工具错误','解析失败','正文超时','等待响应超时'].includes(lastFault)?lastFault:
    errors.stats==='读取超时'?(probe.query?'查询超时':'读取超时'):errors.stats||(got.stats?'字段缺失':'无结果')
  const sample816={busy818:probe.busy818,at:started,epoch,tunnel:st?.startedAt,scope:scopeKey(st),owner,chain:probe.chain.join('→'),
    ms:statsMs750||(expired816?Math.max(0,end-started):0),budget:Math.max(0,end-started),outcome,recover:probe.recover,
    streak:stats||blocked?0:Math.min(999,(continued816?prev816.streak||0:0)+1)}
  const save=(when:number)=>!(get('basic451')?.started>started)&&
    memo('basic451',{started,owner,st,rows,stats,mm,when,producer813,sample816})
  let committed=0
  // A changed route must still invalidate the old handoff, even if the
  // replacement cannot be persisted.
  if(repair&&complete&&!restart&&!changed){
    const at=Date.now(),readBack=save(at)?get('basic451'):null
    if(readBack?.started!==started||readBack.when!==at||readBack.stats?.at510!==started||
       readBack.stats.epoch525!==epoch||readBack.stats.neId!==stats?.neId||
       readBack.stats.kind525!==stats?.kind525||readBack.stats.count!==count||
       readBack.stats.downloadBytes!==downloadBytes||readBack.stats.uploadBytes!==uploadBytes||
       readBack.st?.startedAt!==st?.startedAt||scopeKey(readBack.st)!==scopeKey(st)||
       !readBack.mm||!Array.isArray(readBack.rows)||selection(readBack.rows)!==selection(rows||[])||
       epoch!==epoch525()||hidden521(started)||beforeReset(started))
      return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'补采写入失败'}
    committed=at
  }
  if(blocked)memo('access521',{at:started,disabled:true,cutoff:started})
  else if(stats&&(deniedBefore||access?.retentionEnabled===true&&access?.accessAllowed===true))memo('access521',{...gate,disabled:false,at:started})
  if(blocked&&!(get('part520.stats')?.at>started))memo('part520.stats',{at:started,disabled:true})
  const parts:any={st,rows,stats,mm},times:any={},lines:string[]=[]
  let writeOK=true
  const names:any={st:'隧道状态',rows:'策略组',stats:'请求统计',mm:'内存'}
  for(const k of Object.keys(parts)){
    const key='part520.'+k,cache=get(key)
    if(parts[k]){
      times[k]=started
      if(!(cache?.at>started)&&!memo(key,{at:started,tunnel:st?.startedAt,scope:scopeKey(st),value:parts[k]}))writeOK=false
    }else if(!restart&&st?.startedAt&&cache?.value&&cache.tunnel===st.startedAt&&cache.scope===scopeKey(st)&&recent(cache.at,hour/2)&&!beforeReset(cache.at)&&
      (k!=='stats'||!blocked&&!hidden521(cache.at)&&(!cache.value.epoch525||cache.value.epoch525===epoch)&&
       (cache.value.at510==null||cache.value.at510===cache.at)&&(neId==null||neId===cache.value?.neId)&&access?.retentionEnabled!==false&&access?.accessAllowed!==false)){
      parts[k]=cache.value;times[k]=cache.at
    }
    const valid=({st,rows,stats,mm} as any)[k]
    if(!valid)errors[k]??=got[k]!==undefined?'字段缺失':'读取超时'
    lines.push(names[k]+' · '+(valid?'正常':k==='stats'&&errors[k]==='读取超时'?errors[k]+'（'+outcome+'）':errors[k])+(times[k]?' · '+(valid?'':'缓存 ')+stamp451(times[k]):''))
  }
  const when=committed||(complete?Date.now():0)
  const saved=!!committed||complete&&save(when)
  const writeTimeV53=saved?Date.now():0
  if(external)remember820(external,started,epoch,stats,saved)
  const reason=blocked?errors.stats:''
  const flag=(v:any)=>typeof v==='boolean'?(v?'已开':'已关'):errors.access||'未知'
  const tip=reason?reason+'，请核对 Loon 请求记录与诊断权限。':!stats?'请求统计未就绪，请检查 Loon 版本、记录设置并重试。':''
  if(manual)lines.push('请求来源 · '+label525(stats)+(stats?.split553?' · 分来源合并':''),'节点流量 · '+(stats?.nodes&&neId!=null?'支持':'缺少节点统计'),'活跃请求 · '+(stats?.statuses?'支持':'未提供'))
  if(manual||!complete){
    if(manual)lines.unshift('本机 MCP · '+(st?'已连接':errors.st),'请求留存 · '+flag(access?.retentionEnabled),'诊断访问 · '+flag(access?.accessAllowed))
    if(manual&&!complete&&!(get('partial520')?.at>started))
      memo('partial520',{version:radarVersion,at:started,sample816,owner,lines:lines.filter(l=>Object.values(names).some(n=>l.startsWith(n+' · '))),tip,times})
    const key=manual?'env520':'partial520'
    const statsOnly=!!(!manual&&writeOK&&!blocked&&errors.stats==='读取超时'&&st?.startedAt&&rows&&mm&&
      times.st===started&&times.rows===started&&times.mm===started)
    const shortSingle750=statsOnly&&regular750&&!probe.split&&Date.now()-started>=1800
    if(!(get(key)?.at>started))memo(key,{version:radarVersion,at:started,sample816,owner,lines,tip,times,statsOnly,
      ...(shortSingle750?{shortSingle750:true}:{})})
  }
  const issue=!writeOK||complete&&!saved?'快照写入失败':complete?'':reason||Object.keys(names).filter(k=>errors[k]).map(k=>names[k]+errors[k]).join('、')
  // Only total transport loss can use display-only historical counters.
  // Denials, schema errors, a known tunnel switch and partial replies stay separate.
  const outage812=!manual&&!complete&&!restart&&!blocked&&writeOK&&!st&&!rows&&!stats&&!mm&&
    !got.st&&!got.rows&&!got.stats&&!got.mm&&Object.values(errors).every(x=>x==='读取超时'||x==='读取异常')
  return merge551({...parts,sample816,...(outage812?{outage812:true}:{}),started,owner,when,writtenV53:writeTimeV53,partAt:times.stats||times.st||times.mm||times.rows||0,times,complete,reused:false,fresh:!!(st&&rows),issue})
}

export async function force470(){
  const message=await manualBase()
  fastNext('强制重读')
  return message+' · 已请求 Radar 重新读取'
}

export async function manualBase(){
  let message=''
  try{
    const b=await basic(Date.now()+5800)
    message=b.complete&&!b.issue?'基础数据已更新':b.issue+'，保留可用数据'
  }catch(e){message=fault520(e);memo('env520',{at:Date.now(),version:radarVersion,lines:[message]})}
  memo('manual451',{message,when:Date.now()})
  fastNext('基础按钮')
  return message
}

// All processes still obey their own deadlines. Joining never starts
// a second late full read or writes a newer, incomplete generation.
const sharedBaseKey562='manual451.base562'

// A partial maintenance reload can be the only wake for many minutes.
// Elect one short, single-strategy reader across all families and slots.
// A new delivery token for the same underlying partial cannot retry the scan.
export async function repairHandoff710(run:Run){
 const d=run.handoff546
 // An unrelated reload can change the wake reason but leave a valid
 // maintenance handoff attached. Match the original dispatch independently.
 const linked=run.source==='尺寸协同'||run.source==='疑似点击联动'
 if(!d?.partAt||!d.id||!run.id||!linked&&(run.source!=='维护同步'||run.id!==d.id)||run.tapAt||
    run.trial==='E'||run.trial==='F'||priority527()||!maintenanceOn())return false
 const end=Math.min(run.begin+2450,d.partAt+300000,d.at+300000)
 const key='manual451.repair710',lease=sharedBaseKey562
 const eligible=()=>{
   const current=versioned('manual451.delivery546'),part=get('manual451.part553')
   return current?.id===d.id&&current.revision===2&&current.partAt===d.partAt&&
     current.epoch===d.epoch&&current.scope===d.scope&&current.tunnel===d.tunnel&&
     part?.token===d.id&&part.at===d.partAt&&part.epoch===d.epoch&&part.tunnel===d.tunnel&&
     get('tick518')?.token===d.id&&get('partial520')?.at===d.partAt&&
     !(get('basic451')?.started>=d.partAt)&&recent(d.at,300000)&&recent(d.partAt,300000)&&
     !hidden521(d.partAt)&&!beforeReset(d.partAt)&&d.epoch===epoch525()&&maintenanceOn()&&!priority527()
 }
 if(!(end>Date.now())||get('basic451')?.started>=d.partAt)return false
 const same=(row:any)=>row?.partAt===d.partAt&&row.epoch===d.epoch&&row.tunnel===d.tunnel
 const prev=get(key)
 let takeover=false
 if(same(prev)){
   const peer=get(lease),now=Date.now()
   // A released lease means the attempt ended, even when it failed. A
   // terminated host may instead leave both keys behind. Never wait for
   // an expired lease or revive a retry under a different delivery token.
   if(!prev.tag||peer?.tag!==prev.tag||!recent(peer.at,300000)||
      !Number.isSafeInteger(peer.until)||peer.until<=peer.at||peer.until>peer.at+2700)return false
   if(peer.until>now){
     const stop=Math.min(end,peer.until)
     for(const delay of [100,200,300,400,400,400,350,300]){
       if(get(lease)?.tag!==prev.tag||priority527()||Date.now()>=stop)break
       if(!await waitForOwner660(Math.min(delay,stop-Date.now())))break
     }
     return '共享补采'
   }
   if(prev.id!==d.id||prev.takeover||!recent(prev.at,300000)||now-prev.at<75000)return false
   takeover=true
 }
 if(end-Date.now()<1800||prev?.epoch===d.epoch&&prev.tunnel===d.tunnel&&recent(prev.at,75000))return false
 const p=peer521(null)
 if(!p?.statsOnly||p.started!==d.partAt||p.st?.startedAt!==d.tunnel||scopeKey(p.st)!==d.scope||
    recent(p.times.stats,300000)||!eligible())return false
 if(takeover&&get(lease)?.tag!==prev.tag)return false
 const tag=claim526(lease,end)
 if(!tag)return false
 try{
   const valid=()=>get(lease)?.tag===tag&&get(key)?.tag===tag&&eligible()
   if(get(key)?.tag!==prev?.tag||get(lease)?.tag!==tag||end-Date.now()<1800||
      !memo(key,{at:Date.now(),tag,id:d.id,takeover,epoch:d.epoch,tunnel:d.tunnel,partAt:d.partAt})||!valid())return false
   await basic(end,run.size,undefined,valid)
   return takeover?'补采接管':'本轮补采'
 }finally{release526(lease,tag)}
}

export async function sharedBase562(owner:string,end:number,known:number,note?:(stage:string)=>void,launch?:Start551,slot813?:string,external?:import('./client').Read819){
 const key=sharedBaseKey562,epoch=epoch525(),start=Date.now()
 const readOwn=async()=>{
   const tag=claim526(key,end)
   if(!tag)return
   if(external)external.wait=Date.now()-start
   try{return await basic(end,owner,launch,undefined,slot813,external)}finally{release526(key,tag)}
 }
 const first=await readOwn()
 if(first)return first
 const peer=get(key)
 const join=()=>{
   const b=previousBase()
   if(b?.when>known&&b.started>=(peer?.at??start)&&b.started<=b.when&&b.st?.startedAt&&
      b.st.startedAt<=b.started&&b.mm&&b.stats?.at510===b.started&&b.stats.epoch525===epoch&&
      recent(b.started,peer?.until>peer?.at+3800?9000:4000)&&!(get('partial520')?.at>b.started)){
     note?.('同轮共享读取')
     return {...b,complete:true,fresh:true,reused:true,issue:''}
   }
   if(!note)return
   const p=peer521(null)
   if(p?.started>=(peer?.at??start)&&p.times.st===p.started&&p.times.mm===p.started&&
      recent(p.started,4000)&&!hidden521(p.started)){
     note?.('同轮分项读取')
     return {...p,joinedStatsOnly:p.statsOnly,partAt:p.times.stats||0,fresh:false,reused:true,issue:p.issue||'同轮统计待重试'}
   }
 }
 // A bounded external owner may outlive the widget. Join or reuse, never bypass its lease.
 const longOwner=peer?.tag&&peer.until>start&&peer.until>peer.at+3800&&peer.until<=peer.at+8500
 if(!longOwner&&(!peer?.tag||!recent(peer.at,3750)||!(peer.until>start&&peer.until<=peer.at+3800))){
   return join()||basic(end,owner,launch,undefined,slot813,external)
 }
 // A maintenance invocation can use a peer's complete result. Keep enough
 // time for its own recovery if the widget only managed a partial read.
 // Simultaneous widget launches share the same deadline. Returning early
 // would miss a partial published by the owner's final timeout callback.
 const stop=Math.min(peer.until,note?end:end-1050)
 for(const delay of [85,155,210,250,300,300,200,180,170,170,140,120,100,100,100,100]){
   const wait=Math.min(delay,stop-Date.now())
   if(!await waitForOwner660(wait))break
   if(epoch!==epoch525()||beforeReset(peer.at))break
   const current=get(key)
   if(current?.tag!==peer.tag||get('basic451')?.started>=peer.at){
     const result=join()
     if(result)return result
     if(current?.tag!==peer.tag)break
   }
 }
 const valid=epoch===epoch525()&&!beforeReset(peer.at)&&!hidden521(peer.at)
 if(valid){
   const result=join()
   if(result)return result
   // Only one waiter may take over a failed or expired lease.
   if(end-Date.now()>=900&&!get('access521')?.disabled){
     const retry=await readOwn()
     if(retry)return retry
   }
 }
 const old=valid?previousBase():null
 note?.('共享读取未完成')
 const stale=old&&old.stats&&recent(old.started,1800000)&&!(get('partial520')?.at>old.started)?old:null
 return {...stale,waiting562:peer.at,started:stale?.started||0,when:0,partAt:stale?.stats.at510||0,
   times:stale?{st:stale.started,stats:stale.stats.at510}: {},complete:false,fresh:false,reused:true,
   issue:valid?'同轮读取未完成':'统计来源或授权已变化'}
}

export async function refreshBoard(scope=flowScope()){
 await manualBase()
 const s=previousBase()?.stats
 if(s&&recent(s.at510,10000))await nodeBoard(s,Date.now()+2400,scope)
}

type Start551=((st:any,rows:any[],at:number)=>void)
// Counters and completion have different clocks. A timeout cannot promote a
// cached counter to a new complete generation or discard a newer, verified one.
function merge551(b:any){
 if(b.complete||!b.st?.startedAt||!b.times?.st||!Array.isArray(b.rows)||!b.times?.rows||
    b.issue==='快照写入失败'||beforeReset(b.started)||hidden521(b.started))return b
 const t=b.times.stats||0
 const full=previousBase(),stamp=full?.stats?.at510
 if(!full||!stamp||stamp!==full.started||stamp>full.when||stamp>b.started||!recent(stamp,1800000)||
    full.st?.startedAt!==b.st.startedAt||scopeKey(full.st)!==scopeKey(b.st)||beforeReset(stamp)||hidden521(stamp)||
    full.stats.epoch525!==epoch525()||b.stats&&b.stats.neId!==full.stats.neId)return b
 if(t>=stamp)return b
 return {...b,stats:full.stats,partAt:stamp,times:{...b.times,stats:stamp}}
}
