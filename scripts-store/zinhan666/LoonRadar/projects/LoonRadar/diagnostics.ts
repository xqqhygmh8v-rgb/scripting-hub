// 日常检查与维护恢复
import { measurement, read, speedReading, speedStamp491 } from './client'
import { deliveryFor546} from './delivery'
import { deliveryKey546} from './journal'

import { mediumIP558, report, type AuxWindow8310 } from './platforms'
import { samePlan803, upgradeHeld801, hold536, inactive528, overdue535, peerWait536, upgradeKey792, quietUpgrade792, canRequestUpgrade792 } from './schedule'
import { basic, fastNext, peer521 } from './snapshots'
import { all525 } from './statistics'
import { priority527, radarVersion, beforeReset, counter520, epoch525, fault520, get, hidden521, hour, maintenanceOn, memo, period523, recent, sizes501, stamp451, versioned, watched527 } from './storage'
import { historicalBoard8311, historicalRef836, flowBytes, flowScope, previousBase, savedBoard, trafficPercent } from './traffic'

export async function audit525(){
 const at=Date.now(),end=at+6800,epoch=epoch525(),until=new Date(at).toISOString()
 const active=(r:any)=>counter520(r.statuses?.active,r.activeCount)??(r.statuses&&r.statuses.active==null?0:undefined)
 const line=(label:string,r:any,total:number)=>label+'  '+r.count+' 条'+(total?' · '+trafficPercent(Number(r.count),total):'')+' · 活跃 '+(active(r)??'—')+'\n↓ '+flowBytes(counter520(r.downloadBytes,r.downloadedBytes)??NaN)+'   ↑ '+flowBytes(counter520(r.uploadBytes,r.uploadedBytes)??NaN)
 const query=(source:string[])=>read('loon_request_stats',{source,until},undefined,end)
 try{
   const access=await read('loon_request_status',{},undefined,end)
   if(!access?.retentionEnabled||!access?.accessAllowed)return '请检查请求留存和诊断权限'
   const sums=await Promise.all([all525,all525.slice(0,2),...all525.map(s=>[s])].map(query))
   const [all]=sums
   const latest=await read('loon_request_list',{source:all525,until,limit:1},undefined,end).catch(()=>null)
   if(epoch!==epoch525()||beforeReset(at)||all?.neId==null||sums.some(x=>x?.neId!==all.neId)||latest&&latest.neId!==all.neId)return '隧道或统计模式变化，请重试'
   const n=(x:any)=>counter520(x.count)
   if(sums.some(x=>n(x)==null))return '部分来源没有返回请求数'
   const equal=(pick:(x:any)=>number|undefined)=>{
     const [total,plain,a,b,d]=sums.map(pick)
     return [total,plain,a,b,d].every(Number.isFinite)&&a!+b! ===plain&&plain!+d! ===total
   }
   const same=equal(n)
   const stable=equal(active)&&equal(x=>counter520(x.downloadBytes,x.downloadedBytes))&&equal(x=>counter520(x.uploadBytes,x.uploadedBytes))
   const id=latest?.items?.[0]?.sessionId
   return [stamp451(at)+' · '+(same?'请求数核对一致':'数量有差异，请检查来源支持或稍后重试'),
     ...sums.map((x,i)=>line(['全部','常规','普通','脚本','DoH'][i],x,i>=2&&same?Number(all.count):0)),
     stable?'上下行与活跃数核对一致':'字节或活跃数变化，或字段缺失',
     '最近留存会话编号  '+(counter520(id)??'—'),'编号可跳号。活跃数与字节数会随连接变化。'].join('\n')
 }catch(e){return '来源核对未完成 · '+fault520(e)+'。请核对 Loon 版本与权限。'}
}

function lastLight549(){
 const a=versioned('manual451.lastLight549')
 if(!a||!recent(a.at,86400000))return ''
 const done=get('tap532.done.'+a.key),q=versioned('tap532.'+a.key)
 const state=done?.id===a.id?done.state+(done.failed?'':done.returned?' · 提交返回':' · 提交待确认'):
   q?.id!==a.id?'未登记或已有新操作':recent(a.at,120000)?'等该尺寸重载':'未记录该尺寸提交'
 return '\n最近轻测 · '+a.key+' · 点击 '+stamp451(a.started)+' · '+a.outcome+' '+stamp451(a.at)+'\n'+state
}

