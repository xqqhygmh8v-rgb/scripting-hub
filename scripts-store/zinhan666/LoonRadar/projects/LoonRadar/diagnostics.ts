// 前台诊断、实例确认和历史对比
import { measurement, read, speedReading, speedStamp491 } from './client'
import { reusable531, tapKey533 } from './delivery'
import { deliveryKey546, journalV53, logPrefixV53, points514, regularHistory, rowV53, shortV53, slotsV53, timeV53, validKeyV53 } from './journal'
import { queued532 } from './lifecycle'
import { backlog, cachedRoutes, item, lightCheckAt, primaryReady, report, sites } from './platforms'
import { hold536, inactive528, overdue535, peerWait536 } from './schedule'
import { basic, fastNext } from './snapshots'
import { all525 } from './statistics'
import { radarVersion, beforeReset, counter520, epoch525, fault520, get, hidden521, hour, maintenanceOn, memo, period523, recent, sizes501, stamp451, versioned, watched527 } from './storage'
import { flowBytes, flowScope, previousBase, ranges, savedBoard, trafficPercent } from './traffic'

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
function stages555(k:string,d:any,p:any,base:any){
 if(!['大','竖屏'].includes(k))return ''
 const a:string[]=[]
 if(base?.when>Number(p?.basic||0)&&recent(base.when,900000)){
   a.push('共享快照 '+stamp451(base.when)+(d?.begin>=base.when?' · 已启动，请核对本轮读取':' · 尚未记录后续启动'))
 }
 if(d?.begin>Number(p?.begin||0))a.push('本轮阶段 '+(d.stage||'启动')+' · 尚未记录提交')
 else if(p?.timing555&&p.version===radarVersion&&p.card&&!p.fallback){
   const t=p.timing555
   a.push([p.catchup555?'落后尺寸直读':t.mode,'准备 '+t.prepare+' ms','组装 '+t.build+' ms',p.returnedAt>=p.at?'提交记录至返回 '+(p.returnedAt-p.at)+' ms':'返回未确认'].join(' · '))
 }
 return a.join('\n')
}

function snapshotLine558(p:any){
 if(p?.basic)return '快照 '+stamp451(p.basic)+(p.afterPart559?' · 分项后直读':p.sync558?' · 协同直读':'')
 return p?.part558?'完整快照暂无 · 分项时间 '+stamp451(p.part558):'快照 暂无'
}

export function delivery532(){
 const now=Date.now()
 const before=get('manual451.before535')
 const header=recent(before?.at,86400000)&&Array.isArray(before.lines)?'打开脚本前 · '+stamp451(before.at)+'\n'+before.lines.join('\n')+'\n\n当前记录\n':''
 const incidents=sizes501.map(k=>get('manual451.late537.'+k))
   .filter(r=>r?.at!==before?.at&&recent(r?.at,86400000)&&typeof r.line==='string')
   .sort((a,b)=>b.at-a.at)
 const saved=incidents.length?'上次打开前的逾期记录（历史，按尺寸保留）\n'+incidents.map(r=>stamp451(r.at)+' · '+r.line).join('\n')+'\n\n':''
 const shared555=previousBase()
 return saved+header+health538()+'\n'+sizes501.map(k=>{
   const d=get('diag452'+k),p=versioned('post452'+k),plan=versioned('next454'+k)
   const target=p&&plan&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
   const wakes=get('wake500'+k)
   const peers=Array.isArray(wakes)?wakes.filter(w=>w?.peer&&w.version===radarVersion&&recent(w.at,86400000)):[]
   const lines=[k+' · 启动 '+stamp451(d?.begin)+' · '+(d?.source||'—'),
     snapshotLine558(p)+' · 排行 '+stamp451(p?.boardAt),
     '提交登记 '+stamp451(p?.at)+' · '+(p?.returnedAt?'已返回':'未取得返回记录')+' · 下次目标 '+stamp451(target)]
   const performance555=stages555(k,d,p,shared555)
   if(performance555)lines.push(performance555)
   if(p?.card&&!p.fallback&&p.speed&&(k==='中'||k==='大'||k==='竖屏')){
     // Failed attempts also advance rev. Label their state, not a new download.
     const down=p.speed.reason==='已读取'&&p.speed.rev?stamp451(p.speed.rev):p.speed.reason||'暂无'
     lines.push('本次提交读取 · 延迟 '+stamp451(p.latencyAt)+' · 下载 '+down)
   }
   if(k==='中'&&p?.card&&!p.fallback&&p.ipSample560)lines.push('IP 复查样本 '+stamp451(p.ipSample560))
   const linked=Array.isArray(wakes)?wakes.find(w=>w?.auto535&&w.version===radarVersion&&recent(w.at,86400000)):null
   if(linked)lines.push('疑似尺寸协同最近一次 '+stamp451(linked.at)+' · 不计入常规间隔')
   if(peers.length)lines.push('疑似点击联动最近一次 '+stamp451(peers[0].at)+' · 不计入常规间隔')
   if(d?.stage==='执行异常'||p?.fallback)lines.push('渲染异常，请核对简化画面')
   else if(target&&target<now&&!(d?.begin>=target))lines.push('目标已过 '+Math.floor((now-target)/60000)+' 分钟，未记录后续启动')
   for(const key of slotsV53.map(s=>tapKey533(k,s))){
   const q=versioned('tap532.'+key),done=get('tap532.done.'+key)
   if(!q)continue
   if(k==='竖屏'||q.slot!=='默认')lines.push('实例 '+q.slot)
   if(q?.stamp)lines.push('点击画面 '+stamp451(q.stamp)+(q.stale?' · 已有更新提交登记 '+stamp451(q.latest)+(k==='竖屏'?' · 尝试轻量绘制':' · 请核对画面'):''))
   if(q)lines.push(q.source+' '+stamp451(q.when)+' · '+(done?.id===q.id?done.state+
     (done.failed?'':done.returned?' · 提交返回':' · 提交待确认'):queued532(key)?'等待该尺寸启动':'过期未完成'))
   }
   return lines.join('\n')
 }).join('\n\n')
}

