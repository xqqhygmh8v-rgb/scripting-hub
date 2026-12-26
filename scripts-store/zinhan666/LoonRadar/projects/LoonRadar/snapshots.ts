// 基础快照、分项恢复和手动刷新
import { policies, read } from './client'
import type { Run } from './lifecycle'
import { label525, slow560, stats525 } from './statistics'
import { radarVersion, beforeReset, claim526, counter520, epoch525, fault520, get, hidden521, hour, memo, recent, release526, scopeKey, stamp451, within } from './storage'
import { flowScope, nodeBoard, previousBase } from './traffic'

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
export function peer521(b:any){
  const p=get('partial520')
  if(!p?.times||p.version!==radarVersion||!recent(p.at,1800000)||p.at<=(b?.started??b?.when??0)||beforeReset(p.at))return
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
    if(!x?.value||x.at!==p.times[k]||beforeReset(x.at)||!recent(x.at,1800000))return
    if(k!=='st'&&(!data.st?.startedAt||x.tunnel!==data.st.startedAt||x.scope!==scopeKey(data.st)))return
    data[k]=x.value
  }
  if(!data.st||!data.rows||p.times.st!==p.at||p.times.rows!==p.at)return
  if(data.stats&&hidden521(p.times.stats))return
  return {...data,started:p.at,partAt:times.stats||(p.owner==='维护'?0:p.at),times,when:0,complete:false,changed502:true,issue:p.tip}
}

export function local481(){
  return previousBase()
}

export function boot481(run:Run){
  memo('boot500'+run.size,{when:Date.now(),version:run.version})
}

export async function basic(end:number,owner='手动'){
  const started=Date.now(),manual=owner==='手动'
  const prior=previousBase(),got:any={},errors:any={}
  const collect=async(k:string,job:Promise<any>)=>{
    try{const data=await job;if(Date.now()<end)got[k]=data}
    catch(e){errors[k]=fault520(e)}
  }
  const epoch=epoch525()
  const fetchStats=()=>stats525(started,end,owner==='维护')
  const tasks=[collect('st',read('loon_status',{},undefined,end)),collect('rows',policies(end)),
    collect('stats',fetchStats()),collect('mm',read('loon_memory',{},undefined,end))]
  if(manual||get('part520.stats')?.disabled||get('access521')?.disabled||!recent(get('access521')?.at,600000))tasks.push(collect('access',read('loon_request_status',{},undefined,end)))
  await within(Promise.all(tasks),end)
  if(Object.values(errors).includes('先运行设置'))throw Error('先运行设置')
  if(errors.st==='检查授权'){
    if(!(get('access521')?.at>started)&&!(get('part520.stats')?.at>started)&&!beforeReset(started)){
      memo('access521',{at:started,disabled:true,cutoff:started})
      memo('part520.stats',{at:started,disabled:true})
    }
    throw Error('检查授权')
  }
  if(!manual&&!got.stats&&!got.access&&!errors.access&&end-Date.now()>350)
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
  const stats=!blocked&&count!=null&&downloadBytes!=null&&uploadBytes!=null?{kind525:a.kind525,epoch525:epoch,split553:!!a.split553,undated525:a.undated525,neId,nodes:a.nodes,at510:started,count,downloadBytes,uploadBytes,statuses:active==null||active>count?undefined:{active}}:null
  const usedBytes=counter520(m?.usedBytes,m?.memoryUsedBytes)
  const mm=usedBytes!=null?{usedBytes,availableBytes:counter520(m?.availableBytes)}:null
  if(blocked)errors.stats=access?.retentionEnabled===false?'请求留存关闭':access?.accessAllowed===false?'诊断访问关闭':errors.stats||errors.access||'访问状态待确认'
  const complete=!!(st&&rows&&stats&&mm)
  const newer=previousBase()
  if(newer&&newer.started>started&&newer.started<=Date.now()){
    if(manual&&!(get('env520')?.at>started))memo('env520',{at:started,version:radarVersion,lines:['其他尺寸已写入更新快照，请重试环境检查。']})
    return {...newer,complete:true,reused:true,fresh:true,issue:''}
  }
  if(beforeReset(started)||last?.at>started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'隧道已切换'}
  if(gate?.at>started||gate?.cutoff>=started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'权限状态已变化'}
  // An abort can race the outer timer. The fetch may even resolve normally
  // after collect() stopped accepting values. In that case no catch block ran.
  if(!blocked&&!restart&&st&&rows&&mm&&!got.stats&&!errors.stats&&Date.now()>=end&&
     (owner==='维护'||end-started<=3000)&&end>started)slow560(started,epoch)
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
      (k!=='stats'||!blocked&&(neId==null||neId===cache.value?.neId)&&access?.retentionEnabled!==false&&access?.accessAllowed!==false)){
      parts[k]=cache.value;times[k]=cache.at
    }
    const valid=({st,rows,stats,mm} as any)[k]
    if(!valid)errors[k]??=got[k]!==undefined?'字段缺失':'读取超时'
    lines.push(names[k]+' · '+(valid?'正常':errors[k])+(times[k]?' · '+(valid?'':'缓存 ')+stamp451(times[k]):''))
  }
  const when=complete?Date.now():0
  const saved=complete&&!(get('basic451')?.started>started)&&memo('basic451',{started,owner,st,rows,stats,mm,when})
  const writeTimeV53=saved?Date.now():0
  const reason=blocked?errors.stats:''
  const flag=(v:any)=>typeof v==='boolean'?(v?'已开':'已关'):errors.access||'未知'
  const tip=reason?reason+'，请核对 Loon 请求记录与诊断权限。':!stats?'请求统计未就绪，请检查 Loon 版本、记录设置并重试。':''
  if(manual)lines.push('请求来源 · '+label525(stats)+(stats?.split553?' · 分来源合并':''),'节点流量 · '+(stats?.nodes&&neId!=null?'支持':'缺少节点统计'),'活跃请求 · '+(stats?.statuses?'支持':'未提供'))
  if(manual||!complete){
    if(manual)lines.unshift('本机 MCP · '+(st?'已连接':errors.st),'请求留存 · '+flag(access?.retentionEnabled),'诊断访问 · '+flag(access?.accessAllowed))
    if(manual&&!complete&&!(get('partial520')?.at>started))
      memo('partial520',{version:radarVersion,at:started,lines:lines.filter(l=>Object.values(names).some(n=>l.startsWith(n+' · '))),tip,times})
    const key=manual?'env520':'partial520'
    if(!(get(key)?.at>started))memo(key,{version:radarVersion,at:started,owner,lines,tip,times})
  }
  const issue=!writeOK||complete&&!saved?'快照写入失败':complete?'':reason||Object.keys(names).filter(k=>errors[k]).map(k=>names[k]+errors[k]).join('、')
  return {...parts,started,owner,when,writtenV53:writeTimeV53,partAt:times.stats||times.st||times.mm||times.rows||0,times,complete,reused:false,fresh:!!(st&&rows),issue}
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