// Script timings stop at the Scripting bridge. They do not measure iOS painting.
// Called only on a returned foreground reload, including an existing maintenance
// request. No ack on a rejected request and no assumption of a Home Screen change.
export function noteUpgrade792(){
  for(const k of ['小','中']){
    const p=get('post452'+k)
    if(p?.version&&p.version!==radarVersion&&watched527(k)&&quietUpgrade792(k,p,get('diag452'+k)))
      memo(upgradeKey792(k),{version:radarVersion,at:Date.now(),from:p.version})
  }
}

// One foreground nudge for a missed external delivery. Never refresh data,
// extend its deadline, or treat a bridge return as desktop acknowledgement.
function missed801(){
  const now=Date.now(),d=versioned(deliveryKey546)
  if(!d?.id||d.origin!=='外部维护'||d.partAt||!d.basic||!d.started||
     !recent(d.started,300000)||!recent(d.at,300000)||recent(d.at,90000)||
     upgradeHeld801()||recent(versioned('manual451.missed801')?.at,1800000)||
     priority527()||recent(versioned('quick451')?.when,15000)||
     recent(versioned('manual451.reload534')?.when,15000)||
     recent(versioned('manual451.sync535')?.when,15000)||recent(get('sync5300')?.at,60000))return false
  const result=get('maint5300'),base=previousBase()
  if(result?.token!==d.id||result.reload!=='重载已返回'||!base||base.when!==d.basic||
     base.started!==d.started||get('partial520')?.at>=d.started)return false
  const missed=sizes501.some(k=>{
    if(!watched527(k))return false
    const p=versioned('post452'+k),plan=versioned('next454'+k)
    if(!p?.card||p.fallback||!p.basic||p.basic>=d.basic||!recent(p.at,24*hour)||
       recent(p.at,1800000)||beforeReset(p.begin)||hidden521(p.begin)||
       get('diag452'+k)?.begin>p.begin||!plan||plan.at!==p.at||
       (plan.slot||'默认')!==(p.slot||'默认')||!overdue535(k,p,now,plan)||
       peerWait536(k)>0)return false
    return deliveryFor546(k,p.slot||'默认')?.id===d.id
  })
  if(!missed||get('tick518')?.token!==d.id||versioned(deliveryKey546)?.id!==d.id||
     !maintenanceOn()||priority527()||!recent(d.started,300000))return false
  const tag=String(now)+'-'+Math.random()
  return memo('manual451.missed801',{tag,version:radarVersion,at:now,id:d.id})&&
    versioned('manual451.missed801')?.tag===tag
}

export async function recover518(maintained=false){

  if(maintained)return false
  if(maintenanceOn()&&recent(get('tick518')?.at,300000)){
    // Never race an active maintenance run. Fresh data can still repair a stale binding.
    if(!recent(previousBase()?.when,300000)||recent(get('tick518')?.at,15000))return false
    if(!sizes501.some(k=>{const p=get('post452'+k);return watched527(k)&&p?.version&&p.version!==radarVersion&&recent(p.at,86400000)&&(!inactive528(k,p)||quietUpgrade792(k,p,get('diag452'+k)))}))return missed801()
    return upgradeRequest()
  }
  if(!upgradeRequest())return false
  const q=versioned('quick451')
  if(['快照逾期','版本升级'].includes(q?.source)&&!recent(previousBase()?.when,60000)){
    // Do not replace a concurrent button intent with a foreground read.
    try{await basic(Date.now()+2300)}catch{}
  }
  return true
}