function deliveryRows546(d:any,prefix:string){
 if(!d||!recent(d.at,86400000)||d.epoch!==epoch525()||beforeReset(d.partAt||d.basic))return ''
 const rows=[d.origin+' · v'+d.version+(d.version==='5.2.62'&&d.revision===2?' R2':'')+' · '+stamp451(d.at)+(d.partAt?' · 分项 '+stamp451(d.partAt)+' · 登记时统计 '+stamp451(d.statsAt):' · 快照 '+stamp451(d.basic)+(d.split?' · 分来源合并':''))]
 const help555=get('manual451.help555')
 if(help555?.id===d.id)rows.push('未见启动，已登记补申请 · '+help555.sizes+' · '+stamp451(help555.at))
 const x=get(d.origin==='外部维护'?'external527':d.origin==='手动维护'?'manualRun527':'foreground546')
 if(x?.token===d.id)rows.push([x.reload||'重载未确认',x.note].filter(Boolean).join(' · '))
 for(const k of sizes501){
   const slots=slotsV53
   const records=slots.map(slot=>({slot,r:get(prefix+tapKey533(k,slot))})).filter(x=>x.r?.id===d.id)
   // A later regular timeline is separate evidence. It cannot acknowledge
   // this delivery, nor can its receipt tell us which frame iOS displayed.
   const post=versioned('post452'+k)
   const laterFull=post?.begin>d.at&&post.peerValid&&post.returnedAt>=post.at&&post.returnedAt<=Date.now()&&
     post.basic>d.at&&post.basic<=post.returnedAt&&!beforeReset(post.basic)&&!hidden521(post.basic)&&
     !post.handoff546&&!records.some(x=>x.r.tag===post.tag)
   const extra=laterFull?'\n  '+k+(k==='竖屏'&&/^竖屏\.p[1-4]$/.test(post.tapKey)?' '+post.tapKey.slice(3):'')+' · 后续独立快照 '+stamp451(post.basic)+' · '+(post.source||'来源未知')+' · '+stamp451(post.returnedAt)+' 提交返回':''
   if(!records.length){
     const wake=versioned('diag452'+k)
     const later=wake?.begin>=d.at&&wake.begin<=Date.now()
     rows.push(k+' · '+(later?'另有启动 '+stamp451(wake.begin)+' · '+(wake.source||'来源未知')+'，未匹配本轮'+(wake.begin-(d.partAt||d.basic)>=300000?'（超出 5 分钟窗口）':''):'未匹配本轮启动')+extra)
     continue
   }
   for(const {slot,r} of records){
     const wait=Math.max(0,Math.round((r.begin-d.at)/1000))
     rows.push(k+(slot==='默认'?'':' '+slot)+' · '+r.stage+' '+stamp451(r.at)+(r.basic?' · 快照 '+stamp451(r.basic):'')+' · 启动等待 '+wait+' 秒'+(r.withTap?' · 同步处理基础按钮':''))
   }
   if(extra)rows.push(extra.slice(1))
 }
 return rows.join('\n')
}

export function deliveryStatus546(){
 const ext=versioned('manual451.shortcut546'),last=versioned(deliveryKey546)
 const a=deliveryRows546(ext,'manual451.shortcut546.')
 const b=last?.id!==ext?.id?deliveryRows546(last,'manual451.received546.'):''
 return [a,b].filter(Boolean).join('\n\n')||'近 24 小时没有可核对的维护重载'
}

function statusV53(x:any){
 if(x.doubleFail)return '两次提交失败'
 if(x.fallback)return x.end?'简化返回':'简化未确认'
 if(x.failed)return '执行或提交异常'
 if(x.end)return !x.card?'提示页返回':x.basic?(x.expected&&x.basic<x.expected?'较早快照返回':'完整返回'):'分项或空值返回'
 if(x.post)return x.bridge?'已到调用前，未确认返回':'发起提交，未确认返回'
 if(x.build)return '已进入组装，提交未记录'
 if(x.readEnd)return '已读，组装未记录'
 return x.read?'已开始读取，结果未记录':'已启动，读取未记录'
}

function batchLineV53(b:any){
 if(!b)return '暂无维护记录'
 const lines=[b.source+' #'+shortV53(b.id)+' · '+stamp451(b.at)]
 if(b.event)lines.push(b.event)
 if(b.collected)lines.push('基础返回 '+timeV53(b.collected)+' · '+b.result+' · 原采样 '+timeV53(b.sample))
 if(b.written)lines.push('完整写入已返回 '+timeV53(b.written))
 if(b.saved)lines.push('共享复读 '+timeV53(b.saved)+' · '+(b.readBackFull?'完整快照 ':'分项 ')+timeV53(b.readBackFull||b.readBackPart))
 if(b.armed)lines.push('可交接 '+timeV53(b.armed))
 lines.push(b.registered?'已登记 '+timeV53(b.registered):b.rejected?'登记未通过':'未见登记')
 if(b.verified)lines.push('登记复核 '+timeV53(b.verified)+' · '+(b.full?'完整快照 ':'分项 ')+timeV53(b.full||b.part))
 if(b.request)lines.push('申请重载 '+timeV53(b.request))
 if(b.reload)lines.push(b.reload+' '+timeV53(b.reply))
 else if(b.request)lines.push('重载返回未确认')
 return lines.join('\n')
}

