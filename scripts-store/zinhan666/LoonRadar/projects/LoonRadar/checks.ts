import { targets, indices, probe, success, redirect, extended, extraIndices, stableURLs, stability } from './probes'
import { lightLatency, speedStamp491, policies, read, vault, resolve, measurement, speedReading } from './client'
import { estimate, ipSample, networkType, simulated, sources } from './exit'

// Public landing pages from the Egern radar by lylywayr / ErrBin.
export const sites = [
  ['Netflix','www.netflix.com','363590051'],['Disney+','www.disneyplus.com','1446075923'],
  ['Spotify','open.spotify.com','324684580'],['TikTok','www.tiktok.com','835599320'],
  ['YouTube','www.youtube.com','544007664'],['Prime','www.primevideo.com','545519333'],
  ['ChatGPT','chatgpt.com','6448311069'],['Claude','claude.ai','6473753684'],
  ['Gemini','gemini.google.com','6477489729'],['DeepSeek','chat.deepseek.com','6737597349'],
  ['Grok','grok.com','6670324846'],['Perplexity','www.perplexity.ai','1668000334']
]
async function dns(type:string,end?:number) {
  try {
    const d = await read('loon_dns_query',{host:'example.net',type},undefined,end)
    return {ok:!!d.answers?.length, empty:Array.isArray(d.answers)&&!d.answers.length, kind:d.fromCache ? '缓存' :
      /^https:\/\//i.test(d.server) ? 'DoH' : /^quic:/i.test(d.server) ? 'DoQ' : /^h3:/i.test(d.server) ? 'DoH3' : 'DNS'}
  } catch(e:any) {
    const timeout=/timeout|timed out|超时/i.test(String(e?.name)+' '+String(e?.message||e))||!!end&&Date.now()>=end
    return {ok:false,kind:'未知',timeout}
  }
}
// Bump only the changed platform when its evidence rules change.
const ruleVersions=[2,2,2,2,3,2,1,1,1,1,1,1]
const hour=3600000, prefix='loon.radar.share.470.'
const providers=sources.map(s=>'https://'+s[1]+s[2])
const urls=[...targets,...providers]
const ipIndex=(host:string)=>urls.indexOf(providers.find(u=>u.split('/')[2]===host)||'')
const storage504=(key:string)=>prefix+(/^(?:access521|part520|env520|partial520|quick451|post452|diag452|next454|regularLog474|regular474|log474|manual451|wake500|boot500|lastIssue451|nodeBoard510|upgrade5253|sync5253|peer5253|budget5253|basic451|reset523)/.test(key)?'instance504.':'')+key
// Settings and samples have separate keys. An old widget cannot rewrite a new sample.
const scoped525=(k:string)=>/^(basic451|part520\.stats|partial520|env520|nodeBoard510v)/.test(k)
const raw525=(key:string)=>{try{return JSON.parse(vault.get(storage504(key))||'null')}catch{return null}}
const choice525=()=>raw525('requestChoice525')
export const full525=()=>choice525()?.full!==false
const epoch525=()=>choice525()?.epoch||'initial'
const get=(key:string)=>{
 if(!scoped525(key))return raw525(key)
 const x=raw525('requests525.'+key)
 return x?.epoch===epoch525()?x.value:null
}
const put=(key:string,v:any)=>{
 const scoped=scoped525(key)
 vault.set(storage504(scoped?'requests525.'+key:key),JSON.stringify(scoped?{epoch:epoch525(),value:v}:v))
}
export function choose525(full:boolean){
 if(full===full525())return true
 const epoch=Date.now()+'-'+Math.random()
 return memo('requestChoice525',{full,epoch})&&epoch525()===epoch
}
const all525=['normal','script','doh']
const filter525=(kind:string)=>kind==='legacy'?{}:{source:kind==='regular'?all525.slice(0,2):all525}
export function label525(stats:any){
 return stats?.kind525==='legacy'?'兼容常规 · 来源参数不可用':stats?.kind525==='regular'?'常规 · 不含 DoH':stats?.kind525==='all'?'全部 · 含 DoH':'等待采集'
}
// If a long-lived tunnel times out, partition by disjoint sources at the
// exact same cutoff. Never add cached bytes or accept an incomplete pair.
async function splitStats553(until:string,end:number,epoch:string){
 const readPart=(source:string[])=>read('loon_request_stats',{source,until},undefined,end)
 const [a,b]=await Promise.all([readPart(all525.slice(0,2)),readPart(['doh'])])
 const id=counter520(a?.neId)
 const fail=()=>{throw Error('读取超时')}
 if(Date.now()>=end||epoch!==epoch525()||id==null||counter520(b?.neId)!==id||!a.nodes||!b.nodes||b.script>0)return fail()
 const add=(x:any,y:any)=>{
   if(!Number.isSafeInteger(x)||x<0||!Number.isSafeInteger(y)||y<0||!Number.isSafeInteger(x+y))return fail()
   return x+y
 }
 const active=(p:any)=>p.statuses?.active??p.activeCount??(p.statuses?0:undefined)
 const count=add(a.count,b.count),downloadBytes=add(a.downloadBytes,b.downloadBytes),uploadBytes=add(a.uploadBytes,b.uploadBytes)
 const n=add(active(a),active(b))
 if(n>count||count>0&&a.count===b.count&&a.downloadBytes===b.downloadBytes&&a.uploadBytes===b.uploadBytes)return fail()
 const nodes:Record<string,number>=Object.create(null)
 for(const part of [a,b]){
   if(active(part)>part.count||typeof part.nodes!=='object'||Array.isArray(part.nodes))return fail()
   let total=0
   for(const k of Object.keys(part.nodes)){
     nodes[k]=add(nodes[k]??0,part.nodes[k])
     total+=part.nodes[k]
   }
   if(total>part.count)return fail()
 }
 return {neId:id,count,downloadBytes,uploadBytes,nodes,statuses:{active:n},epoch525:epoch,kind525:'all',split553:true}
}
export async function stats525(started:number,end:number,maintenance=false){
 const epoch=epoch525(),kind=full525()?'all':'regular'
 const cutoff={until:new Date(started).toISOString()}
 const request=async(k:string,dated=true)=>{
   const r=await read('loon_request_stats',{...(dated?cutoff:{}),...filter525(k)},undefined,end)
   if(epoch!==epoch525())throw Error('统计来源已切换')
   if(r?.error==='request_query_timeout')throw Error('读取超时')
   return r&&{...r,kind525:k,epoch525:epoch,undated525:!dated}
 }
 const split=()=>splitStats553(cutoff.until,end,epoch)
 // Only maintenance can split. Manual refresh retains its single full retry.
 const hint=get('manual451.slow553')
 if(maintenance&&kind==='all'&&end-started>=3400&&hint?.epoch===epoch&&recent(hint.at,1200000)&&!beforeReset(hint.at)){
   try{return await split()}catch(e){
     if(epoch!==epoch525()||end-Date.now()<900||!['读取超时','读取异常','参数不兼容'].includes(fault520(e)))throw e
     return request(kind)
   }
 }
 try{return await request(kind)}catch(e){
   const problem=fault520(e)
   if(maintenance&&kind==='all'&&problem==='读取超时'&&epoch===epoch525()){
     memo('manual451.slow553',{at:started,epoch})
     if(end-Date.now()>=850)return split()
     throw e
   }
   if(end-Date.now()<350)throw e
   if(problem==='参数不兼容'){
     try{return await request('legacy')}catch(err){
       if(fault520(err)!=='参数不兼容'||end-Date.now()<350)throw err
       return request('legacy',false)
     }
   }
   if(!['读取超时','读取异常'].includes(problem)||end-Date.now()<650||epoch!==epoch525())throw e
   return request(kind)
 }
}
export async function audit525(){
 const at=Date.now(),end=at+6800,epoch=epoch525(),until=new Date(at).toISOString()
 const active=(r:any)=>counter520(r.statuses?.active,r.activeCount)??(r.statuses&&r.statuses.active==null?0:undefined)
 const line=(label:string,r:any,total:number)=>label+'  '+r.count+' 条'+(total?' · '+trafficPercent(Number(r.count),total):'')+' · 活跃 '+(active(r)??'—')+'\n↓ '+flowBytes(counter520(r.downloadBytes,r.downloadedBytes)??NaN)+'   ↑ '+flowBytes(counter520(r.uploadBytes,r.uploadedBytes)??NaN)
 const query=(source:string[])=>read('loon_request_stats',{source,until},undefined,end)
 try{
   const access=await read('loon_request_status',{},undefined,end)
   if(!access?.retentionEnabled||!access?.accessAllowed)return '请检查请求留存和诊断权限'
   const sums=await Promise.all([all525,all525.slice(0,2),...all525.map(s=>[s])].map(query))
   const [all,regular,...parts]=sums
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
const ttl=(id:string,state='')=>id==='dns'?hour/2:id==='ip'?hour:
  ['可达','受限','不可用','拒绝','部分','跳转','未知'].includes(state)?3*hour:6*hour
// Local comparison only. Never send or display this value.
function marker(address:string){
  if(!address)return ''
  let seed=get('seed455')
  if(typeof seed!=='string'){
    seed=String(Math.random())+String(Date.now())
    if(!memo('seed455',seed))return ''
  }
  let a=2166136261,b=5381
  for(const ch of seed+'|'+address){
    a=Math.imul(a^ch.charCodeAt(0),16777619)
    b=Math.imul(b,33)^ch.charCodeAt(0)
  }
  return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)
}
type Context={frameSites548?:any[],tunnel?:number,roots?:Record<string,string>,selection?:string,saveRoutes?:()=>void,scope:string,paths:string[],extra:Record<string,string>,match:(u:string[])=>Promise<string[]>}
type Hop={k:number,url:string}
const hops=(v:any):Hop[]=>Array.isArray(v?.hops)?v.hops.filter((x:Hop)=>Number.isInteger(x.k)&&x.k>=0&&x.k<targets.length&&typeof x.url==='string'&&x.url&&redirect(x.k,x.url)===x.url):[]
async function context(st:any,rows:any[],ipOnly=false):Promise<Context>{
  const scope=JSON.stringify([st.activeProfile,st.flowMode])
  const global=st.globalPolicy?.name??st.globalPolicy??st.policy
  const target=typeof global==='string'?resolve(rows,global):null
  const globalNode=target?.node||(target?.label==='直连'?'DIRECT':target?.label==='拒绝'?'REJECT':
    typeof global==='string'?global:'')
  const roots:Record<string,string>={}
  const match=async (list:string[])=>st.flowMode==='rule'?simulated(list,rows,st.flowMode,roots):
    list.map(()=>st.flowMode==='direct'?'DIRECT':st.flowMode==='global'?globalNode:'')
  const extras=ipOnly?[]:sites.flatMap((_,i)=>{
    const saved=get('detail'+i)
    const valid=saved?.when>Date.now()-6*hour&&saved.when<=Date.now()
    return [...hops(get('site'+i)).map(h=>h.url),...(valid?extraURLs(i,saved):[])]
  })
  const [primary,other]=await Promise.all([match(ipOnly?providers:urls),match(extras)])
  const paths=urls.map((_,i)=>primary[ipOnly?i-targets.length:i]||'')
  const extra:Record<string,string>={}
  extras.forEach((u,i)=>extra[u]=other[i]||'')
  const c:Context={tunnel:st.startedAt,scope,paths,extra,match,roots,selection:selection(rows)}
  if(!ipOnly)c.saveRoutes=()=>remember(c,rows,st)
  return c
}
async function live(ipOnly=false,end=Infinity){
  const [st,rows]=await Promise.all([read('loon_status'),policies()])
  const c=await context(st,rows,ipOnly)
  if(!ipOnly&&Date.now()<end)c.saveRoutes?.()
  return c
}
function route(c:Context,id:string,data:any={}){
  if(id==='dns')return c.scope
  if(id==='ip')return JSON.stringify(['430',c.scope,data.host?[data.host,...(data.used||[]),...(data.compared||[])].map(h=>[h,c.paths[ipIndex(h)]]):c.paths.slice(targets.length)])
  const i=Number(id.slice(4))
  return JSON.stringify([c.scope,ruleVersions[i],...indices(i).map(k=>[targets[k],c.paths[k]]),...hops(data).map(h=>[h.url,c.extra[h.url]])])
}
function primaryReady(c:Context,i:number){return indices(i).every(k=>!!c.paths[k])}
// One synchronous view of the sites per render pass. Never save it with routes.
function readSites548(c:Context):Context{
  return {...c,frameSites548:sites.map((_,i)=>get('site'+i))}
}
function ready(c:Context,i:number,sample:any=get('site'+i)){
  return primaryReady(c,i)&&hops(sample).every(h=>!!c.extra[h.url])
}
function tunnelChanged(c:Context,st:any){
  return Number.isFinite(c.tunnel)&&Number.isFinite(st?.startedAt)&&c.tunnel!==st.startedAt
}
function noteReconnect(c:Context,at:number){
  if(Number.isFinite(at)&&at>Number(c.tunnel)&&at<=Date.now()&&at>Number(get('reset523')||0))memo('reset523',at)
}
function priorTunnel(c:{tunnel?:number},at:number){
  return Number.isFinite(c.tunnel)&&Number(c.tunnel)<=Date.now()?at<Number(c.tunnel):beforeReset(at)
}
function item(c:Context,id:string){
  const i=id.startsWith('site')?Number(id.slice(4)):-1
  const v=i>=0&&c.frameSites548?c.frameSites548[i]:get(id)
  if(i>=0&&!ready(c,i,v))return null
  if(id==='ip'&&v?.host&&!c.paths[ipIndex(v.host)])return null
  if(!v||!Number.isFinite(v.when)||!Number.isFinite(v.next)||v.next<=v.when||v.path!==route(c,id,v)||v.when>Date.now())return null
  if(priorTunnel(c,v.when)&&!(v.state==='限流'&&v.next>Date.now()))return null
  if(v.ok&&!v.stale&&v.next>v.when+ttl(id,v.state))return {...v,next:v.when+ttl(id,v.state)}
  return v
}
function due(c:Context,id:string){
  const v=item(c,id)
  return !v||Date.now()>=v.next
}
function commit(c:Context,id:string,data:any,failed:boolean){
  const now=Date.now(),old=item(c,id)
  const attempts=failed?(old?.attempts||0)+1:0
  const cap=id==='ip'||id==='dns'||['超时','连接失败'].includes(data.state)?hour/2:data.state==='异常'?hour:data.state==='验证'?2*hour:6*hour
  const transient=id.startsWith('site')&&['超时','连接失败'].includes(data.state)
  const retry=now+Math.max(Math.min((transient?300000:data.retry||hour/4)*2**Math.min(attempts-1,4),cap),data.wait||0)
  if(failed&&!data.changed&&old?.ok&&now-old.when<ttl(id)*2&&!['验证','限流'].includes(data.state)&&!id.startsWith('site')){
    put(id,{...old,attempts,stale:true,next:retry})
    return
  }
  put(id,{...data,...(id.startsWith('site')?{lastOK:failed?(old?.lastOK||(old?.ok?old.when:0)):now}:{}),path:route(c,id,data),when:now,next:failed?retry:now+ttl(id,data.state),ok:!failed,attempts})
}
function location(c:Context,e:any,i:number,ip:any){
  const node=c.paths[i]
  if(node.startsWith('REJECT'))return {area:'—',via:'拒绝策略'}
  if(e.origin==='地区冲突'||indices(i).some(k=>c.paths[k]!==node)||hops(e).some(h=>c.extra[h.url]!==node))
    return {area:'—',via:'地区或线路不一致'}
  const measured=get('egress'+i)
  const recentSample=measured&&!priorTunnel(c,measured.when)&&recent(measured.when,hour)&&measured.path===route(c,'site'+i,e)
  if(recentSample&&measured.conflict&&!e.old)return {area:'—',via:'双源线路地区冲突'}
  if(recentSample&&measured.cc&&e.cc&&!market(e.origin)&&e.cc!==measured.cc&&!e.old)
    return {area:e.cc,via:e.origin+' · 双源线路样本 '+measured.cc+' 与平台不同'}
  if(!e.old&&recentSample&&measured?.cc&&measured.when<=Date.now()&&Date.now()-measured.when<hour&&measured.path===route(c,'site'+i,e))
    return {area:'≈'+measured.cc,via:'双源线路样本 '+measured.cc+' · '+new Date(measured.when).toLocaleTimeString('zh-CN')+(e.cc?' · '+e.origin+' '+e.cc:'')}
  if(e.cc&&!market(e.origin))return {area:e.cc,via:e.origin}
  const note=e.cc?' · '+e.origin+' '+e.cc:''
  const same=ip?.ip&&!ip.old&&node===c.paths[ipIndex(ip.host)]
  if(same)return {area:'≈'+ip.ip.code,via:'同一最终节点的 IP 样本'+note}
  const area=estimate(node,'')
  return {area,via:(area==='直连'?'直连线路':area==='—'?'无出口证据':'节点名称推断')+note}
}
function report(c:Context){
  const visible=(id:string)=>{
    const v=item(c,id)
    if(!v||Date.now()-v.when>=ttl(id)*2)return null
    return {...v,old:v.stale||Date.now()-v.when>=ttl(id,v.state)||Date.now()>=v.next}
  }
  const ip=visible('ip'),d=visible('dns')
  const entries=sites.map((_,i)=>{
    const e=visible('site'+i)
    if(!e)return null
    const v={...e,...location(c,e,i,ip)}
    const detail=get('detail'+i)
    if(detail&&detail.base===e.when&&detail.when<=Date.now()&&detail.when>Date.now()-6*hour){
      const links=extraURLs(i,detail)
      if(links.length&&links.every(u=>!!c.extra[u]&&c.extra[u]===c.paths[i])){
        v.reason+=' · '+detail.reason
        if(detail.origin==='地区冲突'){v.area='—';v.via='地区或线路不一致'}
        if(!e.old&&v.via!=='地区或线路不一致'&&v.via!=='双源线路地区冲突'&&detail.cc){
          if(e.cc&&!market(e.origin)&&!market(detail.origin)&&detail.cc!==e.cc){v.area='—';v.via='地区或线路不一致'}
          else if(!e.cc&&detail.state==='可达'&&!market(detail.origin)&&!v.via.startsWith('双源')){v.cc=detail.cc;v.area=detail.cc;v.via=detail.origin}
        }
      }
    }
    return v
  })
  const skips=get('skip518.batch')||{}
  const pendingLabel=(i:number)=>{const x=skips[i];return x&&recent(x.at,1200000)&&!priorTunnel(c,x.at)&&x.at>(get('site'+i)?.when||0)?(/预算|窗口/.test(x.note)?'限时延后':/未获得/.test(x.note)?'待重试':/批次/.test(x.note)?'排队中':'待复核'):get('site'+i)?'待补测':'待测'}
  const why=entries.map((e,i)=>e?'':!primaryReady(c,i)?'待核对':!ready(c,i,c.frameSites548?c.frameSites548[i]:get('site'+i))?'待复核':pendingLabel(i))
  return {entries,why,routeUnverified:false,ipRechecked:ip?.checked>ip?.when?ip.checked:undefined,ipChecked:ip?.checked||ip?.when,dnsWhen:d?.when,ip:ip?.ip,verification:ip?.verification,source:ip?.source,ipWhen:ip?.when,cached:ip?.old,ipError:ip?.ipError,
    a:d?.a,aaaa:d?.aaaa,dnsOld:d?.old,results:entries.map(e=>e?.state),regions:entries.map(e=>e?.area),old:entries.map(e=>e?.old)}
}
export async function serviceDetails(){
  const c=await live(),data=report(c),entries=data.entries,notes=get('skip518.batch')
  const stamp=(ms:number)=>new Date(ms).toLocaleString('zh-CN')
  return sites.map(([name],i)=>{
    const e=entries[i],v=get('site'+i),matched=item(c,'site'+i),last=matched?.lastOK||(matched?.ok?matched.when:0)
    const why=!primaryReady(c,i)?'策略未确认':!ready(c,i)?'跳转需复核':!v?'首次待测':!item(c,'site'+i)?'线路或规则变化，待补测':due(c,'site'+i)?'已到期':!v.ok?'失败退避中':'有效'
    const retry=get('try451.'+i),skip=notes?.[i]
    const state=why+' · 最近成功检测 '+(last?stamp(last):'暂无')+(retry>Number(v?.when||0)?' · 最近尝试未写入 '+stamp(retry):'')
    const hint=skip?.at>Number(v?.when||0)&&recent(skip.at,hour)?' · '+skip.note+' '+stamp(skip.at):''
    if(!e)return name+' · '+state+hint
    return [name+'   '+e.area+'   '+e.state+(e.old?'（旧）':''),
      '地区依据 · '+e.via+'   线路 · '+(c.paths[i]==='DIRECT'?'直连':c.paths[i].startsWith('REJECT')?'拒绝':'代理'),
      state+hint,e.collector?e.collector+' · v'+e.collectedVersion:'来源未记录',e.reason,i===4?'YouTube 的内容市场与线路出口分别判定，验证不代表地区受限。':'','检测于 '+stamp(e.when),'计划于 '+stamp(e.next)].filter(Boolean).join('\n')
  })
}
export function sampleDetails(){
  const v=get('ip')
  if(!v?.ip||Date.now()-v.when>=2*hour)return ''
  return ['最近样本',new Date(v.when).toLocaleTimeString('zh-CN'),v.source,v.ip.city,v.ip.isp,v.ip.asn,...(v.supplement||[])].filter(Boolean).join(' · ')
}
async function enrich(result:Awaited<ReturnType<typeof ipSample>>,widget:boolean){
  const ip=result.ip
  if(!ip||ip.kind!=='未知')return
  const why='地址属性未分类 · 数据源未给出明确用途，低风险不能证明住宅属性。'
  result.audit.push(why)
  if(!ip.asn||result.originConflict){
    result.audit.push(result.originConflict?'起源 ASN 与主来源冲突，未采用网络类型。':'缺少 ASN，无法核对网络类型。')
    return
  }
  const now=Date.now(),cache=get('network')
  const fresh=cache?.asn===ip.asn&&cache.when<=now&&now-cache.when<(cache.label?7*24*hour:hour)
  const label=fresh?cache.label:await networkType(ip.asn,widget?1900:5000)
  if(!fresh)try{put('network',{asn:ip.asn,when:now,label})}catch{}
  if(label){
    Object.assign(ip,{networkKind:label})
    const line='PeeringDB · '+ip.asn+' · '+label+'（ASN 级）'
    result.supplement.push(line)
    result.audit.push(line)
  }else result.audit.push('PeeringDB 未返回单一可确认的网络类型。')
}
async function runSites(jobs:number[],cutoff:number,auto:boolean,processSite:(i:number)=>Promise<void>){
  let next=0
  const worker=async()=>{
    while(next<jobs.length&&Date.now()<cutoff){
      const task=processSite(jobs[next++])
      if(auto)await task.catch(()=>undefined)
      else await task
    }
  }
  await Promise.all(Array.from({length:Math.min(4,jobs.length)},worker))
}
function priorityAI524(i:number,skip:any,written:number,tunnel?:number){
  return i>=6&&recent(skip?.at,hour)&&skip.at>Math.max(written||0,tunnel||0)&&
    /预算|较长窗口/.test(skip.note||'')&&!recent(get('try451.'+i),240000)
}
function balancedJobs(queue:number[],cap:number,preferAI=false){
  const out:number[]=[],a=queue.filter(i=>i<6),b=queue.filter(i=>i>=6)
  let media=!preferAI&&get('turn520')!=='ai'
  while((a.length||b.length)&&out.length<cap){
    const q=media&&a.length||!b.length?a:b
    out.push(q.shift()!)
    media=q===b
  }
  return out
}
function lightCheckAt(ip:any){
 return ip?.ok&&!ip.stale&&ip.ip&&ip.host&&!ip.host.includes('ipbgp')?ip.checkAfter||ip.when+hour/2:0
}
function retryTarget(c?:Context|null){
 let next=Infinity
 const ip=c?item(c,'ip'):null
 if(ip){
   const target=Math.min(lightCheckAt(ip)||Infinity,ip.next||Infinity)
   next=target>Date.now()?target:Date.now()+300000
 }
 if(c&&!ip&&c.paths.slice(targets.length,-1).some(x=>x&&!x.startsWith('REJECT')))next=Date.now()+300000
 if(c)for(let i=0;i<12;i++){
   const e=item(c,'site'+i)
   if(e&&!e.ok&&['超时','连接失败'].includes(e.state)&&e.next>Date.now())next=Math.min(next,e.next)
 }
 return Number.isFinite(next)?next:0
}
function backlog(c?:Context|null){
  let pending=0,missing=0
  for(let i=0;i<12;i++){
    if(!c||!primaryReady(c,i))missing++
    else if(due(c,'site'+i))pending++
  }
  return {pending,missing}
}
async function update(c:Context,mode:'auto'|'full'|'ip'|'media'|'ai',widget:boolean,progress:(s:string)=>void,end=Infinity,onBatch?:(indices:number[])=>void,minimal=false,origin='组件'){
  const zone=widget&&(mode==='media'||mode==='ai')
  const auto=mode==='auto'||zone,only=mode==='ip'
  const reasons:Record<number,{at:number,note:string}>={}
  const writtenSites=new Map<number,number>()
  const skipReason=(i:number,note:string)=>{
    if(!only&&(mode!=='ai'||i>=6)&&(mode!=='media'||i<6))reasons[i]={at:Date.now(),note}
  }
  try{
  const batch527=mode==='auto'?get('batch526'):null
  const ipOnly527=batch527&&c.tunnel&&batch527.tunnel===c.tunnel&&recent(batch527.at,60000)&&lightCheckAt(item(c,'ip'))>0&&lightCheckAt(item(c,'ip'))<=Date.now()
  const jobs=sites.map((_,i)=>i).filter(i=>{
    if(ipOnly527)return false
    if(!primaryReady(c,i))skipReason(i,'等待策略核对')
    if((mode==='media'&&i>=6)||(mode==='ai'&&i<6)||only||!primaryReady(c,i))return false
    const v=item(c,'site'+i)
    if(v?.state==='限流'&&v.next>Date.now())return false
    return zone||!auto||!v||Date.now()>=v.next
  })
  const cutoff=end-(zone?1800:1350)
  if(auto){
    const cursor=Number(get('cursor451'))||0
    const order=(i:number)=>(i+12-cursor)%12
    const deferred=(i:number)=>{const n=get('try451.'+i);return n&&recent(n,1200000)&&n>(get('site'+i)?.when??0)?1:0}
    const ageKey=(i:number)=>item(c,'site'+i)?.when||0
    jobs.sort((a,b)=>deferred(a)-deferred(b)||ageKey(a)-ageKey(b)||
      (get('try451.'+a)||0)-(get('try451.'+b)||0)||order(a)-order(b))
    if(!zone){
      // Avoid starting a slow AI page when the remaining window cannot cover a useful attempt.
      if(cutoff-Date.now()<1620){
        for(let j=jobs.length-1;j>=0;j--){
          const i=jobs[j]
          if(i===6||i===7){skipReason(i,'组件预算不足，等待较长窗口');jobs.splice(j,1)}
        }
      }
      const priorSkips=get('skip518.batch')||{}
      const delayed=(i:number)=>priorityAI524(i,priorSkips[i],ageKey(i),c.tunnel)
      // Prefer the oldest deferred AI entry. Keep the existing media turn and server cooldown.
      const waitingAI=(i:number)=>i>=6&&priorSkips[i]?.at>Math.max(ageKey(i),c.tunnel||0)&&
        recent(priorSkips[i].at,hour)&&/等待后续批次|未获得完整响应/.test(priorSkips[i].note||'')&&
        !recent(get('try451.'+i),300000)
      const rank527=(i:number)=>delayed(i)||waitingAI(i)?Number(priorSkips[i].at):Infinity
      const rescueAI=!(minimal&&get('turn520')==='media'&&recent(get('forcedAI526'),hour)&&jobs.some(i=>i<6))&&jobs.some(i=>delayed(i)||waitingAI(i))&&!recent(get('rescue527'),300000)
      if(rescueAI)jobs.sort((a,b)=>rank527(a)-rank527(b))
      const chosen=balancedJobs(jobs,minimal?1:origin==='维护'||backlog(c).pending>8?4:3,rescueAI)
      if(rescueAI&&chosen.some(i=>delayed(i)||waitingAI(i))&&Date.now()<cutoff-620)memo('rescue527',Date.now())
      for(const i of jobs)if(!chosen.includes(i)&&!delayed(i)&&!waitingAI(i))skipReason(i,'等待后续批次')
      jobs.splice(0,jobs.length,...chosen)
    }
    if(Date.now()>=cutoff-620){
      for(const i of jobs)skipReason(i,'预算不足')
      jobs.length=0
      if(cutoff-Date.now()<400||!lightCheckAt(item(c,'ip'))||lightCheckAt(item(c,'ip'))>Date.now())return {c,message:'本轮预算不足'}
    }
    if(jobs.length){
      if(!zone){if(c.tunnel)memo('batch526',{at:Date.now(),tunnel:c.tunnel});if(minimal)memo('forcedAI526',jobs[0]>=6?Date.now():0);onBatch?.(jobs);memo('turn520',jobs[0]<6?'ai':'media')}
      for(const i of jobs){memo('try451.'+i,Date.now());skipReason(i,'已尝试，尚未写入')}
      if(!zone)memo('cursor451',(jobs[jobs.length-1]+1)%12)
    }
  }
  // A missing match is not evidence that the previous provider changed route.
  const previous=get('ip')
  const uncertain=previous?.host&&!priorTunnel(c,previous.when)&&!c.paths[ipIndex(previous.host)]&&
    previous.when<=Date.now()&&previous.next>Date.now()
  const check=lightCheckAt(item(c,'ip'))
  const lightDue=check>0&&Date.now()>=check
  const platformOnly=mode==='media'||mode==='ai'||minimal&&jobs.length>0&&!lightDue&&!due(c,'ip')&&!due(c,'dns')
  const wantIP=!platformOnly&&(!auto||(!uncertain&&c.paths.slice(targets.length,-1).some(x=>!!x&&!x.startsWith('REJECT'))&&due(c,'ip')))
  const cachedIP=item(c,'ip')
  const light=auto&&!platformOnly&&!wantIP&&lightDue
  const wantDNS=!platformOnly&&!only&&(!auto||due(c,'dns'))
  const deferredAI=()=>Object.entries(reasons).some(([i,r])=>Number(i)>=6&&/预算|较长窗口/.test(r.note))
  if(!light&&!wantIP&&!wantDNS&&!jobs.length)return {c,message:deferredAI()?'预算不足，延后 AI':''}
  const start=Date.now()
  if(mode==='auto')memo('manual451.jobs538',{at:start,origin,jobs:jobs.slice(),light,wantIP})
  const pending:{id:string,data:any,failed:boolean}[]=[]
  let summary=''
  const ipTask=async()=>{
    if(!wantIP&&!light)return
    memo('manual451.ip538',{at:Date.now(),origin,light})
    let changed=false
    if(light&&cachedIP.tag){
      const single=await ipSample(Math.max(1,Math.min(1000,cutoff-Date.now())),h=>h===cachedIP.host,false,undefined,
        {...prefs(c),only:cachedIP.host,marker}).catch(()=>({tag:''}))
      if(Date.now()>=cutoff)return
      if(!single.tag||single.tag===cachedIP.tag){
        pending.push({id:'ip',data:{...cachedIP,checkOnly:true,verified:!!single.tag},failed:!single.tag})
        return
      }
      changed=true
      pending.push({id:'ip',data:{host:cachedIP.host,used:cachedIP.used,ipError:'出口变化',changed:true},failed:true})
      if(Date.now()+500>=cutoff)return
    }
    const sample=await ipSample(auto?Math.max(1,Math.min(1900,cutoff-Date.now())):widget?1800:5000,host=>Date.now()<cutoff&&!!c.paths[ipIndex(host)]&&!c.paths[ipIndex(host)].startsWith('REJECT'),false,undefined,{...prefs(c),marker,save:v=>{if(Date.now()<cutoff)prefs(c).save(v)}})
    if(Date.now()>=cutoff)return
    if(!auto||Date.now()+1950<cutoff)await enrich(sample,widget).catch(()=>undefined)
    const {ip,verification,compared,source,host,tag,ipError,used,supplement,summary:notes}=sample
    summary=(ip?'采用 '+source:'IP 查询失败')+' · '+notes
    if(changed){
      if(!ip||host!==cachedIP.host&&c.paths[ipIndex(host)]!==c.paths[ipIndex(cachedIP.host)])return
      const i=pending.findIndex(x=>x.id==='ip')
      if(i>=0)pending.splice(i,1)
    }
    pending.push({id:'ip',data:{ip,verification,compared,source,host,tag,ipError,used,supplement},failed:!ip})
  }
  const dnsTask=async()=>{
    if(!wantDNS)return
    const [a,aaaa]=await Promise.all([dns('A',auto?cutoff:undefined),dns('AAAA',auto?cutoff:undefined)])
    pending.push({id:'dns',data:{a,aaaa},failed:(!a.ok&&!a.empty)||(!aaaa.ok&&!aaaa.empty)})
  }

  const serviceTask=async()=>{
    if(zone&&mode==='ai')jobs.sort((a,b)=>Number(a>7)-Number(b>7))
    let count=0
    await runSites(jobs,cutoff,auto,async i=>{
        progress('正在检测服务 '+(++count)+' / '+jobs.length)
        const links:Hop[]=[]
        let unsafe=false
        const nodes=indices(i).map(k=>c.paths[k])
        if(nodes.some(n=>n.startsWith('REJECT'))||nodes.some(n=>n!==nodes[0])){
          const blocked=nodes.some(n=>n.startsWith('REJECT'))
          pending.push({id:'site'+i,data:{state:blocked?'拒绝':'分流差异',reason:blocked?'Loon 拒绝策略，未发请求':'同平台样本分流不同，未合并检测',i,hops:[],cc:'',origin:''},failed:false})
          return
        }
        const result=await probe(i,auto,async(k,url)=>{
          if(Date.now()>=cutoff){unsafe=true;return false}
          const n=c.extra[url]||(await c.match([url]))[0]
          if(!n){unsafe=true;return false}
          if(n!==c.paths[k]||n.startsWith('REJECT')){links.push({k,url});c.extra[url]=n;return false}
          links.push({k,url})
          c.extra[url]=n
          return Date.now()<cutoff
        },false,auto?cutoff-120:cutoff,zone&&mode==='ai').catch(e=>{
          if(auto&&e?.message==='budget'){skipReason(i,'组件预算不足，保留上次结果');return null}
          throw e
        })
        if(!result||Date.now()>=cutoff)return
        if(links.some(h=>c.extra[h.url]!==c.paths[h.k])){
          result.state='分流差异';result.reason='跳转线路不同，已停止跟随';result.cc='';result.origin='地区冲突'
        }
        if(!unsafe)pending.push({id:'site'+i,data:{...result,i,hops:links},failed:!!result.retry})
    })
  }
  let count=0,done=0,ipSaved=false,lastContext=c
  const source=mode==='auto'?origin:zone?'分区手动':'设置'
  const flush=async(finished:typeof pending,end:number)=>{
    const dnsOnly=auto&&finished.every(t=>t.id==='dns')
    const status=dnsOnly?await within(read('loon_status'),end):null
    const after=dnsOnly?(status&&JSON.stringify([status.activeProfile,status.flowMode])===c.scope?c:null)
      :auto?await within(verifyBatch480(c,finished,end),end):await live(only)
    const checkedStart=status?.startedAt??after?.tunnel
    if(tunnelChanged(c,{startedAt:checkedStart})){
      noteReconnect(c,checkedStart)
      return {c,message:'隧道切换，检测延后'}
    }
    if(!after||Date.now()>=end)return {c,message:'复核超时，保留缓存'}
    const extra=finished.flatMap(t=>hops(t.data).map(h=>h.url)).filter(url=>!after.extra[url])
    if(extra.length){
      const more=auto?(await within(after.match(extra),end)||[]):await after.match(extra)
      extra.forEach((url,i)=>after.extra[url]=more[i]||'')
    }
    if(!dnsOnly&&Date.now()<end&&!beforeReset(start))after.saveRoutes?.()
    if(!dnsOnly)lastContext=after
    for(const {id,data,failed} of finished){
      if(mode==='auto'&&priority527()||Date.now()>=end||beforeReset(start)||origin==='维护'&&!maintenanceOn())break
      if(id==='ip'&&data.host&&!c.paths[ipIndex(data.host)])continue
      if(id.startsWith('site')&&(!primaryReady(after,Number(id.slice(4)))||hops(data).some(h=>!after.extra[h.url])))continue
      if(route(c,id,data)!==route(after,id,data))continue
      if(get(id)?.when>start||id==='ip'&&Math.max(get(id)?.checked||0,get(id)?.checkAttempt||0)>start)continue

      if(id==='ip'&&data.checkOnly){
        const cur=item(after,id)
        if(cur?.when===data.when&&cur?.tag===data.tag){
          const at=Date.now()
          if(memo(id,{...cur,checkAttempt:at,checked:data.verified?at:cur.checked,checkAfter:at+(data.verified?hour/2:600000)}))memo('write5253.ip',{name:'IP 轻查',at,origin:source,state:data.verified?'一致':'未确认，保留样本'})
        }
        continue
      }
      if(id.startsWith('site')){
        data.collector=mode==='auto'?(origin==='维护'?'维护':'组件自动 · '+origin):zone?'手动分区':'设置检测'
        data.collectedVersion='5.2.53'
      }
      try{commit(after,id,data,failed)}catch{continue}
      const key=id.startsWith('site')?(data.i<6?'media':'ai'):id
      memo('write5253.'+key,{name:id.startsWith('site')?sites[data.i][0]:id.toUpperCase(),at:Date.now(),origin:source,state:data.state||(failed?'失败':'完成')})
      if(id.startsWith('site')){done++;if(success(data.state))count++;delete reasons[data.i]}
      if(id.startsWith('site')){
        const bucket=mode!=='auto'?'manualSites527.':origin==='维护'?'maintSites527.':'autoSites5253.'
        const written=get(id)
        if(written?.when>=start&&written.collector===data.collector&&written.collectedVersion===data.collectedVersion){
          writtenSites.set(data.i,written.when)
          memo(bucket+data.i,{at:written.when,size:origin,state:data.state,valid:written.ok&&!['拒绝','分流差异','未知'].includes(data.state),version:data.collectedVersion})
        }
      }
      if(id==='ip')ipSaved=true
    }
    return null
  }
  const tasks=Promise.all([ipTask(),dnsTask(),serviceTask()].map(task=>auto?task.catch(()=>undefined):task))
  const early=new Set<string>()
  if(auto){
    // One bounded checkpoint while slow peers are still loading.
    if(cutoff-Date.now()>1150){
      const ready=await within(tasks,Date.now()+650)
      const chunk=pending.filter(x=>!x.data.changed)
      if(!ready&&chunk.length&&!beforeReset(start)){
        await flush(chunk,Math.min(cutoff,Date.now()+850)).catch(()=>null)
        for(const x of chunk)if((get(x.id)?.when||0)>=start||x.data.checkOnly&&get(x.id)?.checkAfter>Date.now())early.add(x.id)
      }
    }
    await within(tasks,cutoff)
  }else await tasks
  const finished=pending.slice()
  const remaining=finished.filter(x=>!early.has(x.id))
  if(auto)for(const i of jobs)if(!early.has('site'+i)&&!reasons[i]?.note.includes('组件预算'))skipReason(i,finished.some(t=>t.id==='site'+i)?'等待线路复核':'未获得完整响应')
  if(!finished.length||Date.now()>=end)return {c:lastContext,message:'检测超时，保留缓存'}
  if(beforeReset(start))return {c,message:'隧道切换，检测延后'}
  // DNS only needs tunnel/profile confirmation. A slow rule check must not discard it.
  const independent=auto&&remaining.length>1?remaining.filter(t=>t.id==='dns'):[]
  const rest=independent.length?remaining.filter(t=>t.id!=='dns'):remaining
  const [issue]=await Promise.all([rest.length?flush(rest,end):Promise.resolve(null),
    independent.length?flush(independent,end).catch(()=>null):Promise.resolve(null)])
  if(issue)return {...issue,c:lastContext}
  const after=lastContext
  if(wantIP&&!ipSaved)summary='IP 线路变化或有更新结果，本次未写入。'
  if(auto)return {c:after,message:(deferredAI()?'预算不足，延后 AI · ':'')+(wantIP&&!ipSaved?'IP 延后 · ':'')+'平台更新 '+done+' / '+jobs.length+(finished.some(t=>t.failed)?' · 部分失败':'')+(finished.length<jobs.length+Number(wantIP||light)+Number(wantDNS)?' · 部分延后':'')}
  return {c:after,message:(only?'':'已更新 '+done+'/'+(platformOnly?6:12)+'，确认解锁或可用 '+count+' 项。')+summary}
  }finally{
    if(writtenSites.size||Object.keys(reasons).length){
      const notes=get('skip518.batch')||{}
      for(const [i,at] of writtenSites)if(notes[i]?.at<=at)delete notes[i]
      for(const [key,r] of Object.entries(reasons)){
        const i=Number(key)
        if(!(notes[i]?.at>r.at)&&(writtenSites.get(i)??0)<r.at&&!(get('site'+i)?.when>=r.at))notes[i]=r
      }
      memo('skip518.batch',notes)
    }
  }
}
async function verifyBatch480(c:Context,batch:{id:string,data:any}[],end:number){
  const [st,rows]=await Promise.all([read('loon_status',{},undefined,end),policies(end)])
  if(tunnelChanged(c,st)){
    noteReconnect(c,st.startedAt)
    return null
  }
  if(st.flowMode!=='rule'||JSON.stringify([st.activeProfile,st.flowMode])!==c.scope||selection(rows)!==c.selection)return context(st,rows)
  const keys=new Set<number>(),extra=new Set<string>()
  for(const {id,data} of batch){
    if(id==='ip'){
      if(!data.host)return context(st,rows)
      for(const h of [data.host,...(data.used||[]),...(data.compared||[])]){const k=ipIndex(h);if(k>=0)keys.add(k)}
    }else if(id.startsWith('site')){
      indices(Number(id.slice(4))).forEach(k=>keys.add(k))
      hops(data).forEach(h=>extra.add(h.url))
    }
  }
  const list=[...keys],links=[...extra]
  const match=await c.match([...list.map(k=>urls[k]),...links])
  const after:Context={...c,paths:c.paths.slice(),extra:{...c.extra}}
  list.forEach((k,j)=>after.paths[k]=match[j]||'')
  links.forEach((url,j)=>after.extra[url]=match[list.length+j]||'')
  after.saveRoutes=()=>remember(after,rows,st)
  return after
}
export async function refreshZone(mode:'media'|'ai'){
  const start=Date.now(),end=start+7800,key='lock',tag='zone'+start+Math.random()
  const lock=get(key)
  if(!lock?.background&&lock?.until>start&&lock.until-start<=30000){return workState480('已有检测，请稍后重试')}
  put(key,{tag,until:end+500})
  try{
    const c=await within(live(false,end),end-2500)
    if(!c||get(key)?.tag!==tag){return workState480('分区线路未核对')}
    const res=await within(update(c,mode,true,()=>{},end),end)
    const note=res?.message||'分区超时或没有可检测项'
    workState(res?.c||c,note)
    return workState480((mode==='ai'?'AI':'流媒体')+' · '+note)
  }catch{return workState480('分区检测失败，保留已核对的缓存')}
  finally{if(get(key)?.tag===tag)put(key,null)}
}
function workState480(note:string){memo('zone480',{when:Date.now(),note});return note}
function workState(c:Context,note:string){
  const {pending,missing}=backlog(c)
  memo('work451',{pending,missing,note,when:Date.now()})
}
export async function autoRefresh(st:any,rows:any[],end=Date.now()+5350,onBatch?:(indices:number[])=>void,minimal=false,origin='组件'){
  if(priority527())return null
  const tag526=claim526('autoLease526',end)
  if(!tag526){
    const cache=cachedRoutes({st,rows})
    if(cache)workState(cache,'其他尺寸正在检测，复用缓存')
    return cache?report(cache):null
  }
  try{
  const existing=get('lock')
  if(existing?.until>Date.now()&&existing.until-Date.now()<=30000){
    const prior=cachedRoutes({st,rows})
    if(prior){workState(prior,'已有检测，延后');return report(prior)}
    return null
  }
  const c=await within(context(st,rows),end)
  if(priority527()||!c||Date.now()>=end||get('autoLease526')?.tag!==tag526||tunnelChanged(c,get('part520.st')?.value))return null
  const outage=!c.paths.slice(0,targets.length).some(Boolean)
  const saved=cachedRoutes({st,rows})
  if(!outage)remember(c,rows,st)
  const now=Date.now(),lock=get('lock')
  if(lock?.until>now&&lock.until-now<=30000){workState(c,'已有检测，延后');return report(c)}
  const tag=String(now)+Math.random()
  put('lock',{tag,background:true,until:now+10000})
  try{
    if(get('lock')?.tag!==tag)return report(c)
    workState(c,'已核对队列')
    const result=await update(c,'auto',true,()=>{},end,onBatch,minimal,origin)
    if(Date.now()<end){
      workState(result.c,!result.c.paths.slice(0,targets.length).some(Boolean)?'平台线路核对失败，等待复核':result.message||'缓存有效')
    }
    const current=report(result.c)
      if(saved&&result.c.scope===saved.scope){
        const stale=report(saved)
        for(let i=0;i<sites.length;i++){
          const missing=!ready(result.c,i)
          const compatible=indices(i).every(k=>!result.c.paths[k]||result.c.paths[k]===saved.paths[k])
          if(missing&&compatible&&!current.entries[i]&&stale.entries[i]){
            current.entries[i]={...stale.entries[i],old:true,area:'—'}
            current.results[i]=stale.results[i];current.regions[i]='—';current.old[i]=true
          }
        }
        if(outage)return {...current,routeUnverified:true,regions:sites.map(()=>'—'),old:sites.map(()=>true)}
      }
      return current
  }catch{if(Date.now()<end)workState(c,'检测中断');return report(c)}
  finally{if(get('lock')?.tag===tag)put('lock',null)}
  }finally{release526('autoLease526',tag526)}
}
export async function refreshIP(progress:(s:string)=>void,widget=false){
  progress('正在查询 IP…')
  return (await update(await live(true),'ip',widget,progress)).message
}
export async function diagnose(progress:(s:string)=>void){
  return (await update(await live(),'full',false,progress)).message
}

function extraURLs(i:number,data:any){
  const extra=extraIndices(i)
  const base=extra.map(k=>extended[k-targets.length])
  const links:Hop[]=Array.isArray(data?.links)?data.links:[]
  return [...base,...links.filter(h=>extra.includes(h.k)&&typeof h.url==='string'&&h.url&&redirect(h.k,h.url)===h.url).map(h=>h.url)]
}
export function consistency(c:Context,entries:any[],ip:any){
  const map=new Map<string,string[]>()
  const add=(node:string,name:string,cc:string)=>{
    if(!node||node.startsWith('REJECT')||!cc)return
    const list=map.get(node)||[]
    list.push(name+' '+cc)
    map.set(node,list)
  }
  if(ip?.ok&&!ip.stale&&Date.now()-ip.when<hour)add(c.paths[ipIndex(ip.host)],'出口',ip.ip?.code)
  const notes:string[]=[]
  entries.forEach((e,i)=>{
    if(!e||e.old)return
    if(e.via==='地区或线路不一致'){notes.push(sites[i][0]+' · 证据冲突，已排除');return}
    if(e.cc&&e.area===e.cc&&!market(e.origin))add(c.paths[i],sites[i][0],e.cc)
  })
  const lines=Array.from(map.values()).map((group,j)=>{
    const countries=new Set(group.map(x=>x.slice(-2)))
    return '线路 '+(j+1)+' · '+(group.length<2?'待确认':countries.size===1?'一致':'地区有差异')+'\n'+group.join(' / ')
  })
  return [...lines,...notes,'仅比较同一最终节点的当前样本，排除推断地区。内容市场与出口可能不同，差异不等于分流异常。']
}
function prefs(c:Context){
  const path=(h:string)=>JSON.stringify([c.scope,c.paths[ipIndex(h)]])
  const previous=()=>{const a=get('health43');return Array.isArray(a)?a:[]}
  const health:Record<string,any>={}
  for(const h of previous())if(h?.path===path(h.domain)&&h.when<=Date.now()&&Date.now()-h.when<86400000)health[h.domain]=h
  return {path,health,save:(v:any)=>{
    const entries=[...Object.keys(v).map(domain=>({...v[domain],domain})),...previous()].sort((a,b)=>b.when-a.when)
    put('health43',entries.filter((x,i)=>entries.findIndex(y=>y.domain===x.domain&&y.path===x.path)===i).slice(0,48))
  }}
}
const youtube=['https://www.youtube.com/']
const proxy=(node:string)=>!!node&&!/^(DIRECT|REJECT|DEFAULT|FINAL|PROXY)/i.test(node)
const market=(s:string)=>/市场|片库|页面地区/.test(s)
const regionScript=`let a=[],left=2;
['https://api.ipscope.io/v1/ip/me','https://www.cloudflare.com/cdn-cgi/trace'].forEach((url,i)=>{
 $httpClient.get({url,node:$argument,'auto-redirect':false,headers:{'Cache-Control':'no-cache'}},(err,r,b)=>{
   let cc=''
   if(!err&&r?.status===200)try{cc=i?/^loc=([A-Z]{2})/m.exec(b)?.[1]:JSON.parse(b).geo.country_code}catch{}
   a[i]=/^[A-Z]{2}$/.test(cc)&&!['XX','ZZ','EU','UN'].includes(cc)?cc:''
   if(!--left)$done({out:JSON.stringify(a)})
 })
})`
async function sampleRoutes(show:(s:string)=>void){
  const beginSample=Date.now(),before=await live(),rows=await policies()
  const requests=targets.slice(0,12).map(url=>({url,host:url.split('/')[2],port:443,protocol:'https',resolve:true}))
  const getRules=async()=>{
    const result=await read('loon_rule_match_batch',{requests})
    const list=result.items??result.results
    return requests.map((r,i)=>{
      const v=list?.[i]
      return v?.host===r.host&&v.status==='matched'&&typeof v.policy==='string'?v.policy:''
    })
  }
  if(JSON.parse(before.scope)[1]!=='rule')return ['请在自动分流模式下核对策略出口。']
  const names=await getRules()
  const groups=new Map<string,number[]>(),lines:string[]=[]
  names.forEach((name,i)=>{
    const node=before.paths[i]
    if(!proxy(node)||!rows.some(x=>x.name===name)||resolve(rows,name).node!==node||
        indices(i).some(k=>before.paths[k]!==node)||hops(get('site'+i)).some(h=>before.extra[h.url]!==node)){
      lines.push(sites[i][0]+(node==='DIRECT'?' · 直连，未向外部接口取样':' · 未确认统一代理，跳过'));return
    }
    groups.set(node,[...(groups.get(node)||[]),i])
  })
  const measured=new Map<number,string>(),conflicts=new Set<number>()
  let j=0
  for(const [name,ids] of groups){
    show('正在核对代理线路 '+(++j)+' / '+groups.size)
    let cc='',note='未确认'
    try{
      const r=await read('loon_script_run',{code:regionScript,argument:name,timeout:10})
      const pair=JSON.parse(r?.result?.out||'[]')
      const values=pair.filter((x:unknown)=>typeof x==='string'&&/^[A-Z]{2}$/.test(x))
      if(values.length===2&&values[0]===values[1]){cc=values[0];note=cc+' · 双源一致'}
      else if(values.length)note=values.length===2?'来源冲突':'仅单源返回 '+values[0]
    }catch{note='未完成，请检查脚本执行权限或网络'}
    for(const i of ids){measured.set(i,cc);if(note==='来源冲突')conflicts.add(i)}
    lines.push(ids.map(i=>sites[i][0]).join(' / ')+' · '+note)
  }
  const after=await live(),again=await getRules()
  if(before.scope!==after.scope||names.some((n,i)=>n!==again[i])||before.paths.slice(0,targets.length).some((n,i)=>n!==after.paths[i]))
    return ['检测期间策略变化，已丢弃本次取样。']
  for(const [i,cc] of measured){
    const cached=get('site'+i)||{}
    if(route(before,'site'+i,cached)!==route(after,'site'+i,cached))continue
    const path=route(after,'site'+i,cached),old=get('egress'+i)
    if(old?.when>beginSample)continue
    if(!cc&&!conflicts.has(i))continue
    put('egress'+i,{cc,conflict:conflicts.has(i),when:beginSample,path})
  }
  return [...lines,'仅代表同策略访问两个地区接口的出口。平台可按域名使用其他出口，直连不加测。']
}

export type DeepMode='routes'|'health'|'backup'|'ip'|'target'|'regions'|'media'|'ai'|'https'
export async function deep(mode:DeepMode,show:(v:string)=>void,bgpKey=''):Promise<string[]>{
  const begin=Date.now()
  if(mode==='routes')return sampleRoutes(show)
  if(mode==='health'){
    const p=prefs(await live(true))
    return sources.slice(0,5).map(([name,d])=>{
      const h=p.health[d]
      if(!h||h.path!==p.path(d))return name+' · 当前线路未测'
      const left=Math.ceil((h.until-Date.now())/60000)
      return name+' · '+(h.reason||'正常')+' · '+new Date(h.when).toLocaleTimeString('zh-CN')+(left>0?' · 冷却 '+left+' 分钟':'')
    })
  }
  if(mode==='ip'||mode==='target'||mode==='backup'){
    const c=await live(true)
    const backup=mode==='backup'?(await c.match(youtube))[0]:''
    const primary=c.paths[ipIndex('api.ipquery.io')]
    if(mode==='backup'&&(!proxy(backup)||!proxy(primary)||backup===primary))
      return ['未找到独立的 YouTube 代理线路，已跳过。']
    if(bgpKey&&(!/^ipbgp_[a-zA-Z0-9_-]{8,200}$/.test(bgpKey)||!proxy(primary)||c.paths[ipIndex('api.ipbgp.org')]!==primary))
      return ['请检查 IPBGP 专用 Key 格式和同线路分流。未发送。']
    let queried:string[]=[],original:string[]=[]
    const result=await ipSample(6000,h=>!!c.paths[ipIndex(h)]&&!c.paths[ipIndex(h)].startsWith('REJECT'),true,
      mode==='backup'?async(host,links)=>{
        queried=youtube
        original=await c.match(youtube)
        return links.map((_,i)=>i<2&&host==='api.ipquery.io'&&original[0]===backup&&proxy(c.paths[ipIndex(i?'ipwho.is':'api.ipapi.is')]))
      }:mode==='target'?async(host,links)=>{
        queried=links
        original=await c.match(links)
        const node=c.paths[ipIndex(host)]
        return links.map((_,i)=>!!node&&node!=='DIRECT'&&original[i]===node)
      }:undefined,{...prefs(c),retry:mode==='ip',backup,bgpKey:mode==='ip'?bgpKey:''})
    await enrich(result,false)
    const after=await live(true)
    const verified=queried.length?await after.match(queried):[]
    if(c.scope!==after.scope||JSON.stringify(c.paths)!==JSON.stringify(after.paths)||JSON.stringify(original)!==JSON.stringify(verified))
      return ['检测期间线路变化，已丢弃本次结果。']
    if(result.ip&&!(item(after,'ip')?.when>begin)){
      const {ip,verification,compared,source,host,used,supplement}=result
      commit(after,'ip',{ip,verification,compared,source,host,used,supplement},false)
    }
    return [result.ip?'纯净评分 '+(result.ip.score??'—')+' · '+result.ip.risk+' · '+(result.ip.kind==='未知'?'地址用途未确认':result.ip.kindScope+' '+result.ip.kind):'未取得有效 IP 报告',
      ...result.audit,'“未标记”仅指来源明确返回否，未知字段不参与判断。指定 IP 查询仅本次有效。']
  }
  const before=await live()
  if(mode==='regions')return consistency(before,report(before).entries,item(before,'ip'))
  if(mode==='https'){
    const paths=await before.match(stableURLs)
    if(!stableURLs.every((_,i)=>!!paths[i]&&!paths[i].startsWith('REJECT')))return ['未确认检测路由，未发送 HTTPS 请求。']
    const stats=await stability(),after=await live()
    if(before.scope!==after.scope||JSON.stringify(paths)!==JSON.stringify(await after.match(stableURLs)))return ['线路变化，请重新检测。']
    return [...stats,'每个站点最多请求 3 次。统计 HTTP 响应耗时，不写入节点延迟。']
  }
  const main=await update(before,mode,false,show)
  const c=main.c
  const summary=[main.message]
  const expanded=new Set<number>()
  const ids=mode==='media'?[0,4]:[6]
  for(const i of ids){
    const prior=item(c,'site'+i),name=sites[i][0]
    if(!prior||prior.when<begin||['拒绝','分流差异'].includes(prior.state)||(prior.state==='限流'||i!==6&&['连接失败','异常','超时'].includes(prior.state))){
      summary.push(name+' · 基础检测未更新或异常，跳过扩展');continue
    }
    show('扩展检测 · '+name)
    const urls=extraURLs(i,null)
    const paths=await c.match(urls),baseNode=c.paths[i]
    if(!baseNode||baseNode.startsWith('REJECT')||!urls.every((_,j)=>paths[j]===baseNode)){
      summary.push(name+' · 扩展线路不同或未知，未合并');continue
    }
    const links:Hop[]=[]
    let mixed=false
    const extra=await probe(i,false,async(k,url)=>{
      if((await c.match([url]))[0]!==baseNode){mixed=true;return false}
      links.push({k,url});return true
    },true)
    const after=await live(),all=extraURLs(i,{links}),end=await after.match(all)
    if(mixed||!all.every((_,j)=>end[j]===baseNode)||item(after,'site'+i)?.when!==prior.when){
      summary.push(name+' · 路线或样本变化，未写入');continue
    }
    const distinct=extra.origin==='地区冲突'||prior.origin==='地区冲突'||prior.cc&&extra.cc&&!market(prior.origin)&&!market(extra.origin)&&prior.cc!==extra.cc
    const region=distinct?'地区不一致':extra.cc?extra.origin+' '+extra.cc:'地区未确认'
    const samples=Number(prior.samples||0)+extra.samples
    const tried=Number(prior.attempted||0)+extra.attempted
    const note=name+' · '+region+(i===0?' · '+samples+'/4 确认可用 · 已查 '+tried:'')+'\n'+prior.reason+'\n'+extra.reason
    expanded.add(i)
    summary.push(note)
    put('detail'+i,{...extra,base:prior.when,links,when:Date.now()})
  }
  const views=report(await live()).entries
  for(let i=mode==='media'?0:6;i<(mode==='media'?6:12);i++){
    const e=views[i]
    if(!expanded.has(i))
      summary.push(sites[i][0]+' · '+(e?(e.when<begin?'缓存 · ':'')+e.area+' '+e.state+'\n'+e.reason:'未取得有效结果'))
  }
  return [...summary,'扩展样本只补充证据，不以 Premium 页面或边缘地区代替真实播放或账号验证。']
}

export async function speedIP(node:string){
  const c=await live(true),v=item(c,'ip')
  if(!node||!v?.ok||v.stale||!v.ip||Date.now()-v.when>=hour||c.paths[ipIndex(v.host)]!==node)return ''
  return ['同线路缓存',v.ip.city,v.ip.kind==='未知'?'':v.ip.kind,v.ip.risk].filter(Boolean).join(' · ')
}

// Widget deadlines cover the whole run. A finished race never gets a second commit.
export async function within<T>(work:Promise<T>,end:number):Promise<T|undefined>{
  const ms=Math.max(0,end-Date.now())
  if(!ms){work.catch(()=>{});return}
  const g=globalThis as any
  let timer:any
  const alarm=new Promise<undefined>(done=>{
    if(typeof g.setTimeout==='function')timer=g.setTimeout(()=>done(undefined),ms)
    else {
      const sig=g.AbortSignal?.timeout?.(ms)
      if(sig?.addEventListener)sig.addEventListener('abort',()=>done(undefined),{once:true})
      else done(undefined)
    }
  })
  try{return await Promise.race([work,alarm])}
  finally{if(timer!=null)g.clearTimeout?.(timer)}
}
const memo=(key:string,value:any)=>{try{put(key,value);return true}catch{return false}}
const recent=(at:any,age:number)=>Number.isFinite(at)&&at<=Date.now()&&Date.now()-at<age
const scopeKey=(st:any)=>JSON.stringify([st?.activeProfile,st?.flowMode,st?.globalPolicy?.name??st?.globalPolicy??st?.policy])
const selection=(rows:any[])=>JSON.stringify(rows.map(r=>[r.name,r.selected]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))
export function healthLevel(stamp:number,incomplete:boolean){
  const age=Date.now()-stamp
  return !stamp||age<0||age>=3600000?2:age>=1800000||incomplete?1:0
}
function history453(size='大'):any[]{
  const h=get('log474'+size)
  return Array.isArray(h)?h.filter(x=>x&&recent(x.at,86400000)).slice(0,12):[]
}
function versioned(key:string){
  const row=get(key)
  return row?.version==='5.2.53'?row:null
}
export function fastNext(source:string){
  const q={version:'5.2.53',source,when:Date.now(),id:String(Date.now())+'-'+Math.random()}
  memo('quick451',q)
}
// Intent handoff is local, scoped to the tapped family and expires independently.
export async function capture532(tag:string,source:string){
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
function tapKey533(size:string,slot:string){
 return size==='竖屏'?size+'.'+slot527(slot):size
}
export function queue532(family:string,source:string,tag:string,display?:{slot?:string,scope?:number,stamp?:number,frame?:number}){
 if(!['systemSmall','systemMedium','systemLarge','systemExtraLargePortrait'].includes(family))return false
 const size=family==='systemSmall'?'小':family==='systemMedium'?'中':family==='systemLarge'?'大':'竖屏'
 const slot=slot527(String(display?.slot||'').trim().toLowerCase())
 const key='tap532.'+tapKey533(size,slot)
 const last=size==='竖屏'?versioned('portrait528.done.'+slot):null
 const stamp=Number(display?.stamp)||0,frame=Number(display?.frame)||0
 const newer=source==='节点流量'?(display?.scope===flowScope()&&last?.boardScope===display.scope?last.board:0):last?.basic
 const stale=!!(source!=='切换统计范围'&&frame>0&&stamp>=0&&last?.begin>frame&&newer>stamp&&last.begin+Number(last.ms||0)<=Date.now()-3000)
 const q={version:'5.2.53',source,when:Date.now(),id:tag,slot,stamp,frame,stale,latest:newer}
 return memo(key,q)&&get(key)?.id===tag
}
// Keep speed and basic/board receipts separate. A failed attempt never re-dates a good measurement.
function lightKey549(family:string,slot?:string){
 return family==='systemExtraLargePortrait'?tapKey533('竖屏',slot||'默认'):family==='systemLarge'?'大':''
}
export function finishLight549(display:{family:string,slot?:string,stamp?:number,frame?:number},id:string,started:number,msg:string){
 const key=lightKey549(display.family,display.slot)
 if(!key)return false
 const ref=speedStamp491()
 const ok=msg.startsWith('轻测均速 ')&&ref?.ok&&!ref.deep&&ref.at>=started&&ref.rev===ref.at
 const outcome=ok?'已写入':msg==='正在测速'?'测速中':msg==='请稍后再测'?'冷却中':
   msg.includes('选定')?'需选组':msg.includes('策略已变化')?'线路变化':msg.includes('权限不足')?'权限不足':
   msg.includes('超时')?'超时':msg.includes('缓存')?'存储异常':msg.includes('本机 MCP')?'检查连接':'未完成'
 const prior=versioned('manual451.light549.'+key)
 // An extra tap inside the lock must not discard the original size's pending receipt.
 if(prior?.rev&&prior.rev===ref?.rev&&ref?.ok&&
    (prior.started>started||((outcome==='冷却中'||outcome==='测速中')&&recent(prior.at,3500))))return true
 const item={id,version:'5.2.53',key,started,at:Date.now(),outcome,rev:ok?ref!.rev:0}
 const saved=memo('manual451.light549.'+key,item)
 if(saved)memo('manual451.lastLight549',item)
 return queue532(display.family,'下载轻测',id,display)&&saved
}
function lightTime551(at:number){
 const d=new Date(at)
 return [d.getHours(),d.getMinutes(),d.getSeconds()].map(x=>String(x).padStart(2,'0')).join(':')
}
export function lightHint549(family:string,slot:string,speed:any){
 const key=lightKey549(family,slot)
 const a=key&&versioned('manual451.light549.'+key)
 // Both large layouts use the route-validated sample as the time source.
 // A sibling can read it before the initiating widget gets its own timeline.
 const fresh=!!(speed?.ok&&!speed.failed&&!speed.deep&&recent(speed.revision,600000)&&(!speed.old||speed.reason==='已读取'))
 const shared=()=>{
   if(!fresh)return speed?.reason==='沿用历史'?(speed.time?speed.time+' ':'')+'历史 · 重试 ›':''
   return lightTime551(speed.revision)+' · 轻测 ›'
 }
 if(!a||!recent(a.at,600000)||speed?.revision>a.at)return shared()
 const attempt=lightTime551(a.at)+' '
 if(a.rev){
   if(speed?.revision===a.rev&&speed.ok)return shared()
   return attempt+(speed?.reason==='线路不符'?'线路变化 ›':'待核对 ›')
 }
 if(a.outcome==='冷却中'||a.outcome==='测速中'){
   if(fresh&&recent(speed.revision,3500)||!recent(a.at,a.outcome==='测速中'?45000:speed?.deep?10000:3000))return shared()
   return attempt+(a.outcome==='冷却中'?'冷却':'忙碌')+' · 稍后重试 ›'
 }
 return attempt+(speed?.ok?'历史 · ':'')+a.outcome+' ›'
}
function lightReceipt549(run:Run,info:any){
 const a=versioned('manual451.light549.'+run.tapKey)
 if(!a||a.id!==run.id)return '轻测记录待核对'
 if(!a.rev)return '轻测 · '+a.outcome+'，未取得新值'
 if(info.speed?.rev>a.rev)return ['沿用历史','测速未完成'].includes(info.speed?.reason)?'后续测速未完成，核对上次有效值':'已读取较新的测速结果，待核对桌面'
 if(info.fallback||!info.speed||info.speed.rev!==a.rev)return '未读到本次轻测，检查线路与缓存'
 return '已读取本次轻测，待核对桌面'
}
function lastLight549(){
 const a=versioned('manual451.lastLight549')
 if(!a||!recent(a.at,86400000))return ''
 const done=get('tap532.done.'+a.key),q=versioned('tap532.'+a.key)
 const state=done?.id===a.id?done.state+(done.failed?'':done.returned?' · 提交返回':' · 提交待确认'):
   q?.id!==a.id?'未登记或已有新操作':recent(a.at,120000)?'等该尺寸重载':'未记录该尺寸提交'
 return '\n最近轻测 · '+a.key+' · 点击 '+stamp451(a.started)+' · '+a.outcome+' '+stamp451(a.at)+'\n'+state
}
function queued532(size:string){
 const q=versioned('tap532.'+size)
 if(!q?.id||!recent(q.when,120000))return null
 const done=get('tap532.done.'+size)
 return done?.id!==q.id||done.failed?q:null
}
function advanced537(q:any,post:any){
 const old=q?.baseline
 return !old||post.basic>Number(old.basic||0)||post.boardAt>Number(old.boardAt||0)||newerResult(post,old)
}
export function receipt532(run:Run){
 if(run.tapAt&&run.source==='下载轻测'){
   const key='tap532.done.'+run.tapKey,done=get(key)
   if(done?.id===run.id&&done.tag===run.tag&&!done.failed)memo(key,{...done,returned:Date.now()})
 }
 const p=get('post452'+run.size)
 if(p?.tag===run.tag&&p.preparedOnly&&p.peerValid){
   const key='peer5253'+run.size,q=get(key)
   if(q?.waiting&&q.at<=run.begin&&advanced537(q,p))memo(key,{...q,waiting:false,attempts:0,answers:(q.answers||0)+1,answered:Date.now()})
 }
 if(run.handoff546){
   const sent=get('manual451.received546.'+run.tapKey)
   if(sent?.tag===run.tag&&sent.id===run.handoff546.id&&sent.ok)recordDelivery546(run,run.handoff546.partAt?'分项返回':'提交返回',sent.basic,true)
 }
 if(p?.tag===run.tag)memo('post452'+run.size,{...p,preparedOnly:false,returnedAt:Date.now()})
 const a=get('wake500'+run.size)
 if(Array.isArray(a))memo('wake500'+run.size,a.map(w=>w.tag===run.tag?{...w,returned:true}:w))
}
export function delivery532(){
 const now=Date.now()
 const before=get('manual451.before535')
 const header=recent(before?.at,86400000)&&Array.isArray(before.lines)?'打开脚本前 · '+stamp451(before.at)+'\n'+before.lines.join('\n')+'\n\n当前记录\n':''
 const incidents=sizes501.map(k=>get('manual451.late537.'+k))
   .filter(r=>r?.at!==before?.at&&recent(r?.at,86400000)&&typeof r.line==='string')
   .sort((a,b)=>b.at-a.at)
 const saved=incidents.length?'上次打开前的逾期记录（历史，按尺寸保留）\n'+incidents.map(r=>stamp451(r.at)+' · '+r.line).join('\n')+'\n\n':''
 return saved+header+health538()+'\n'+sizes501.map(k=>{
   const d=get('diag452'+k),p=versioned('post452'+k),plan=versioned('next454'+k)
   const target=p&&plan&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
   const wakes=get('wake500'+k)
   const peers=Array.isArray(wakes)?wakes.filter(w=>w?.peer&&w.version==='5.2.53'&&recent(w.at,86400000)):[]
   const lines=[k+' · 启动 '+stamp451(d?.begin)+' · '+(d?.source||'—'),
     '快照 '+stamp451(p?.basic)+' · 排行 '+stamp451(p?.boardAt),
     '提交调用 '+stamp451(p?.at)+' · '+(p?.returnedAt?'已返回':'未取得返回记录')+' · 下次目标 '+stamp451(target)]
   if(p?.card&&!p.fallback&&p.speed&&(k==='大'||k==='竖屏')){
     // Failed attempts also advance rev. Label their state, not a new download.
     const down=p.speed.reason==='已读取'&&p.speed.rev?stamp451(p.speed.rev):p.speed.reason||'暂无'
     lines.push('本次提交读取 · 延迟 '+stamp451(p.latencyAt)+' · 下载 '+down)
   }
   const linked=Array.isArray(wakes)?wakes.find(w=>w?.auto535&&w.version==='5.2.53'&&recent(w.at,86400000)):null
   if(linked)lines.push('疑似尺寸协同最近一次 '+stamp451(linked.at)+' · 不计入常规间隔')
   if(peers.length)lines.push('疑似点击联动最近一次 '+stamp451(peers[0].at)+' · 不计入常规间隔')
   if(d?.stage==='执行异常'||p?.fallback)lines.push('渲染异常，请核对简化画面')
   else if(target&&target<now&&!(d?.begin>=target))lines.push('目标已过 '+Math.floor((now-target)/60000)+' 分钟，未记录后续启动')
   for(const key of k==='竖屏'?['默认','p1','p2','p3','p4'].map(s=>tapKey533(k,s)):[k]){
   const q=versioned('tap532.'+key),done=get('tap532.done.'+key)
   if(!q)continue
   if(k==='竖屏')lines.push('实例 '+q.slot)
   if(q?.stamp)lines.push('点击画面 '+stamp451(q.stamp)+(q.stale?' · 已有更新提交 '+stamp451(q.latest)+' · 尝试轻量绘制':''))
   if(q)lines.push(q.source+' '+stamp451(q.when)+' · '+(done?.id===q.id?done.state:queued532(key)?'等待该尺寸启动':'过期未完成'))
   }
   return lines.join('\n')
 }).join('\n\n')
}
export function routine539(run:Run|null|undefined){
  return !!run&&!run.tapAt&&!run.id&&!run.cold&&!run.interrupted&&!(run as any).repair527&&
    !['强制重读','保存授权','基础按钮','节点流量','下载轻测','下载深测','节点延迟','更换测速组','版本升级','快照逾期'].includes(run.source)
}

// A maintenance run requests one reload before the widget extension starts.
// This short-lived record points to the existing authenticated, epoch-scoped cache.
// A size change on one widget must not consume the handoff for another family.
const deliveryKey546='manual451.delivery546'
type Origin546='外部维护'|'手动维护'|'前台维护'
export function prepareDelivery546(origin:Origin546){
 const b=previousBase(),at=Date.now(),tick=get('tick518')
 if(!maintenanceOn()||!tick?.token)return ''
 const part=get('manual451.part553')
 if(part?.token===tick.token&&tick.version==='5.2.53'&&tick.at===part.at&&part.epoch===epoch525()&&
    recent(part.at,300000)&&!hidden521(part.at)&&!beforeReset(part.at)&&!(b?.started>=part.at)){
   const p=peer521(null)
   if(p?.started!==part.at||p.st.startedAt!==part.tunnel||get('tick518')?.token!==tick.token)return ''
   const entry={id:tick.token,version:'5.2.53',origin,at,basic:0,partAt:part.at,statsAt:p.times.stats||0,epoch:part.epoch,tunnel:part.tunnel}
   if(!memo(deliveryKey546,entry)||get(deliveryKey546)?.id!==tick.token)return ''
   if(origin==='外部维护')memo('manual451.shortcut546',entry)
   return tick.token
 }
 if(!recent(b?.when,300000)||!b?.stats||!b.st||!Array.isArray(b.rows))return ''
 if(b.stats.epoch525&&b.stats.epoch525!==epoch525()||get('partial520')?.at>Number(b.started??b.when))return ''
 const id=tick.token
 const entry={id,version:'5.2.53',origin,at,basic:b.when,epoch:epoch525(),tunnel:b.st.startedAt,kind:b.stats.kind525,ne:b.stats.neId}
 if(tick.version!=='5.2.53'||!recent(tick.at,300000)||get('tick518')?.token!==id)return ''
 if(!memo(deliveryKey546,entry)||get(deliveryKey546)?.id!==id)return ''
 if(origin==='外部维护')memo('manual451.shortcut546',entry)
 return id
}
// The dispatch window can never make a sample valid for more than five minutes.
function deliveryFor546(size:string,slot:string){
 if(!sizes501.includes(size)||!maintenanceOn())return null
 const d=versioned(deliveryKey546)
 if(!d?.id||d.epoch!==epoch525()||!recent(d.at,300000)||!recent(d.partAt||d.basic,300000)||beforeReset(d.partAt||d.basic))return null
 if(d.partAt&&(hidden521(d.partAt)||get('partial520')?.at!==d.partAt||get('basic451')?.started>=d.partAt))return null
 const key=tapKey533(size,slot)
 const previous=get('manual451.received546.'+key)
 if(previous?.id===d.id&&previous.ok&&!recent(previous.at,12000))return null
 return d
}
function fits546(d:any,b:any){
 return !!(d&&!d.partAt&&b?.stats&&b.st&&Array.isArray(b.rows)&&b.when>=d.basic&&b.when<=Date.now()&&
  d.epoch===epoch525()&&d.tunnel===b.st.startedAt&&d.kind===b.stats.kind525&&d.ne===b.stats.neId&&
  (!b.stats.epoch525||b.stats.epoch525===d.epoch))
}
function recordDelivery546(run:Run,stage:string,basic:number,ok:boolean){
 const d=run.handoff546
 if(!d?.id||versioned(deliveryKey546)?.id!==d.id)return
 const key='manual451.received546.'+run.tapKey,prior=get(key)
 // A failed present of the same run supersedes its prepared-only record.
 // Do not replace another successful submission with a later start.
 if(prior?.begin>run.begin||prior?.id===d.id&&prior.tag!==run.tag&&prior.ok&&
   (!ok||['提交返回','分项返回'].includes(prior.stage)&&!['提交返回','分项返回'].includes(stage)))return
 const record={id:d.id,tag:run.tag,begin:run.begin,at:Date.now(),stage,basic,ok}
 memo(key,record)
 if(d.origin==='外部维护'&&get('manual451.shortcut546')?.id===d.id)memo('manual451.shortcut546.'+run.tapKey,record)
}
function deliveryRows546(d:any,prefix:string){
 if(!d||!recent(d.at,86400000)||d.epoch!==epoch525()||beforeReset(d.partAt||d.basic))return ''
 const rows=[d.origin+' · '+stamp451(d.at)+(d.partAt?' · 分项 '+stamp451(d.partAt)+' · 统计 '+stamp451(d.statsAt):' · 快照 '+stamp451(d.basic))]
 const x=get(d.origin==='外部维护'?'external527':d.origin==='手动维护'?'manualRun527':'foreground546')
 if(x?.token===d.id)rows.push([x.reload||'重载未确认',x.note].filter(Boolean).join(' · '))
 for(const k of sizes501){
   const slots=k==='竖屏'?['默认','p1','p2','p3','p4']:['默认']
   const records=slots.map(slot=>({slot,r:get(prefix+tapKey533(k,slot))})).filter(x=>x.r?.id===d.id)
   if(!records.length){
     const wake=versioned('diag452'+k)
     const later=wake?.begin>=d.at&&wake.begin<=Date.now()
     rows.push(k+' · '+(later?'另有启动 '+stamp451(wake.begin)+' · '+(wake.source||'来源未知')+'，未匹配本轮':'未匹配本轮启动'))
     continue
   }
   for(const {slot,r} of records){
     const wait=Math.max(0,Math.round((r.begin-d.at)/1000))
     rows.push(k+(slot==='默认'?'':' '+slot)+' · '+r.stage+' '+stamp451(r.at)+(r.basic?' · 快照 '+stamp451(r.basic):'')+' · 启动等待 '+wait+' 秒')
   }
 }
 return rows.join('\n')
}

export function deliveryStatus546(){
 const ext=versioned('manual451.shortcut546'),last=versioned(deliveryKey546)
 const a=deliveryRows546(ext,'manual451.shortcut546.')
 const b=last?.id!==ext?.id?deliveryRows546(last,'manual451.received546.'):''
 return [a,b].filter(Boolean).join('\n\n')||'近 24 小时没有可核对的维护重载'
}
export function startWidget(family='systemLarge',slot='默认'){
  const size=family==='safe'?'精简':family==='systemExtraLargePortrait'?'竖屏':family==='systemLarge'?'大':family==='systemSmall'?'小':'中'
  const tapKey=tapKey533(size,slot)
  const begin=Date.now(),ticket=versioned('tap532.'+tapKey),global=versioned('quick451'),last=get('post452'+size)
  // WidgetKit may request a second timeline immediately after the explicit reload.
  const echo=ticket&&ticket.source==='基础按钮'&&recent(ticket.when,12000)&&!(global?.when>ticket.when)&&get('tap532.done.'+tapKey)?.id===ticket.id
  const click=size==='竖屏'&&ticket?.slot!==slot?null:queued532(tapKey)||(echo?ticket:null),q=click||global
  const expected=Number(versioned('next454'+size)?.date)||0
  // A real family click always wins. Older cross-family hints must not consume
  // a later maintenance dispatch or cause another stats read in this view.
  const dispatch=click&&click.source!=='下载轻测'?null:deliveryFor546(size,slot)
  const afterDispatch=(x:any)=>!dispatch||x?.when>=dispatch.at
  const direct=!!click||q?.id&&afterDispatch(q)&&recent(q.when,15000)&&q.id!==last?.id
  const reload=versioned('manual451.reload534')
  const linked=versioned('manual451.sync535')
  const automatic=!direct&&linked?.id&&afterDispatch(linked)&&recent(linked.when,12000)&&linked.when>Number(reload?.when||0)
  const peer=!direct&&!automatic&&reload?.id&&afterDispatch(reload)&&recent(reload.when,12000)
  // One WidgetKit wake may satisfy a download and a maintenance publication.
  // Preserve the tap ID, and acknowledge the maintenance ID only after validating the actual base.
  // A reload from a sibling can also deliver an outstanding maintenance frame.
  // Real base and ranking clicks still own their timeline.
  const handoff546=(!direct||q?.source==='下载轻测'||q?.source==='节点延迟')?dispatch:null
  const fast=direct||peer||automatic||!!handoff546
  const source=direct?q.source:automatic?'尺寸协同':peer?'疑似点击联动':handoff546?'维护同步':'常规'
  const tag=String(begin)+'-'+Math.random()
  if(['竖屏','小','中','大'].includes(size)){
    const a=get('wake500'+size)
    const history=[{at:begin,tag,targetAt:fast?0:expected,fast:!!fast,peer:!!peer,auto535:!!automatic,version:'5.2.53'},...(Array.isArray(a)?a:[])]
    let quick=0,regular=0
    memo('wake500'+size,history.filter(w=>recent(w?.at,86400000)&&(w.fast?++quick<=12:++regular<=120)))
  }
  const prev=get('diag452'+size)
  const cold=!versioned('boot500'+size)
  const interrupted=prev?.version==='5.2.53'&&prev.stage!=='已提交'&&prev.stage!=='启动卡'&&prev.begin<=begin-15000&&prev.begin>=begin-86400000
  const targetAt=fast?0:expected
  const lightTicket=click?.source==='下载轻测'?versioned('manual451.light549.'+tapKey):null
  const lightRev551=lightTicket?.id===click?.id?Number(lightTicket?.rev)||0:0
  const run={tapKey,lightRev551,staleTap:!!click?.stale,tapAt:click?.when||0,cold,interrupted,targetAt,version:'5.2.53',begin,tag,source,size,id:direct?q.id:automatic?linked.id:peer?reload.id:handoff546?.id||'',handoff546}
  memo('diag452'+size,{...run,stage:'已启动',steps:['启动']})
  if(handoff546)recordDelivery546(run,'已启动',0,false)
  return run
}
type Run=ReturnType<typeof startWidget>
function schedule(run:Run){
  const d=get('diag452'+run.size),priorTarget=versioned('next454'+run.size)
  const last=priorTarget?.version===run.version?priorTarget:null
  const now=Date.now(),previous=last?.date
  const auth=/授权|配置|先运行设置/.test(d?.mcp||'')
  const failed=!auth&&(d?.mcp!=='正常'||d?.stage==='执行异常'||d?.fallback&&['大','竖屏'].includes(run.size)||d?.cache==='写入失败')
  const count=failed?Math.min(5,1+(recent(last?.at,hour)?Number(last?.failures||0):0)):0
  const slow=/延后|失败|超时|预算|中断/.test(d?.note||'')||run.source==='版本升级'||run.source==='快照逾期'||run.source==='保存授权'
  const delays=slow&&!failed&&!auth?Math.min(4,1+(recent(last?.at,hour)?Number(last?.delays||0):0)):0
  const minutes=run.size==='竖屏'&&!get('post452竖屏')?.card&&!auth?5:auth?30:failed?[5,5,5,10,15,30][count]:d?.changed?5:slow?[5,5,10,15,30][delays]:15
  const behind=Number(d?.untested||0)
  const prevRounds=recent(last?.at,hour)?Number(last?.rounds)||0:0
  const eligible=behind>0&&!failed&&!auth
  const attempted=!d?.budgetSkip&&!!(d?.mediaBatch||d?.aiBatch)
  const rounds=d?.changed||d?.progress||!behind&&!d?.unresolved&&!d?.skipFill?0:
    attempted?Math.min(4,prevRounds+1):prevRounds
  const wait=rounds>=3?15:rounds>=2?10:5
  const fill=eligible||!!d?.unresolved&&!failed&&!auth
  const delay=d?.budgetSkip&&!auth&&!failed?5:fill?(eligible?wait:Math.min(15,Math.max(5,slow?minutes:10))):minutes
  let date=now+delay*60000
  if(!failed&&!auth&&d?.unresolved&&['大','竖屏'].includes(run.size)&&slow&&delays<3)date=Math.min(date,now+300000)
  if(run.tapAt&&run.size==='竖屏'&&!auth&&run.source==='基础按钮'&&!recent(savedBoard()?.at,600000))date=Math.min(date,now+120000)
  // Keep a 10-minute floor on 15-minute cadence to respect WidgetKit budget, and never cancel >15-minute backoff.
  if(!failed&&!auth&&delay<=15&&d?.basic>0&&d.basic<=now)date=Math.min(date,Math.max(now+600000,d.basic+900000))
  if(run.cold&&failed&&!auth&&!d?.basic)date=Math.min(date,now+60000)
  if((run.id||d?.skipFill&&(run.cold||run.interrupted))&&!failed&&!auth&&previous>0&&Number.isFinite(previous)&&previous<=now+900000&&!(d?.basic>0&&recent(d.basic,300000)))
    date=Math.min(date,previous>now?previous:now+60000)
  const rank=run.tapAt&&run.size==='竖屏'&&['节点流量','切换统计范围'].includes(run.source)?savedBoard():undefined
  if(!auth&&rank&&(rank.partial||rank.retryMissing))date=Math.min(date,now+120000)
  if(run.tapAt&&run.source!=='下载轻测'&&!auth&&(failed||!d?.basic||d.basic<run.tapAt||run.size==='竖屏'&&run.source!=='基础按钮'&&!(savedBoard()?.at>=run.tapAt)))date=Math.min(date,now+60000)
  // Do not drop a still-future module deadline just because base stats are new.
  if(!auth&&!failed&&previous>now&&previous<date&&d?.skipFill&&
     ['检测复查','待测补齐','预算补测','线路复核','补测退避'].includes(last?.why))
    return {date:Math.max(now+60000,Math.min(previous,d.retryAt>0?d.retryAt:Infinity)),delays,rounds,failures:count,why:'检测复查'}
  const retry=!auth&&!failed&&d?.retryAt>0&&d.retryAt<date
  if(retry)date=Math.min(date,Math.max(now+60000,d.retryAt))
  // Phase only the normal fifteen-minute plan, never pulling earlier than +10 min.
  const regular=!auth&&!failed&&!retry&&!fill&&!d?.changed&&!slow&&!d?.budgetSkip&&d?.basic>0&&
    d.basic<=now&&now-d.basic<900000&&delay===15&&date>=d.basic+900000&&
    (!run.id||!previous||previous>=d.basic+900000||recent(d.basic,300000))
  if(regular&&run.begin&&sizes501.includes(run.size)){
    const phase=['竖屏','大','中','小'].indexOf(run.size)*225000
    const slot=Math.floor((date-phase)/900000)*900000+phase
    // Never pull a regular target inside 10 minutes; overflow to the next 15-min slot (capped at +3m45s).
    date=slot>=now+600000?slot:Math.min(date+225000,slot+900000)
    if(d?.retryAt>now&&d.retryAt<date)return {date:Math.max(now+60000,d.retryAt),delays,rounds,failures:count,why:'检测复查'}
    return {date,delays,rounds,failures:count,why:'错峰刷新'}
  }
  return {date,delays,rounds,failures:count,why:retry?'检测复查':d?.budgetSkip&&!failed&&!auth?'预算补测':fill?(eligible?(rounds>=2?'补测退避':'待测补齐'):'线路复核'):auth?'等待授权':failed?'基础异常退避':d?.changed?'策略变化':slow?'诊断恢复':run.id?'快速刷新':'常规'}
}
export function nextRefresh(run:Run){return schedule(run).date}
const sizes501=['小','中','大','竖屏']
// A foreground recovery can replace the very record the user came to inspect.
function overdue535(size:string,p:any,now=Date.now()){
 if(!p?.card||p.version!=='5.2.53'||!p.basic||p.basic>now-300000)return false
 const plan=versioned('next454'+size)
 if(!Number.isFinite(plan?.at)||!Number.isFinite(plan?.date)||plan.date<=0||plan.date<p.basic||plan.at<p.begin)return false
 return plan.date<=now
}
function hold536(size:string,p:any,now:number){
 const n=versioned('next454'+size)
 return p?.version==='5.2.53'&&n?.at>=p.begin&&n.date>now&&n.date<=now+1800000&&
   (n.why==='等待授权'||n.why==='基础异常退避'||n.failures>0)
}
function saveBefore535(){
 const at=Date.now()
 const lines:string[]=[]
 for(const k of sizes501){
   const d=get('diag452'+k),p=get('post452'+k),plan=get('next454'+k)
   if(!d?.begin&&!p?.at)continue
   const target=plan&&p&&plan.version===p.version&&plan.at>=p.begin&&!(d?.begin>p.begin)?plan.date:0
   const msg=d?.begin>Number(p?.begin||0)?'启动后未见同轮提交':
     !p?.card||p.fallback?'未见完整布局':
     target&&target<=at&&!(d?.begin>=target)?'目标已过 '+Math.floor((at-target)/60000)+' 分钟，未见后续启动':
     p.returnedAt?'提交已返回，需核对桌面':'已请求提交，返回未确认'
   lines.push(k+' · '+(p?.version||d?.version||'未知版本')+' · '+msg+
     '\n启动 '+stamp451(d?.begin)+' · 提交 '+stamp451(p?.at)+
     '\n快照 '+stamp451(p?.basic)+' · 目标 '+stamp451(target))
   if(watched527(k)&&!inactive528(k)&&p?.version==='5.2.53'&&recent(p.at,86400000)&&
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
    if(!sizes501.some(k=>{const p=get('post452'+k);return watched527(k)&&!inactive528(k)&&p?.version&&p.version!=='5.2.53'&&recent(p.at,86400000)}))return false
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
function inactive528(k:string){
 const p=get('post452'+k),d=get('diag452'+k)
 return (k==='小'||k==='中')&&!!p?.version&&p.version!=='5.2.53'&&!recent(Math.max(d?.begin||0,p.at||0),3600000)
}
export function upgradeRequest(){
  const now=Date.now()
  if(recent(get('upgrade5253')?.when,300000))return false
  const seen=sizes501.filter(watched527).filter(k=>recent(get('post452'+k)?.at,86400000)||recent(get('diag452'+k)?.begin,86400000))
  const due=seen.filter(k=>{
    if(inactive528(k))return false
    // Background peer backoff must not block a foreground check (5 min cooldown).
    const d=get('diag452'+k),p=get('post452'+k)
    if(hold536(k,p,now)||d?.version==='5.2.53'&&d.stage!=='已提交'&&recent(d.begin,15000))return false
    return (d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0))||p?.version!=='5.2.53'||!p.card||overdue535(k,p,now)||!recent(p.basic,1200000)||!recent(p.at,1200000)
  })
  if(!due.length&&(seen.length||!sizes501.some(watched527)||sizes501.some(k=>!watched527(k)&&recent(get('post452'+k)?.at,86400000))))return false
  memo('upgrade5253',{when:now})
  if(!recent(versioned('quick451')?.when,15000))fastNext(!seen.length||due.some(k=>get('post452'+k)?.version!=='5.2.53')?'版本升级':'快照逾期')
  return true
}
function recordRegular(now:number,ok:boolean,prior:any){
  const h=regularHistory(prior.size)
  const next=[{at:now,mem:prior.cache==='已写入'?prior.mem:undefined,media:prior.mediaBatch,ai:prior.aiBatch,begin:prior.begin,targetAt:prior.targetAt,version:prior.version,ok,reused:prior.cache==='首屏复用'||prior.cache==='复用共享快照'||prior.cache==='优先渲染',note:prior.note||'未确认',basic:prior.basic||0},...h]
  savePoints514(prior.size,next)
  const expired=next[12]
  if(expired&&expired.version!==prior.version&&expired.targetAt>0)archiveLag519(prior.size,expired.version,next)
  
  memo('regularLog474'+prior.size,next.slice(0,12))
}
function regularHistory(size='大'):any[]{
  const h=get('regularLog474'+size)
  return Array.isArray(h)?h.filter(x=>x&&recent(x.at,86400000)).slice(0,12):[]
}
export function markWidget(run:Run,stage:string,info:any={}){
  const key='diag452'+run.size
  const prior=get(key)
  const now=Date.now()
  if(run.tapAt&&run.source==='下载轻测'&&(stage==='简化提交失败'||stage==='已提交'&&info.fallback)){
    const receipt='tap532.done.'+run.tapKey,done=get(receipt)
    if(versioned('tap532.'+run.tapKey)?.id===run.id&&(!done||done.id!==run.id||done.tag===run.tag||done.failed))
      memo(receipt,{id:run.id,tag:run.tag,at:now,failed:true,state:'正式界面提交异常，等待重载'})
  }
  if(stage==='简化提交失败'&&run.handoff546)recordDelivery546(run,'提交异常',0,false)
  if(stage==='已提交'){
    if(run.handoff546){
      const own=prior?.tag===run.tag
      const basic=own?prior.basic:info.tapBasic
      const valid=own?!prior.fallback&&prior.mcp==='正常'&&prior.cache!=='写入失败':run.size==='竖屏'&&!!basic
      const part=run.handoff546.partAt
      const partOK=part&&own&&prior.part553===part&&info.card&&!info.fallback&&!prior.fallback&&
        run.handoff546.epoch===epoch525()&&!beforeReset(part)&&!hidden521(part)&&get('partial520')?.at===part
      const matching=!part&&(run.source!=='下载轻测'||fits546(run.handoff546,previousBase()))
      const ok=matching&&!!info.card&&!info.fallback&&valid&&basic>=run.handoff546.basic&&
        run.handoff546.epoch===epoch525()&&!beforeReset(run.handoff546.basic)&&!hidden521(basic)
      recordDelivery546(run,partOK?'已发起分项提交':ok?'已发起提交':info.fallback?'简化提交':'未取得本轮快照',basic||0,!!(partOK||ok))
    }
    if(run.tapAt&&info.card&&!info.fallback&&versioned('tap532.'+run.tapKey)?.id===run.id){
      const own=prior?.tag===run.tag
      if(!own&&!info.tapBasic)return
      const updated=own?prior.basic>=run.tapAt&&prior.mcp==='正常'&&prior.cache!=='写入失败':info.tapBasic>=run.tapAt
      const board=run.source==='节点流量'||run.source==='切换统计范围'
      const state=run.source==='下载轻测'?lightReceipt549(run,info):!updated?'基础未更新，检查读取与授权':board&&(info.boardPending||!(info.boardAt>=run.tapAt))?'基础已更新，排行待复核':'已有新采样，待核对桌面'
      const key='tap532.done.'+run.tapKey
      const pending=run.lightRev551>0&&!(info.speed?.rev>=run.lightRev551)
      const last=get(key)
      // Do not consume the tap on a stale read or regress a concurrent success.
      if(!pending||last?.id!==run.id||last.failed)memo(key,{id:run.id,tag:run.tag,at:now,state,failed:pending})
    }
    const wakes=get('wake500'+run.size)
    if(Array.isArray(wakes))memo('wake500'+run.size,wakes.map(w=>w?.tag===run.tag?
      {...w,returned:!info.preparedOnly,card:!!info.card,snapshot:!!info.card&&!info.fallback&&!prior?.fallback&&!!prior?.basic&&prior.tag===run.tag&&prior.mcp==='正常'&&prior.cache!=='写入失败'&&recent(prior.basic,900000),skip:!!prior?.budgetSkip&&prior.tag===run.tag}:w))
    if(info.card&&prior?.tag===run.tag&&prior.mcp==='正常'&&prior.cache!=='写入失败'&&!prior.fallback&&!info.fallback&&recent(prior.basic,1200000)){
      const key='peer5253'+run.size,p=get(key)
      if(!info.preparedOnly&&p?.waiting&&p.at<=run.begin&&advanced537(p,{...info,basic:prior.basic}))memo(key,{...p,waiting:false,attempts:0,answers:(p.answers||0)+1,answered:now})
    }
    if(prior?.tag!==run.tag)return
    const date=info.date||nextRefresh(run)
    const plan=schedule(run)
    memo('next454'+run.size,{...plan,version:run.version,date,at:now,why:date<plan.date-1500?(info.trigger||'提前调度'):plan.why})
    if(['小','中','大','竖屏'].includes(run.size)&&prior?.tag===run.tag){
      const ok=prior.mcp==='正常'&&prior.cache!=='写入失败'&&!prior.fallback&&!info.fallback&&(!!info.card||['小','中'].includes(run.size))
      if(!run.id&&!info.fallback)recordRegular(now,ok,prior)
      if(!run.id&&ok&&prior.cache!=='首屏复用'&&prior.cache!=='复用共享快照'&&prior.cache!=='优先渲染')memo('regular474'+run.size,{at:now,version:run.version})
      memo('log474'+run.size,[{at:now,source:run.source,reused:prior.cache==='首屏复用'||prior.cache==='复用共享快照'||prior.cache==='优先渲染',ok,ms:now-run.begin,note:prior.note||'未确认'},...history453(run.size)].slice(0,12))
    }
    const prev=get('post452'+run.size)
    if((!prev||prev.begin<=run.begin)&&get(key)?.tag===run.tag)memo('post452'+run.size,{...run,peerValid:!!info.card&&prior.mcp==='正常'&&prior.cache!=='写入失败'&&!prior.fallback&&!info.fallback&&recent(prior.basic,1200000),preparedOnly:!!info.preparedOnly,fallback:!!info.fallback,at:now,basic:prior.basic||0,boardAt:info.boardAt||0,coverageAt:info.coverageAt||0,coverage:info.coverage,latencyAt:info.latencyAt,speed:info.speed,yt:info.card?prior.yt||'':'',card:info.card||'',id:run.id||prev?.id||''})
  }
  if(prior?.tag!==run.tag)return
  const steps=[...(Array.isArray(prior.steps)?prior.steps:[]),(stage==='已提交'?(info.preparedOnly?'发起提交':'提交返回'):stage)+' '+(now-run.begin)+'ms'].slice(-14)
  memo(key,{...prior,...info,steps,stage,ms:now-run.begin})
  if(info.note&&info.note!=='正常')memo('lastIssue451',{at:now,note:info.note})
}
const stamp451=(n:number)=>n?new Date(n).toLocaleString('zh-CN'):'暂无'
export function cardLabel(lat:any,down:any){
  const delay=/^\d+ ms$/.test(lat?.value)?lat.value+' '+lat.time:['复用','超时'].includes(lat?.value)?lat.value+' '+lat.time:'无有效延迟'
  const speed=down?.ok?(down.old?'历史 ':down.deep?'深测 ':'轻测 ')+down.value+' Mbps '+down.time:'无有效下载'
  return delay+' · '+speed
}
export function priorBinding470(){
  try{
    const legacy=prefix.replace('.470.','.42.')
    const d=JSON.parse(vault.get(legacy+'diag452大')||'null')
    const p=JSON.parse(vault.get(legacy+'post452大')||'null')
    if(!d&&!p)return '旧版 · 未读到旧记录，可能受脚本存储隔离影响'
    const ver=(v:any)=>/^4\.\d+\.\d+$/.test(String(v))?String(v):'未知'
    const state=!d?'缺少启动记录':!p||d.begin>p.at?'该次启动尚无提交记录':!p.card?'简化界面':'已有提交记录'
    return '旧版大组件 · '+state+'\n启动 '+ver(d?.version)+' '+stamp451(d?.begin)+' · 提交 '+ver(p?.version)+' '+stamp451(p?.at)
  }catch{return '旧版 · 无法读取旧记录'}
}
export function binding470(){
  const hm=(n:number)=>n?new Date(n).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—'
  return sizes501.map(k=>{
    const d=get('diag452'+k),p=get('post452'+k)
    if(!watched527(k))return k+' · 已忽略自动恢复'
    if(!d&&!p)return k+' · 无记录'
    if(!recent(Math.max(d?.begin||0,p?.at||0),86400000))return k+' · 长期未活动 · '+stamp451(p?.at||d?.begin)
    if((k==='小'||k==='中')&&p?.version&&p.version!=='5.2.53'&&!recent(Math.max(d?.begin||0,p.at||0),3600000))return k+' · 一小时内未活动 · '+p.version+' · '+hm(p.at)
    const state=d?.begin>=Number(p?.begin||0)&&d?.stage!=='已提交'?(recent(d.begin,15000)?'执行中':'未确认提交'):!p?.card?'无正式卡片':p.version!=='5.2.53'?'旧版提交':(!recent(p.basic,1200000)||!recent(p.at,1200000))?'快照逾期':p?.preparedOnly?'已发起提交':'提交返回'
    const pending=d?.tag&&p?.tag&&d.tag!==p.tag&&d.begin>=p.begin&&d.stage!=='已提交'
    return k+' · '+(pending?'本轮 '+state+'（'+d.stage+'）':'上次记录 '+state)+' · 启动 '+(d?.version||'—')+' '+hm(d?.begin)+(pending?' · 上轮提交 ':' · 提交 ')+(p?.version||'—')+' '+hm(p?.at)+' · 快照 '+hm(p?.basic)
  }).join('\n')
}
function latencySync492(rows:any[]|null){
  const ref=measurement(rows)
  return ['主线路延迟 · 当前快照 '+(ref.at?ref.value+' · '+stamp451(ref.at):'未取得匹配样本'),
    ...['小','中','大','竖屏'].map(k=>{
      const p=get('post452'+k)
      const msg=p?.latencyAt==null?'无新版记录':!ref.at?'无匹配样本':p.latencyAt===ref.at?'与快照一致':ref.at>p.begin?'等待新提交':p.latencyAt?'记录不同':'未读到样本'
      return k+' · '+msg+(p?.latencyAt?' · '+stamp451(p.latencyAt):'')
    })]
}
function speedSync491(rows:any[]|null){
  const ref=speedStamp491()
  const current=speedReading(rows)
  const label=!ref?'暂无':(ref.deep?'深测 ':'轻测 ')+stamp451(ref.at)+(ref.ok?ref.rev!==ref.at?' · 失败后保留':'':' · 未完成')
  return ['下载测速共享记录  '+label,...['大','竖屏'].map(k=>{
    const post=get('post452'+k),s=post?.speed
    const status=!s?'无新版读取记录':!ref?'无共享结果':ref.at<=Date.now()-86400000?'结果过期':
      current.reason==='线路不符'?'线路不符':!current.revision?'线路待核对':s.rev===ref.rev?s.reason:
      post.begin<ref.rev?'等待新提交':s.rev?'仍为旧结果':s.reason
    return k+' · '+status+(s?.rev?' · 记录 '+stamp451(s.rev):'')
  })]
}
export function probeText(){
 const r=get('manual451.probe')
 return r?'收到 '+r.count+' 次 · '+new Date(r.at).toTimeString().slice(0,8):'尚未收到自检点击'
}
export function recordProbe(){
 const key='manual451.probe'
 const count=(Number(get(key)?.count)||0)+1
 return memo(key,{at:Date.now(),count})&&get(key)?.count===count
}
export const modes527=['标准','稳定','诊断']
export function portraitMode527(){
 const n=get('portrait527.mode')
 return n===1||n===2?n:0
}
export function setPortrait527(n:number){
 return Number.isInteger(n)&&n>=0&&n<=2&&memo('portrait527.mode',n)&&portraitMode527()===n
}
export function enabled527(k:string){return get('watch527.'+k)!==false}
export function watched527(k:string){return !(k==='竖屏'&&portraitMode527()===2)&&enabled527(k)}
export function watch527(k:string,on:boolean){return sizes501.includes(k)&&memo('watch527.'+k,on)}
export function request527(){
 const at=Date.now()
 // Explicit recovery is independent of the automatic retry counters.
 if(!memo('portrait528.ask',{at}))return '恢复请求未保存'
 fastNext('竖屏恢复')
 return '已登记竖屏恢复，等待系统启动'
}
export function wants527(slot:string){
 const a=get('portrait528.ask')
 return recent(a?.at,1200000)&&!(get('portrait528.done.'+slot)?.begin>=a.at)
}
export function slot527(s:string){
 return /^p[1-4]$/.test(s)?s:'默认'
}
export function code530(){return get('portrait530.code')===true}
export function toggle530(on:boolean){return memo('portrait530.code',on)&&code530()===on}
function history530(slot:string):any[]{
 const a=get('portrait530.log.'+slot)
 return Array.isArray(a)?a.filter(x=>x&&Number.isFinite(x.begin)&&Number.isFinite(x.end)&&recent(x.end,48*3600000)).slice(0,96):[]
}
export function summary530(){
 const lines:string[]=[]
 for(const slot of ['默认','p1','p2','p3','p4']){
  const rows=history530(slot),last=rows[0],seen=get('portrait528.seen.'+slot)
  if(!last)continue
  const regular=rows.filter(x=>x.normal&&x.version===last.version&&recent(x.begin,86400000))
  const gaps:number[]=[]
  for(let i=1;i<regular.length;i++)gaps.push((regular[i-1].begin-regular[i].begin)/60000)
  gaps.sort((a,b)=>a-b)
  const n=gaps.length,age=(Date.now()-last.end)/60000
  const level=[120,60,30].find(m=>age>=m)
  lines.push(slot+' · 最近提交 '+stamp451(last.end)+' · 下次目标 '+stamp451(last.target))
  if(level)lines.push('超过 '+level+' 分钟无新提交，请核对桌面和绑定')
  lines.push(seen?'人工确认 '+(seen.version||'旧记录')+' · '+seen.code+' · '+stamp451(seen.at):'尚无人工确认')
  if(last.code&&seen?.begin!==last.begin){
   const pending=rows.filter(x=>x.code&&x.begin>Number(seen?.begin||0))
   const wait=[120,60,30].find(m=>Date.now()-pending[pending.length-1]?.end>=m*60000)
   lines.push(wait?'已至少 '+wait+' 分钟未人工核对，不能据此判断桌面卡住':'最新显示码待核对')
  }
  lines.push('v'+last.version+' 近24小时 · '+(n?'常规启动 '+n+' 段 · 中位 '+((gaps[(n-1)>>1]+gaps[n>>1])/2).toFixed(1)+' · 最长 '+gaps[n-1].toFixed(1)+' 分钟':'常规样本不足'))
  for(const r of rows.slice(0,6))lines.push(stamp451(r.end)+' · '+r.version+' '+(r.code||'')+' · '+r.source+' · 快照 '+stamp451(r.basic))
 }
 return lines.join('\n')||'暂无完整提交记录'
}
export function trace527(slot:string,begin:number,phase:string,extra:any={}){
 const key='portrait528.run.'+slot,prior=get(key),now=Date.now()
 if(prior?.begin>begin)return
 const data={...(prior?.begin===begin?prior:{}),...extra,version:'5.2.53',begin,phase,ms:now-begin}
 if(phase==='开始读取')data.strikes=extra.interrupted?Number(prior?.strikes||0)+1:0
 if(phase==='提交返回'||phase==='发起提交')data.strikes=0
 memo(key,data)
 if((phase==='发起提交'||phase==='提交返回'&&!prior?.preparedOnly)&&data.mode!=='诊断'&&!data.preview&&!data.boardError){
   memo('portrait528.done.'+slot,data)
   const row={begin,end:now,version:'5.2.53',source:data.source||'常规',normal:data.normal===true,basic:data.basic,target:data.target,code:data.code}
   memo('portrait530.log.'+slot,[row,...history530(slot).filter(x=>x.begin<begin)].slice(0,96))
 }
}
export function controls531():number{
 const n=get('manual451.portraitControl531')
 return [1,2,3].includes(n)?n:0
}
export function choose531(n:number){
 return [0,1,2,3].includes(n)&&memo('manual451.portraitControl531',n)&&controls531()===n
}
export function links528(){return get('portrait528.links')===true}
export function setLinks528(on:boolean){return memo('portrait528.links',on)&&links528()===on}
export function shown528(){
 return ['默认','p1','p2','p3','p4'].map(slot=>{
  const x=get('portrait528.run.'+slot)
  if(x?.version!=='5.2.53'||x?.preview||x?.boardError||!x?.code||!['发起提交','提交返回'].includes(x.phase)||!recent(x.begin,86400000))return null
  return {slot,code:x.code,begin:x.begin,confirmed:get('portrait528.seen.'+slot)?.begin===x.begin}
 }).filter(Boolean)
}
export function confirm528(slot:string,begin:number,code:string){
 const x=shown528().find(t=>t?.slot===slot&&t.begin===begin&&t.code===code)
 if(!x)return '提交已变化，请重新核对桌面显示码'
 return memo('portrait528.seen.'+slot,{begin,code,version:'5.2.53',at:Date.now()})?'已记录人工确认 '+slot+' · '+code:'保存失败'
}
export function detail527(){
 const ask=get('portrait528.ask')?.at
 const lines=['最近申请 '+stamp451(ask)+' · 仅记录脚本提交，桌面请核对版本和时刻']
 for(const key of ['默认','p1','p2','p3','p4']){
   const t=get('portrait528.run.'+key)
   if(!t)continue
   const age=t.basic&&t.begin+t.ms>=t.basic?Math.floor((t.begin+t.ms-t.basic)/1000)+' 秒':'—'
   lines.push(key+' · '+stamp451(t.begin)+' · '+t.phase+' · '+t.ms+' ms',
      (t.mode||'准备中')+' · '+(t.reason||'')+' · '+(t.source||'常规'),
      '基础 '+stamp451(t.basic)+' · '+(t.owner||'来源未确认')+' · 数据年龄 '+age,
      '排行 '+stamp451(t.board)+' · IP '+stamp451(t.ip)+' · 平台最近写入 '+stamp451(t.platform))
   if(t.strikes>=2)lines.push('连续两次未完成提交，请尝试稳定绘制或精简原生。')
   if(t.boardError)lines.push('排行组装异常，已单独降级，请检查节点明细')
   if(t.dim)lines.push('竖屏 '+t.dim+' · '+(t.rows??'—')+' 行 · 平台图标 '+(t.icons??'—')+' · '+(t.interaction||'—'),
     '读取 '+(t.readMs??'—')+' ms · 组装 '+(t.buildMs??'—')+' ms · 提交 '+(t.submitMs??'—')+' ms')
   if(t.code){
     const seen=get('portrait528.seen.'+key)
     lines.push('显示码 '+t.code+' · '+(seen?.begin===t.begin?'已人工确认':['发起提交','提交返回'].includes(t.phase)?'待核对桌面，若不一致请测试 safe':'尚未完成正式提交'))
   }else lines.push('未标记实例，无法核对桌面。可将组件参数改为 p1。')
   if(ask&&t.begin<ask)lines.push('此实例在申请后尚无新启动')
 }
 return lines.join('\n')
}
function priority527(){
 const t=get('manual451.priority')
 return t?.until>Date.now()&&t.until-Date.now()<=20000
}
export function begin527(){
 const tag=Date.now()+'-'+Math.random()
 memo('manual451.priority',{tag,until:Date.now()+16000})
 return tag
}
export function end527(tag:string){
 if(get('manual451.priority')?.tag===tag)memo('manual451.priority',null)
}


export function openTap(){return get('manual451.openTap')===true}
export function setOpenTap(value:boolean){return memo('manual451.openTap',value)&&openTap()===value}
export function noteTap(tag:string,name:string,phase:string,detail=''){
 // reloadAll can also wake the three untapped families. Tag the short window as inferred.
 if(phase==='请求重载')memo('manual451.reload534',{id:tag,when:Date.now(),version:'5.2.53'})
 if(phase==='桌面重载失败'&&get('manual451.reload534')?.id===tag)memo('manual451.reload534',null)
 const prior=get('manual451.tap')
 if(phase!=='收到点击'&&prior?.tag!==tag)return
 const at=Date.now()
 const steps=phase==='收到点击'?[]:(prior?.steps||[])
 memo('manual451.tap',{tag,name,phase,detail,at,steps:[...steps,{at,phase}].slice(name==='下载轻测'?-10:-6)})
}
export function tapInfo(){
 const r=get('manual451.tap')
 return (r?'最近桌面操作 · '+r.name+' · '+stamp451(r.at)+'\n'+(r.steps?.map((x:any)=>stamp451(x.at)+' '+x.phase).join('\n')||r.phase)+(r.detail?' · '+r.detail:''):'尚未收到桌面操作')+lastLight549()
}
export function diagnostics(){
  const d=['大','竖屏','小','中'].map(k=>get('diag452'+k)).filter(Boolean).sort((a,b)=>b.begin-a.begin)[0]
  const size=d?.size||'大'
  const b=previousBase(),task=get('work451'),q=versioned('quick451'),p=get('post452'+size)
  const log=history453(size),regular=regularHistory(size).filter(x=>x.version==='5.2.53'),dueAt=versioned('next454'+size)?.date
  const latest=regular[0]?.at
  const routes=b&&cachedRoutes(b),exit=routes&&item(routes,'ip'),dnsSample=routes&&item(routes,'dns')
  const age=(at:number)=>at&&at<=Date.now()?Math.floor((Date.now()-at)/60000)+' 分钟前':'暂无'
  const health=['正常','注意','过期或无数据'][healthLevel(b?.when,d?.mcp!=='正常'||d?.cache==='写入失败')]
  const rows=previousBase()?.rows||null
  const cache=rows?cardLabel(measurement(rows),speedReading(rows)):'暂无有效基础快照'
  return [
    tapInfo(),
    '设置 5.2.53 · '+size+'组件启动 '+(d?.version||'旧版或未知')+' · 提交 '+(p?.version||'旧版或未知'),
    '隧道运行 '+uptime518(b?.st?.uptimeSeconds)+' · 快照时长 · 维护入口 '+(maintenanceOn()?'允许':'关闭'),
    '本轮尝试 流媒体 '+(d?.mediaBatch||0)+' · AI '+(d?.aiBatch||0)+' · 成功写入 '+(d?.progress||0)+' · 可补测 '+(d?.untested??'—')+' · '+(task?.note||'暂无'),
    moduleLog(),peerStatus(),platformCoverage(b),
    '分区刷新  '+(get('zone480')?.note||'暂无')+' · '+stamp451(get('zone480')?.when),
    ...['小','中','大','竖屏'].map(k=>{
      const a=get('post452'+k),n=versioned('next454'+k)
      const reg=regularHistory(k).filter(x=>x.version==='5.2.53')
      const gaps=reg.slice(1,5).map((x,i)=>Math.round((reg[i].at-x.at)/6000)/10)
      const last=reg[0]
      const delta=last?.targetAt&&last.begin?Math.round((last.begin-last.targetAt)/6000)/10:null
      const late=delta==null?'':delta>0?' · 晚 '+delta+' 分':delta<0?' · 早 '+(-delta)+' 分':' · 按目标启动'
      const detail=last?(last.ok?last.reused?'复用':'完整':'降级'):'暂无'
      return k+' · '+(a?.version||'未提交')+' · 快照 '+stamp451(a?.basic)+' · 提交 '+stamp451(a?.at)+' · 目标 '+stamp451(n?.date)+(n?.why?' · '+n.why:'')+(n?.rounds?' · 无进展 '+n.rounds+(n.rounds>=4?'＋':'')+' 轮':'')+'\n最近常规 '+detail+late+(last?.media!=null?' · 入队 流媒体 '+last.media+' / AI '+last.ai:'')+' · 间隔（分钟） '+(gaps.join(' / ')||'等待两次提交')
    }),
    ...latencySync492(rows),
    ...speedSync491(rows),
    '本版近 24 小时 · 每种尺寸最多保留 120 条常规启动记录，另存 12 条快速启动记录。距今单列，不计入已完成间隔。',
    ...sizes501.map(k=>{
      const a=get('wake500'+k)
      const wakes=(Array.isArray(a)?a:[]).filter(x=>recent(x?.at,86400000)&&!x.fast&&x.version==='5.2.53')
      const times=Array.from(new Set<number>(wakes.map(x=>Number(x.at)))).sort((a,b)=>b-a)
      const gaps=times.slice(1).map((t,i)=>times[i]-t)
      const ordered=gaps.slice().sort((a,b)=>a-b)
      const n=ordered.length
      const fmt=(ms:number)=>Math.round(ms/6000)/10
      const since=times.length?' · 距今 '+fmt(Date.now()-times[0])+' 分':''
      const stats=n>=1?' · 中位 '+fmt((ordered[Math.floor((n-1)/2)]+ordered[Math.floor(n/2)])/2)+' · 最长 '+fmt(ordered[n-1])+' · 共 '+n+' 段':n?' · 最长 '+fmt(ordered[n-1])+' · 共 '+n+' 段，待累计':''
      return k+'常规启动间隔（分，含未提交） '+(gaps.slice(0,6).map(fmt).join(' / ')||'不足两次')+stats+since
    }),
    binding470(),
    ...sizes501.map(k=>{
      const d=get('diag452'+k),p=get('post452'+k),t=versioned('next454'+k)?.date
      if(!d&&!p)return ''
      const lag=Number(t)>0&&Date.now()>t?Math.floor((Date.now()-t)/60000):0
      const state=d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0)?(recent(d.begin,15000)?'执行中':'未确认提交 · '+(d.stage||'未知阶段')):lag>0&&d?.begin<t?'目标已过 '+lag+' 分，未记录后续启动':p?.version!=='5.2.53'?'检查版本绑定':!recent(p.basic,1200000)?'数据逾期':p?.preparedOnly?'已发起提交，桌面待确认':'提交已返回，桌面显示待确认'
      return k+' · '+state
    }),
    ...['竖屏'].map(size=>get('diag452'+size)).filter(x=>x?.steps?.length).map(x=>x.size+' Radar '+x.version+' · '+x.steps.join(' → ')),
    'Radar '+size+'组件阶段  '+(d?.steps||[]).join(' → '),
    '升级请求  '+stamp451(get('upgrade5253')?.when),
    p?.version!=='5.2.53'?d?.version==='5.2.53'?'新版已启动，尚无新版提交':'尚无新版组件启动记录，请核对桌面绑定':!p.card?'上次提交为简化界面':d?.begin>p.at?'本轮已启动，尚未提交':'已发起提交 5.2.53，桌面显示请核对版本号',
    '基础缓存  '+(d?.cache||'未确认')+' · '+stamp451(d?.cacheAt),
    '刷新安排  '+(versioned('next454'+size)?.why||'未知')+' · 连续基础失败 '+(versioned('next454'+size)?.failures||0)+' 次',
    '基础快照健康  '+health+(b?.when?' · '+Math.floor((Date.now()-b.when)/60000)+' 分钟前':''),
    size+'组件提交所用快照  '+stamp451(p?.basic)+' · '+age(p?.basic),
    '下次请求目标  '+stamp451(dueAt)+(dueAt&&Date.now()>dueAt?' · 已过目标 '+Math.floor((Date.now()-dueAt)/60000)+' 分钟':''),
    '最近常规提交  '+age(latest)+' · 24 小时内最近 '+regular.length+' 次（上限 12）',
    '常规间隔（新到旧，分钟）  '+(regular.slice(1).map((x,i)=>Math.round((regular[i].at-x.at)/6000)/10).join(' / ')||'等待两次常规提交'),
    size+'组件启动  '+stamp451(d?.begin)+' · '+(d?.source||'暂无'),
    '调用界面提交  '+stamp451(d?.calling),
    size+'组件提交  '+stamp451(p?.at)+' · '+(p?.source||'暂无'),
    '最近常规完整读取并提交  '+stamp451(versioned('regular474'+size)?.at),
    '中 / 小提交  '+stamp451(get('post452中')?.at)+' / '+stamp451(get('post452小')?.at),
    '基础快照  '+stamp451(b?.when),
    '阶段  '+(d?.stage||'等待桌面调度')+' · '+(d?.ms??0)+' ms',
    'MCP  '+(d?.mcp||'未确认')+(d?.note&&d.note!=='正常'?' · '+d.note:''),
    '出口最近确认  '+stamp451(exit?.ip?(exit.checked||exit.when):0),
    'IP  '+stamp451(exit?.when)+' · DNS  '+stamp451(dnsSample?.when),
    '队列核对时间  '+stamp451(task?.when),
    '可补测平台  '+(task?.pending??'—')+' · 另待核对 '+(task?.missing??'—')+' · '+(task?.note||'尚未核对'),
    '最近异常  '+(get('lastIssue451')?.note?stamp451(get('lastIssue451').at)+' · '+get('lastIssue451').note:'暂无'),
    '最近基础按钮  '+(get('manual451')?.message||'未使用'),
    '测速缓存（快照节点）  '+cache,
    size+'组件提交值  '+(p?.card||'暂无'),
    'YouTube 提交  '+(p?.yt||'暂无'),
    q?.id?'最近请求  '+stamp451(q.when)+' · '+q.source+' · '+(p?.id===q.id?'已提交':recent(q.when,300000)?'等待大组件':'未收到快速提交'):'',
    'Radar '+size+'提交记录（最近 24 小时，最多 12 次）',
    ...log.map((x,i)=>stamp451(x.at)+' · '+x.source+' · '+(x.reused?'复用快照':x.ok?'基础完整':'降级')+' · '+x.ms+' ms'+(log[i+1]?' · 间隔 '+Math.round((x.at-log[i+1].at)/60000)+' 分钟':'')+(x.note==='正常'?'':' · '+x.note))
  ].filter(Boolean).join('\n')
}
// Keep the revocation boundary even after access is restored.
export function hidden521(at:number){
  const gate=get('access521')
  return gate?.disabled||get('part520.stats')?.disabled||!!gate?.cutoff&&at<=gate.cutoff
}
// Only merge a coherent set of module snapshots, never promote it to a complete sample.
function peer521(b:any){
  const p=get('partial520')
  if(!p?.times||p.version!=='5.2.53'||!recent(p.at,1800000)||p.at<=(b?.started??b?.when??0)||beforeReset(p.at))return
  const data:any={}
  for(const k of ['st','rows','stats','mm']){
    if(!p.times[k])continue
    const x=get('part520.'+k)
    if(!x?.value||x.at!==p.times[k]||beforeReset(x.at)||!recent(x.at,1800000))return
    if(k!=='st'&&(!data.st?.startedAt||x.tunnel!==data.st.startedAt||x.scope!==scopeKey(data.st)))return
    data[k]=x.value
  }
  if(!data.st||!data.rows||p.times.st!==p.at||p.times.rows!==p.at)return
  if(data.stats&&hidden521(p.times.stats))return
  return {...data,started:p.at,partAt:p.times.stats||p.at,times:p.times,when:0,complete:false,changed502:true,issue:p.tip}
}
export function latest502(run:Run,b:any){
  const n=previousBase()
  if(b?.stats?.epoch525&&b.stats.epoch525!==epoch525())return {...b,stats:null,complete:false,when:0,partAt:0,times:{},changed502:true}
  const peer=peer521(b)
  if(peer&&(!n||peer.started>n.started)){
    const routes=cachedRoutes(peer)
    markWidget(run,'对齐分项',{basic:0,mcp:'部分成功',cache:'分项读取',cacheAt:peer.partAt})
    return {...peer,report:routes&&['大','竖屏'].includes(run.size)?report(routes):null,paths:routes?.paths||[]}
  }
  if((!n||n.started<b?.started)&&b?.stats&&hidden521(b.stats.at510??b.started??0)&&!beforeReset(b.started??b.when)){
    markWidget(run,'统计停用',{basic:0,mcp:'部分成功',cacheAt:0})
    return {...b,stats:null,complete:false,when:0,partAt:b.times?.st||b.started||0,times:{st:b.started}}
  }
  if((!n||n.started<b?.started)&&b&&beforeReset(b.started??b.when)){markWidget(run,'隧道已切换',{basic:0,mcp:'降级',note:'等待新隧道快照'});return {...b,changed502:true,complete:false,rows:null,st:null,stats:null,mm:null,report:null,paths:[],when:0,partAt:0,times:{}}}
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&['小','中'].includes(run.size)&&!b.report?.routeUnverified){
    const paths=cachedRoutes(n)?.paths
    if(paths&&[6,4,1,9].some(i=>paths[i]!==b.paths?.[i]))return {...b,paths,changed502:true}
  }
  if(n&&b?.complete&&n.when===b.when&&n.started===b.started&&n.stats?.neId===b.stats?.neId&&['大','竖屏'].includes(run.size)&&!b.report?.routeUnverified&&n.rows&&b.rows&&scopeKey(n.st)===scopeKey(b.st)&&selection(n.rows)===selection(b.rows)){
    const routes=cachedRoutes(n)
    if(routes){
      const current=report(routes)
      if((current.ipChecked||0)>(b.report?.ipChecked||0)||(current.dnsWhen||0)>(b.report?.dnsWhen||0)||current.entries.some((e,i)=>e&&e.when>(b.report?.entries?.[i]?.when||0))){
        const q=backlog(routes)
        markWidget(run,'对齐检测结果',{retryAt:retryTarget(routes),untested:q.pending,unresolved:q.missing>0,pending:q.pending+q.missing})
        return {...b,report:current,paths:routes.paths}
      }
    }
  }
  if(!n||!b||n.when<Number(b.when||0)||n.started<(b.started||0)||n.started===b.started&&n.when<=b.when)return b
  const changed=n.stats?.neId!==b.stats?.neId||scopeKey(n.st)!==scopeKey(b.st)||!Array.isArray(b.rows)||selection(n.rows)!==selection(b.rows)
  const large=['大','竖屏'].includes(run.size)
  // A compact tile needs policy paths too, including when a peer published
  // routes during this render. Never carry the old path across a policy change.
  const routes=cachedRoutes(n)
  const sync=large&&routes?report(routes):null
  const q=large?backlog(routes):null
  markWidget(run,'对齐最新快照',{basic:n.when,mcp:'正常',cacheAt:n.when,cache:'复用共享快照',...(q?{retryAt:retryTarget(routes),untested:routes?q.pending:12,unresolved:q.missing>0,pending:q.pending+q.missing}:{}),...(changed?{changed:true,yt:'线路变化，等待核对',note:'提交前线路变化'}:{})})
  // basic451 stores a complete generation without transient per-part metadata.
  // Retaining b.times here could pair a new uptime with an older status clock.
  const times=n.times||{st:n.started,stats:n.stats?.at510||n.started,mm:n.started,rows:n.started}
  return {...b,...n,times,partAt:times.stats||n.started,issue:'',reused:true,fresh:true,changed502:changed||!large&&!!routes,complete:true,...(changed||routes?{report:sync,paths:routes?.paths}:{})}
}
export function local481(){
  return previousBase()
}
export function boot481(run:Run){
  memo('boot500'+run.size,{when:Date.now(),version:run.version})
}
function beforeReset(at:number){
 const reset=get('reset523')
 return recent(reset,2*hour)&&at<reset
}
export function previousBase(){
  const b=get('basic451')
  if(hidden521(b?.started??b?.when??0))return null
  const current=get('part520.st')
  if(current?.at>b?.started&&current.tunnel&&b?.st?.startedAt&&(current.tunnel!==b.st.startedAt||current.scope!==scopeKey(b.st)))return null
  if(!recent(b?.when,2*hour)||beforeReset(b.started??b.when)||!Array.isArray(b.rows))return null
  const t=savedBoard(0)
  if(t&&t.kind525===b.stats?.kind525&&!t.partial&&t.id===b.stats?.neId&&t.at===b.stats.at510)return {...b,stats:{...b.stats,downloadBytes:t.down,uploadBytes:t.up}}
  return b
}
// Accept unambiguous numeric aliases only. Connections and requests are different counters.
function counter520(...values:any[]):number|undefined{
  for(const v of values){
    const n=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v
    if(Number.isSafeInteger(n)&&n>=0)return n
  }
}
function fault520(e:any){
  const msg=String(e?.message||'')
  if(['检查授权','检查权限','检查端口','先运行设置','接口不支持','请求留存关闭','参数不兼容','字段缺失','读取超时'].includes(msg))return msg
  return /abort|timeout|timed out/i.test(String(e?.name)+msg)?'读取超时':'读取异常'
}
export function environment520(){
  const r=get('env520')
  return r?.version==='5.2.53'&&r.at>=Number(get('reset523')||0)&&recent(r.at,24*hour)?r:null
}
export function summary520(){
  const r=environment520()
  const partial=get('partial520')
  if(!r){
    const note='暂无本隧道近期自检，请点重新检查环境。'
    return partial?.version==='5.2.53'&&partial.at>=Number(get('reset523')||0)&&partial.at>Number(get('basic451')?.started||0)&&recent(partial.at,24*hour)?[note,'最近一次分项读取 · '+stamp451(partial.at),...partial.lines,partial.tip].filter(Boolean).join('\n'):note
  }
  const last=partial?.version==='5.2.53'&&partial?.at>r.at&&partial.at>Number(get('basic451')?.started||0)&&recent(partial.at,24*hour)?['最近一次分项读取 · '+stamp451(partial.at),...partial.lines]:[]
  return ['Loon Radar 5.2.53 · '+stamp451(r.at),...r.lines,r.tip,...last].filter(Boolean).join('\n')
}
async function basic(end:number,owner='手动'){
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
  const blocked=waiting||errors.access==='检查授权'||errors.stats==='检查权限'||errors.stats==='检查授权'||errors.stats==='请求留存关闭'||access?.retentionEnabled===false||access?.accessAllowed===false
  const stats=!blocked&&count!=null&&downloadBytes!=null&&uploadBytes!=null?{kind525:a.kind525,epoch525:epoch,split553:!!a.split553,undated525:a.undated525,neId,nodes:a.nodes,at510:started,count,downloadBytes,uploadBytes,statuses:active==null?undefined:{active}}:null
  const usedBytes=counter520(m?.usedBytes,m?.memoryUsedBytes)
  const mm=usedBytes!=null?{usedBytes,availableBytes:counter520(m?.availableBytes)}:null
  if(blocked)errors.stats=access?.retentionEnabled===false?'请求留存关闭':access?.accessAllowed===false?'诊断访问关闭':errors.stats||'访问状态待确认'
  const complete=!!(st&&rows&&stats&&mm)
  const newer=previousBase()
  if(newer&&newer.started>started&&newer.started<=Date.now()){
    if(manual&&!(get('env520')?.at>started))memo('env520',{at:started,version:'5.2.53',lines:['其他尺寸已写入更新快照，请重试环境检查。']})
    return {...newer,complete:true,reused:true,fresh:true,issue:''}
  }
  if(beforeReset(started)||last?.at>started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'隧道已切换'}
  if(gate?.at>started||gate?.cutoff>=started)return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'权限状态已变化'}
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
  const reason=blocked?errors.stats:''
  const flag=(v:any)=>typeof v==='boolean'?(v?'已开':'已关'):errors.access||'未知'
  const tip=reason?reason+'，请核对 Loon 请求记录与诊断权限。':!stats?'请求统计未就绪，请检查 Loon 版本、记录设置并重试。':''
  if(manual)lines.push('请求来源 · '+label525(stats)+(stats?.split553?' · 分来源合并':''),'节点流量 · '+(stats?.nodes&&neId!=null?'支持':'缺少节点统计'),'活跃请求 · '+(stats?.statuses?'支持':'未提供'))
  if(manual||!complete){
    if(manual)lines.unshift('本机 MCP · '+(st?'已连接':errors.st),'请求留存 · '+flag(access?.retentionEnabled),'诊断访问 · '+flag(access?.accessAllowed))
    if(manual&&!complete&&!(get('partial520')?.at>started))
      memo('partial520',{version:'5.2.53',at:started,lines:lines.filter(l=>Object.values(names).some(n=>l.startsWith(n+' · '))),tip,times})
    const key=manual?'env520':'partial520'
    if(!(get(key)?.at>started))memo(key,{version:'5.2.53',at:started,lines,tip,times})
  }
  const issue=!writeOK||complete&&!saved?'快照写入失败':complete?'':reason||Object.keys(names).filter(k=>errors[k]).map(k=>names[k]+errors[k]).join('、')
  return {...parts,started,owner,when,partAt:times.stats||times.st||times.mm||times.rows||0,times,complete,reused:false,fresh:!!(st&&rows),issue}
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
  }catch(e){message=fault520(e);memo('env520',{at:Date.now(),version:'5.2.53',lines:[message]})}
  memo('manual451',{message,when:Date.now()})
  fastNext('基础按钮')
  return message
}
function remember(c:Context,rows:any[],st:any){
  if(!c.paths.slice(0,targets.length).some(Boolean))return
  memo('routes451',{tunnel:st.startedAt,key:scopeKey(st),selection:selection(rows),roots:c.roots,paths:c.paths,extra:c.extra,scope:c.scope,when:Date.now()})
}
function cachedRoutes(b:any){
  const v=get('routes451')
  if(!b.rows||tunnelChanged(v||{},b.st)||!recent(v?.when,12*hour)||priorTunnel({tunnel:b.st?.startedAt},v.when)||v.key!==scopeKey(b.st))return null
  if(v.selection!==selection(b.rows)){
    if(b.st?.flowMode!=='rule'||!v.roots)return null
    const same=(url:string,prior:string)=>{
      const root=v.roots[url]
      if(!root||!prior)return ''
      if(root==='DIRECT'||root.startsWith('REJECT'))return root===prior?prior:''
      const r=resolve(b.rows,root)
      const current=r.node||(r.label==='直连'?'DIRECT':r.label==='拒绝'?'REJECT':'')
      return current===prior?prior:''
    }
    const paths=urls.map((url,k)=>same(url,v.paths[k])),extra:Record<string,string>={}
    for(const url of Object.keys(v.extra||{}))extra[url]=same(url,v.extra[url])
    return {...v,paths,extra} as Context
  }
  return v as Context
}
// WidgetKit may start several families together. Verify ownership before work and
// before publication. A short expiry lets a later wake recover from interruption.
export function helpers526(){return get('helpers526')!==false}
export function toggleHelpers526(){memo('helpers526',!helpers526());return helpers526()}
function claim526(key:string,end:number){
 const at=Date.now(),prior=get(key)
 if(end<=at||prior?.until>at&&prior.until-at<=30000)return ''
 const tag=at+'-'+Math.random()
 return memo(key,{tag,until:Math.min(end+250,at+12000)})&&get(key)?.tag===tag?tag:''
}
function release526(key:string,tag:string){
 if(tag&&get(key)?.tag===tag)memo(key,null)
}
function log526(run:Run,note:string){
 const key='coop526.'+run.size
 if(!(get(key)?.begin>run.begin))memo(key,{begin:run.begin,note})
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
export async function widgetBoard526(base:any,end:number,scope:number,size:string){
 const lock='boardLease526.'+scope,tag=claim526(lock,end)
 const started=Date.now()
 const profile={mode:'缓存',ms:0,groups:0}
 const record=(note:string)=>memo('flow526.'+size,{at:Date.now(),note:ranges[scope]+' · '+note+' · '+profile.mode+(profile.groups?' '+profile.groups+' 项':'')+(profile.ms?' · 分组查询 '+profile.ms+' ms':'')+' · 总耗时 '+(Date.now()-started)+' ms'})
 if(!tag){record('已有任务或时间不足');return savedBoard(scope)}
 try{
   const board=await nodeBoard(base,end,scope,profile)
   if(!board||board.at!==base.at510)record('待复核')
   else record(board.partial||board.retryMissing?'待复核':board.miss?'部分匹配':'已核对')
   return board
 }catch{record('读取失败');return}
 finally{release526(lock,tag)}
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


export async function frame(run:Run,large:boolean,onStats?:(s:any,reserve:boolean)=>void){
  markWidget(run,'基础读取')
  const initial=!run.tapAt&&(run.cold||run.interrupted||!!(run as any).repair527)
  const quick=initial||!!run.id&&!['快照逾期','版本升级'].includes(run.source)
  const priorFull=previousBase()
  const old=get('partial520')?.at>Number(priorFull?.started??priorFull?.when??0)?null:priorFull
  const partial=run.handoff546?.partAt
  if(partial&&run.source!=='下载轻测'&&!hidden521(partial)&&run.handoff546.epoch===epoch525()&&!(priorFull?.started>=partial)){
    const p=peer521(null)
    if(p?.started===partial&&p.st?.startedAt===run.handoff546.tunnel){
      const cached=cachedRoutes(p),routes=cached&&readSites548(cached)
      const q=large||helpers526()?backlog(routes):{pending:0,missing:0}
      markWidget(run,'维护分项直读',{part553:partial,basic:0,mcp:'部分成功',cache:'分项读取',cacheAt:p.times.stats||0,
        skipFill:true,untested:q.pending,unresolved:q.missing>0,pending:q.pending+q.missing,note:'统计超时，分项同步'})
      log526(run,'分项同步 · 统计待重试')
      return {...p,partAt:p.times.stats||0,report:large&&routes?report(routes):null,quick:true,paths:routes?.paths}
    }
  }
  // Refresh the base once on the initiating widget if the successful measurement
  // crossed a minute boundary. Peers and repeated deliveries only read the result.
  const resample=!!(run.lightRev551&&old?.when&&old.when<run.lightRev551&&
    Math.floor(old.when/60000)<Math.floor(run.lightRev551/60000)&&
    !(run.handoff546?.basic>=run.lightRev551&&fits546(run.handoff546,old))&&
    get('manual451.lightBase551.'+run.tapKey)?.id!==run.id)
  if(resample)memo('manual451.lightBase551.'+run.tapKey,{id:run.id,at:Date.now()})
  if(!resample&&run.source==='下载轻测'&&old?.st&&old.stats&&recent(old.when,300000)&&
     (!large||speedReading(old.rows).reason!=='线路不符')){
    const cached=cachedRoutes(old)
    const help=large||helpers526()
    const routes=help&&cached?readSites548(cached):cached
    const data=large&&routes?report(routes):null
    const queue=help?backlog(routes):{pending:0,missing:0}
    markWidget(run,'轻测结果直读',{basic:old.when,mcp:'正常',cache:'复用共享快照',cacheAt:old.when,
      retryAt:retryTarget(routes),skipFill:true,untested:queue.pending,unresolved:queue.missing>0,
      pending:queue.pending+queue.missing,note:'测速与基础快照独立计时'})
    return {...old,complete:true,reused:true,fresh:true,report:data,quick:true,paths:routes?.paths}
  }
  if(run.handoff546&&run.source!=='下载轻测'&&fits546(run.handoff546,old)){
    // The intent already collected this generation. No second stats/board/network
    // job on the display path, even without routes or during a family change.
    const match=cachedRoutes(old)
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
    markWidget(run,'维护快照直读',{basic:old.when,mcp:'正常',cache:'优先渲染',cacheAt:old.when,
      skipFill:true,untested:pending,unresolved:missing>0,pending:pending+missing,retryAt,
      note:'直接使用维护快照，分项按期复查'})
    log526(run,'维护同步 · 使用共享快照，保留独立复查')
    return {...old,complete:true,reused:true,fresh:true,report:data,quick:true,paths:routes?.paths}
  }
  // v5.2.53: pure-render only when shared snapshot is real, fresh (<=15m covering target or <=2m grace), has routes, and no local backlog requires self-collection.
  const target539=Number((run as any).targetAt)||0
  const covered539=target539>0&&!!old&&old.when>=target539&&recent(old.when,900000)
  const grace539=!!old&&recent(old.when,120000)&&(!target539||target539<=old.when||target539>run.begin)
  const routes539=routine539(run)&&old&&old.stats&&old.st&&old.rows&&(covered539||grace539)?cachedRoutes(old):null
  const idle542=priority527()||!large&&!helpers526()||!!routes539&&!needs526(routes539)&&
    (!onStats&&!helpers526()||!boardDue526({...old,complete:true}))
  if(routine539(run)&&old&&old.stats&&old.st&&old.rows&&old.when>0&&(covered539||grace539)&&(!!routes539||!large&&old.st.flowMode!=='rule')&&idle542){
    const data539=large&&routes539?report(routes539):null
    const entry539=data539?.entries?.[4]
    const yt539=entry539?[(data539?.old?.[4]?'旧 ':'')+(data539?.regions?.[4]||'—'),entry539.state,data539?.regions?.[4]!==entry539.area?'线路未核对':entry539.via,stamp451(entry539.when)].join(' · '):undefined
    markWidget(run,'快照直读',{basic:old.when,mcp:'正常',cache:'优先渲染',skipFill:true,cacheAt:old.when,...(yt539?{yt:yt539}:{}),note:'快照已覆盖本轮目标或刚更新，仅渲染共享快照'})
    log526(run,'常规启动复用已覆盖本轮目标的共享快照，不发起网络采集')
    return {...old,complete:true,reused:true,fresh:true,report:data539,quick:true,paths:routes539?.paths}
  }
  if(run.tapAt&&run.source==='基础按钮'&&old?.started>=run.tapAt&&old?.stats&&recent(old.when,45000)){
    const routes=cachedRoutes(old)
    const data=large&&routes?report(routes):null
    markWidget(run,'点击快照直读',{retryAt:retryTarget(routes),basic:old.when,mcp:'正常',cache:'复用共享快照',skipFill:true,cacheAt:old.when,note:'本轮不等待排行与联网检测'})
    log526(run,'点击复用本次采集，排行独立更新')
    return {...old,complete:true,reused:true,fresh:true,report:data,quick:true,paths:routes?.paths}
  }
  if(initial&&old&&recent(old.when,['版本升级','快照逾期'].includes(run.source)?(onStats?300000:60000):300000)&&!['强制重读','保存授权','基础按钮','节点流量','下载轻测','下载深测','节点延迟'].includes(run.source)){
    const cached=cachedRoutes(old)
    const data=large&&cached?report(cached):null
    markWidget(run,'本地首屏',{basic:old.when,mcp:'正常',cache:'首屏复用',retryAt:retryTarget(cached),skipFill:true,untested:large?(cached?backlog(cached).pending:12):0,unresolved:large&&backlog(cached).missing>0,cacheAt:old.when,note:'优先显示正式布局'})
    log526(run,'首屏复用，暂缓补测')
    return {...old,complete:true,report:data,quick,paths:cached?.paths}
  }
  const budgetKey='budget5253'+run.size
  const priorBudget=get(budgetKey)
  const misses=recent(priorBudget?.at,hour)?Number(priorBudget.skips||0):0
  const aiRetry=misses>0&&priorBudget?.aiDeferred&&recent(old?.when,600000)
  const rescue=(large||helpers526())&&!run.id&&!quick&&(aiRetry||misses>=2&&recent(old?.when,300000))
  const reuse=rescue&&old&&recent(old.when,aiRetry?600000:300000)&&old.st&&old.stats&&old.rows
  const resumed=['快照逾期','版本升级'].includes(run.source)&&old&&recent(old.when,30000)
  const cross=!resample&&old&&(!run.id||['疑似点击联动','尺寸协同'].includes(run.source)&&old.started>=run.begin-12000||['流媒体分区','AI 分区','IP 检测','下载轻测','下载深测','节点延迟','更换测速组','版本升级'].includes(run.source))&&old.owner&&(old.owner!==run.size||run.source==='尺寸协同')&&recent(old.when,['疑似点击联动','尺寸协同'].includes(run.source)?12000:8000)
  const fromIntent=run.tapAt&&old&&old.started>=run.tapAt&&recent(old.when,45000)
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
    ?{...old,complete:true,fresh:true,issue:'',reused:true}:await basic(run.begin+(resample?1600:run.tapAt?2600:initial&&old?2000:2450),run.size)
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
  let routes=cachedRoutes(b)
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
  const own=attempted.filter(i=>{const v=get('autoSites5253.'+i);return v?.at>=run.begin&&v.size===run.size})
  const ipLog=get('write5253.ip')
  const ipNote=ipLog?.at>=run.begin&&ipLog.origin===run.size?' · '+ipLog.name+' '+ipLog.state:runChecks&&checkAt&&checkAt<=run.begin?' · IP 等待复核':''
  const note526=initial?'首屏保护':quick?'快速刷新':!b.fresh?'基础读取未完成':!large&&!helpers526()?'小中号协同已关':blocked?'近期已有检测':skip?'时间不足':!runChecks?'无需补测':attempted.length?'平台写入 '+own.length+'/'+attempted.length+(minimal?' · 单项':''):get('work451')?.when>=run.begin?get('work451').note||'无需派发':'未派发或时间不足'
  log526(run,note526+ipNote)
  if(large||compact&&(runChecks||skip)){
    const entry=data?.entries?.[4]
    const yt=entry?[(data?.old?.[4]?'旧 ':'')+(data?.regions?.[4]||'—'),entry.state,data?.regions?.[4]!==entry.area?'线路未核对':entry.via,stamp451(entry.when)].join(' · '):'未测或线路待核对'
    const {pending:untested,missing}=backlog(routes)
    const progress=attempted.filter(i=>{const v=get('site'+i);return v?.ok&&v.when>=run.begin&&routes&&!due(routes,'site'+i)}).length
    const skippedAI=get('skip518.batch')||{}
    const aiDeferred=!!routes&&[6,7,8,9,10,11].some(i=>skippedAI[i]?.at>=run.begin&&/预算|较长窗口/.test(skippedAI[i]?.note||'')&&primaryReady(routes!,i)&&due(routes!,'site'+i))
    const incompleteBatch=attempted.length>0&&!progress&&attempted.every(i=>(get('site'+i)?.when||0)<run.begin)&&
      (Date.now()>=end-1600||/复核超时|检测超时|预算不足/.test(get('work451')?.note||''))
    const budgetSkip=!quick&&(b.complete||!!old&&Date.now()-run.begin>=2100)&&(!attempted.length||incompleteBatch)&&!!(untested||missing||!routes)&&(incompleteBatch||!b.complete||skip||Date.now()>=end-1600||/预算不足/.test(get('work451')?.note||''))
    if(!quick&&(b.complete||budgetSkip)&&get('diag452'+run.size)?.tag===run.tag){
      if(aiDeferred||budgetSkip||attempted.length||!untested&&!missing&&routes)
        memo(budgetKey,{at:Date.now(),aiDeferred,skips:budgetSkip||aiDeferred?Math.min(6,misses+1):0})
    }
    markWidget(run,'待渲染',{retryAt:retryTarget(routes),yt,budgetSkip,minimal,untested:routes?untested:12,progress,unresolved:missing>0,mediaBatch,aiBatch,noBatch:!quick&&!skip&&b.complete&&!mediaBatch&&!aiBatch,skipFill:quick||skip||!b.complete,pending:untested+missing})
  }
  return {...b,report:data,quick,paths:routes?.paths}
}

type FlowRow={kind?:"residual"|"review"|"group",name:string,down:number,up:number}

type Board={kind525?:string,epoch525?:string,drift:boolean,reasons:string[],partial:boolean,at:number,id:number,rows:FlowRow[],retryMissing?:number,miss:number,total:number,down:number,up:number,scope:number,from:number}
export const ranges=['当前隧道','今日','近24h']
export function flowScope(){const n=get('nodeBoard510Range');return n===1||n===2?n:0}
export function chooseScope(n:number){return Number.isInteger(n)&&n>=0&&n<3&&memo('nodeBoard510Range',n)}
export function rangeFrom(n:number,at:number){
 if(n===2)return at-86400000
 if(n===1){const d=new Date(at);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()}
 return 0
}
export function savedBoard(scope=flowScope()){
 const current=get('nodeBoard510v5.'+scope)
 const old=current?null:get('nodeBoard510v4.'+scope)
 // Only recover old rows whose identity cannot be confused with legacy summary labels.
 const b=(current||(Array.isArray(old?.rows)&&old.rows.every((r:FlowRow)=>r.name!=='待复核'&&r.name!=='其他 / 未归属')?old:undefined)) as Board|undefined
 const latest=get('part520.stats')?.value
 if(b&&latest?.kind525&&b.kind525!==latest.kind525)return
 return b&&!hidden521(b.at)&&!beforeReset(b.at)&&b.scope===scope&&recent(b.at,7200000)&&Array.isArray(b.rows)&&(scope!==1||b.from===rangeFrom(1,Date.now()))?b:undefined
}
export function flowBytes(n:number){
 if(!Number.isFinite(n)||n<0)return '—'
 const i=Math.min(4,Math.floor(Math.log2(Math.max(n,1))/10)),v=n/1024**i
 return v.toFixed(i===0||v>=100?0:v>=10?1:2)+' '+['B','KB','MB','GB','TB'][i]
}
export async function nodeBoard(base:any,end:number,scope=flowScope(),profile={mode:'缓存',ms:0,groups:0}):Promise<Board|undefined>{
 if(!Number.isFinite(base?.neId)||!Number.isFinite(base?.at510))return
 const epoch=epoch525(),kind=base.kind525||(full525()?'all':'regular')
 if(base.epoch525&&base.epoch525!==epoch||base.undated525)return
 const at=base.at510,id=base.neId,from=rangeFrom(scope,at)
 if(hidden521(at)||beforeReset(at)||scope===1&&from!==rangeFrom(1,Date.now()))return
 const args={...filter525(kind),until:new Date(at).toISOString(),...(from?{since:new Date(from).toISOString()}:{})}
 const prev=savedBoard(scope)
 const fallback=prev&&(!prev.kind525||prev.kind525===kind)&&prev.id===id&&(scope!==0||prev.at>=at||prev.down<=base.downloadBytes&&prev.up<=base.uploadBytes)?prev:undefined
 if(fallback&&(fallback.at>at||fallback.at===at&&!fallback.partial&&!(fallback.retryMissing??fallback.miss)))return fallback
 const ok=(n:any)=>Number.isSafeInteger(n)&&n>=0
 const valid=(x:any)=>x?.neId===id&&x.nodes&&ok(x.downloadBytes)&&ok(x.uploadBytes)&&ok(x.count)
 const fetchTotal=(until=end)=>within(read('loon_request_stats',args,undefined,until).catch(()=>undefined),until)
 const s=scope?await fetchTotal():base
 if(!valid(s)||Date.now()>=end)return fallback
 const reject533=/^REJECT(?:-DROP)?$/i
 const names=Object.keys(s.nodes).filter(n=>n&&s.nodes[n]>0&&!reject533.test(n)).sort((a,b)=>s.nodes[b]-s.nodes[a])
 const reasons=new Set<string>()
 if(names.length>12)reasons.add('超出12节点上限')
 if(Object.keys(s.nodes).some(n=>reject533.test(n)&&s.nodes[n]>0))reasons.add('排除拒绝请求')
 const rows:FlowRow[]=[]
 let i=0,ambiguous=0
 async function worker(){
  while(i<Math.min(12,names.length)&&Date.now()<end-120){
   const name=names[i++]
   try{
    const r=await read('loon_request_stats',{...args,policy:name},undefined,end-100)
    if(!valid(r)||Object.keys(r.nodes).length!==1||r.nodes[name]!==s.nodes[name]||r.count!==s.nodes[name]){if(valid(r)&&Object.keys(r.nodes).length>1)ambiguous++;reasons.add('筛选结果不唯一或计数变化');continue}
    rows.push({name,down:r.downloadBytes,up:r.uploadBytes})
   }catch{reasons.add('分项超时或读取失败')}
  }
 }
 // A single node grouping avoids up to twelve policy lookups. Never mix different cutoffs.
 const limit=Math.min(12,names.length)
 async function grouped(snapshot:any,deadline:number){
   const start=Date.now()
   const t=await within(read('loon_request_top',{...args,groupBy:'node',limit:14},undefined,deadline).catch(()=>null),deadline)
   profile.ms+=Date.now()-start
   if(t?.neId!==id||t.count!==s.count||t.groupBy!=='node'||!Array.isArray(t.items)||t.items.length!==t.returnedCount)return
   const batch:FlowRow[]=[]
   for(const name of names.slice(0,limit)){
     const matches=t.items.filter((x:any)=>x?.key===name)
     const x=matches[0]
     if(matches.length!==1||x.count!==s.nodes[name]||!ok(x.downloadBytes)||!ok(x.uploadBytes))return
     batch.push({name,down:x.downloadBytes,up:x.uploadBytes})
   }
   if(batch.reduce((a,r)=>a+r.down,0)<=snapshot.downloadBytes&&batch.reduce((a,r)=>a+r.up,0)<=snapshot.uploadBytes)return batch
 }
 const batch=limit>=2&&end-Date.now()>420?await grouped(s,Math.min(end-230,Date.now()+850)):undefined
 if(batch){rows.push(...batch);profile.mode='批量';profile.groups=batch.length}
 else if(limit){profile.mode='逐项';await within(Promise.all([worker(),worker(),worker()]),end-100);profile.groups=rows.length}
 const list=rows.slice().sort((a,b)=>b.down+b.up-a.down-a.up)
 
 if(list.length<Math.min(names.length,12))reasons.add('分项未齐')
 const spare=end-Date.now()
 let final=names.length?await fetchTotal(spare>650?end-240:end):s
 const drifted=(v:any)=>v.downloadBytes!==s.downloadBytes||v.uploadBytes!==s.uploadBytes
 const same=(v:any)=>valid(v)&&v.count===s.count&&Object.keys(v.nodes).length===Object.keys(s.nodes).length&&Object.keys(s.nodes).every(k=>s.nodes[k]===v.nodes[k])
 if(final&&!same(final))return
 const drift=!!final&&drifted(final)
 // A fixed request start cutoff does not freeze the counters of live connections.
 let settled=false
 if(batch&&drift&&end-Date.now()>=650&&scope===flowScope()){
   const check=await grouped(final,Math.min(end-260,Date.now()+650))
   if(check){
     const confirm=await fetchTotal()
     if(confirm&&!same(confirm))return
     if(confirm&&confirm.downloadBytes===final.downloadBytes&&confirm.uploadBytes===final.uploadBytes){
       list.splice(0,list.length,...check.sort((a,b)=>b.down+b.up-a.down-a.up))
       settled=true
       profile.mode='批量复核'
     }
     final=confirm||final
   }
 }
 else if((!final||drift)&&end-Date.now()>=150&&scope===flowScope())final=(await fetchTotal())||final
 if(final&&!same(final))return
 const totals=final||s
 const down=totals.downloadBytes-list.reduce((v,x)=>v+x.down,0),up=totals.uploadBytes-list.reduce((v,x)=>v+x.up,0)
 const moving=!settled&&(drift||!!final&&drifted(final))||down<0||up<0
 if(!final)reasons.add('总量待复核')
 if(moving)reasons.add('统计期间字节变化')
 if(down<0||up<0){list.length=0;reasons.add('分项超过总量，暂不分配')}
 if((down||up)&&!reasons.size)reasons.add('未匹配到节点')
 if(kind==='all'&&s.count>Object.values(s.nodes).reduce<number>((a,n)=>a+Number(n),0)&&(down||up))reasons.add('部分请求无节点信息，可能包含 DoH')
 const result:Board={kind525:kind,epoch525:epoch,drift:moving,reasons:Array.from(reasons),partial:!final||moving,at,id,scope,from,rows:list,retryMissing:Math.max(0,Math.min(12,names.length)-list.length-ambiguous),miss:names.length-list.length,total:totals.downloadBytes+totals.uploadBytes,down:totals.downloadBytes,up:totals.uploadBytes}
 if(down<0||up<0)list.push({kind:'review',name:'待复核',down:totals.downloadBytes,up:totals.uploadBytes})
 else if(down+up)list.push({kind:'residual',name:'未归属',down,up})
 if(epoch!==epoch525())return
 const statsKind=get('part520.stats')?.value?.kind525
 if(statsKind&&statsKind!==kind)return
 const last=savedBoard(scope)
 if(last&&last.at>at)return last.id===id?last:undefined
 if(last&&last.id===id&&last.at===at){
  if(!last.partial&&result.partial||last.partial===result.partial&&last.miss<=result.miss&&(!last.drift||result.drift))return last
 }
 const latest=previousBase()
 if(latest?.stats?.neId!==undefined&&latest.stats.neId!==id&&latest.stats.at510>=at)return
 if(hidden521(at)||beforeReset(at)||scope===1&&from!==rangeFrom(1,Date.now()))return
 memo('nodeBoard510v5.'+scope,result)
 return result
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
export function boardStamp(b:Board,stamp:number){
 const age=Date.now()-b.at
 const state=!Number.isFinite(age)||age<0||!b.at?'时间待核':age>=3600000?'历史':age>=1200000?'待刷新':age>=600000?Math.floor(age/60000)+' 分钟前':!stamp||Math.abs(b.at-stamp)>60000?'独立采样':''
 const diff=b.rows.some(r=>r.kind==='review')?'变化中·待复核':b.drift?'变化中':b.partial?'待复核':b.miss?'部分':residualLabel(b)
 return [state,diff==='微量未归属'?'':diff].filter(Boolean).join('·')
}
export function boardDetails(scope=flowScope()){
 const b=savedBoard(scope),s=previousBase()?.stats
 return !b||b.id!==s?.neId?'暂无同隧道统计，请刷新。':[ranges[b.scope]+' · '+new Date(b.at).toLocaleString()+(boardStamp(b,s.at510)?' · '+boardStamp(b,s.at510):''),...(b.reasons?.length?['核对 · '+b.reasons.join('、')]:[]),'合计 '+flowBytes(b.total)+'   ↓ '+flowBytes(b.down)+'   ↑ '+flowBytes(b.up),...b.rows.map(x=>(x.kind?'统计差额 · ':'节点 · ')+x.name+'\n'+trafficPercent(x.down+x.up,b.total)+'   ↓ '+flowBytes(x.down)+'   ↑ '+flowBytes(x.up))].join('\n')
}
export async function refreshBoard(scope=flowScope()){
 await manualBase()
 const s=previousBase()?.stats
 if(s&&recent(s.at510,10000))await nodeBoard(s,Date.now()+2400,scope)
}
function points514(k:string,version:string,rows:any[]){
 const old=get('regularLog474.points.'+version+'.'+k)
 const points:number[]=(Array.isArray(old)?old:[]).concat(rows.filter(x=>x?.version===version&&x.ok).map(x=>x.basic))
 return Array.from(new Set(points.filter(v=>v>0&&recent(v,86400000)))).sort((a,b)=>b-a).slice(0,120)
}
function savePoints514(k:string,rows:any[]){
 for(const version of new Set(rows.filter(x=>x?.ok&&/^5[.][0-9]+[.][0-9]+$/.test(x.version)).map(x=>x.version))){
  memo('regularLog474.points.'+version+'.'+k,points514(k,version,rows))
 }
}
export function compareIntervals(previous=false){
 const fmt=(ms:number)=>(ms/60000).toFixed(1)
 const describe=(ts:number[])=>{
   const points=Array.from(new Set(ts)).sort((a,b)=>b-a)
   const gaps=points.slice(1).map((at,i)=>points[i]-at)
   const sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
   return n?fmt(gaps[0])+' / '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' / '+fmt(sorted[n-1])+'（'+n+'段）':points.length?'仅一次':'无记录'
 }
 return ['近 24 小时 · 最近 / 中位 / 最长（分钟）','常规启动含未提交，快照按采集时间去重。距末次快照不计入已完成间隔。'].concat(sizes501.map(k=>{
   const raw=get('wake500'+k),h=regularHistory(k)
   return k+'\n'+(previous?['5.2.37','5.2.36','5.2.35']:['5.2.53','5.2.52','5.2.51']).map(v=>{
     const times=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===v&&!w.fast&&recent(w.at,86400000)).map(w=>w.at)
     const samples=points514(k,v,h)
     return 'v'+v+'  启动 '+describe(times)+'\n快照 '+describe(samples)+(samples.length?' · 距末次快照 '+fmt(Date.now()-samples[0])+' 分':'')
   }).join('\n')
 })).join('\n')
}
export function intervalSummary(version='5.2.53'){
 return sizes501.map(k=>{
 const h=regularHistory(k),points=points514(k,version,h)
 const mem=h.filter(x=>x.ok&&x.version===version&&Number.isFinite(x.mem)&&x.mem>0).map(x=>x.mem).sort((a,b)=>a-b),t=mem.length
 const raw=get('wake500'+k)
 const wakes:any[]=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===version&&!w.fast&&recent(w.at,86400000))
 const nWake=wakes.length
 const rate=(flag:string)=>nWake?Math.round(100*wakes.filter(w=>w[flag]&&(flag!=='snapshot'||w.returned)).length/nWake)+'%':'—'
 const detail=['5.2.0','5.2.1','5.2.2','5.2.3','5.2.4','5.2.5','5.2.6','5.2.7','5.2.8','5.2.9','5.2.10','5.2.11','5.2.12','5.2.13','5.2.14','5.2.15','5.2.16','5.2.17','5.2.18','5.2.19','5.2.20','5.2.21','5.2.22','5.2.23','5.2.24','5.2.25','5.2.26','5.2.27','5.2.28','5.2.29','5.2.30','5.2.31','5.2.32','5.2.33','5.2.34','5.2.35','5.2.36','5.2.37','5.2.38','5.2.39','5.2.40','5.2.41','5.2.42','5.2.43','5.2.44','5.2.45','5.2.46','5.2.47','5.2.48','5.2.49','5.2.50','5.2.51','5.2.52','5.2.53'].includes(version)&&nWake?' · 常规启动 '+nWake+' · 提交返回 '+rate('returned')+' · 近期快照已返回 '+rate('snapshot')+' · 未确认 '+wakes.filter(w=>!w.returned&&!recent(w.at,30000)).length+' · 预算跳过 '+wakes.filter(w=>w.skip).length:''
 const offsets=(['5.2.0','5.2.1','5.2.2','5.2.3','5.2.4','5.2.5','5.2.6','5.2.7','5.2.8','5.2.9','5.2.10','5.2.11','5.2.12','5.2.13','5.2.14','5.2.15','5.2.16','5.2.17','5.2.18','5.2.19','5.2.20','5.2.21','5.2.22','5.2.23','5.2.24','5.2.25','5.2.26','5.2.27','5.2.28','5.2.29','5.2.30','5.2.31','5.2.32','5.2.33','5.2.34','5.2.35','5.2.36','5.2.37','5.2.38','5.2.39','5.2.40','5.2.41','5.2.42','5.2.43','5.2.44','5.2.45','5.2.46','5.2.47','5.2.48','5.2.49','5.2.50','5.2.51','5.2.52','5.2.53'].includes(version)?wakes.filter(w=>Number.isFinite(w.targetAt)&&w.targetAt>0).map(w=>[w.at,w.targetAt]):lagRows519(k,version,h)).map(x=>x[0]-x[1]).sort((a,b)=>a-b),m=offsets.length
 const lag=m?' · 启动偏差中位 '+fmt((offsets[(m-1)>>1]+offsets[m>>1])/2)+' 分，P95 '+fmt(offsets[Math.ceil(m*.95)-1])+' 分，最晚延后 '+fmt(Math.max(0,offsets[m-1]))+' 分（'+m+' 次）':' · 暂无目标偏差'
 const suffix=t?' · Loon 中位 '+((mem[(t-1)>>1]+mem[t>>1])/2000000).toFixed(1)+' MB（'+t+' 次）':''
 const gaps=points.slice(1).map((x,i)=>points[i]-x),sorted=gaps.slice().sort((a,b)=>a-b),n=gaps.length
 function fmt(x:number){return (x/60000).toFixed(1)}
 return k+' · '+(points.length?'距今 '+fmt(Date.now()-points[0])+' 分 · ':'')+(n?'最近 '+fmt(gaps[0])+' · 中位 '+fmt((sorted[(n-1)>>1]+sorted[n>>1])/2)+' · 最长 '+fmt(sorted[n-1])+' 分（'+n+' 段）':points.length?'仅 1 次':'无记录')+suffix+lag+detail
 }).join('\n')
}

export function tunnelBadge(seconds:any,stamp:number,health:number){
 const ok=Number.isFinite(seconds)&&seconds>=0
 const age=Date.now()-stamp
 const tone=!ok||!stamp||!Number.isFinite(age)||age<0||age>=900000||health>0?'muted':seconds<60?'new':'running'
 const m=Math.floor(seconds/60),h=Math.floor(m/60),d=Math.floor(h/24)
 const two=(n:number)=>String(n).padStart(2,'0')
 const label=!ok?'—':d>=100?d+'d':d?d+'d'+two(h%24)+'h':h?h+'h'+two(m%60)+'m':m?m+'m':Math.floor(seconds)+'s'
 return {tone,label}
}
export function uptime518(seconds:any){
 if(!Number.isFinite(seconds)||seconds<0)return '—'
 const min=Math.floor(seconds/60),h=Math.floor(min/60)
 return h>=24?Math.floor(h/24)+'天'+h%24+'时':h?h+'时'+String(min%60).padStart(2,'0')+'分':min?min+'分':'<1分'
}
function peerWait536(size:string){
 const state=get('peer5253'+size)
 const last=Math.max(get('post452'+size)?.begin||0,get('diag452'+size)?.begin||0)
 const post=get('post452'+size),submitted=post?.version
 const stale=post?.basic&&Date.now()-post.basic>=1200000
 const urgent=stale&&submitted==='5.2.53'&&watched527(size)&&state?.waiting===true
 const delay=urgent||submitted&&submitted!=='5.2.53'?(state?.attempts===2?10:state?.attempts===3?15:30)*60000:state?.attempts===2?900000:state?.attempts===3?1800000:hour
 return state?.attempts>=2&&last<=state.observed&&recent(state.at,delay)?Math.max(0,state.at+delay-Date.now()):0
}
function peerPaused(size:string){return peerWait536(size)>0
}
// One timestamp per service plus IP and DNS. A later DNS result must not mask a missing site.
export function resultTimes(data:any){
  const stamp=(at:any)=>Number.isFinite(at)&&at>0&&at<=Date.now()?at:0
  if(data?.routeUnverified)return []
  return [...sites.map((_,i)=>stamp(data?.entries?.[i]?.when)),stamp(data?.ipChecked),stamp(data?.dnsWhen)]
}
function newerResult(p:any,a:any){
  if(Array.isArray(p.coverage)&&Array.isArray(a?.coverage))
    return p.coverage.some((at:number,i:number)=>at>0&&recent(at,300000)&&at>Number(a.coverage[i]||0))
  return recent(p.coverageAt,300000)&&p.coverageAt>Math.max(a?.coverageAt||0,a?.at||0)
}
function peerNote538(run:Run,note:string){
 const key='manual451.peer538.'+run.size
 if(!(get(key)?.begin>run.begin))memo(key,{begin:run.begin,at:Date.now(),note})
 return false
}
export function requestPeers(run:Run){
 const skip=(note:string)=>peerNote538(run,note)
 const reasons:string[]=[]
 const reject=(k:string,note:string)=>{reasons.push(k+' '+note);return false}
 if(run.handoff546)return skip('本轮维护已请求全部尺寸')
 if(run.source==='尺寸协同'||run.source==='疑似点击联动')return skip('联动防循环')

 // Explicit recovery already requested a reload of all sizes.
 if(recent(get('portrait528.ask')?.at,15000))return skip('已申请全尺寸恢复')
 const now=Date.now(),p=versioned('post452'+run.size),sync=get('sync5253')
 if(!sizes501.includes(run.size)||!p?.card||p.tag!==run.tag||!recent(p.basic,900000)||p.fallback)return skip('本轮快照无效或已被替换')
 if(recent(sync?.at,60000))return skip('全局一分钟去重')
 const due=sizes501.filter(k=>{
   if(k===run.size)return false
   if(inactive528(k)||!watched527(k))return reject(k,'未参与')
   if(peerPaused(k))return reject(k,'退避 '+Math.ceil(peerWait536(k)/60000)+'分')
   const a=get('post452'+k),d=get('diag452'+k),q=get('peer5253'+k)
   const oldVersion=!!a?.version&&a.version!==run.version
   const hasAnswer=q?.waiting===false&&!q?.failed&&q?.answered>=q?.at&&['大','竖屏'].includes(k)&&newerResult(p,a)
   const cooldown=q?.failed?60000:oldVersion?300000:hasAnswer?300000:600000
   if(hold536(k,a,now))return reject(k,'等待授权或异常退避')
   if(recent(q?.at,cooldown))return reject(k,'申请冷却')
   if(!recent(a?.at,86400000)&&!recent(d?.begin,86400000))return reject(k,'近24小时无启动')
   const active=d?.stage!=='已提交'&&d?.begin>=Number(a?.begin||0)
   if(active&&d?.version===run.version&&recent(d.begin,15000))return reject(k,'执行中')
   const detailed=['大','竖屏']
   const freshResults=detailed.includes(k)&&(detailed.includes(run.size)||helpers526())&&newerResult(p,a)
   const board=k==='竖屏'&&helpers526()?savedBoard():undefined
   const newerBoard=!!board&&recent(board.at,120000)&&board.at>Number(a?.boardAt||0)&&board.at<=p.basic
   const overdue=!!a?.card&&(overdue535(k,a,now)||!recent(a.basic,1200000))&&recent(p.basic,900000)&&p.basic>Number(a.basic||0)
   return overdue||newerBoard||freshResults||oldVersion&&recent(p.basic,900000)||recent(p.basic,60000)&&(active||a?.version!==run.version||!a?.card||!recent(a.basic,1200000)||!recent(a.at,1200000))||reject(k,'未到期或无更新')
 })
 if(!due.length)return skip(reasons.join(' · ')||'无待恢复尺寸')
 if(run.id&&!due.some(k=>{const a=get('post452'+k);return a?.basic&&now-a.basic>=1200000&&p.basic>a.basic}))return skip('快速操作，无超过20分钟的旧快照')
 due.sort((x,y)=>Number(get('post452'+x)?.basic||0)-Number(get('post452'+y)?.basic||0))
 if(!memo('sync5253',{at:now,tag:run.tag,state:'已申请',sizes:due.join('、')})||get('sync5253')?.tag!==run.tag)return skip('其他尺寸已接管')
 peerNote538(run,'申请 '+due.join('、')+' '+reasons.join(' · '))
 memo('manual451.sync535',{id:run.tag,when:now,version:run.version})
 for(const k of due){
   const key='peer5253'+k,q=get(key)
   const target=get('post452'+k)
   const observed=Math.max(target?.begin||0,get('diag452'+k)?.begin||0)
   const baseline=target?.version===run.version&&target.card&&!target.fallback?target:null
   memo(key,{...q,tag:run.tag,at:now,observed,baseline:baseline?{basic:baseline.basic,boardAt:baseline.boardAt,coverage:baseline.coverage,coverageAt:baseline.coverageAt}:null,waiting:true,failed:false,requests:(q?.requests||0)+1,
     attempts:observed===q?.observed?Number(q.attempts||0)+1:1})
 }
 return true
}
export function period523(){
 const n=get('period523')
 return [10,15,30].includes(n)?n:15
}
export function choosePeriod523(n:number){
 if([10,15,30].includes(n)&&n!==period523()&&memo('period523',n))reset538()
 return period523()
}
function health538(){
 const now=Date.now(),late:string[]=[],old:string[]=[],rows:string[]=[]
 for(const k of sizes501){
  if(!watched527(k)||inactive528(k))continue
  const p=versioned('post452'+k),d=versioned('diag452'+k),t=versioned('next454'+k)
  if(p&&recent(p.at,86400000)&&t?.at>=p.begin&&t.date<=now&&!(d?.begin>=t.date))late.push(k)
  if(p?.basic&&recent(p.at,86400000)&&now-p.basic>=1200000)old.push(k)
  const wakes=get('wake500'+k)
  const ts:number[]=(Array.isArray(wakes)?wakes:[]).filter(w=>w?.version==='5.2.53'&&!w.fast&&recent(w.at,86400000)).map(w=>w.at).sort((a,b)=>b-a)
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
function event538(at:number,state:string){
 const key='manual451.events538',prev=get(key)
 memo(key,[{at,state},...(Array.isArray(prev)?prev:[]).filter(x=>(state==='去重'||x.at!==at||x.state==='去重')&&recent(x.at,86400000))].slice(0,300))
}
function reset538(){
 const at=Date.now(),prior:Record<string,number[]>={}
 for(const k of sizes501){
   const log=get('wake500'+k)
   prior[k]=(Array.isArray(log)?log:[]).filter(w=>w?.version==='5.2.53'&&!w.fast&&recent(w.at,43200000)).map(w=>w.at)
 }
 memo('manual451.baseline538',{at,period:period523(),on:maintenanceOn(),prior})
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
  const raw=get('wake500'+k),ts:number[]=(Array.isArray(raw)?raw:[]).filter(w=>w.version==='5.2.53'&&!w.fast&&recent(w.at,86400000)).map(w=>w.at)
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


export function lightDelivery546(){return get('manual451.light546')===true}
export function toggleLight546(){memo('manual451.light546',!lightDelivery546());return lightDelivery546()}
export function maintenanceOn(){return get('allow518')===true}
export function toggleMaintenance(){memo('allow518',!maintenanceOn());reset538();return maintenanceOn()}
export function latencyAuto(){return get('latencyOpt5216')===true}
export function toggleLatencyAuto(){memo('latencyOpt5216',!latencyAuto());return latencyAuto()}
function recordRun524(x:any){
 memo('maint5253',x)
 memo(x.source==='手动维护'?'manualRun527':x.source==='前台维护'?'foreground546':'external527',x)
}
export function maintenanceResult(ok:boolean,source?:Origin546,token?:string){
 const key=source==='手动维护'?'manualRun527':source==='前台维护'?'foreground546':source?'external527':'maint5253'
 const x=get(key)
 if(!token&&source&&get('maint5253')?.source!==source)return
 if(!x||source&&x.source!==source||token&&x.token!==token||!recent(x.at,30000))return
 const updated={...x,reload:ok?'重载已返回':'重载失败'}
 if(key==='maint5253'||get('maint5253')?.token===x.token)recordRun524(updated)
 else memo(key,updated)
}
function moduleLog(){
 const t=get('maint5253'),b=previousBase(),board=savedBoard(),scope=flowScope()
 const lines=['最近维护 '+(t?stamp451(t.at)+' · '+t.note+' · '+(t.reload||'未申请重载'):'暂无触发'),
   '基础 '+stamp451(b?.when)+' · '+(b?.owner||'暂无')+' · '+ranges[scope]+' '+stamp451(board&&board.id===b?.stats?.neId?board.at:0)]
 for(const key of ['ip','dns','media','ai']){
   const x=get('write5253.'+key)
   if(x&&!beforeReset(x.at))lines.push(x.name+' '+stamp451(x.at)+' · '+x.origin+' · '+x.state)
 }
 return lines.join('\n')
}
function retryDelivery548(last:any,now:number){
 const x=get('maint5253')
 if(!last?.token||last.retry548||last.version!=='5.2.53'||recent(last.at,15000)||
    x?.token!==last.token||x.reload!=='重载失败')return false
 const d=versioned(deliveryKey546),b=previousBase()
 if(d?.id!==last.token||!recent(d.basic,300000)||!fits546(d,b)||beforeReset(d.basic)||
    get('partial520')?.at>Number(b.started??b.when))return false
 // Keep the original collection clock. Only this failed reload can be retried, once.
 const token=now+'-'+Math.random()
 if(get('tick518')?.token!==last.token||!memo('tick518',{...last,token,retry548:true})||get('tick518')?.token!==token)return false
 recordRun524({at:now,token,note:'复用已验证快照，重试重载',source:'外部维护'})
 event538(now,'完成')
 memo('trigger527',{at:now,note:'上次重载失败，仅重试重载'})
 return true
}
export async function maintain518(manual=false,foreground=false){
 if(!maintenanceOn())return false
 const now=Date.now(),last=get('tick518'),scope=flowScope()
 const duplicate=manual?recent(last?.at,15000):recent(last?.at,300000)&&(last.version==='5.2.53'||recent(last.at,15000))
 if(duplicate&&!manual&&!foreground&&retryDelivery548(last,now))return true
 if(!manual&&!foreground)event538(now,duplicate?'去重':'执行中')
 if(!manual&&!foreground)memo('trigger527',{at:now,note:duplicate?'5 分钟内去重':'已进入维护'})
 if(duplicate)return false
 const token=now+'-'+Math.random()
 if(!memo('tick518',{at:now,token,version:'5.2.53'})||get('tick518')?.token!==token){
   if(!manual&&!foreground)event538(now,'异常')
   if(!manual&&!foreground)memo('trigger527',{at:now,note:'未取得执行权，请重试'})
   return false
 }
 const note=(s:string,state='异常')=>{if(get('tick518')?.token!==token)return;if(!manual&&!foreground)event538(now,state);recordRun524({at:now,token,note:s,source:manual?'手动维护':foreground?'前台维护':'外部维护'})}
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
      if(d?.version==='5.2.53'&&d.stage!=='已提交'&&recent(d.begin,15000))return false
      if(hold536(size,p,now)||inactive528(size)||peerPaused(size)||!recent(p?.at,86400000)&&!recent(d?.begin,86400000))return false
      return !p?.card||p.version!=='5.2.53'||d?.stage!=='已提交'&&d?.begin>=p.begin||(overdue535(size,p,now)||!recent(p.basic,1200000))&&prev.when>Number(p.basic||0)
    })
    const last=versioned(deliveryKey546)
    const changed=!foreground&&(!last||prev.when>last.basic||last.epoch!==epoch525()||last.tunnel!==prev.st?.startedAt)
    const sync=delayed||changed
    note(sync?'已有更新快照，申请同步':'共享数据仍有效','完成');return sync
  }
  const b=!manual&&prev&&recent(prev.when,15000)?{...prev,complete:true,reused:true,fresh:true,issue:''}:await basic(now+3500,'维护')
  if(get('tick518')?.token!==token)return false
  // A timed-out counter must not cancel fresh state, IP and platform work.
  // Publish only the verified parts. No re-dating of cached totals or ranking.
  const partial=!b.complete&&b.issue==='请求统计读取超时'&&b.st?.startedAt&&
    b.times?.st===now&&b.times?.rows===now&&b.times?.mm===now&&!hidden521(now)&&!beforeReset(now)&&
    get('partial520')?.at===now
  if(!maintenanceOn()||!partial&&(!b.complete||b.issue)){note(b.issue||'基础不全或维护已关闭');return false}
  if(partial){
    const end=now+5500
    const batch:number[]=[]
    await within(autoRefresh(b.st,b.rows,end,ids=>batch.push(...ids),true,'维护').catch(()=>null),end)
    if(!maintenanceOn()||get('tick518')?.token!==token||beforeReset(now)||hidden521(now))return false
    const done=batch.filter(i=>{const v=get('site'+i);return v?.collector==='维护'&&v.collectedVersion==='5.2.53'&&v.when>=now})
    const valid=peer521(null)
    if(!valid||valid.started!==now||valid.st?.startedAt!==b.st.startedAt){note('分项已变化，等待重读');return false}
    if(!memo('manual451.part553',{at:now,token,epoch:epoch525(),tunnel:b.st.startedAt})){note('分项登记失败');return false}
    note('统计超时，分项同步 · 排行未更新 · 平台写入 '+done.length+'/'+batch.length+' · AI 写入 '+done.filter(i=>i>=6).length+'/'+batch.filter(i=>i>=6).length,'分项')
    return true
  }
  if(!b.reused&&b.st?.startedAt)memo('sample527',{at:b.when,tunnel:b.st.startedAt})
  note('基础完成，复核分项','执行中')
  const end=now+5500
  const flow=manual||needBoard||board?.kind525!==b.stats.kind525||board?.id!==b.stats.neId?within(widgetBoard526(b.stats,Math.min(end,Date.now()+2100),scope,'维护'),end):Promise.resolve(board)
  const batch:number[]=[]
  const [traffic,report]=await Promise.all([flow,within(autoRefresh(b.st,b.rows,end,ids=>batch.push(...ids),false,'维护').catch(()=>null),end)])
  const written=batch.filter(i=>{const v=get('site'+i);return v?.collector==='维护'&&v.collectedVersion==='5.2.53'&&v.when>=now})
  const count=written.length
  const ai=batch.filter(i=>i>=6).length
  const aiDone=written.filter(i=>i>=6).length
  let msg=(traffic?.at===b.stats.at510?(traffic?.partial||traffic?.retryMissing?'流量部分完成':'流量已复核'):manual||needBoard?'流量待复核':'流量复用')+' · '+(report?(batch.length?'平台写入 '+count+'/'+batch.length:'本轮未派发平台'):'检测延后')
  if(b.stats.split553)msg+=' · 统计分来源合并'
  if(ai)msg+=' · AI 写入 '+aiDone+'/'+ai
  if(maintenanceOn()&&latencyDue(b.rows)&&Date.now()<end-1800&&memo('bench5216',Date.now())){
    msg+=' · 延迟 '+(await within(lightLatency(end).catch(()=>'失败'),end)||'延后')
  }
  const ipLog=get('write5253.ip')
  if(ipLog?.origin==='维护'&&ipLog.at>=now)msg+=' · '+ipLog.name+' '+ipLog.state
  else if(check&&check<=now||work&&due(work,'ip'))msg+=' · IP 未确认写入'
  if(get('tick518')?.token!==token)return false
  note(msg,'完成')
  return maintenanceOn()
 }catch{note('维护异常，保留已有结果');return maintenanceOn()&&previousBase()?.started>=now}
}

function lagRows519(k:string,v:string,h:any[]):number[][]{
 const prev=get('regularLog474.lag.'+v+'.'+k)
 const rows:number[][]=(Array.isArray(prev)?prev:[]).concat(h.filter(x=>x.version===v).map(x=>[x.begin,x.targetAt]))
 const seen=new Set<number>()
 return rows.filter(x=>{
   if(!Array.isArray(x)||!recent(x[0],86400000)||!Number.isFinite(x[1])||x[1]<=0||seen.has(x[0]))return false
   seen.add(x[0]);return true
 }).sort((a,b)=>b[0]-a[0]).slice(0,120)
}
function archiveLag519(k:string,v:string,h:any[]){
 if(/^5[.][0-9]+[.][0-9]+$/.test(v))memo('regularLog474.lag.'+v+'.'+k,lagRows519(k,v,h))
}
export function peerResult(run:Run,ok:boolean){
 const s=get('sync5253')
 if(s?.tag!==run.tag||s.state!=='已申请')return
 if(!ok&&get('manual451.sync535')?.id===run.tag)memo('manual451.sync535',null)
 for(const size of s.sizes.split('、')){
   const key='peer5253'+size,q=get(key)
   if(q?.tag===run.tag)memo(key,{...q,...(!ok&&q.waiting?{waiting:false,attempts:Math.max(0,q.attempts-1)}:{}),failed:!ok,returns:(q.returns||0)+Number(ok)})
 }
 memo('sync5253',{...s,state:ok?'请求返回':'请求失败'})
}
function peerStatus(){
 const s=get('sync5253')
 if(!s?.sizes)return '跨尺寸恢复 · 暂无请求'
 const states=sizes501.map(k=>{
   const q=get('peer5253'+k)
   if(!q)return ''
   return k+' '+(q.requests||0)+'/'+(q.returns||0)+'/'+(q.answers||0)+' '+(peerPaused(k)?'第'+q.attempts+'次申请后退避，剩余约'+Math.ceil(peerWait536(k)/60000)+'分钟':q.failed?'请求失败':q.waiting?'待新数据提交':'已响应')
 }).filter(Boolean)
 return '跨尺寸恢复 · 申请 / 请求返回 / 有效提交（本版累计）\n'+states.join(' · ')
}
export function automaticCount(){
  return sites.filter((_,i)=>recent(get('autoSites5253.'+i)?.at,86400000)).length+'/12'
 }
export function autoCoverage(){
 const rows=sites.map((_,i)=>get('autoSites5253.'+i))
 const mark=(x:any)=>recent(x?.at,86400000)
 const count=(a:any[])=>a.filter(mark).length
 const valid=rows.filter(x=>mark(x)&&x.valid).length
 const maintained=sites.map((_,i)=>get('maintSites527.'+i))
 const currentAI=(a:any[])=>a.slice(6).filter(x=>mark(x)&&x.version==='5.2.53').length
 const lastAI=sites.slice(6).map(([name],j)=>{
   const item=[rows[6+j],maintained[6+j]].filter(x=>mark(x)&&x.version==='5.2.53').sort((a,b)=>b.at-a.at)[0]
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
 const automated=records.filter(e=>e.collectedVersion==='5.2.53'&&e.collector?.startsWith('组件自动')).length
 const maintained=records.filter(e=>e.collectedVersion==='5.2.53'&&e.collector==='维护').length
 const counts=[0,6].map(i=>d.entries.slice(i,i+6).filter(e=>e&&!e.old).length)
 return '有效期内记录 '+(counts[0]+counts[1])+'/12 · 流媒体 '+counts[0]+'/6 · AI '+counts[1]+'/6 · 待补 '+q.pending+' · 待核对 '+q.missing+'\n有效证据 '+evidence+'/12 · 失败退避 '+failed+' · 其他 '+(records.length-evidence-failed)+'（有效证据不代表解锁）'+'\n当前记录中由本版组件自动写入 '+automated+'/12 · 维护写入 '+maintained+'/12'
}
// Never use display strings as identities. Synthetic rows carry an explicit kind.
export function flowLayout(board:Board|undefined,width:number,room:number,allowBar=false){
 const valid=(n:number)=>Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n:0
 width=Math.min(1600,Math.max(100,valid(width)||300))
 room=Math.min(1800,Math.max(0,valid(room)))
 const rows:FlowRow[]=(Array.isArray(board?.rows)?board.rows:[]).filter(r=>r&&typeof r.name==='string').map(r=>({...r,down:valid(r.down),up:valid(r.up)})),total=valid(board?.total??0)
 const sum=(r:FlowRow)=>r.down+r.up
 const nodes=rows.filter(r=>!r.kind).sort((a,b)=>sum(b)-sum(a))
 const other=rows.filter(r=>r.kind)
 const compact=width<274||room<211
 const budget=Math.max(24,room-(compact?44:52))
 const size=compact?9:10,unit=compact?23:26
 const nameWidth=Math.max(60,width-5)
 function fit(r:FlowRow,rank=99){
   const widthOf=(text:string)=>Array.from(text).reduce((a,c)=>a+(/[il1.,: |]/.test(c)?.42:/[a-z0-9-]/.test(c)?.68:/[A-Z]/.test(c)?.87:1.12),0)
   const widths=r.name.split(/\r\n|[\n\r]/).map(widthOf)
   const linesAt=(font:number)=>widths.reduce((n,w)=>n+Math.max(1,Math.ceil(w*font/nameWidth)),0)
   let font=size
   while(font>8&&linesAt(font)>1)font--
   // Never trade a node identifier for the optional row total.
   const showTotal=width>=230&&widths.length===1&&widths[0]*font<=nameWidth-67
   return {...r,font,lines:linesAt(font),rank,showTotal}
 }
 const candidates=nodes.map(fit).filter(x=>x.lines<=(x.rank<2?3:2))
 let shown:ReturnType<typeof fit>[]=[],used=0
 // Keep the highest ranked rows first. Never shorten an identifier to make it fit.
 const cost=(xs:typeof shown)=>(xs.some(x=>x.kind)&&xs.some(x=>!x.kind)?3:0)+xs.reduce((a,x)=>a+unit+(x.lines-1)*12,0)
 function assemble(chosen:typeof shown){
   const slice=chosen.slice(),kept=new Set(slice.map(x=>x.rank))
   const rest=nodes.filter((_,i)=>!kept.has(i))
   if(rest.length)slice.push(fit({kind:'group',name:'其余 '+rest.length+' 个节点',down:rest.reduce((a,x)=>a+x.down,0),up:rest.reduce((a,x)=>a+x.up,0)}))
   for(const x of other)if(!nodes.length||!total||sum(x)/total>=.001||x.kind==='review')slice.push(fit(x))
   return slice
 }
 const selected:typeof shown=[]
 for(const x of candidates){
   const rows=assemble([...selected,x])
   const maxRows=room>=238?7:6
   if(rows.length<=maxRows&&cost(rows)<=budget-(allowBar&&width>=240&&selected.length>=2?10:0))selected.push(x)
 }
 shown=assemble(selected)
 used=cost(shown)
 const scale=Math.max(1,...shown.map(sum))
 const amounts=shown.map(sum)
 const pct=amounts.map(x=>trafficPercent(x,total))
 if(total>0&&amounts.reduce((a,b)=>a+b,0)===total&&!board?.partial&&!board?.miss&&amounts.every(x=>x/total>=.001&&x/total<.9995)){
   const raw=amounts.map(x=>1000*x/total),parts=raw.map(Math.floor)
   const order=raw.map((x,i)=>({i,frac:x-parts[i]})).sort((a,b)=>b.frac-a.frac||a.i-b.i)
   for(let i=0,left=1000-parts.reduce((a,b)=>a+b,0);i<left;i++)parts[order[i].i]++
   parts.forEach((x,i)=>pct[i]=(x/10).toFixed(1)+'%')
 }
 // Summary uses the scope total, rows use the largest displayed value.
 const whole=amounts.reduce((a,b)=>a+b,0)===total
 const distribution=allowBar&&total>0&&whole&&amounts.filter(x=>x>0).length>1&&
   !board?.partial&&!board?.drift&&!board?.miss&&!shown.some(x=>x.kind==='review')&&
   budget-used>=10&&width>=240?amounts.map(x=>x/total):[]
 return {shown,scale,pct,compact,distribution,spacious:budget-used>=(distribution.length?10:0)+shown.length*2}
}
export function residualLabel(b:Board){
 if(b.rows.some(x=>x.kind==='review'))return '待复核'
 const bytes=b.rows.reduce((n,x)=>n+(x.kind==='residual'?x.down+x.up:0),0)
 const ratio=b.total>0?bytes/b.total:0
 return ratio>=.05?'待复核':ratio>=.01?'部分':ratio>=.001?'微量未归属':''
}