export async function sharedBase562(owner:string,end:number,known:number,note?:(stage:string)=>void){
 const key=sharedBaseKey562,epoch=epoch525(),start=Date.now()
 const readOwn=async()=>{
   const tag=claim526(key,end)
   if(!tag)return
   try{return await basic(end,owner)}finally{release526(key,tag)}
 }
 const first=await readOwn()
 if(first)return first
 const peer=get(key),g=globalThis as any
 const join=()=>{
   const b=previousBase()
   if(b?.when>known&&b.started>=(peer?.at??start)&&b.started<=b.when&&b.st?.startedAt&&
      b.st.startedAt<=b.started&&b.mm&&b.stats?.at510===b.started&&b.stats.epoch525===epoch&&
      recent(b.started,4000)&&!(get('partial520')?.at>b.started)){
     note?.('同轮共享读取')
     return {...b,complete:true,fresh:true,reused:true,issue:''}
   }
   if(!note)return
   const p=peer521(null)
   if(p?.started>=(peer?.at??start)&&p.times.st===p.started&&p.times.mm===p.started&&
      recent(p.started,4000)&&!hidden521(p.started)){
     note?.('同轮分项读取')
     return {...p,partAt:p.times.stats||0,fresh:false,reused:true,issue:p.issue||'同轮统计待重试'}
   }
 }
 if(!peer?.tag||!recent(peer.at,3750)||!(peer.until>start&&peer.until<=peer.at+3800)){
   return join()||basic(end,owner)
 }
 // A maintenance invocation can use a peer's complete result. Keep enough
 // time for its own recovery if the widget only managed a partial read.
 const stop=Math.min(peer.until,end-(note?75:1050))
 for(const delay of [85,155,210,250,300,300,200,180,170,170,140,120,100,100,100,100]){
   const wait=Math.min(delay,stop-Date.now())
   if(wait<=0)break
   if(typeof g.setTimeout==='function')await new Promise<void>(r=>g.setTimeout(r,wait))
   else {
     const sig=g.AbortSignal?.timeout?.(wait)
     if(!sig?.addEventListener)break
     await new Promise<void>(r=>sig.addEventListener('abort',()=>r(),{once:true}))
   }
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