export function optionsV53(){
 const list:string[]=[]
 for(const size of sizes501)for(const slot of slotsV53){
   const k=size+'.'+slot
   if(rowV53(k))list.push(k)
 }
 return list
}
export function batchesV53(){return journalV53('batch').map(x=>({id:x.id,title:x.source+' '+timeV53(x.at)+' #'+shortV53(x.id)}))}

function confirmationsV53(key:string):any[]{
 const marks=get(logPrefixV53+'seen.'+key)
 return (Array.isArray(marks)?marks:[marks]).filter(x=>x?.id&&recent(x.at,48*hour)).slice(0,8)
}

export async function reshow531(key:string,reload:()=>any){
 if(!validKeyV53(key)||!(/^(大|竖屏)\./.test(key))||!rowV53(key))return '请先选择有本版记录的大号或竖屏实例'
 const storage='manual451.reshow531'
 if(recent(versioned(storage)?.when,300000))return '五分钟内已申请，请先核对桌面'
 const b=previousBase()
 if(!reusable531(b))return '暂无五分钟内的完整共享快照，请先使用原维护方式'
 if(recent(versioned('quick451')?.when,15000)||recent(versioned('manual451.reload534')?.when,12000)||
   recent(versioned(deliveryKey546)?.at,12000)||recent(versioned('manual451.sync535')?.when,12000))
   return '已有刷新正在交接，请稍后核对'
 const when=Date.now(),id=String(when)+'-'+Math.random()
 const value={key,when,id,lastId:rowV53(key)?.id,version:radarVersion,basic:b.when,epoch:epoch525(),started:b.started}
 if(!memo(storage,value)||get(storage)?.id!==id)return '重提登记未成功，未请求重载'
 try{await reload();return '已请求重载，原快照时间不变。请核对桌面画面码'}
 catch{if(get(storage)?.id===id)memo(storage,{...value,failed:true});return '重载调用异常，请核对桌面'}
}

export function seenOptionsV53(key:string){
 if(!validKeyV53(key))return []
 const seen=confirmationsV53(key)
 return journalV53(key).filter(x=>x.code&&x.card&&!x.failed&&!x.fallback).slice(0,3).map(x=>({id:x.id,code:x.code,time:timeV53(x.post),seen:seen.some(m=>m.id===x.id)}))
}

export function confirmV53(key:string,id:string,code:string){
 if(!validKeyV53(key)||!seenOptionsV53(key).some(x=>x.id===id&&x.code===code))return '记录已变化，请重读'
 const mark=logPrefixV53+'seen.'+key
 const marked=[{id,at:Date.now()},...confirmationsV53(key).filter(m=>m.id!==id)].slice(0,8)
 return memo(mark,marked)&&get(mark)?.[0]?.id===id?'已记录人工确认 '+key+' · '+code:'未能保存确认'
}

function instanceLineV53(x:any,seen:any){
 const t=timeV53,segments=[x.key+' · '+x.source+' · '+stamp451(x.at)+' #'+shortV53(x.id),
   statusV53(x)+(x.batch?' · 维护 #'+shortV53(x.batch):'')+(x.cold?' · 首次启动':'')]
 segments.push('对照 '+(x.trial||'B')+' · '+(x.trial==='A'?'允许原协同':'组件不追加全局重载')+(x.end?' · 接口返回不代表桌面已更新':''))
 if(x.target)segments.push('上轮目标 '+t(x.target))
 if(x.target&&x.at>x.target+60000)segments.push('超过上轮目标 '+Math.floor((x.at-x.target)/60000)+' 分钟启动')
 if(x.tap)segments.push('点击登记 '+t(x.tap))
 if(x.stale531?.returned)segments.push('点击来自 '+t(x.stale531.older)+' 的界面 · 较新一轮已于 '+t(x.stale531.returned)+' 返回 · 请核对同一实例的画面码')
 if(x.stale531&&x.stale531.to>x.stale531.from)segments.push((x.stale531.board?'排行':'顶部')+'按钮来自旧画面 '+t(x.stale531.from)+' · 此前更晚的提交登记 '+t(x.stale531.to))
 if(x.protected531)segments.push('本次优先显示，暂停追加全局重载')
 if(x.read)segments.push('读 '+t(x.read)+(x.readEnd?' → '+t(x.readEnd)+' · '+(x.readEnd-x.read)+' ms':''))
 if(x.readEnd)segments.push((x.origin||'无来源')+' · '+(x.reuse?'复用':'本轮读取')+' · 首读完整快照 '+t(x.readAt))
 if(x.sample||x.stat)segments.push((x.kind==='all'?'全来源':x.kind==='regular'?'常规来源':'基础')+'采样 '+t(x.sample)+' · 统计 '+t(x.stat)+(x.split?' · 分来源合并':''))
 if(x.build)segments.push('开始组装 '+t(x.build)+(x.layout?' · '+x.layout:'')+(x.aligned?' · 已重新对齐':''))
 if(x.board||x.ip||x.platform)segments.push('节点 '+t(x.board)+(x.pending?' 待核对':'')+' · IP '+t(x.ip)+' · 平台最近 '+t(x.platform))
 if(x.chart)segments.push(x.chart.error?'排行组装失败':('排行 '+x.chart.rows+' 行 · '+x.chart.segments+' 段 · 组装 '+x.chart.ms+' ms'))
 if(x.latency||x.speed)segments.push('延迟 '+t(x.latency)+' · 下载 '+t(x.speed))
 if(x.originalPost)segments.push('原提交登记 '+t(x.originalPost))
 if(x.post)segments.push('组装完成 '+t(x.ready)+(Number.isFinite(x.buildMs)?' · '+x.buildMs+' ms':'')+'\n提交登记 '+t(x.post)+(x.bridge?' · 调用前 '+t(x.bridge):'')+' · 返回 '+t(x.end)+(x.end?' · '+(x.end-(x.bridge||x.post))+' ms':''))
 if(x.ready&&x.bridge>=x.ready)segments.push('组装完成至调用前 '+(x.bridge-x.ready)+' ms')
 if(x.newer535)segments.push('返回时已见更新快照 '+t(x.newer535)+' · 本次提交内容不变，待下次启动核对')
 if(x.failed)segments.push('异常 '+t(x.failed))
 if(x.post)segments.push((x.basic?'提交快照 '+t(x.basic):x.part?'提交分项 '+t(x.part):'提交快照 —')+' · 下次目标 '+t(x.next))
 if(!x.post&&x.build)segments.push('组装所用快照 '+t(x.basic))
 if(x.expected)segments.push('登记采样或快照 '+t(x.expected)+(x.post&&x.basic?(x.expected===x.basic?' · 一致':x.expected<x.basic?' · 使用后续快照':' · 早于登记'):' · 未提交完整快照'))
 segments.push((x.code?'画面码 '+x.code+' · ':'')+(seen?.id===x.id?'人工确认 '+stamp451(seen.at):'桌面未核实'))
 return segments.join('\n')
}