export function upgradeRequest(){
  const now=Date.now()
  if(upgradeHeld801())return false
  const seen=sizes501.filter(watched527).filter(k=>recent(get('post452'+k)?.at,86400000)||recent(get('diag452'+k)?.begin,86400000))
  const due=seen.filter(k=>{
    const d=get('diag452'+k),p=get('post452'+k),plan=versioned('next454'+k)
    if(hold536(k,p,now,plan)||d?.version===radarVersion&&d.stage!=='已提交'&&recent(d.begin,15000))return false
    if(inactive528(k,p,d))return canRequestUpgrade792(k,p,d)
    return (d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0))||p?.version!==radarVersion||!p.card||overdue535(k,p,now,plan)||!recent(p.basic,1200000)||!recent(p.at,1200000)
  })
  if(!due.length&&(seen.length||!sizes501.some(watched527)||sizes501.some(k=>!watched527(k)&&recent(get('post452'+k)?.at,86400000))))return false
  memo('upgrade5300',{when:now,version:radarVersion})
  if(!recent(versioned('quick451')?.when,15000))fastNext(!seen.length||due.some(k=>get('post452'+k)?.version!==radarVersion)?'版本升级':'快照逾期')
  return true
}

export function binding470(){
  const hm=(n:number)=>n?new Date(n).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—'
  return sizes501.map(k=>{
    const d=get('diag452'+k),p=get('post452'+k)
    if(!watched527(k))return k+' · 已忽略自动恢复'
    if(!d&&!p)return k+' · 无记录'
    if(!recent(Math.max(d?.begin||0,p?.at||0),86400000))return k+' · 长期未活动 · '+stamp451(p?.at||d?.begin)
    if(inactive528(k,p,d)){
      const attempt=versioned(upgradeKey792(k))
      return k+' · 旧版 '+p.version+' · '+hm(p.at)+(attempt?.at>=p.at?' · 已申请升级 '+hm(attempt.at)+'，未见本版提交，请核对绑定':' · 一小时内未活动，请核对绑定')
    }
    const state=d?.begin>=Number(p?.begin||0)&&d?.stage!=='已提交'?(recent(d.begin,15000)?'执行中':'未确认提交'):!p?.card?'无正式卡片':p.version!==radarVersion?'旧版提交':(!recent(p.basic,1200000)||!recent(p.at,1200000))?'快照逾期':p.preparedOnly||!(p.returnedAt>=p.at&&p.returnedAt<=Date.now())?'已发起提交':'提交返回'
    const pending=d?.tag&&p?.tag&&d.tag!==p.tag&&d.begin>=p.begin&&d.stage!=='已提交'
    return k+' · '+(pending?'本轮 '+state+'（'+d.stage+'）':'上次记录 '+state)+' · 启动 '+(d?.version||'—')+' '+hm(d?.begin)+(pending?' · 上轮提交 ':' · 提交 ')+(p?.version||'—')+' '+hm(p?.at)+' · 快照 '+hm(p?.basic)
  }).join('\n')
}

function latencySync492(rows:any[]|null){
  const ref=measurement(rows)
  return ['主线路延迟 · 当前快照 '+(ref.at?ref.value+' · '+stamp451(ref.at):'未取得匹配样本'),
    ...sizes501.map(k=>{
      const p=get('post452'+k)
      const msg=p?.latencyAt==null?'无新版记录':!ref.at?'无匹配样本':p.latencyAt===ref.at?'与快照一致':ref.at>p.begin?'等待新提交':p.latencyAt?'记录不同':'未读到样本'
      return k+' · '+msg+(p?.latencyAt?' · '+stamp451(p.latencyAt):'')
    })]
}

function speedSync491(rows:any[]|null){
  const ref=speedStamp491()
  const current=speedReading(rows)
  const label=!ref?'暂无':(ref.deep?'深测 ':'轻测 ')+stamp451(ref.at)+(ref.ok?ref.rev!==ref.at?' · 失败后保留':'':' · 未完成')
  return ['下载测速共享记录  '+label,...['中','大','竖屏'].map(k=>{
    const post=get('post452'+k),s=post?.speed
    const status=!s?'无新版读取记录':!ref?'无共享结果':ref.at<=Date.now()-86400000?'结果过期':
      current.reason==='线路不符'?'线路不符':!current.revision?'线路待核对':s.rev===ref.rev?s.reason:
      post.begin<ref.rev?'等待新提交':s.rev?'仍为旧结果':s.reason
    return k+' · '+status+(s?.sampleAt710?' · 有效采样 '+stamp451(s.sampleAt710):'')+
      (s?.rev&&s.rev!==s.sampleAt710?' · 记录更新 '+stamp451(s.rev):'')
  })]
}

