// 组件取数、快照选择与提交前对齐
import { speedReading } from './client'
import { fits546, recoveredPart560, reusable531 } from './delivery'
import { deliveryKey546, priorRuns531 } from './journal'
import { markWidget, routine539, type Run } from './lifecycle'
import { autoRefresh, backlog, cachedRoutes, context, due, item, lightCheckAt, mediumIP558, primaryReady, readSites548, report, retryTarget, sites, workState, type Context } from './platforms'
import { targets } from './probes'
import { basic, peer521, sharedBase562 } from './snapshots'
import { beforeReset, epoch525, get, helpers526, hidden521, hour, maintenanceOn, memo, priority527, recent, scopeKey, selection, sizes501, versioned, watched527, within } from './storage'
import { changedStatus535, flowScope, previousBase, savedBoard, widgetBoard526 } from './traffic'

export function expired541(b:any){
 const s=b?.stats
 return s&&(s.epoch525&&s.epoch525!==epoch525()||beforeReset(b.started)||hidden521(s.at510||b.started)||changedStatus535(b))
}

export function latest502(run:Run,b:any,final=false){
  const switched535=final&&changedStatus535(b)
  if(final&&!switched535&&b?.complete&&b.stats&&(!b.stats.epoch525||b.stats.epoch525===epoch525())){
    const fresh=get('basic451')
    if(fresh?.when===b.when&&fresh?.started===b.started&&fresh?.stats?.neId===b.stats.neId&&
       !beforeReset(b.started)&&!hidden521(b.stats.at510??b.started)&&!(get('partial520')?.at>b.started))return b
  }
  const n=previousBase()
  if(b?.stats?.epoch525&&b.stats.epoch525!==epoch525()){
    markWidget(run,'统计来源已切换',{basic:0,cacheAt:0,mcp:'部分成功'})
    return {...b,stats:null,complete:false,when:0,partAt:0,times:{},changed502:true}
  }
  const peer=peer521(b)
  if(peer&&(!n||peer.started>n.started)){
    const routes=cachedRoutes(peer)
    markWidget(run,'对齐分项',{basic:0,mcp:'部分成功',cache:'分项读取',cacheAt:peer.partAt})
    return {...peer,report:routes&&['大','竖屏'].includes(run.size)?report(routes):null,paths:routes?.paths||[]}
  }
  if((!n||n.started<b?.started)&&b&&(switched535||beforeReset(b.started??b.when))){markWidget(run,'隧道已切换',{basic:0,mcp:'降级',note:'等待当前线路快照'});return {...b,changed502:true,complete:false,rows:null,st:null,stats:null,mm:null,report:null,paths:[],when:0,partAt:0,times:{}}}
  if((!n||n.started<b?.started)&&b?.stats&&hidden521(b.stats.at510??b.started??0)){
    markWidget(run,'统计停用',{basic:0,mcp:'部分成功',cacheAt:0})
    return {...b,stats:null,complete:false,when:0,partAt:b.times?.st||b.started||0,times:{st:b.started}}
  }
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&['小','中'].includes(run.size)&&!b.report?.routeUnverified){
    const paths=cachedRoutes(n)?.paths
    if(paths&&[6,4,1,9].some(i=>paths[i]!==b.paths?.[i]))return {...b,paths,changed502:true}
  }
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&n.stats?.neId===b.stats?.neId&&['大','竖屏'].includes(run.size)&&!b.report?.routeUnverified&&n.rows&&b.rows&&scopeKey(n.st)===scopeKey(b.st)&&selection(n.rows)===selection(b.rows)){
    const routes=cachedRoutes(n)
    if(routes){
      // Keep a fresh read before assembly. Skip rebuilding unchanged location
      // details and egress metadata when all evidence times are unchanged.
      const samples=readSites548(routes)
      if(b.report?.entries?.length===sites.length&&Array.isArray(b.report.why)){
        const ip=get('ip'),dns=get('dns')
        if(!((ip?.checked||ip?.when||0)>(b.report.ipChecked||0)||(dns?.when||0)>(b.report.dnsWhen||0)||
          samples.frameSites548!.some((e,i)=>e&&e.when>(b.report.entries[i]?.when||0))))return b
      }
      const current=report(samples)
      if((current.ipChecked||0)>(b.report?.ipChecked||0)||(current.dnsWhen||0)>(b.report?.dnsWhen||0)||current.entries.some((e,i)=>e&&e.when>(b.report?.entries?.[i]?.when||0))){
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
  markWidget(run,'对齐最新快照',{basic:n.when,mcp:'正常',cacheAt:n.when,cache:'复用共享快照',...(q?{retryAt:retryTarget(routes),untested:routes?q.pending:12,unresolved:q.missing>0,pending:q.pending+q.missing}:{}),...(changed?{changed:true,note:'提交前线路变化'}:{})})
  // basic451 stores a complete generation without transient per-part metadata.
  // Retaining b.times here could pair a new uptime with an older status clock.
  const times=n.times||{st:n.started,stats:n.stats?.at510||n.started,mm:n.started,rows:n.started}
  return {...b,...n,times,partAt:times.stats||n.started,issue:'',reused:true,fresh:true,changed502:changed||!large&&!!routes,complete:true,...(changed||routes?{report:sync,paths:routes?.paths}:{})}
}

async function widgetBase562(run:Run,end:number,known:number){
 if(run.id||run.tapAt||!sizes501.includes(run.size)||!['常规','打开脚本'].includes(run.source))
   return basic(end,run.size)
 return sharedBase562(run.size,end,known,stage=>markWidget(run,stage,{joined562:true}))
}

function log526(run:Run,note:string){
 const key='coop526.'+run.size
 if(!(get(key)?.begin>run.begin))memo(key,{begin:run.begin,note})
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
 const q=backlog(c),check=lightCheckAt(item(c,'ip'))
 return !!(q.pending||q.missing||due(c,'ip')||due(c,'dns')||check&&check<=Date.now())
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
  const p=versioned('post452'+run.size)
  if(p?.peerValid&&p.returnedAt>=p.at&&p.basic>d.at)return false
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

export async function frame(run:Run,large:boolean,onStats?:(s:any,reserve:boolean)=>void){
  markWidget(run,'基础读取')
  const initial=!run.tapAt&&(run.cold||run.interrupted||!!(run as any).repair527)
  const quick=initial||!!run.id&&!['快照逾期','版本升级'].includes(run.source)
  const priorFull=previousBase()
  const partialAt=get('partial520')?.at
  const old=partialAt>Number(priorFull?.started??priorFull?.when??0)?null:priorFull
  // E/F never fall through to a producer, even on empty or revoked storage.
  if(large&&(run.trial==='E'||run.trial==='F')){
    const full=!!(old?.stats&&old.st?.startedAt&&old.mm&&old.stats.at510===old.started&&old.st.startedAt<=old.started)
    const b=full?old:peer521(null)
    const match=run.trial==='E'&&b?cachedRoutes(b):null
    const routes=match?readSites548(match):null
    markWidget(run,'本地对照',{basic:full?b.when:0,mcp:full?'正常':'部分成功',cache:'优先渲染',
      skipFill:true,cacheAt:b?.when||b?.partAt||0,note:'只读共享数据，不采集'})
    return {...(b||{}),waiting562:full?0:Math.max(partialAt||0,priorFull?.started?priorFull.started+1:0),when:full?b.when:0,complete:full,reused:true,quick:true,paths:routes?.paths,report:routes?report(routes):null}
  }
  const reuseFrame=(routes:Context|null|undefined,data:any)=>({
    ...old,complete:true,reused:true,fresh:true,report:data,quick:true,paths:routes?.paths
  })
  const partial=run.handoff546?.partAt
  if(partial&&!hidden521(partial)&&run.handoff546.epoch===epoch525()&&!(priorFull?.started>=partial)){
    const p=peer521(null)
    if(p?.started===partial&&p.st?.startedAt===run.handoff546.tunnel&&
       (run.source!=='下载轻测'||speedReading(p.rows).reason!=='线路不符')){
      const cached=cachedRoutes(p),routes=cached&&readSites548(cached)
      const q=large||helpers526()?backlog(routes):{pending:0,missing:0}
      markWidget(run,'维护分项直读',{part553:partial,basic:0,mcp:'部分成功',cache:'分项读取',cacheAt:p.times.stats||0,
        skipFill:true,untested:q.pending,unresolved:q.missing>0,pending:q.pending+q.missing,note:'统计超时，分项同步'})
      log526(run,'分项同步 · 统计待重试')
      return {...p,partAt:p.times.stats||0,report:large&&routes?report(routes):null,quick:true,paths:routes?.paths}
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
      if(ip?.ip&&!ip.cached&&ip.ipWhen>=run.ipStart560){
        const cached=cachedRoutes(old),routes=cached&&readSites548(cached)
        const report560=large&&routes?report(routes):null
        if(!large||report560?.ipWhen===ip.ipWhen){
          const q=backlog(routes)
          markWidget(run,'IP 复查直读',{ipRead560:true,basic:old.when,mcp:'正常',cache:'优先渲染',cacheAt:old.when,
            retryAt:Math.min(retryTarget(routes)||Infinity,Date.now()+300000),skipFill:true,untested:q.pending,
            unresolved:q.missing>0,pending:q.pending+q.missing,note:'IP 独立计时，保留完整统计原采集时间'})
          return reuseFrame(routes,report560)
        }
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
    markWidget(run,'轻测结果直读',{basic:old.when,mcp:'正常',cache:'复用共享快照',cacheAt:old.when,
      retryAt:retryTarget(routes),skipFill:true,untested:queue.pending,unresolved:queue.missing>0,
      pending:queue.pending+queue.missing,note:'测速与基础快照独立计时'})
    return reuseFrame(routes,data)
  }
  // An overdue large layout must be able to consume a fresh generation even
  // when a maintenance ticket is absent. Never turn a tap into a cache read.
  const context531=priorRuns531.get(run)
  const replay531=context531?.replay
  const protected531=!!(context531&&(context531.repeat||replay531)&&reusable531(old)&&
    (context531.repeat?old.when===context531.repeat:
      replay531.epoch===epoch525()&&replay531.started===old.started&&replay531.basic===old.when&&
      versioned('manual451.reshow531')?.id===replay531.id))
  const prior555=large&&!run.tapAt&&!run.handoff546&&['常规','尺寸协同','疑似点击联动','快照逾期','版本升级'].includes(run.source)
    ?context531?context531.previous:get('post452'+run.size):null
  let matchedRoutes:Context|null|undefined
  const catchup555=!!(prior555?.card&&recent(prior555.at,86400000)&&
    (!prior555.basic||!recent(prior555.basic,900000))&&old?.stats&&old.st?.startedAt&&old.mm&&
    old.when>Number(prior555.basic||0)&&recent(old.when,300000)&&recent(old.started,300000)&&
    (old.owner!==run.size||context531?.sibling===old.when)&&['小','中','大','竖屏','维护','手动'].includes(old.owner)&&
    old.started<=old.when&&old.stats.at510===old.started&&old.st.startedAt<=old.started&&
    (!old.stats.epoch525||old.stats.epoch525===epoch525())&&!hidden521(old.started)&&
    !!(matchedRoutes=cachedRoutes(old))?.paths?.slice(0,targets.length).some(Boolean))
  // Consume a new generation once per slot. An unchanged generation must leave
  // a path to autonomous sampling and deferred platform checks on the next wake.
  const direct540=!!(prior555?.card&&!prior555.direct540&&routine539(run)&&!catchup555&&!protected531&&prior555.basic>0&&
    old?.when>prior555.basic&&old.owner!==run.size&&recent(old.started,90000)&&
    (!run.targetAt||run.targetAt<=old.when||run.targetAt>run.begin)&&
    ['维护','手动','大','竖屏','中','小'].includes(old.owner)&&reusable531(old))
  const sync558=!catchup555&&!direct540&&syncRead558(run,old)
  // The pending ticket was partial at startWidget(), but a full writer may
  // have committed before frame(). Do not launch a second counter read.
  const promoted560=!!(partial&&!run.tapAt&&['维护同步','尺寸协同','疑似点击联动','节点延迟'].includes(run.source)&&recent(old?.started,300000)&&
      recent(old?.when,300000)&&maintenanceOn()&&versioned(deliveryKey546)?.id===run.handoff546.id&&
      recoveredPart560(run.handoff546,old))
  const afterPart559=promoted560||!catchup555&&recovered559(run,old)
  if(direct540||protected531||afterPart559||sync558||catchup555||run.handoff546&&run.source!=='下载轻测'&&fits546(run.handoff546,old)&&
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
    if(direct540||protected531||catchup555||sync558||afterPart559)retryAt=Math.min(retryAt||Infinity,Date.now()+300000)
    const kind=direct540?'新代次直读':protected531?'重复启动直读':afterPart559?'分项后直读':sync558?'协同快照直读':catchup555?'落后尺寸直读':'维护快照直读'
    const note=afterPart559?'统计已恢复，读取完整新快照':catchup555?'先提交共享快照，排行和平台另行复查':'复用共享快照，分项按期复查'
    markWidget(run,kind,{afterPart559,sync558,catchup555,basic:old.when,mcp:'正常',cache:'优先渲染',cacheAt:old.when,
      skipFill:true,untested:pending,unresolved:missing>0,pending:pending+missing,retryAt,note})
    log526(run,kind+' · '+note)
    return {...reuseFrame(routes,data),direct540,afterPart559,sync558,catchup555}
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
    markWidget(run,'快照直读',{basic:old.when,mcp:'正常',cache:'优先渲染',skipFill:true,cacheAt:old.when,note:'快照已覆盖本轮目标或刚更新，仅渲染共享快照'})
    log526(run,'常规启动复用已覆盖本轮目标的共享快照，不发起网络采集')
    return reuseFrame(routes539,data539)
  }
  if(run.tapAt&&run.source==='基础按钮'&&old?.started>=run.tapAt&&old?.stats&&recent(old.when,45000)){
    const match=cachedRoutes(old),routes=large&&match?readSites548(match):match
    const data=large&&routes?report(routes):null
    markWidget(run,'点击快照直读',{retryAt:retryTarget(routes),basic:old.when,mcp:'正常',cache:'复用共享快照',skipFill:true,cacheAt:old.when,note:'本轮不等待排行与联网检测'})
    log526(run,'点击复用本次采集，排行独立更新')
    return reuseFrame(routes,data)
  }
  if(initial&&old&&recent(old.when,['版本升级','快照逾期'].includes(run.source)?(onStats?300000:60000):300000)&&!['强制重读','保存授权','基础按钮','节点流量','下载轻测','下载深测','节点延迟','IP 检测'].includes(run.source)){
    const match=cachedRoutes(old),cached=large&&match?readSites548(match):match
    const data=large&&cached?report(cached):null
    const q=large?backlog(cached):null
    markWidget(run,'本地首屏',{basic:old.when,mcp:'正常',cache:'首屏复用',retryAt:retryTarget(cached),skipFill:true,untested:q?(cached?q.pending:12):0,unresolved:!!q?.missing,cacheAt:old.when,note:'优先显示正式布局'})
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
  const shared549=routine539(run)&&old?.stats&&old.st&&['小','中','大','竖屏','维护','手动'].includes(old.owner)&&
    recent(old.when,90000)&&(!target539||target539<=old.when||target539>run.begin)&&
    (old.owner!==run.size||sizes501.some(k=>{
       if(k===run.size)return false
       const seen=versioned('post452'+k)
       return !!seen?.peerValid&&seen.basic===old.when&&recent(seen.at,90000)
    }))
  const b=fromIntent||shared549||reuse||resumed||cross||(!run.tapAt&&quick&&['强制重读','基础按钮','节点流量'].includes(run.source)&&old&&recent(old.when,10000)&&get('manual451')?.message==='基础数据已更新')
    ?{...old,complete:true,fresh:true,issue:'',reused:true}:await widgetBase562(run,run.begin+(resample?1600:run.tapAt?2600:initial&&old?2000:2450),old?.when||0)
  const queue=large&&b.complete&&onStats&&!quick?backlog(cachedRoutes(b)):null
  const board518=onStats?savedBoard():undefined
  const reserve=!!(queue&&(queue.pending||queue.missing)&&!quick)
  const alreadyCounted=run.source==='下载轻测'||(!!run.tapAt&&run.source==='基础按钮')||run.source==='节点流量'&&board518&&!board518.partial&&!board518.retryMissing&&board518.id===b.stats?.neId&&board518.at===b.stats?.at510
  if((run.tapAt||!priority527())&&!initial&&!alreadyCounted&&(b.complete||b.fresh&&b.stats&&b.times?.stats===b.started)&&(!rescue||boardDue526(b))&&(!reserve||!board518||board518.id!==b.stats.neId||!recent(board518.at,Date.now()-run.begin>=1930?600000:300000)))onStats?.(b.stats,reserve)
  const end=run.begin+(onStats?3900:large?4800:3600)
  const compact=!large&&helpers526()&&b.complete&&b.fresh&&!quick
  const assist=!priority527()&&!onStats&&helpers526()&&!quick&&end-Date.now()>=1700&&boardDue526(b)
  const flowJob=assist?widgetBoard526(b.stats,Math.min(end-400,Date.now()+1250),flowScope(),run.size):null
  const priorRoutes=get('routes451')
  const changed=!!(b.fresh&&priorRoutes&&(priorRoutes.key!==scopeKey(b.st)||priorRoutes.selection!==selection(b.rows)))
  const info={mem:b.complete&&!b.reused?b.mm?.usedBytes:undefined,basic:b.when,changed,cache:b.issue==='快照写入失败'?'写入失败':!b.complete?'分项读取':b.reused?'复用共享快照':'已写入',cacheAt:b.when,mcp:b.complete?'正常':b.fresh?'部分成功':'降级',note:b.issue||'正常'}
  markWidget(run,quick?'快速读取':'读取缓存',info)
  let missed=false
  let routes=cachedRoutes(b,priorRoutes)
  if(!run.tapAt&&!initial&&large&&quick&&(!routes||changed||run.source==='强制重读')&&b.complete&&Date.now()-run.begin<1500){
    const checked=await within(context(b.st,b.rows).catch(()=>null),Math.min(end,Date.now()+1500))
    if(checked&&checked.paths.slice(0,targets.length).some(Boolean)){routes=checked;checked.saveRoutes?.()}
    else {missed=true;markWidget(run,'线路待核对',{note:'线路核对超时'})}
  }
  let data=large&&routes?report(routes):null
  if(data&&missed)data={...data,old:sites.map(()=>true),regions:sites.map(()=>'—'),cached:true,routeUnverified:true}
  if(data&&!b.fresh){data={...data,cached:true,routeUnverified:true,dnsOld:true,old:sites.map(()=>true)}}
  if(large&&quick&&routes)workState(routes,missed?'线路核对超时，历史结果':'快速刷新，仅核对缓存')
  let mediaBatch=0,aiBatch=0,attempted:number[]=[]
  const minimal=!large||rescue||misses>=2||end-Date.now()<=2700
  const checkAt=routes&&lightCheckAt(item(routes,'ip'))
  const skip=end-Date.now()<=(checkAt&&checkAt<=Date.now()?1800:1970)
  if(large&&!quick&&b.complete&&skip)markWidget(run,'优先基础数据',{note:'基础读取较慢，诊断延后'})
  const lastHelp=get('batch526')
  const blocked=!!(!(checkAt&&checkAt<=Date.now())&&(compact||large&&routes&&!changed)&&b.st?.startedAt&&lastHelp?.tunnel===b.st.startedAt&&recent(lastHelp?.at,60000))
  const cooperate=compact&&!blocked&&needs526(routes)
  const runChecks=!blocked&&(large||cooperate)&&b.fresh&&!quick&&!skip
  if(runChecks){

    markWidget(run,'核对线路')
    const result=await within(autoRefresh(b.st,b.rows,end,ids=>{attempted=ids;mediaBatch=ids.filter(i=>i<6).length;aiBatch=ids.length-mediaBatch},minimal,run.size).catch(()=>null),end)
    if(result){data=result;routes=cachedRoutes(b)||routes;const note=get('work451')?.note;if(/延后|失败|超时|预算|中断/.test(note))markWidget(run,'部分降级',{note})}
    else {
      routes=cachedRoutes(b)||routes
      if(routes&&!beforeReset(run.begin))data=report(routes)
      markWidget(run,'限时降级',{note:result===null?'诊断读取失败':'限时结束，重读已保存分项'})
    }
  }
  if(flowJob)await within(flowJob,end)
  const own=attempted.filter(i=>{const v=get('autoSites5300.'+i);return v?.at>=run.begin&&v.size===run.size})
  const ipLog=get('write5300.ip')
  const ipNote=ipLog?.at>=run.begin&&ipLog.origin===run.size?' · '+ipLog.name+' '+ipLog.state:runChecks&&checkAt&&checkAt<=run.begin?' · IP 等待复核':''
  const note526=initial?'首屏保护':quick?'快速刷新':!b.fresh?'基础读取未完成':!large&&!helpers526()?'小中号协同已关':blocked?'近期已有检测':skip?'时间不足':!runChecks?'无需补测':attempted.length?'平台写入 '+own.length+'/'+attempted.length+(minimal?' · 单项':''):get('work451')?.when>=run.begin?get('work451').note||'无需派发':'未派发或时间不足'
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
    if(!quick&&(b.complete||budgetSkip)&&get('diag452'+run.size)?.tag===run.tag){
      if(aiDeferred||budgetSkip||attempted.length||!untested&&!missing&&routes)
        memo(budgetKey,{at:Date.now(),aiDeferred,skips:budgetSkip||aiDeferred?Math.min(6,misses+1):0})
    }
    markWidget(run,'待渲染',{retryAt:retryTarget(routes),budgetSkip,minimal,untested:routes?untested:12,progress,unresolved:missing>0,mediaBatch,aiBatch,noBatch:!quick&&!skip&&b.complete&&!mediaBatch&&!aiBatch,skipFill:quick||skip||!b.complete,pending:untested+missing})
  }
  return {...b,report:data,quick,paths:routes?.paths}
}