function displayEvidence534(k:string,history:any[],seen:any[]){
 const notes:string[]=[]
 const cards=history.filter(x=>x.post&&x.end&&x.card&&x.basic&&!x.fallback&&!x.failed&&!x.chart?.error)
 const newer=(a:any,b:any)=>a.kind===b.kind&&(a.basic>b.basic||
   a.basic===b.basic&&a.board&&b.board&&a.board>b.board&&a.chart?.scope!=null&&a.chart.scope===b.chart?.scope)
 const describe=(x:any)=>(x.code||'未标码')+'（快照 '+timeV53(x.basic)+(x.board?'，排行 '+timeV53(x.board):'')+'）'
 const late=cards.find(x=>cards.some(y=>y.end<x.end&&y.end>=x.at&&newer(y,x)))
 if(late)notes.push(k+' · 并发提交中旧数据较晚返回 '+describe(late)+'，请核对桌面，无法确认换图顺序。')
 const viewed=seen.length&&history.find(x=>x.id===seen[0].id&&x.post&&x.card&&x.basic&&!x.fallback&&!x.failed)
 const next=viewed&&cards.find(x=>x.end<=seen[0].at&&newer(x,viewed))
 if(next)notes.push(k+' · 人工记录为旧画面 '+describe(viewed)+'，确认前已有较新提交 '+describe(next)+'。请核对实际观察时间。')
 return notes
}

export function instanceReportV53(key='',batch=''){
 try{
  const all=journalV53('batch')
  const b=batch?all.find(x=>x.id===batch):all.find(x=>x.source==='外部维护')||all[0]
  if(batch&&!b)return '所选批次已过期或被替换，请重选'
  const order=validKeyV53(key)?[key]:optionsV53()
  const ticket=batch?null:versioned('manual451.reshow531')
  const lines=['Loon Radar 5.4.1 · 最近 48 小时有限记录',batchLineV53(b)]
  if(!key&&b?.registered)for(const k of sizes501)if(!order.some(s=>s.startsWith(k+'.')))lines.push(k+' · 保留记录中未见实例')
  if(!order.length)lines.push('尚无实例启动记录')
  for(const k of order){
    const history=journalV53(k),seen=confirmationsV53(k)
    const matches=b?history.filter(x=>x.batch===b.id):[]
    if(!batch){
     const last=Math.max(0,...history.map(x=>x.card&&!x.failed&&!x.fallback&&x.post||0))
     const gap=Math.floor((Date.now()-last)/60000)
     if(last&&gap>=30)lines.push(k+' · 距上次正式卡片提交登记 '+gap+' 分钟，需核对桌面')
     lines.push(...displayEvidence534(k,history,seen))
     if(ticket?.id&&ticket.key===k&&recent(ticket.when,48*hour)){
       const matched=history.find(x=>x.replay531===ticket.id)
       lines.push(k+' · 手动重提 '+timeV53(ticket.when)+' · '+(ticket.failed?'请求异常':matched?statusV53(matched):'未见匹配启动')+' · 仍需核对桌面')
     }
    }
    const first=matches[matches.length-1]
    const after=b?.registered&&history.filter(x=>x.at>=b.registered&&!x.batch).pop()
    if(b?.registered){
     lines.push(k+' · '+(first?'匹配 '+matches.length+' 次 · 首次等待 '+Math.max(0,first.at-(b.request||b.registered))+' ms · '+statusV53(matches[0]):
       after?'未匹配，另有 '+after.source+' 启动 '+timeV53(after.at):'保留记录中未见匹配启动'))
    }
    const rows=(batch?matches:history).slice(0,key?8:1)
    for(const x of rows)lines.push(instanceLineV53(x,seen.find(m=>m.id===x.id)))
  }
  return lines.join('\n\n')
 }catch{return '记录读取失败，未判断桌面状态'}
}

