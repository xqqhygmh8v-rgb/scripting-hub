// 前台诊断、实例确认和历史对比
import { measurement, read, speedReading, speedStamp491 } from './client'
import { deliveryFor546, reusable531, tapKey533 } from './delivery'
import { deliveryKey546, journalV53, logPrefixV53, points514, regularHistory, rowV53, shortV53, slotsV53, timeV53, validKeyV53 } from './journal'
import { clockOrder730, confirmStandard630, layout811, dataMode620, dataReceipt620, rescueState610, queued532 } from './lifecycle'
import { backlog, cachedRoutes, item, ipPause580, lightCheckAt, primaryReady, report, sites } from './platforms'
import { samePlan803, upgradeHeld801, hold536, inactive528, overdue535, peerWait536, upgradeKey792, quietUpgrade792, canRequestUpgrade792 } from './schedule'
import { basic, fastNext, peer521 } from './snapshots'
import { all525 } from './statistics'
import { priority527, radarVersion, radarBuild, beforeReset, counter520, epoch525, fault520, get, hidden521, hour, maintenanceOn, memo, period523, recent, sizes501, stamp451, versioned, watched527 } from './storage'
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
 if(p?.state551||p?.part558)return '本次分项提交 · 状态 '+(p.state551?stamp451(p.state551):'未记录')+' · 统计 '+(p.stat551?stamp451(p.stat551)+(p.state551>p.stat551?'（缓存）':''):p.state551?'暂无':'旧版时间 '+stamp451(p.part558))
 return '快照 暂无'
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
   const target=p&&samePlan803(plan,p.slot)&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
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
   if(p?.card&&!p.fallback&&(p.ipSample560||p.ipHistory580))
     lines.push((p.ipSample560?'IP 采样 ':'历史 IP 采样 ')+stamp451(p.ipSample560||p.ipHistory580))
   const linked=Array.isArray(wakes)?wakes.find(w=>w?.auto535&&w.version===radarVersion&&recent(w.at,86400000)):null
   if(linked)lines.push('疑似尺寸协同最近一次 '+stamp451(linked.at)+' · 不计入常规间隔')
   if(peers.length)lines.push('疑似点击联动最近一次 '+stamp451(peers[0].at)+' · 不计入常规间隔')
   if(d?.stage==='执行异常'||p?.fallback)lines.push('渲染异常，请核对简化画面')
   else if(target&&target<now&&!(d?.begin>=target))lines.push('目标已过 '+Math.floor((now-target)/60000)+' 分钟，未记录后续启动')
   for(const key of slotsV53.map(s=>tapKey533(k,s))){
   const q=versioned('tap532.'+key),done=get('tap532.done.'+key)
   if(!q)continue
   if(k==='竖屏'||q.slot!=='默认')lines.push('实例 '+q.slot)
   if(q?.stamp||q?.state730)lines.push((q.state730?'点击画面状态采样 ':'点击画面 ')+stamp451(q.state730||q.stamp)+(q.sameClock650?' · 采样时间相同，点击时仍显示较早画面':q.stale?(q.partial700?' · 较新分项已返回，分项时间 ':' · 已有更新提交登记 ')+stamp451(q.nextState740||q.latest)+(k==='竖屏'||k==='大'?' · 请核对重提画面码':' · 请核对画面'):''))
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
 if(x.terminal810&&x.bridge&&!x.end)return '调用前登记 · 桌面待核对'
 if(x.end)return !x.card?'提示页返回':x.basic?(x.expected&&x.basic<x.expected?'较早快照返回':'完整返回'):x.state620||x.stat||x.part?'分项返回':'无基础样本返回'
 if(x.post)return x.bridge?'已到调用前，未确认返回':'仅登记，未见调用前记录'
 if(x.build)return '已进入组装，提交未记录'
 if(x.readEnd)return '已读，组装未记录'
 return x.read?'已开始读取，结果未记录':'已启动，读取未记录'
}