export function tapInfo(){
 const r=get('manual451.tap')
 return (r?'最近桌面操作 · '+r.name+' · '+stamp451(r.at)+'\n'+(r.steps?.map((x:any)=>stamp451(x.at)+' '+x.phase).join('\n')||r.phase)+(r.detail?' · '+r.detail:''):'尚未收到桌面操作')+lastLight549()
}

// This panel only contains evidence that is not in the per-slot timeline.

function auxiliaryTiming8310(v?:AuxWindow8310){
 if(!v||!Number.isFinite(v.available))return ''
 const ms=(n?:number)=>n==null?'—':n+' ms'
 return '辅助窗口 '+ms(v.available)+' · 线路核对 '+ms(v.routeMs)+' · 复核预留 '+ms(v.reserve)+
   '\n可用 '+ms(v.room)+' · 名额 '+(v.slots??'—')+' · 派发 '+(v.sent??0)+(v.short?' · 短窗单项':'')+
   (v.written==null?'':' · 写入 '+v.written)+
   (v.detail?'\n单项 '+v.detail:'')+
   (v.reason?'\n'+[v.decision==null?'':'决策时 '+ms(v.decision),v.reason,v.ipDue?'IP 全查到期':'',v.exit?'出口 '+v.exit:''].filter(Boolean).join(' · '):'')
}

export function maintenanceState523(){
 const event=get('trigger527'),sample=get('sample527')
 const external=event?.at>=Number(get('manual451.baseline538')?.at||0)?event.at:0
 const ext=get('external527'),hand=get('manualRun527')
 const describe=(x:any)=>x?x.source+' '+stamp451(x.at)+' · '+x.note+' · '+(x.reload||'未申请重载'):''
 const cfg=get('manual451.baseline538')
 const missed=(external||cfg?.at)&&!recent(Math.max(external||0,cfg?.at||0),period523()*120000)
 return [
   !maintenanceOn()?'后台维护已关闭':missed?'超过两个周期未触发，请检查外部定时任务':!external?'已允许 · 未见外部调用，请确认已配置定时任务':'已收到外部触发',
   external?'外部调用 '+stamp451(external)+' · '+event.note:'',
   describe(ext),auxiliaryTiming8310(ext?.aux8310),describe(hand),
   '本隧道维护采集 '+(sample&&sample.tunnel&&previousBase()?.st?.startedAt===sample.tunnel&&!beforeReset(sample.at)?stamp451(sample.at):'暂无确认')
 ].filter(Boolean).join('\n')
}

export function health551(){
 const full=previousBase(),part=peer521(full)
 const at=(t:number)=>t>0&&t<=Date.now()?stamp451(t):'暂无'
 const rank=savedBoard(flowScope(),true)
 const stat=part?.times?.stats||full?.stats?.at510
 const failure=get('partial520')
 const recentFailure=failure?.version===radarVersion&&failure.at>(stat||0)&&
   recent(failure.at,hour/2)&&!beforeReset(failure.at)&&failure.sample816?.at===failure.at
 const reason=recentFailure?failure.sample816.outcome:''
 const ref=reason&&part&&!part.stats?historicalRef836(part):undefined
 const fallback=ref&&historicalBoard8311(flowScope(),part,ref)
 const details=reason?['最近主读 '+at(failure.at),reason,
   part?.stats?'保留缓存':!ref?'历史依据不足':!full||full.started!==ref.at?'仅有分项记录':'上次完整 '+at(ref.at),
   fallback?'历史榜可用 '+at(fallback.at):''].filter(Boolean).join(' · '):''
 // Check the same local route and IP as the widget, even when the snapshot
 // was saved before the exit probe. Never borrow an unverified older route.
 const base=part||(full&&{...full,complete:!!(full.stats&&full.mm)})
 const exit=base?.st&&Array.isArray(base.rows)?mediumIP558(base):null
 const ip=exit?.ip&&exit.matched570?at(exit.ipWhen)+(exit.cached?
   ' · 历史'+(exit.ipRechecked?' · 同址核对 '+at(exit.ipRechecked):'')+(exit.ip.score==null?' · 风险待核':''):''):'暂无'
 return ['主统计  '+at(stat),'节点流量  '+at(rank?.at||0)+(rank?.partial?' · 待核对':''),
   '出口  '+ip,details,maintenanceState523()].filter(Boolean).join('\n')
}