function saveBefore535(){
 const at=Date.now(),shared555=previousBase()
 const lines:string[]=[]
 for(const k of sizes501){
   const d=get('diag452'+k),p=get('post452'+k),plan=get('next454'+k)
   if(!d?.begin&&!p?.at)continue
   const target=plan&&p&&plan.version===p.version&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
   const msg=d?.begin>Number(p?.begin||0)?'启动后未见同轮提交':
     !p?.card||p.fallback?'未见完整布局':
     target&&target<=at&&!(d?.begin>=target)?'目标已过 '+Math.floor((at-target)/60000)+' 分钟，未见后续启动':
     p.returnedAt?'接口已返回，需核对桌面':'已请求提交，返回未确认'
   lines.push(k+' · '+(p?.version||d?.version||'未知版本')+' · '+msg+
     '\n启动 '+stamp451(d?.begin)+' · 提交 '+stamp451(p?.at)+
     '\n'+snapshotLine558(p)+' · 目标 '+stamp451(target))
   const detail555=stages555(k,d,p,shared555)
   if(detail555)lines[lines.length-1]+='\n'+detail555
   if(watched527(k)&&!inactive528(k,p,d)&&p?.version===radarVersion&&recent(p.at,86400000)&&
      target>0&&target<=at-60000&&!(d?.begin>=target)&&!(d?.begin>p.begin))
     memo('manual451.late537.'+k,{at,line:lines[lines.length-1]})
 }
 if(lines.length)memo('manual451.before535',{at,lines})
}
export function beforeOpen546(){try{saveBefore535()}catch{}}

export async function recover518(maintained=false,saved=false){
  if(!saved)beforeOpen546()
  if(maintained)return false
  if(maintenanceOn()&&recent(get('tick518')?.at,300000)){
    // Never race an active maintenance run. Fresh data can still repair a stale binding.
    if(!recent(previousBase()?.when,300000)||recent(get('tick518')?.at,15000))return false
    if(!sizes501.some(k=>{const p=get('post452'+k);return watched527(k)&&!inactive528(k,p)&&p?.version&&p.version!==radarVersion&&recent(p.at,86400000)}))return false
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
  if(recent(get('upgrade5300')?.when,300000))return false
  const seen=sizes501.filter(watched527).filter(k=>recent(get('post452'+k)?.at,86400000)||recent(get('diag452'+k)?.begin,86400000))
  const due=seen.filter(k=>{
    const d=get('diag452'+k),p=get('post452'+k),plan=versioned('next454'+k)
    if(inactive528(k,p,d)||hold536(k,p,now,plan)||d?.version===radarVersion&&d.stage!=='已提交'&&recent(d.begin,15000))return false
    return (d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0))||p?.version!==radarVersion||!p.card||overdue535(k,p,now,plan)||!recent(p.basic,1200000)||!recent(p.at,1200000)
  })
  if(!due.length&&(seen.length||!sizes501.some(watched527)||sizes501.some(k=>!watched527(k)&&recent(get('post452'+k)?.at,86400000))))return false
  memo('upgrade5300',{when:now})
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
    if((k==='小'||k==='中')&&p?.version&&p.version!==radarVersion&&!recent(Math.max(d?.begin||0,p.at||0),3600000))return k+' · 一小时内未活动 · '+p.version+' · '+hm(p.at)
    const state=d?.begin>=Number(p?.begin||0)&&d?.stage!=='已提交'?(recent(d.begin,15000)?'执行中':'未确认提交'):!p?.card?'无正式卡片':p.version!==radarVersion?'旧版提交':(!recent(p.basic,1200000)||!recent(p.at,1200000))?'快照逾期':p?.preparedOnly?'已发起提交':'提交返回'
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
    return k+' · '+status+(s?.rev?' · 记录 '+stamp451(s.rev):'')
  })]
}

export function tapInfo(){
 const r=get('manual451.tap')
 return (r?'最近桌面操作 · '+r.name+' · '+stamp451(r.at)+'\n'+(r.steps?.map((x:any)=>stamp451(x.at)+' '+x.phase).join('\n')||r.phase)+(r.detail?' · '+r.detail:''):'尚未收到桌面操作')+lastLight549()
}

// This panel only contains evidence that is not in the per-slot timeline.
export function diagnostics(){
 const base=previousBase(),rows=base?.rows||null,issue=get('lastIssue451')
 return [moduleLog(),platformCoverage(base),...latencySync492(rows),...speedSync491(rows),
  ...sizes501.map(k=>{
    const d=versioned('diag452'+k),p=versioned('next454'+k),last=versioned('regular474'+k)
    if(!d)return ''
    return [k+' · '+d.stage,d.mcp,d.cache,p?.why,last?.at?'常规新读 '+stamp451(last.at):'',
      p?.failures?'连续基础失败 '+p.failures+' 次':'',
      d.note&&d.note!=='正常'?d.note:''].filter(Boolean).join(' · ')
  }),issue?.note?'最近异常 '+stamp451(issue.at)+' · '+issue.note:''
 ].filter(Boolean).join('\n')
}

export function cooperation526(){
 return health538()+'\n'+peerStatus()+'\n'+sizes501.map(k=>{
   const decision=get('manual451.peer538.'+k)

   const r=get('coop526.'+k),f=get('flow526.'+k)
   return k+' · '+(r?stamp451(r.begin)+' · '+r.note:'本版暂无记录')+
     (decision?'\n协同 '+stamp451(decision.at)+' · '+decision.note:'')+
     (f?'\n排行 '+stamp451(f.at)+' · '+f.note:'')
 }).join('\n')
}