function batchLineV53(b:any){
 if(!b)return '暂无维护记录'
 const lines=[b.source+' #'+shortV53(b.id)+' · '+stamp451(b.at)]
 if(b.event)lines.push(b.event+(b.retryOf?' · 原批次 #'+shortV53(b.retryOf):''))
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

// User-initiated comparison only. Include no node names, user settings,
// diagnostic error text or per-request data. Do not infer screen adoption.
// The short comparison is copied for support. Only emit known categories,
// never error messages, raw view properties or network details.
export function portraitBrief814(){
 const lines=['Loon Radar '+radarVersion+' Build '+radarBuild+' 竖屏提交对照 · 桌面待核对']
 for(const slot of slotsV53){
   const items=journalV53('竖屏.'+slot).filter(x=>x.v===radarVersion&&Number.isSafeInteger(x.at))
   if(!items.length)continue
   lines.push('竖屏.'+slot+' · 最新启动 '+timeV53(items[0].at))
   const seen=new Set<string>()
   for(const x of items){
     if(!x.card||x.fallback||x.trial||x.failed||!x.bridge||!x.post||x.bridge<x.post||!x.stat||!Number.isSafeInteger(x.chart?.count810))continue
     const c=x.chart
     const style=c.layout811==='轻量数据'?'轻量':c.render814===2&&c.sections814===5?'压平标准':
       c.render814===1&&c.sections814===5?'分区标准':c.render814===0?'原标准':'原生'
     const end=x.end>=x.bridge
     const k=x.stat+'/'+c.count810+'/'+style+'/'+end+'/'+x.build810
     if(seen.has(k))continue
     seen.add(k)
     const kind=x.tap?'交互':x.source==='维护同步'?'维护':x.source==='常规'?'常规':'其他'
     const code=typeof x.code==='string'&&/^\d{4}$/.test(x.code)?' · 码 '+x.code:''
     const build=x.build810&&x.build810!==radarBuild?' · Build '+x.build810:''
     const gap=Number.isSafeInteger(x.held814)&&x.held814>0?' · 保持目标 '+x.held814+' ms':''
     lines.push(timeV53(x.stat)+' · '+c.count810+' · '+style+' · '+kind+code+build+' · '+
       (end?'返回 '+timeV53(x.end):x.terminal810?'调用前登记 '+timeV53(x.bridge):'未确认返回')+gap)
     if(seen.size>=4)break
   }
   if(!seen.size)lines.push('保留记录中未见可对照的统计提交')
 }
 if(lines.length===1)lines.push('未见本版竖屏记录')
 return lines.join('\n')
}

export function optionsV53(){
 const list:string[]=[]
 for(const size of sizes501)for(const slot of slotsV53){
   const k=size+'.'+slot
   if(rowV53(k)||size==='竖屏'&&(rescueState610(slot)||dataMode620(slot)))list.push(k)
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
 const last=versioned(storage)
 const failure=last?.failedAt??last?.when
 if(last?.failed){
   if(recent(failure,15000))return '上次重载异常，'+Math.ceil((failure+15000-Date.now())/1000)+' 秒后可重试'
 }else if(recent(last?.when,300000))return '五分钟内已申请，请先核对桌面'
 const b=previousBase()
 if(!reusable531(b))return '暂无五分钟内的完整共享快照，请先使用原维护方式'
 if(recent(versioned('quick451')?.when,15000)||recent(versioned('manual451.reload534')?.when,12000)||
   recent(versioned(deliveryKey546)?.at,12000)||recent(versioned('manual451.sync535')?.when,12000))
   return '已有刷新正在交接，请稍后核对'
 const when=Date.now(),id=String(when)+'-'+Math.random()
 const value={key,when,id,lastId:rowV53(key)?.id,version:radarVersion,basic:b.when,epoch:epoch525(),started:b.started}
 if(!memo(storage,value)||get(storage)?.id!==id)return '重提登记未成功，未请求重载'
 try{await reload();return '已请求重载，原快照时间不变。请核对桌面画面码'}
 catch{
   if(get(storage)?.id!==id||!memo(storage,{...value,failed:true,failedAt:Date.now()}))return '重载调用异常，请核对桌面'
   return '重载调用异常，请核对桌面，15 秒后可重试'
 }
}

// 登记后还可能重新对齐或取消。只有进入桥接的画面才可人工核对。
function presented720(x:any,key:string){
 return x.key===key&&x.card&&!x.failed&&!x.fallback&&!x.chart?.error&&x.post>=x.at&&
   Number.isSafeInteger(x.bridge)&&x.bridge>=x.post&&x.bridge<=Date.now()
}
export function seenOptionsV53(key:string){
 if(!validKeyV53(key))return []
 const seen=confirmationsV53(key)
 return journalV53(key).filter(x=>x.code&&presented720(x,key)).slice(0,3).map(x=>({id:x.id,code:x.code,time:timeV53(x.post),seen:seen.some(m=>m.id===x.id)}))
}

export function confirmV53(key:string,id:string,code:string){
 if(!validKeyV53(key)||!seenOptionsV53(key).some(x=>x.id===id&&x.code===code))return '记录已变化，请重读'
 const mark=logPrefixV53+'seen.'+key
 const marked=[{id,at:Date.now()},...confirmationsV53(key).filter(m=>m.id!==id)].slice(0,8)
 if(!memo(mark,marked)||get(mark)?.[0]?.id!==id)return '未能保存确认'
 if(key.startsWith('竖屏.'))confirmStandard630(key.slice(3),journalV53(key).find(x=>x.id===id&&x.code===code),marked[0].at,true)
 return '已记录人工确认 '+key+' · '+code
}

function instanceLineV53(x:any,seen:any){
 const t=timeV53,segments=[x.key+' · '+x.source+' · '+stamp451(x.at)+' #'+shortV53(x.id),
   statusV53(x)+(x.batch?' · 维护 #'+shortV53(x.batch):'')+(x.cold?' · 首次启动':'')]
 segments.push('对照 '+(x.trial||'B')+' · '+(x.trial==='A'?'允许原协同':'组件不追加全局重载')+(x.end?' · 接口返回不代表桌面已更新':''))
 if(x.target)segments.push('上轮目标 '+t(x.target))
 if(x.target&&x.at>x.target+60000)segments.push('超过上轮目标 '+Math.floor((x.at-x.target)/60000)+' 分钟启动')
 if(x.tap)segments.push('点击登记 '+t(x.tap)+(x.retry750?' · 上轮仅登记，本次点击补交':''))
 if(x.stale531?.returned)segments.push('点击来自 '+t(x.stale531.older)+' 的界面 · 较新一轮已于 '+t(x.stale531.returned)+' 返回 · 请核对同一实例的画面码')
 if(x.stale531&&x.stale531.to>x.stale531.from)segments.push((x.stale531.board?'排行':['下载轻测','节点延迟','IP 检测'].includes(x.source)?x.source:'顶部')+'按钮来自旧画面 '+t(x.stale531.from)+(x.stale531.partial700?' · 较新分项时间 ':' · 此前更晚的提交登记 ')+t(x.stale531.to))
 if(x.protected531)segments.push('本次优先显示，暂停追加全局重载')
 if(x.read)segments.push('读 '+t(x.read)+(x.readEnd?' → '+t(x.readEnd)+' · '+(x.readEnd-x.read)+' ms':''))
 if(x.readEnd)segments.push((x.origin||'无来源')+' · '+(x.reuse?'复用':'本轮读取')+' · 首读完整快照 '+t(x.readAt))
 if(x.sample||x.stat||x.state620)segments.push('状态 '+t(x.state620??x.sample)+' · '+(x.kind==='all'?'全来源':x.kind==='regular'?'常规来源':'')+'统计 '+t(x.stat)+(x.stat&&(x.state620||x.sample)>x.stat?'（缓存）':'')+(x.split?' · 分来源合并':''))
 if(x.outage812)segments.push('基础读取全缺 · '+(x.history812?'仅显示历史统计 '+t(x.history812)+' · 未用作当前线路或完整回执':'无可用历史统计 · 未复用旧线路'))
 if(x.ip808)segments.push('IP 补采 · '+x.ip808)
 if(x.repeat600)segments.push('同一实例复用同次快照，未再次核对线路')
 if(x.build>x.dataReady600)segments.push('读取后至组装 '+(x.build-x.dataReady600)+' ms'+(x.rankWait600?' · 包含排行等待与本地对齐':' · 本地准备或线路补读'))
 if(x.build)segments.push('开始组装 '+t(x.build)+(x.layout?' · '+x.layout:'')+(x.aligned?' · 已重新对齐':''))
 if(x.board||x.ip||x.platform)segments.push('节点 '+t(x.board)+(x.pending?' 待核对':'')+' · IP '+t(x.ip)+' · 平台最近 '+t(x.platform))
 if(x.chart)segments.push(x.chart.error?'排行组装失败':('排行 '+x.chart.rows+' 行 · '+x.chart.segments+' 段 · 组装 '+x.chart.ms+' ms'))
 if(typeof x.chart?.count810==='number')segments.push('组装请求数 '+x.chart.count810+(x.chart.tile813?
   (x.chart.warm813?' · 复用定幅 PNG':' · 生成定幅 PNG'):x.chart.svg810===undefined?'':x.chart.warm812?' · 复用本地 SVG 文件':x.chart.local810?' · 本地 SVG 文件':x.chart.svg810?' · 离线 SVG 底图':' · 原生直绘'))
 if(x.chart?.atlas813!=null){
   const c=x.chart,wanted=['定幅 PNG','原 SVG','原生路径'][c.atlas813]
   const actual=c.tile813?'定幅 PNG':c.svg810?'SVG':c.path813||!c.pass813&&(c.tileMs813!=null||c.atlas813===2)?'原生路径':'无区域底图或使用原生'
   if(wanted)segments.push('底图选择 '+wanted+' · 实际 '+actual+(c.tileMs813!=null?' · 取图 '+c.tileMs813+' ms':'')+(c.pass813?' · R'+c.pass813:'')+(c.stage813?' · PNG '+c.stage813:''))
 }
 if(x.chart?.clock813!=null){
   const clock=['实时计时','定格对照','区间计时'][x.chart.clock813]
   const leaf=['实时计时','定格对照','区间计时','状态文字'][x.chart.leaf813]
   const buttons=['经典原生','精简原生','全链接','只读'][x.chart.controls813]
   const motion=['系统过渡','关闭内容过渡'][x.chart.motion813]
   if(clock)segments.push('标准页计时选择 '+clock+(leaf?' · 组装 '+leaf:'')+(buttons?' · 交互 '+buttons:'')+(motion?' · '+motion:''))
 }
 if(x.chart?.render814===0||x.chart?.render814===1||x.chart?.render814===2){
   const n=x.chart.sections814
   const name=['原标准','分区标准','压平标准'][x.chart.render814]
   const detail=x.build810?' · Build '+x.build810:''
   segments.push('标准页渲染 · '+name+(x.chart.render814===0?'':n===5?' · 五区':' · 原生回退')+detail)
 }
 if(x.chart?.icons813===0)segments.push('服务图标 · 文件图标')
 if(x.chart?.icons813===1){
   const c=x.chart
   const detail=!c.triedIcons813?'本次无图标':c.skipIcons813?'余量有限，沿用文件':
     '预读 '+(c.loadedIcons813||0)+'/'+c.triedIcons813+(c.loadedIcons813<c.triedIcons813?' · 其余沿用文件':'')
   segments.push('服务图标 · 预读图标 · '+detail)
 }
 if(Array.isArray(x.ext813)&&(x.ext813.length===2||x.ext813.length===4)){
   const m=x.ext813
   const fmt=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=10485760?(v/10).toFixed(1):'—'
   const pair=(i:number)=>fmt(m[i])+(m.length===4?' → '+fmt(m[i+2]):'')
   segments.push('扩展进程 · '+(m.length===4?'登记 → 返回':'提交登记')+' · 占用 '+pair(0)+' MiB · 估计余量 '+pair(1)+' MiB')
 }
 if(x.chart?.layout811)segments.push('本次布局 '+x.chart.layout811+(x.chart.columns811?' · 原生分列':'')+(x.chart.via811?' · '+x.chart.via811:''))
 if(x.chart?.route630)segments.push('标准页 · '+x.chart.route630+(x.chart.pass630?' · 重新对齐 '+x.chart.pass630+' 次':'')+(x.chart.note630?' · '+x.chart.note630:''))
 if(x.chart?.layers620)segments.push(x.chart.layers620==='原生重试'?'合成提交异常 · 原生标准页重试':'标准页静态合成 · '+x.chart.layers620)
 const draw=x.render760
 if(x.key?.startsWith('大.')&&x.card&&!x.failed&&!x.fallback&&!x.trial)
   segments.push('大号提交路径 · '+(draw?.used?'地图合成':draw?.stage==='图层提交拒绝'?'提交拒绝后原生重试':draw?.attempts?'合成后使用原生':draw?.until>x.at?'退避中使用原生':'原生'))
 if(draw&&(draw.stage||draw.large&&draw.attempts)){
   segments.push('图层 '+draw.attempts+' 次'+(draw.large&&draw.used?' · 半幅地图已合成':'')+
     (draw.stage?' · '+draw.stage:'')+(draw.until?' · '+t(draw.until)+' 后可重试':''))
 }
 if(draw?.skipped808)segments.push('图层单独退避 · '+draw.skipped808+' · 保留原生')
 if(draw?.reject806)segments.push('图层异步拒绝 · '+draw.reject806)
 if(draw?.issue809)segments.push('宿主提示分类 · '+draw.issue809)
 if(x.repair710)segments.push(x.repair710)
 if(x.latency||x.speed)segments.push('延迟 '+t(x.latency)+' · '+(x.speedSample710?'下载采样 '+t(x.speedSample710):x.speedFailed710?'下载暂无有效采样':'下载记录 '+t(x.speed))+
   (x.speedFailed710?' · 未完成 '+t(x.speed):''))
 if(x.originalPost)segments.push('原提交登记 '+t(x.originalPost))
 if(x.post)segments.push('组装完成 '+t(x.ready)+(Number.isFinite(x.buildMs)?' · '+x.buildMs+' ms':'')+'\n提交登记 '+t(x.post)+(x.bridge?' · 调用前 '+t(x.bridge):'')+' · 返回 '+t(x.end)+(x.end?' · '+(x.end-(x.bridge||x.post))+' ms':''))
 if(x.ready&&x.bridge>=x.ready)segments.push('组装完成至调用前 '+(x.bridge-x.ready)+' ms')
 if(x.newer535)segments.push('返回时已见更新快照 '+t(x.newer535)+' · 本次提交内容不变，待下次启动核对')
 if(x.failed)segments.push('异常 '+t(x.failed))
 if(Number.isSafeInteger(x.held814)&&x.held814>0)segments.push('保留上轮目标 · 避免后移 '+x.held814+' ms')
 if(x.post)segments.push((x.basic?'提交快照 '+t(x.basic):x.state620||x.stat||x.part?'提交分项 · 状态 '+t(x.state620??x.sample)+' · 统计 '+t(x.stat):'提交快照 —')+' · 下次目标 '+t(x.next)+(x.rankWake812?' · 提前申请排行复查 '+t(x.rankWake812):''))
 if(!x.post&&x.build)segments.push('组装所用快照 '+t(x.basic))
 if(x.expected)segments.push('登记采样或快照 '+t(x.expected)+(x.post&&x.basic?(x.expected===x.basic?' · 一致':x.expected<x.basic?' · 使用后续快照':' · 早于登记'):' · 未提交完整快照'))
 const tapped=versioned('manual451.visible600.'+x.key)?.matched===x.id
 segments.push((x.code?'画面码 '+x.code+' · ':'')+(seen?.id===x.id?'人工确认 '+stamp451(seen.at):tapped?'点击画面已匹配':'桌面未核实'))
 return segments.join('\n')
}

function recoveryLine610(slot:string){
 const pref=layout811(slot),saved=pref.choice
 const r=rescueState610(slot),choice=saved?.enabled?saved:null,entry=dataReceipt620(slot,choice)
 const t=timeV53,k='竖屏.'+slot,lines:string[]=[]
 const history=journalV53(k)
 const last=history.find(x=>x.chart?.layout811&&x.bridge&&!x.failed&&!x.fallback)
 if(last||saved||r){
   lines.push(k+' · 布局选择 '+(choice?'轻量数据':'标准布局')+' · '+pref.via+
     (saved?' · '+(saved.via811==='卡片'?'卡片':saved.via811==='设置'?'设置':'旧记录')+' '+t(saved.at):''))
   if(last)lines.push('最近提交 '+last.chart.layout811+' · '+t(last.bridge)+(last.code?' · 画面码 '+last.code:'')+
     (last.bridge<saved?.at?' · 早于选择':choice&&last.chart.layout811!=='轻量数据'?' · 请核对标准模式、对照 B 与 IP 专页设置':''))
 }
 if(r){
   const why=r.old?' · '+r.source+'回传 '+t(r.old)+' · 此前已提交 '+t(r.latest):' · 手动申请'
   lines.push(k+(rescueState610(slot,true)||!r.first?' · 恢复卡 ':' · 历史恢复卡 ')+r.code+' · '+t(r.at)+why)
   const steps:{at:number,label:string}[]=[]
   const add=(at:number,label:string)=>{if(at)steps.push({at,label})}
   add(r.failed,'提交或重载异常')
   if(!r.seen)lines.push(r.returned?'恢复卡接口返回 '+t(r.returned)+' · 未确认看到':r.posted?'已申请提交，未见返回':'等候竖屏启动')
   add(r.seen,'卡片按钮已点击')
   const v=r.standard620
   if(r.restored&&r.fullFrame!==v?.frame)add(r.restored,(r.reduced?'轻量布局':'原布局')+'接口返回 · '+(r.kind||'完整')+' · 画面码 '+r.fullCode)
   add(r.retry,'再次点击同卡')
   add(r.reissued,'最近重试')
   if(v)add(v.at,'标准页接口返回 · '+v.kind+' · 画面码 '+v.code)
   const attempted=history.find(x=>x.chart?.rescue630===r.id&&x.bridge&&x.code&&!x.failed&&!x.fallback)
   if(attempted&&!attempted.end)add(attempted.bridge,'标准页调用前登记 · 未见返回 · 画面码 '+attempted.code)
   add(r.confirmed,(r.manual630?'标准页人工确认':'原界面点击匹配')+(r.confirmedCode630?' · '+r.confirmedCode630:''))
   for(const step of steps.sort((a,b)=>a.at-b.at))lines.push(t(step.at)+' '+step.label)
   if(!r.confirmed&&r.retry>r.restored)lines.push('再次点击时仍可操作旧卡')
   if(r.reloadFailed)lines.push('重载请求异常')
   if(!r.confirmed&&r.seen&&!choice&&rescueState610(slot,true))lines.push(v?'标准页桌面未核实':'待核对下方标准页提交记录')
 }
 if(choice)lines.push(k+' · 手动轻量数据 · 选择于 '+t(choice.at)+' · '+(entry?
   t(entry.at)+' 接口返回 · '+entry.kind+' · 画面码 '+entry.code+
   '\n状态 '+t(entry.state)+' · 统计 '+t(entry.stat)+(entry.seen?' · 点击匹配 '+t(entry.seen):' · 桌面未核实'):'未见接口返回'))
 return lines.join('\n')
}
function displayEvidence534(k:string,history:any[],seen:any[]){
 const notes:string[]=[]
 if(k.startsWith('竖屏.')||k.startsWith('大.')){
   const latest809=history.find(x=>x.key===k&&x.card&&!x.failed&&!x.fallback&&!x.trial&&x.bridge)
   const trace=latest809?.trace805
   const holds=latest809?.render760?.hold808
   for(const layer of ['地图','排行','AI','流媒体','统计','出口']){
     const h=holds?.[layer]
     if(h?.reason809&&recent(h.at,hour)&&h.at+h.wait>Date.now())
       notes.push(k+' · '+layer+' 上次拒绝 '+timeV53(h.at)+' · '+h.reason809+' · 单层可重试 '+timeV53(h.at+h.wait))
   }
   const cause=trace?.cause,tap=trace?.tap
   if(cause?.until>Date.now()&&recent(cause.at,900000))notes.push(k+' · 合成退避起因 '+timeV53(cause.at)+' · '+cause.stage+' · 尝试 '+cause.attempts+' 次 · 截止 '+timeV53(cause.until))
   if(cause?.reject806&&cause.until>Date.now()&&recent(cause.at,900000))
     notes.push(k+' · 图层异步拒绝 · '+cause.reject806+' · 已保留原生内容'+(cause.issue809?' · '+cause.issue809:''))
   if(tap&&recent(tap.at,hour))notes.push(k+' · 旧页点击处理 '+timeV53(tap.at)+' · '+tap.route+' · 尝试 '+tap.attempts+' 次'+(tap.used?' · 合成 '+tap.used:'')+(tap.reason?' · '+tap.reason:'')+(tap.end?' · 接口返回 '+timeV53(tap.end):' · 未确认返回'))
   const entry=k.startsWith('竖屏.')?recoveryLine610(k.slice(3)):''
   if(entry)notes.push(entry)
 }
 const observation=versioned('manual451.visible600.'+k)
 const held=k.startsWith('竖屏.')&&versioned('manual451.layout630.'+k.slice(3))
 if(recent(held?.at,172800000))notes.push('旧页点击 '+timeV53(held.at)+' · 此前标准帧 '+timeV53(held.frame)+' 已返回 · '+held.prior+' · '+(recent(held.at,1800000)?'合成可用时优先'+(held.mixed?'混合':'分层')+'标准页':'历史记录'))
 if(recent(observation?.at,172800000))notes.push(k+' · '+(['下载轻测','节点延迟','IP 检测'].includes(observation.source)?observation.source:'顶部按钮')+(observation.state730?'回传状态采样 ':'回传快照 ')+timeV53(observation.state730||observation.stamp)+
    ' · 点击 '+timeV53(observation.at)+(observation.matched?' · 已匹配实例记录':' · 画面记录未匹配')+
    (observation.sameClock650?' · 同一采样时间已有后续画面返回，点击仍来自较早画面':observation.nextState740||observation.latest?' · 点击前已有更新的接口返回 '+timeV53(observation.returned)+(observation.partial700?' · 分项时间 ':' · 对应快照 ')+timeV53(observation.nextState740||observation.latest)+'，疑似仍显示旧画面':''))
 // Compare the actual sample clocks. A later write alone does not make a
 // partial frame with cached counters newer than a previously returned view.
 const frames=history.filter(x=>presented720(x,k)&&(x.basic||x.state620||x.stat))
 const cards=frames.filter(x=>x.end>=x.bridge&&x.end<=Date.now())
 const state=(x:any)=>x.state620??x.sample??x.basic??0
 const newer=(a:any,b:any)=>{
   const order=clockOrder730(a,b)
   if(order!==null&&order!==0)return order>0
   if(order===null){
     const sa=state(a),sb=state(b),ta=a.stat||0,tb=b.stat||0
     if(sa<sb||ta<tb||ta&&tb&&a.kind!==b.kind)return false
     if(sa>sb||ta>tb)return true
   }
   return a.board&&b.board&&a.board>b.board&&a.chart?.scope!=null&&a.chart.scope===b.chart?.scope
 }
 const describe=(x:any)=>(x.code||'未标码')+'（'+(x.basic?'快照 '+timeV53(x.basic):
   '分项状态 '+timeV53(state(x))+'，统计 '+timeV53(x.stat))+(x.board?'，排行 '+timeV53(x.board):'')+'）'
 const late=cards.find(x=>cards.some(y=>y.end<x.end&&y.end>=x.at&&newer(y,x)))
 if(late)notes.push(k+' · 并发提交中旧数据较晚返回 '+describe(late)+'，请核对桌面，无法确认换图顺序。')
 const viewed=seen.length&&frames.find(x=>x.id===seen[0].id&&x.bridge<=seen[0].at)
 const next=viewed&&cards.find(x=>x.end<=seen[0].at&&newer(x,viewed))
 if(next)notes.push(k+' · 人工记录为旧画面 '+describe(viewed)+'，确认前已有较新提交 '+describe(next)+'。请核对实际观察时间。')
 return notes
}

export function instanceReportV53(key='',batch=''){
 try{
  const all=journalV53('batch')
  const b=batch?all.find(x=>x.id===batch):all[0]
  if(batch&&!b)return '所选批次已过期或被替换，请重选'
  const order=validKeyV53(key)?[key]:optionsV53()
  const ticket=batch?null:versioned('manual451.reshow531')
  const lines=['Loon Radar '+radarVersion+' · 最近 48 小时有限记录',batchLineV53(b)]
  const nudge=b?.id?versioned('manual451.missed801'):null
  if(nudge&&nudge.id===b.id&&nudge.at>=b.at)
    lines.push('前台补发登记 '+timeV53(nudge.at)+' · 沿用原采样与原交接期限，桌面未核实')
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
    if(!batch&&k.startsWith('大.')&&history.length){
      const newest=history.find(x=>x.card&&x.bridge&&!x.failed&&!x.fallback&&x.end>=x.bridge)
      const repeats=newest?history.filter(x=>x.card&&!x.failed&&!x.fallback&&x.bridge&&x.end>=x.bridge&&x.stat===newest.stat&&
        x.basic===newest.basic&&x.at<=newest.at&&newest.at-x.at<=10000).length:0
      if(newest&&newest.stat&&repeats>1)lines.push(k+' · 10 秒内同一统计返回 '+repeats+' 次 · 统计 '+timeV53(newest.stat)+' · 请核对桌面版本和统计时间')
    }
    const first=matches[matches.length-1]
    const after=b?.registered&&history.filter(x=>x.at>=b.registered&&!x.batch).pop()
    if(b?.registered){
     lines.push(k+' · '+(first?'匹配 '+matches.length+' 次 · 首次等待 '+Math.max(0,first.at-(b.request||b.registered))+' ms · '+statusV53(matches[0]):
       after?'未匹配，另有 '+after.source+' 启动 '+timeV53(after.at):'保留记录中未见匹配启动'))
    }
    if(b?.registered&&b.part){
      const recovery=history.find(x=>x.at>=b.registered&&x.at<b.at+300000&&x.end&&x.bridge&&x.card&&
          !x.failed&&!x.fallback&&x.basic>b.part&&x.stat>b.part&&x.stat<=x.basic)
      if(recovery)lines.push(k+' · 分项后有更新的完整返回 '+timeV53(recovery.basic)+
        (recovery.batch===b.id?' · 匹配交接':' · 独立启动，不计为本批次回执')+' · 桌面待核对')
    }
    const rows=(batch?matches:history).slice(0,key?8:1)
    if(key&&rows.length){
      const returned=rows.filter(x=>x.card&&x.bridge&&x.end>=x.bridge&&!x.failed&&!x.fallback&&!x.trial&&x.stat>0)
      if(returned.length){
        const latest=returned[0]
        const same=returned.filter(x=>x.stat===latest.stat)
        lines.push(k+' · 近期正常返回 '+returned.length+' 次 · 不同统计时刻 '+new Set(returned.map(x=>x.stat)).size+
          ' 个 · 最新返回对应统计 '+timeV53(latest.stat)+' 共 '+same.length+' 次'+
          (latest.code?' · 末次画面码 '+latest.code:'')+' · 以桌面为准')
      }
    }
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
   const target=p&&samePlan803(plan,p.slot)&&plan.version===p.version&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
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

export async function recover518(maintained=false,saved=false){
  if(!saved)beforeOpen546()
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
export function diagnostics(){
 const base=previousBase(),rows=base?.rows||null,issue=get('lastIssue451')
 return [moduleLog(),platformCoverage(base),...latencySync492(rows),...speedSync491(rows),
  ...sizes501.map(k=>{
    const d=versioned('diag452'+k),last=versioned('regular474'+k)
    if(!d)return ''
    const plan=versioned('next454'+k),p=samePlan803(plan,d.slot)?plan:null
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
 const prior=['8.1.1','8.1.0','8.0.15']
 const versions=previous?prior:[radarVersion,...prior.slice(0,2)]
 const fmt=(ms:number)=>(ms/60000).toFixed(1)
 const describe=(ts:number[])=>{
   const points=Array.from(new Set(ts)).sort((a,b)=>b-a)
   const gaps=points.slice(1).map((at,i)=>points[i]-at)
   const sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
   return n?fmt(gaps[0])+' / '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' / '+fmt(sorted[n-1])+'（'+n+'段）':points.length?'仅一次':'无记录'
 }
 return ['近 24 小时 · 最近 / 中位 / 最长（分钟）','常规为未匹配快速请求的启动，可能含切换尺寸。本版按返回的完整快照去重，仅登记调用前状态的帧不计入。距末次快照不计入间隔。'].concat(sizes501.map(k=>{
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
 const all:any[]=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===version&&recent(w.at,86400000))
 const wakes=all.filter(w=>!w.fast)
 const maintenance=all.filter(w=>w.fast&&w.maintenance570)
 const taps=all.filter(w=>w.fast&&!w.maintenance570&&w.interaction570)
 const other=all.filter(w=>w.fast&&!w.maintenance570&&!w.interaction570)
 const group=(name:string,x:any[])=>name+' '+x.length+' 次，返回 '+x.filter(w=>w.returned).length+' 次'
 const breakdown=all.length?'\n'+[group('全部',all),group('常规',wakes),group('维护',maintenance),group('交互',taps),group('其他',other)].join(' · '):''
 const nWake=wakes.length
 const observed=wakes.filter(w=>!w.before812||w.returned)
 const attempts=wakes.filter(w=>w.before812&&!w.returned)
 const clocks=new Set(attempts.map(w=>w.stat812).filter(t=>Number.isSafeInteger(t)&&t>0))
 const counts=' · 仅调用前登记 '+attempts.length+'（不同统计时刻 '+clocks.size+'） · 可观察 '+observed.length+' · 实际返回 '+observed.filter(w=>w.returned).length
 const rate=(flag:string)=>observed.length?Math.round(100*observed.filter(w=>w[flag]&&(flag!=='snapshot'||w.returned)).length/observed.length)+'%':'不适用'
 const dataReturns=wakes.filter(w=>w.returned&&w.snapshot)
 const confirmed=nWake?' · 近期快照返回 '+dataReturns.length+' 次 · 直读 '+(dataReturns.length?Math.round(100*dataReturns.filter(w=>w.direct562).length/dataReturns.length)+'%':'—'):''
 const detail=nWake?' · 常规启动 '+nWake+counts+' · 提交返回 '+rate('returned')+' · 近期快照已返回 '+rate('snapshot')+' · 未确认 '+observed.filter(w=>!w.returned&&!recent(w.at,30000)).length+' · 预算跳过 '+wakes.filter(w=>w.skip).length:''
 const offsets=wakes.filter(w=>Number.isFinite(w.targetAt)&&w.targetAt>0).map(w=>w.at-w.targetAt).sort((a,b)=>a-b),m=offsets.length
 const lag=m?' · 启动偏差中位 '+fmt((offsets[(m-1)>>1]+offsets[m>>1])/2)+' 分，P95 '+fmt(offsets[Math.ceil(m*.95)-1])+' 分，最晚延后 '+fmt(Math.max(0,offsets[m-1]))+' 分（'+m+' 次）':' · 暂无目标偏差'
 const suffix=t?' · Loon 中位 '+((mem[(t-1)>>1]+mem[t>>1])/2000000).toFixed(1)+' MB（'+t+' 次）':''
 const gaps=points.slice(1).map((x,i)=>points[i]-x),sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
 function fmt(x:number){return (x/60000).toFixed(1)}
 return k+' · '+(points.length?'距今 '+fmt(Date.now()-points[0])+' 分 · ':'')+(n?'最近 '+fmt(gaps[0])+' · 中位 '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' · 最长 '+fmt(sorted[n-1])+' 分（'+n+' 段）':points.length?'仅 1 次':attempts.length?'暂无常规快照回执，桌面待核对':all.length?'暂无常规完整快照':'暂无本版启动记录')+suffix+lag+detail+confirmed+(n?' · 平均 '+fmt(gaps.reduce((a,b)=>a+b,0)/n)+' 分 · 间隔 P95 '+fmt(sorted[Math.ceil(n*.95)-1])+' 分 · 超 15/30 分 '+gaps.filter(x=>x>900000).length+'/'+gaps.filter(x=>x>1800000).length+' 次':'')+breakdown
 }).join('\n')
}

function health538(){
 const now=Date.now(),late:string[]=[],old:string[]=[],rows:string[]=[]
 for(const k of sizes501){
  if(!watched527(k))continue
  const last=get('post452'+k),start=get('diag452'+k)
  if(inactive528(k,last,start)){
    if(recent(last?.at,24*hour))rows.push(k+' 旧版 '+last.version+'，请核对绑定')
    continue
  }
  const p=last?.version===radarVersion?last:null,d=start?.version===radarVersion?start:null,t=versioned('next454'+k)
  if(p&&samePlan803(t,p.slot)&&recent(p.at,86400000)&&t?.at>=p.begin&&t.date<=now&&!(d?.begin>=t.date))late.push(k)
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
 const full=previousBase(),b=peer521(full)||full,c=b&&cachedRoutes(b),a=get('manual451.ip538'),j=get('manual451.jobs538')
 if(!c)return '没有当前线路缓存，等待基础和策略核对'
 const now=Date.now(),ip=item(c,'ip'),next=ipPause580(c,ip)?.retryAt||Math.min(ip?.next||Infinity,lightCheckAt(ip)||Infinity)
 const counts=[0,0,0,0],ai:string[]=[],notes=get('skip518.batch')||{}
 sites.forEach(([name],i)=>{
  const e=item(c,'site'+i),r=notes[i]
  const bucket=!primaryReady(c,i)?3:!e||e.next<=now?1:e.ok&&!e.stale?0:2
  counts[bucket]++
  if(i>=6&&bucket!==0)ai.push(name+' '+(bucket===3?'待核对线路':bucket===2?'退避至 '+stamp451(e.next):r?.at>Math.max(e?.when||0,c.tunnel||0)&&recent(r.at,hour)?r.note:'待补测'))
 })
 const success=ip?.ok&&ip.ip?ip.when:0
 const fresh809=(x:any)=>x?.at>=(c.tunnel||0)&&recent(x.at,24*hour)&&!beforeReset(x.at)
 const ledger:string[]=[]
 for(const key of ['media809','ai809']){
   if(!Array.isArray(notes[key]))continue
   for(const x of notes[key].slice(0,2)){
     if(!fresh809(x)||x.version!==radarVersion||!Array.isArray(x.entries))continue
     const items=x.entries.slice(0,4).filter((z:any)=>sites[z?.i]).map((z:any)=>sites[z.i][0]+' '+z.state)
     if(items.length)ledger.push((key==='media809'?'流媒体':'AI')+' '+timeV53(x.at)+' · '+x.origin+' · '+items.join('、'))
   }
 }
 const ips:string[]=[]
 if(a?.tunnel===c.tunnel&&Array.isArray(a.history809))for(const x of a.history809.slice(0,4)){
   if(!fresh809(x)||!Array.isArray(x.items))continue
   ips.push(timeV53(x.at)+' '+(x.light?'轻查':'完整')+' · '+x.state+' · '+(x.items.join('、')||'无来源回执'))
 }
 return ['当前线路 · 有效 '+counts[0]+' · 待补 '+counts[1]+' · 退避 '+counts[2]+' · 待核 '+counts[3],
 ai.join('\n')||'AI 暂无到期项目',
 j&&j.at>=(c.tunnel||0)?'最近自动计划 '+stamp451(j.at)+' · '+j.origin+' · 流媒体 '+j.jobs.filter((i:number)=>i<6).length+' 项 · AI '+j.jobs.filter((i:number)=>i>=6).length+' 项':'暂无自动计划记录',
 ...ledger,
 'IP 最近尝试 '+(a?.at>=(c.tunnel||0)?stamp451(a.at)+' · '+(a.state==='检测中'&&!recent(a.at,30000)?'结束未确认':a.state||'结果未记录'):'暂无'),
 '本线路采样 '+stamp451(success)+' · 上次轻查一致 '+stamp451(ip?.checked||0),
 'IP 复查 '+(next===Infinity?'等待采样':next<=now?'已到期':stamp451(next)),...ips].join('\n')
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
 const t=get('maint5300'),b=previousBase(),scope=flowScope(),board=savedBoard(scope,true)
 const lines=['最近维护 '+(t?stamp451(t.at)+' · '+t.note+' · '+(t.reload||'未申请重载'):'暂无触发'),
   '基础 '+stamp451(b?.when)+' · '+(b?.owner||'暂无')+' · '+ranges[scope]+' '+stamp451(board&&(board.independent570||board.id===b?.stats?.neId)?board.at:0)+(board?.independent570?' · 独立小计':'')]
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

function widgetWrite809(i:number){
  const x=get('autoSites5300.'+i)
  return x?.version===radarVersion&&recent(x.at,24*hour)?x:null
}
export function automaticCount(){
  return sites.filter((_,i)=>widgetWrite809(i)).length+'/12'
 }

export function autoCoverage(){
 const rows=sites.map((_,i)=>widgetWrite809(i))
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
 return [sourceCounts523(),platform538(),'本版流媒体近 24 小时写入 · 组件 '+count(rows.slice(0,6))+'/6 · 维护 '+count(maintained.slice(0,6).filter(x=>x?.version===radarVersion))+'/6','本版 AI 近 24 小时写入 · 组件 '+currentAI(rows)+'/6 · 维护 '+currentAI(maintained)+'/6（可重叠）',...lastAI,detail('maintSites527.','维护'),detail('manualSites527.','手动'),'以上维护和手动汇总含旧版记录。标注本版的计数只含本版实际写入，复用未到期记录不计入。','本版近 24 小时 · 组件自动写入 '+count(rows)+'/12 · 其中有效 '+valid+'/12',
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

export function health551(){
 const full=previousBase(),part=peer521(full),b=part||full
 const t=get('maint5300'),r=get('manual451.work551')
 const plan=t?.token&&t.token===r?.token&&r.epoch===epoch525()&&!beforeReset(t.at)?r:null
 const show=(v:any)=>Number.isFinite(v)&&v>0&&v<=Date.now()?stamp451(v):'暂无'
 const state=part?.times?.st||full?.started
 const stat=part?part.times?.stats:full?.stats?.at510
 const st=b?.st,rows=b?.rows||null
 const routes=st&&rows?cachedRoutes(b):null
 const solo=get('manual451.ipRoutes558')
 const ipRoutes=b&&solo?.when>(routes?.when||0)&&recent(solo.when,2*hour)?cachedRoutes(b,solo):routes
 const ip=ipRoutes&&item(ipRoutes,'ip'),dns=routes&&item(routes,'dns')
 const rank=savedBoard(flowScope(),true)
 const attempt=get('manual451.ip538')
 const trace=attempt&&attempt.at>=(st?.startedAt||0)&&!beforeReset(attempt.at)&&recent(attempt.at,86400000)
 const pause=ipRoutes&&ipPause580(ipRoutes,ip)
 const dueIP=pause?.retryAt||Math.min(lightCheckAt(ip)||Infinity,ip?.next||Infinity)
 const match=rank&&(b?.stats?rank.id===b.stats.neId&&rank.kind525===b.stats.kind525:rank.independent570&&rank.tunnel570===st?.startedAt)
 const coverage=(off:number)=>{
   if(!routes)return '线路待核对'
   const valid=sites.slice(off,off+6).map((_,i)=>item(routes,'site'+(i+off))).filter(x=>x&&!x.stale&&x.next>Date.now())
   return valid.length+'/6 有记录 · 最近 '+show(Math.max(0,...valid.map(x=>x.when)))
 }
 const lines=[
 '最近维护 '+show(t?.at)+' · '+(t?.reload||'无重载记录'),
 plan?'本轮统计'+plan.stats+' · '+(plan.stats==='超时'&&full?.started>plan.sample&&!part?'后续已恢复完整统计 · ':'')+(plan.recovery?'独立恢复 · ':'')+(plan.retry&&!(full?.started>=plan.sample)?'等待统计复查':plan.board&&!plan.boardOK?'排行待复查':'已结束')+
   '\n派发 流媒体 '+plan.media+' · AI '+plan.ai+(plan.idle?' · '+plan.idle:''):'',
 '状态采样 '+show(state),
 '统计采样 '+show(stat)+(stat&&stat<state?' · 缓存':''),
 '完整快照写入 '+show(full?.when)+(part?' · 本轮分项':''),
 '节点排行 '+(match?show(rank.at)+(stat-rank.at>=60000?' · 落后统计 '+Math.floor((stat-rank.at)/60000)+' 分钟':'')+(rank.independent570?' · 独立小计，待复核':rank.partial||rank.retryMissing?' · 待核对':rank.at<stat?' · 早于统计':''):'暂无同口径记录'),
 'IP 最近成功采样 '+show(ip?.ok&&ip.ip?ip.when:0)+(ip?.stale||ip?.when&&Date.now()-ip.when>=hour?' · 历史':''),
 trace?'最近尝试 '+show(attempt.at)+' · '+(attempt.light?'轻查':'完整采样')+' · '+(attempt.state==='检测中'&&!recent(attempt.at,30000)?'未确认完成':attempt.state||'结果未记录'):'',
 '上次轻查一致 '+show(ip?.checked)+' · 下次可查 '+(pause?stamp451(dueIP)+' · 超时退避':!ip?'等候采样':dueIP<=Date.now()?'已到期':Number.isFinite(dueIP)?stamp451(dueIP):'待核对'),
 'DNS 样本 '+show(dns?.when)+(dns?.stale?' · 缓存':dns&&!dns.ok?' · 失败':''),
 '延迟 '+show(measurement(rows).at)+(plan?.benchmark?' · '+plan.benchmark:''),
 '流媒体 '+coverage(0)+'\nAI '+coverage(6)]
 for(const slot of slotsV53){
   const card=rescueState610(slot)
   // Keep expired rescue details in the per-instance history only.
   if(card?.first&&!rescueState610(slot,true)&&!dataMode620(slot))continue
   const line=recoveryLine610(slot);if(line)lines.push(line)
 }
 for(const k of sizes501){
   const last=get('post452'+k),v=last?.version===radarVersion?last:null,d=versioned('diag452'+k)
   if(!v&&last?.version&&recent(last.at,24*hour))
     lines.push(k+' · 上次提交 v'+last.version+' '+show(last.at)+' · 未见本版提交'+(watched527(k)?'，请核对绑定':'，已暂停自动恢复'))
   if(!v&&!d)continue
   const key=k+'.'+(v?.slot||d?.slot||'默认'),x=rowV53(key)
   const exact=x?.key===key&&x.id===v?.tag&&x.card&&!x.failed&&!x.fallback
   const prepared=exact&&x.prepared&&!x.bridge&&!v.returnedAt
   lines.push(k+' · '+(d?.begin>(v?.begin||0)?'已启动，暂无本轮提交':!v?.card?'未提交完整界面':v.returnedAt?'接口返回 '+show(v.returnedAt):prepared?'仅登记，未见调用前记录':'未取得返回')+
    (v?.card&&!(d?.begin>v.begin)?v.basic?' · 完整快照 '+timeV53(v.basic):' · 分项状态 '+timeV53(v.state551)+' · 统计 '+timeV53(v.stat551):'')+
    (v?.boardAt?' · 排行 '+timeV53(v.boardAt):''))
   const plan=versioned('next454'+k)
   if(!prepared&&v?.card&&!(d?.begin>v.begin)&&plan?.at>=v.begin&&plan.date>0&&
      (plan.slot||'默认')===(v.slot||'默认')){
     const overdue=Date.now()-plan.date
     // A sibling scan can start before this card's write and finish later.
     // Compare like sample clocks only for the exact submitted generation.
     const counter=exact&&x.bridge&&x.basic===v.basic&&x.kind===full?.stats?.kind525&&
       x.stat>0&&x.stat===x.sample&&x.stat<=v.basic?x.stat:v.basic
     const pending=!!(full?.when>Number(v.basic||0)&&full.started>Math.max(v.state551||0,v.stat551||0,counter||0)&&
       !part&&!beforeReset(full.started)&&!hidden521(full.started))
     lines.push(k+'.'+(v.slot||'默认')+' · 目标 '+timeV53(plan.date)+(plan.why?' · '+plan.why:'')+
       (overdue>=60000?' · 已过 '+Math.floor(overdue/60000)+' 分钟未见后续启动':'')+
       (pending?' · 新统计待提交 '+timeV53(full.stats?.at510):''))
   }
   if(x){
     const seen=x?.code&&confirmationsV53(key).some(q=>q.id===x.id)
     const tap=versioned('manual451.visible600.'+key)
     if(x?.card&&x.bridge&&!x.failed&&!x.fallback)lines.push(key+(x.chart?.route630?' · 标准页 · '+x.chart.route630:'')+(x.code?' · 画面码 '+x.code:'')+
       (seen?' · 人工确认':tap?.matched===x.id?' · 点击画面已匹配':' · 桌面未核实')+
       (!x.end?' · 未见接口返回':''))
     if(tap?.sameClock650&&recent(tap.at,1800000))lines.push(key+' · '+timeV53(tap.at)+' 点击了同一采样时间的较早画面')
     else if((tap?.nextState740||tap?.latest)&&recent(tap.at,1800000))lines.push(key+' · '+timeV53(tap.at)+(tap.state730?' 点击时状态采样 ':' 点击时仍为 ')+timeV53(tap.state730||tap.stamp)+' · 点击前已返回 '+timeV53(tap.returned)+(tap.partial700?' · 分项时间 ':' · 快照 ')+timeV53(tap.nextState740||tap.latest))
   }
 }
 return lines.filter(Boolean).join('\n')
}