export function compareIntervals(previous=false){
 const versions=previous?['5.4.0','5.3.5','5.3.4']:[radarVersion,'5.4.0','5.3.5']
 const fmt=(ms:number)=>(ms/60000).toFixed(1)
 const describe=(ts:number[])=>{
   const points=Array.from(new Set(ts)).sort((a,b)=>b-a)
   const gaps=points.slice(1).map((at,i)=>points[i]-at)
   const sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
   return n?fmt(gaps[0])+' / '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' / '+fmt(sorted[n-1])+'（'+n+'段）':points.length?'仅一次':'无记录'
 }
 return ['近 24 小时 · 最近 / 中位 / 最长（分钟）','常规为未匹配快速请求的启动，可能含切换尺寸。本版按返回的完整快照去重，旧版可能含未返回的提交。距末次快照不计入间隔。'].concat(sizes501.map(k=>{
   const raw=get('wake500'+k),h=regularHistory(k)
   return k+'\n'+versions.map(v=>{
     const times=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===v&&!w.fast&&recent(w.at,86400000)).map(w=>w.at)
     const samples=points514(k,v,h)
     return 'v'+v+'  启动 '+describe(times)+'\n快照 '+describe(samples)+(samples.length?' · 距末次快照 '+fmt(Date.now()-samples[0])+' 分':'')
   }).join('\n')
 })).join('\n')
}

export function intervalSummary(){
 const version=radarVersion
 return sizes501.map(k=>{
 const h=regularHistory(k),points=points514(k,version,h)
 const mem=h.filter(x=>x.ok&&x.version===version&&Number.isFinite(x.mem)&&x.mem>0).map(x=>x.mem).sort((a,b)=>a-b),t=mem.length
 const raw=get('wake500'+k)
 const wakes:any[]=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===version&&!w.fast&&recent(w.at,86400000))
 const nWake=wakes.length
 const rate=(flag:string)=>nWake?Math.round(100*wakes.filter(w=>w[flag]&&(flag!=='snapshot'||w.returned)).length/nWake)+'%':'—'
 const dataReturns=wakes.filter(w=>w.returned&&w.snapshot)
 const confirmed=nWake?' · 近期快照返回 '+dataReturns.length+' 次 · 直读 '+(dataReturns.length?Math.round(100*dataReturns.filter(w=>w.direct562).length/dataReturns.length)+'%':'—'):''
 const detail=nWake?' · 常规启动 '+nWake+' · 提交返回 '+rate('returned')+' · 近期快照已返回 '+rate('snapshot')+' · 未确认 '+wakes.filter(w=>!w.returned&&!recent(w.at,30000)).length+' · 预算跳过 '+wakes.filter(w=>w.skip).length:''
 const offsets=wakes.filter(w=>Number.isFinite(w.targetAt)&&w.targetAt>0).map(w=>w.at-w.targetAt).sort((a,b)=>a-b),m=offsets.length
 const lag=m?' · 启动偏差中位 '+fmt((offsets[(m-1)>>1]+offsets[m>>1])/2)+' 分，P95 '+fmt(offsets[Math.ceil(m*.95)-1])+' 分，最晚延后 '+fmt(Math.max(0,offsets[m-1]))+' 分（'+m+' 次）':' · 暂无目标偏差'
 const suffix=t?' · Loon 中位 '+((mem[(t-1)>>1]+mem[t>>1])/2000000).toFixed(1)+' MB（'+t+' 次）':''
 const gaps=points.slice(1).map((x,i)=>points[i]-x),sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
 function fmt(x:number){return (x/60000).toFixed(1)}
 return k+' · '+(points.length?'距今 '+fmt(Date.now()-points[0])+' 分 · ':'')+(n?'最近 '+fmt(gaps[0])+' · 中位 '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' · 最长 '+fmt(sorted[n-1])+' 分（'+n+' 段）':points.length?'仅 1 次':'无记录')+suffix+lag+detail+confirmed+(n?' · 平均 '+fmt(gaps.reduce((a,b)=>a+b,0)/n)+' 分 · 间隔 P95 '+fmt(sorted[Math.ceil(n*.95)-1])+' 分 · 超 15/30 分 '+gaps.filter(x=>x>900000).length+'/'+gaps.filter(x=>x>1800000).length+' 次':'')
 }).join('\n')
}

function health538(){
 const now=Date.now(),late:string[]=[],old:string[]=[],rows:string[]=[]
 for(const k of sizes501){
  if(!watched527(k)||inactive528(k))continue
  const p=versioned('post452'+k),d=versioned('diag452'+k),t=versioned('next454'+k)
  if(p&&recent(p.at,86400000)&&t?.at>=p.begin&&t.date<=now&&!(d?.begin>=t.date))late.push(k)
  if(p?.basic&&recent(p.at,86400000)&&now-p.basic>=1200000)old.push(k)
  const wakes=get('wake500'+k)
  const ts:number[]=(Array.isArray(wakes)?wakes:[]).filter(w=>w?.version===radarVersion&&!w.fast&&recent(w.at,86400000)).map(w=>w.at).sort((a,b)=>b-a)
  const gaps=ts.slice(1).filter((x,i)=>ts[i]-x>=1800000)
  rows.push(k+' '+(ts.length<2?'样本不足':gaps.length+'次')+(ts.length&&now-ts[0]>=1800000?'（仍在等待）':''))
 }
 return [late.length===4?'四尺寸均逾期，未见后续启动':late.length?'已到目标未启动 · '+late.join('、'):'暂无已记录的逾期目标',
  old.length?'快照已满20分钟 · '+old.join('、'):'',
  rows.length?'本版近24小时常规启动断档 ≥30分钟（已结束）\n'+rows.join(' · '):''].filter(Boolean).join('\n')
}

function platform538(){
 try{
 const b=previousBase(),c=b&&cachedRoutes(b),a=get('manual451.ip538'),j=get('manual451.jobs538')
 if(!c)return '没有当前线路缓存，等待基础和策略核对'
 const now=Date.now(),ip=item(c,'ip'),next=Math.min(ip?.next||Infinity,lightCheckAt(ip)||Infinity)
 const counts=[0,0,0,0],ai:string[]=[],notes=get('skip518.batch')||{}
 sites.forEach(([name],i)=>{
  const e=item(c,'site'+i),r=notes[i]
  const bucket=!primaryReady(c,i)?3:!e||e.next<=now?1:e.ok&&!e.stale?0:2
  counts[bucket]++
  if(i>=6&&bucket!==0)ai.push(name+' '+(bucket===3?'待核对线路':bucket===2?'退避至 '+stamp451(e.next):r?.at>Math.max(e?.when||0,c.tunnel||0)&&recent(r.at,hour)?r.note:'待补测'))
 })
 const success=Math.max(ip?.checked||0,ip?.ok&&!ip.stale?ip.when:0)
 return ['当前线路 · 有效 '+counts[0]+' · 待补 '+counts[1]+' · 退避 '+counts[2]+' · 待核 '+counts[3],
 ai.join('\n')||'AI 暂无到期项目',
 j&&j.at>=(c.tunnel||0)?'最近自动计划 '+stamp451(j.at)+' · '+j.origin+' · AI '+j.jobs.filter((i:number)=>i>=6).length+' 项':'暂无自动计划记录',
 'IP 尝试 '+stamp451(a?.at>=(c.tunnel||0)?a.at:0)+' · 成功 '+stamp451(success),
 'IP 复查 '+(next===Infinity?'等待采样':next<=now?'已到期':stamp451(next))].join('\n')
 }catch{return '线路记录不完整，等待重新采集'}
}

function comparison538(){
 const cfg=get('manual451.baseline538'),now=Date.now()
 if(!cfg||!cfg.on||!maintenanceOn())return maintenanceOn()?'维护对照尚无基线，切换周期或启用时开始记录':'关闭期间保留常规启动记录，开启后对照'
 const start=Math.max(cfg.at,now-86400000),period=cfg.period*60000
 const raw=get('manual451.events538'),events=(Array.isArray(raw)?raw:[]).filter(x=>x.at>=start&&x.at<=now)
 const n=Math.floor((now-start)/period)
 const hit=new Set(events.map(x=>Math.floor((x.at-start)/period)).filter(i=>i>=0&&i<n)).size
 const width=Math.max(0,Math.min(now-cfg.at,43200000)),cut=cfg.at
 const rows=sizes501.map(k=>{
  const raw=get('wake500'+k),ts:number[]=(Array.isArray(raw)?raw:[]).filter(w=>w.version===radarVersion&&!w.fast&&recent(w.at,86400000)).map(w=>w.at)
  const med=(t:number,values:number[])=>{
   const v=values.filter(x=>x>=t&&x<t+width).sort((a,b)=>a-b)
   const gaps=v.slice(1).map((x,i)=>x-v[i]).sort((a,b)=>a-b),n=gaps.length
   return n?((gaps[(n-1)>>1]+gaps[n>>1])/120000).toFixed(1):'—'
  }
  return k+' '+med(cut-width,cfg.prior?.[k]||[])+'→'+med(now-width,ts)
 })
 return ['外部调用 '+events.length+' 次 · 覆盖完整周期 '+(n?hit+'/'+n+'（'+Math.round(hit*100/n)+'%）':'等待首个周期'),
 '正常结束 '+events.filter(x=>x.state==='完成').length+' · 分项 '+events.filter(x=>x.state==='分项').length+' · 去重 '+events.filter(x=>x.state==='去重').length+' · 异常 '+events.filter(x=>x.state==='异常').length+' · 执行中或未确认 '+events.filter(x=>x.state==='执行中').length,
 '启用或调整前 → 当前，各 '+Math.floor(width/60000)+' 分钟 · 常规启动间隔中位数（分）',rows.join(' · ')].join('\n')
}

export function maintenanceState523(){
 const event=get('trigger527'),sample=get('sample527')
 const external=event?.at>=Number(get('manual451.baseline538')?.at||0)?event.at:0
 const ext=get('external527'),hand=get('manualRun527')
 const describe=(x:any)=>x?x.source+' '+stamp451(x.at)+' · '+x.note+' · '+(x.reload||'未申请重载'):''
 const cfg=get('manual451.baseline538')
 const missed=(external||cfg?.at)&&!recent(Math.max(external||0,cfg?.at||0),period523()*120000)
 return [
   !maintenanceOn()?'后台维护已关闭':missed?'超过两个周期未触发，请检查外部定时任务':!external?'已允许 · 未见外部调用，请确认已配置定时任务':'已收到外部触发',comparison538(),
   external?'外部调用 '+stamp451(external)+' · '+event.note:'',
   describe(ext),describe(hand),
   '本隧道维护采集 '+(sample&&sample.tunnel&&previousBase()?.st?.startedAt===sample.tunnel&&!beforeReset(sample.at)?stamp451(sample.at):'暂无确认')
 ].filter(Boolean).join('\n')
}

export function sourceCounts523(){
 const count=(prefix:string)=>sites.filter((_,i)=>recent(get(prefix+i)?.at,86400000)).length
 return '近 24 小时 · 本版组件 '+automaticCount()+' · 维护 '+count('maintSites527.')+'/12 · 手动 '+count('manualSites527.')+'/12'
}

function moduleLog(){
 const t=get('maint5300'),b=previousBase(),board=savedBoard(),scope=flowScope()
 const lines=['最近维护 '+(t?stamp451(t.at)+' · '+t.note+' · '+(t.reload||'未申请重载'):'暂无触发'),
   '基础 '+stamp451(b?.when)+' · '+(b?.owner||'暂无')+' · '+ranges[scope]+' '+stamp451(board&&board.id===b?.stats?.neId?board.at:0)]
 for(const key of ['ip','dns','media','ai']){
   const x=get('write5300.'+key)
   if(x&&!beforeReset(x.at))lines.push(x.name+' '+stamp451(x.at)+' · '+x.origin+' · '+x.state)
 }
 return lines.join('\n')
}

function peerStatus(){
 const s=get('sync5300')
 if(!s?.sizes)return '跨尺寸恢复 · 暂无请求'
 const states=sizes501.map(k=>{
   const q=get('peer5300'+k)
   if(!q)return ''
   const wait=peerWait536(k,q)
   return k+' '+(q.requests||0)+'/'+(q.returns||0)+'/'+(q.answers||0)+' '+(wait?'第'+q.attempts+'次申请后退避，剩余约'+Math.ceil(wait/60000)+'分钟':q.failed?'请求失败':q.waiting?'待新数据提交':'已响应')
 }).filter(Boolean)
 return '跨尺寸恢复 · 申请 / 请求返回 / 有效提交（本版累计）\n'+states.join(' · ')
}

export function automaticCount(){
  return sites.filter((_,i)=>recent(get('autoSites5300.'+i)?.at,86400000)).length+'/12'
 }

export function autoCoverage(){
 const rows=sites.map((_,i)=>get('autoSites5300.'+i))
 const mark=(x:any)=>recent(x?.at,86400000)
 const count=(a:any[])=>a.filter(mark).length
 const valid=rows.filter(x=>mark(x)&&x.valid).length
 const maintained=sites.map((_,i)=>get('maintSites527.'+i))
 const currentAI=(a:any[])=>a.slice(6).filter(x=>mark(x)&&x.version===radarVersion).length
 const lastAI=sites.slice(6).map(([name],j)=>{
   const item=[rows[6+j],maintained[6+j]].filter(x=>mark(x)&&x.version===radarVersion).sort((a,b)=>b.at-a.at)[0]
   return name+' · '+(item?item.size+' '+stamp451(item.at)+' · '+item.state:'暂无本版自动写入')
 })
 const b=previousBase()
 const active=rows.filter(x=>mark(x)&&x.valid&&b?.st?.startedAt&&x.at>=b.st.startedAt).length
 const detail=(prefix:string,label:string)=>{
   const a=sites.map((_,i)=>get(prefix+i))
   return label+' · 流媒体 '+count(a.slice(0,6))+'/6 · AI '+count(a.slice(6))+'/6 · 有效 '+a.filter(x=>mark(x)&&x.valid).length+'/12'
 }
 return [sourceCounts523(),platform538(),'本版 AI 近 24 小时写入 · 组件 '+currentAI(rows)+'/6 · 维护 '+currentAI(maintained)+'/6（可重叠）',...lastAI,detail('maintSites527.','维护'),detail('manualSites527.','手动'),'维护和手动含旧版记录。组件只统计本版实际写入，复用未到期记录不计入。','本版近 24 小时 · 组件自动写入 '+count(rows)+'/12 · 其中有效 '+valid+'/12',
   '最近隧道内有效记录 '+(b?.st?.startedAt?active+'/12':'待确认')+' · 不代表当前线路仍可用',
   '流媒体 '+count(rows.slice(0,6))+'/6 · AI '+count(rows.slice(6))+'/6 · 每项保留最后一次自动记录',
   ...sites.map(([name],i)=>{const x=rows[i];return name+' · '+(mark(x)?x.size+' · '+stamp451(x.at)+' · '+x.state:'暂无自动记录')})
 ].join('\n')
}

function platformCoverage(b:any){
 const c=b&&recent(b.when,7200000)?cachedRoutes(b):null
 if(!c)return '平台覆盖 · 等待有效线路快照'
 const d=report(c),q=backlog(c)
 const records=d.entries.filter(e=>e&&!e.old)
 const evidence=records.filter(e=>e.ok&&!['拒绝','分流差异','未知'].includes(e.state)).length
 const failed=records.filter(e=>!e.ok).length
 const automated=records.filter(e=>e.collectedVersion===radarVersion&&e.collector?.startsWith('组件自动')).length
 const maintained=records.filter(e=>e.collectedVersion===radarVersion&&e.collector==='维护').length
 const counts=[0,6].map(i=>d.entries.slice(i,i+6).filter(e=>e&&!e.old).length)
 return '有效期内记录 '+(counts[0]+counts[1])+'/12 · 流媒体 '+counts[0]+'/6 · AI '+counts[1]+'/6 · 待补 '+q.pending+' · 待核对 '+q.missing+'\n有效证据 '+evidence+'/12 · 失败退避 '+failed+' · 其他 '+(records.length-evidence-failed)+'（有效证据不代表解锁）'+'\n当前记录中由本版组件自动写入 '+automated+'/12 · 维护写入 '+maintained+'/12'
}
