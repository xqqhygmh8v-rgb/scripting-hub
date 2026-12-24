import { targets, indices, probe, success, redirect, extended, extraIndices, stableURLs, stability } from './probes'
import { speedStamp491, policies, read, vault, resolve, measurement, speedReading } from './client'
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
  } catch { return {ok:false,kind:'未知'} }
}
// Bump only the changed platform when its evidence rules change.
const ruleVersions=[2,2,2,2,3,2,1,1,1,1,1,1]
const hour=3600000, prefix='loon.radar.share.470.'
const providers=sources.map(s=>'https://'+s[1]+s[2])
const urls=[...targets,...providers]
const ipIndex=(host:string)=>urls.indexOf(providers.find(u=>u.split('/')[2]===host)||'')
const storage504=(key:string)=>prefix+(/^(?:quick451|post452|diag452|next454|regularLog474|regular474|log474|manual451|wake500|boot500|lastIssue451|nodeBoard510|upgrade523|sync523|peer523|budget523|basic451|reset523)/.test(key)?'instance504.':'')+key
const get=(key:string)=>{try{return JSON.parse(vault.get(storage504(key))||'null')}catch{return null}}
const put=(key:string,v:any)=>vault.set(storage504(key),JSON.stringify(v))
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
type Context={roots?:Record<string,string>,selection?:string,saveRoutes?:()=>void,scope:string,paths:string[],extra:Record<string,string>,match:(u:string[])=>Promise<string[]>}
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
  const c:Context={scope,paths,extra,match,roots,selection:selection(rows)}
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
function ready(c:Context,i:number){
  return primaryReady(c,i)&&hops(get('site'+i)).every(h=>!!c.extra[h.url])
}
function item(c:Context,id:string){
  const v=get(id)
  if(id.startsWith('site')&&!ready(c,Number(id.slice(4))))return null
  if(id==='ip'&&v?.host&&!c.paths[ipIndex(v.host)])return null
  if(!v||!Number.isFinite(v.when)||!Number.isFinite(v.next)||v.next<=v.when||v.path!==route(c,id,v)||v.when>Date.now())return null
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
  const recentSample=measured&&recent(measured.when,hour)&&measured.path===route(c,'site'+i,e)
  if(recentSample&&measured.conflict&&!e.old)return {area:'—',via:'双源线路地区冲突'}
  if(recentSample&&measured.cc&&e.cc&&!market(e.origin)&&e.cc!==measured.cc&&!e.old)
    return {area:e.cc,via:e.origin+' · 双源线路样本 '+measured.cc+' 与平台不同'}
  if(!e.old&&measured?.cc&&measured.when<=Date.now()&&Date.now()-measured.when<hour&&measured.path===route(c,'site'+i,e))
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
  const why=entries.map((e,i)=>e?'':!primaryReady(c,i)?'待核对':!ready(c,i)?'待复核':get('site'+i)?'待补测':'待测')
  return {entries,why,ipChecked:ip?.checked||ip?.when,dnsWhen:d?.when,ip:ip?.ip,verification:ip?.verification,source:ip?.source,ipWhen:ip?.when,cached:ip?.old,ipError:ip?.ipError,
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
      state+hint,e.reason,i===4?'YouTube 的内容市场与线路出口分别判定，验证不代表地区受限。':'','检测于 '+stamp(e.when),'计划于 '+stamp(e.next)].filter(Boolean).join('\n')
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
function balancedJobs(queue:number[],cap:number){
  const out:number[]=[],a=queue.filter(i=>i<6),b=queue.filter(i=>i>=6)
  let media=get('turn520')!=='ai'
  while((a.length||b.length)&&out.length<cap){
    const q=media&&a.length||!b.length?a:b
    out.push(q.shift()!)
    media=q===b
  }
  return out
}
function retryTarget(c?:Context|null){
 let next=Infinity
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
async function update(c:Context,mode:'auto'|'full'|'ip'|'media'|'ai',widget:boolean,progress:(s:string)=>void,end=Infinity,onBatch?:(indices:number[])=>void,minimal=false){
  const zone=widget&&(mode==='media'||mode==='ai')
  const auto=mode==='auto'||zone,only=mode==='ip'
  const reasons:Record<number,{at:number,note:string}>={}
  const skipReason=(i:number,note:string)=>{
    if(!only&&(mode!=='ai'||i>=6)&&(mode!=='media'||i<6))reasons[i]={at:Date.now(),note}
  }
  try{
  const jobs=sites.map((_,i)=>i).filter(i=>{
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
    const ageKey=(i:number)=>get('site'+i)?.when||0
    jobs.sort((a,b)=>deferred(a)-deferred(b)||ageKey(a)-ageKey(b)||
      (get('try451.'+a)||0)-(get('try451.'+b)||0)||order(a)-order(b))
    if(!zone){
      const chosen=balancedJobs(jobs,minimal?1:backlog(c).pending>8?4:3)
      for(const i of jobs)if(!chosen.includes(i))skipReason(i,'等待后续批次')
      jobs.splice(0,jobs.length,...chosen)
    }
    if(Date.now()>=cutoff-250){for(const i of jobs)skipReason(i,'预算不足');return {c,message:'本轮预算不足'}}
    if(jobs.length){
      if(!zone){onBatch?.(jobs);memo('turn520',jobs[0]<6?'ai':'media')}
      for(const i of jobs){memo('try451.'+i,Date.now());skipReason(i,'已尝试，尚未写入')}
      if(!zone)memo('cursor451',(jobs[jobs.length-1]+1)%12)
    }
  }
  // A missing match is not evidence that the previous provider changed route.
  const previous=get('ip')
  const uncertain=previous?.host&&!c.paths[ipIndex(previous.host)]&&
    previous.when<=Date.now()&&previous.next>Date.now()
  const platformOnly=mode==='media'||mode==='ai'||minimal&&jobs.length>0&&(!recent(get('lastMinimal520'),1800000)||(!due(c,'ip')&&!due(c,'dns')))
  if(minimal&&jobs.length&&platformOnly&&!recent(get('lastMinimal520'),1800000))memo('lastMinimal520',Date.now())
  else if(minimal&&!platformOnly)memo('lastMinimal520',0)
  const wantIP=!platformOnly&&(!auto||(!uncertain&&c.paths.slice(targets.length,-1).some(x=>!!x&&!x.startsWith('REJECT'))&&due(c,'ip')))
  const cachedIP=item(c,'ip')
  const light=auto&&!platformOnly&&!wantIP&&cachedIP?.ip&&cachedIP.ok&&!cachedIP.stale&&cachedIP.host&&
    !cachedIP.host.includes('ipbgp')&&Date.now()>=(cachedIP.checkAfter||cachedIP.when+hour/2)
  const wantDNS=!platformOnly&&!only&&(!auto||due(c,'dns'))
  if(!light&&!wantIP&&!wantDNS&&!jobs.length)return {c,message:''}
  const start=Date.now()
  const pending:{id:string,data:any,failed:boolean}[]=[]
  let summary=''
  const ipTask=async()=>{
    if(!wantIP&&!light)return
    let changed=false
    if(light&&cachedIP.tag){
      const single=await ipSample(Math.max(1,Math.min(1000,cutoff-Date.now())),h=>h===cachedIP.host,false,undefined,
        {...prefs(c),only:cachedIP.host,marker})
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
    if(!auto||Date.now()+1950<cutoff)await enrich(sample,widget)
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
    for(let j=0;j<jobs.length;j+=4){
      if(Date.now()>=cutoff)break
      progress('正在检测服务 '+(j+1)+'–'+Math.min(j+4,jobs.length)+' / '+jobs.length)
      await Promise.all(jobs.slice(j,j+4).map(async i=>{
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
        },false,auto?cutoff-120:cutoff).catch(e=>{
          if(auto&&e?.message==='budget'){skipReason(i,'组件预算不足，保留上次结果');return null}
          throw e
        })
        if(!result||Date.now()>=cutoff)return
        if(links.some(h=>c.extra[h.url]!==c.paths[h.k])){
          result.state='分流差异';result.reason='跳转线路不同，已停止跟随';result.cc='';result.origin='地区冲突'
        }
        if(!unsafe)pending.push({id:'site'+i,data:{...result,i,hops:links},failed:!!result.retry})
      }).map(task=>auto?task.catch(()=>undefined):task))
    }
  }
  const tasks=Promise.all([ipTask(),dnsTask(),serviceTask()].map(task=>auto?task.catch(()=>undefined):task))
  if(auto)await within(tasks.catch(()=>null),cutoff)
  else await tasks
  const finished=pending.slice()
  if(auto)for(const i of jobs)if(!reasons[i]?.note.includes('组件预算'))skipReason(i,finished.some(t=>t.id==='site'+i)?'等待线路复核':'未获得完整响应')
  if(!finished.length||Date.now()>=end)return {c,message:'检测超时，保留缓存'}
  const dnsOnly=auto&&finished.every(t=>t.id==='dns')
  const status=dnsOnly?await within(read('loon_status'),end):null
  const after=dnsOnly?(status&&JSON.stringify([status.activeProfile,status.flowMode])===c.scope?c:null)
    :auto?await within(verifyBatch480(c,finished,end),end):await live(only)
  if(!after||Date.now()>=end)return {c,message:'复核超时，保留缓存'}
  const extra=finished.flatMap(t=>hops(t.data).map(h=>h.url)).filter(url=>!after.extra[url])
  if(extra.length){
    const more=auto?(await within(after.match(extra),end)||[]):await after.match(extra)
    extra.forEach((url,i)=>after.extra[url]=more[i]||'')
  }
  if(Date.now()<end)after.saveRoutes?.()
  let count=0,done=0,ipSaved=false
  for(const {id,data,failed} of finished){
    if(Date.now()>=end||beforeReset(start))break
    if(id==='ip'&&data.host&&!c.paths[ipIndex(data.host)])continue
    if(id.startsWith('site')&&(!primaryReady(after,Number(id.slice(4)))||hops(data).some(h=>!after.extra[h.url])))continue
    if(route(c,id,data)!==route(after,id,data))continue
    if(get(id)?.when>start)continue
    if(id.startsWith('site')){
      done++
      if(success(data.state))count++
    }
    if(id==='ip'&&data.checkOnly){
      const cur=item(after,id)
      if(cur?.when===data.when&&cur?.tag===data.tag){
        const at=Date.now()
        put(id,{...cur,checked:data.verified?at:cur.checked,checkAfter:at+(data.verified?hour/2:hour/4)})
      }
      continue
    }
    commit(after,id,data,failed)
    if(id==='ip')ipSaved=true
  }
  if(wantIP&&!ipSaved)summary='IP 线路变化或有更新结果，本次未写入。'
  if(auto)return {c:after,message:(wantIP&&!ipSaved?'IP 延后 · ':'')+'平台更新 '+done+' / '+jobs.length+(finished.some(t=>t.failed)?' · 部分失败':'')+(finished.length<jobs.length+Number(wantIP||light)+Number(wantDNS)?' · 部分延后':'')}
  return {c:after,message:(only?'':'已更新 '+done+'/'+(platformOnly?6:12)+'，确认解锁或可用 '+count+' 项。')+summary}
  }finally{if(Object.keys(reasons).length)memo('skip518.batch',{...(get('skip518.batch')||{}),...reasons})}
}
async function verifyBatch480(c:Context,batch:{id:string,data:any}[],end:number){
  const [st,rows]=await Promise.all([read('loon_status',{},undefined,end),policies(end)])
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
  if(lock?.until>start&&lock.until-start<=30000){workState480('已有检测，请稍后重试');return}
  put(key,{tag,until:end+500})
  try{
    const c=await within(live(false,end),end-2500)
    if(!c||get(key)?.tag!==tag){workState480('分区线路未核对');return}
    const res=await within(update(c,mode,true,()=>{},end),end)
    const note=res?.message||'分区超时或没有可检测项'
    workState(res?.c||c,note)
    workState480((mode==='ai'?'AI':'流媒体')+' · '+note)
  }catch{workState480('分区检测失败，保留已核对的缓存')}
  finally{if(get(key)?.tag===tag)put(key,null)}
}
function workState480(note:string){memo('zone480',{when:Date.now(),note})}
function workState(c:Context,note:string){
  const {pending,missing}=backlog(c)
  memo('work451',{pending,missing,note,when:Date.now()})
}
export async function autoRefresh(st:any,rows:any[],end=Date.now()+5350,onBatch?:(indices:number[])=>void,minimal=false){
  const c=await context(st,rows)
  if(Date.now()>=end)return null
  const outage=!c.paths.slice(0,targets.length).some(Boolean)
  const saved=cachedRoutes({st,rows})
  if(!outage)remember(c,rows,st)
  const now=Date.now(),lock=get('lock')
  if(lock?.until>now&&lock.until-now<=30000){workState(c,'已有检测，延后');return report(c)}
  const tag=String(now)+Math.random()
  put('lock',{tag,until:now+10000})
  try{
    if(get('lock')?.tag!==tag)return report(c)
    workState(c,'已核对队列')
    const result=await update(c,'auto',true,()=>{},end,onBatch,minimal)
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
        if(outage)return {...current,regions:sites.map(()=>'—'),old:sites.map(()=>true)}
      }
      return current
  }catch{if(Date.now()<end)workState(c,'检测中断');return report(c)}
  finally{if(get('lock')?.tag===tag)put('lock',null)}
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
  return row?.version==='5.2.3'?row:null
}
export function fastNext(source:string){
  const q={version:'5.2.3',source,when:Date.now(),id:String(Date.now())+'-'+Math.random()}
  memo('quick451',q)
}
export function startWidget(family='systemLarge'){
  const size=family==='safe'?'精简':family==='systemExtraLargePortrait'?'竖屏':family==='systemExtraLarge'?'超大':family==='systemLarge'?'大':family==='systemSmall'?'小':'中'
  const begin=Date.now(),q=versioned('quick451'),last=get('post452'+size)
  const expected=Number(versioned('next454'+size)?.date)||0
  const fast=q?.id&&recent(q.when,300000)&&q.id!==last?.id&&(!expected||begin<expected||recent(q.when,15000))
  const source=fast?q.source:'常规'
  const tag=String(begin)+'-'+Math.random()
  if(['竖屏','超大','小','中','大'].includes(size)){
    const a=get('wake500'+size)
    memo('wake500'+size,[{at:begin,tag,targetAt:fast?0:expected,fast:!!fast,version:'5.2.3'},...(Array.isArray(a)?a:[])].slice(0,120))
  }
  const prev=get('diag452'+size)
  const cold=!versioned('boot500'+size)
  const interrupted=prev?.version==='5.2.3'&&prev.stage!=='已提交'&&prev.stage!=='启动卡'&&prev.begin<=begin-15000&&prev.begin>=begin-86400000
  const targetAt=fast?0:expected
  const run={cold,interrupted,targetAt,version:'5.2.3',begin,tag,source,size,id:fast?q.id:''}
  memo('diag452'+size,{...run,stage:'已启动',steps:['启动']})
  return run
}
type Run=ReturnType<typeof startWidget>
function schedule(run:Run){
  const d=get('diag452'+run.size),priorTarget=versioned('next454'+run.size)
  const last=priorTarget?.version===run.version?priorTarget:null
  const now=Date.now(),previous=last?.date
  const auth=/授权|配置|先运行设置/.test(d?.mcp||'')
  const failed=!auth&&(d?.mcp!=='正常'||d?.stage==='执行异常'||d?.fallback&&['大','竖屏','超大'].includes(run.size)||d?.cache==='写入失败')
  const count=failed?Math.min(5,1+(recent(last?.at,hour)?Number(last?.failures||0):0)):0
  const slow=/延后|失败|超时|预算|中断/.test(d?.note||'')||run.source==='版本升级'||run.source==='快照逾期'||run.source==='保存授权'
  const delays=slow&&!failed&&!auth?Math.min(4,1+(recent(last?.at,hour)?Number(last?.delays||0):0)):0
  const minutes=run.size==='竖屏'&&!get('post452竖屏')?.card&&!auth?5:auth?30:failed?[5,5,5,10,15,30][count]:d.changed?5:slow?[5,5,10,15,30][delays]:d.pending>=4?10:15
  const behind=Number(d?.untested||0)
  const prevRounds=recent(last?.at,hour)?Number(last?.rounds)||0:0
  const eligible=behind>0&&!failed&&!auth
  const attempted=!!(d?.mediaBatch||d?.aiBatch)||!run.id&&!d?.skipFill&&d?.noBatch&&slow
  const rounds=d?.changed||d?.progress||!behind&&!d?.unresolved&&!d?.skipFill?0:
    attempted?Math.min(4,prevRounds+1):prevRounds
  const wait=rounds>=3?15:rounds>=2?10:5
  const fill=eligible||!!d?.unresolved&&!failed&&!auth
  const delay=d?.budgetSkip&&!auth&&!failed?5:fill?(eligible?wait:Math.min(15,Math.max(5,slow?minutes:10))):minutes
  let date=now+delay*60000
  if(!failed&&!auth&&recent(d.basic,900000))date=Math.min(date,Math.max(now+60000,d.basic+900000))
  if(run.cold&&failed&&!auth&&!d.basic)date=Math.min(date,now+60000)
  if((run.id||d?.skipFill&&(run.cold||run.interrupted))&&!failed&&!auth&&previous>0&&Number.isFinite(previous)&&previous<=now+900000)
    date=Math.min(date,previous>now?previous:now+60000)
  const retry=!auth&&!failed&&d?.retryAt>now&&d.retryAt<date
  if(retry)date=Math.min(date,Math.max(now+60000,d.retryAt))
  return {date,delays,rounds,failures:count,why:retry?'平台超时复查':d?.budgetSkip&&!failed&&!auth?'预算补测':fill?(eligible?(rounds>=2?'补测退避':'待测补齐'):'线路复核'):auth?'等待授权':failed?'基础异常退避':d.changed?'策略变化':slow?'诊断恢复':d.pending>=4?'队列补测':run.id?'快速刷新':'常规'}
}
export function nextRefresh(run:Run){return schedule(run).date}
const sizes501=['小','中','大','竖屏','超大']
export async function recover518(){
  if(!upgradeRequest())return false
  const q=versioned('quick451')
  if(q?.source==='快照逾期'&&!recent(previousBase()?.when,60000)){
    // Do not replace a concurrent button intent with a foreground read.
    try{await basic(Date.now()+2300)}catch{}
  }
  return true
}
export function upgradeRequest(){
  const now=Date.now()
  if(recent(get('upgrade523')?.when,300000))return false
  const seen=sizes501.filter(k=>recent(get('post452'+k)?.at,86400000)||recent(get('diag452'+k)?.begin,86400000))
  const due=seen.filter(k=>{
    if(peerPaused(k))return false
    const d=get('diag452'+k),p=get('post452'+k)
    if(d?.version==='5.2.3'&&d.stage!=='已提交'&&recent(d.begin,15000))return false
    return (d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0))||p?.version!=='5.2.3'||!p.card||!recent(p.basic,1200000)||!recent(p.at,1200000)
  })
  if(seen.length&&!due.length)return false
  memo('upgrade523',{when:now})
  if(!recent(versioned('quick451')?.when,15000))fastNext(!seen.length||due.some(k=>get('post452'+k)?.version!=='5.2.3')?'版本升级':'快照逾期')
  return true
}
function recordRegular(now:number,ok:boolean,prior:any){
  const h=regularHistory(prior.size)
  const next=[{at:now,mem:prior.cache==='已写入'?prior.mem:undefined,media:prior.mediaBatch,ai:prior.aiBatch,begin:prior.begin,targetAt:prior.targetAt,version:prior.version,ok,reused:prior.cache==='首屏复用'||prior.cache==='复用共享快照',note:prior.note||'未确认',basic:prior.basic||0},...h]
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
  if(stage==='已提交'){
    const wakes=get('wake500'+run.size)
    if(Array.isArray(wakes))memo('wake500'+run.size,wakes.map(w=>w?.tag===run.tag?
      {...w,returned:true,card:!!info.card,snapshot:!!info.card&&!!prior?.basic&&prior.tag===run.tag&&prior.mcp==='正常'&&prior.cache!=='写入失败'&&recent(prior.basic,900000),skip:!!prior?.budgetSkip&&prior.tag===run.tag}:w))
    if(info.card&&prior?.tag===run.tag&&prior.mcp==='正常'&&recent(prior.basic,1200000)){
      const key='peer523'+run.size,p=get(key)
      if(p?.waiting&&p.at<=run.begin)memo(key,{...p,waiting:false,attempts:0,answers:(p.answers||0)+1,answered:now})
    }
    if(prior?.tag!==run.tag)return
    const date=info.date||nextRefresh(run)
    const plan=schedule(run)
    memo('next454'+run.size,{...plan,version:run.version,date,at:now,why:date<plan.date-1500?(info.trigger||'提前调度'):plan.why})
    if(['小','中','大','竖屏','超大'].includes(run.size)&&prior?.tag===run.tag){
      const ok=prior.mcp==='正常'&&prior.cache!=='写入失败'&&!prior.fallback&&!info.fallback&&(!!info.card||['小','中'].includes(run.size))
      if(!run.id)recordRegular(now,ok,prior)
      if(!run.id&&ok&&prior.cache!=='首屏复用'&&prior.cache!=='复用共享快照')memo('regular474'+run.size,{at:now,version:run.version})
      memo('log474'+run.size,[{at:now,source:run.source,reused:prior.cache==='首屏复用'||prior.cache==='复用共享快照',ok,ms:now-run.begin,note:prior.note||'未确认'},...history453(run.size)].slice(0,12))
    }
    const prev=get('post452'+run.size)
    if((!prev||prev.begin<=run.begin)&&get(key)?.tag===run.tag)memo('post452'+run.size,{...run,at:now,basic:prior.basic||0,latencyAt:info.latencyAt,speed:info.speed,yt:info.card?prior.yt||'':'',card:info.card||'',id:run.id||prev?.id||''})
  }
  if(prior?.tag!==run.tag)return
  const steps=[...(Array.isArray(prior.steps)?prior.steps:[]),(stage==='已提交'?'提交返回':stage)+' '+(now-run.begin)+'ms'].slice(-14)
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
    if(!d&&!p)return k+' · 无记录'
    const state=d?.begin>=Number(p?.begin||0)&&d?.stage!=='已提交'?(recent(d.begin,15000)?'执行中':'未确认提交'):!p?.card?'无正式卡片':p.version!=='5.2.3'?'旧版提交':(!recent(p.basic,1200000)||!recent(p.at,1200000))?'快照逾期':'已提交'
    const pending=d?.tag&&p?.tag&&d.tag!==p.tag&&d.begin>=p.begin&&d.stage!=='已提交'
    return k+' · '+(pending?'本轮 '+state+'（'+d.stage+'）':'上次记录 '+state)+' · 启动 '+(d?.version||'—')+' '+hm(d?.begin)+(pending?' · 上轮提交 ':' · 提交 ')+(p?.version||'—')+' '+hm(p?.at)+' · 快照 '+hm(p?.basic)
  }).join('\n')
}
function latencySync492(rows:any[]|null){
  const ref=measurement(rows)
  return ['主线路延迟 · 当前快照 '+(ref.at?ref.value+' · '+stamp451(ref.at):'未取得匹配样本'),
    ...['小','中','大','竖屏','超大'].map(k=>{
      const p=get('post452'+k)
      const msg=p?.latencyAt==null?'无新版记录':!ref.at?'无匹配样本':p.latencyAt===ref.at?'与快照一致':ref.at>p.begin?'等待新提交':p.latencyAt?'记录不同':'未读到样本'
      return k+' · '+msg+(p?.latencyAt?' · '+stamp451(p.latencyAt):'')
    })]
}
function speedSync491(rows:any[]|null){
  const ref=speedStamp491()
  const current=speedReading(rows)
  const label=!ref?'暂无':(ref.deep?'深测 ':'轻测 ')+stamp451(ref.at)+(ref.ok?ref.rev!==ref.at?' · 失败后保留':'':' · 未完成')
  return ['下载测速共享记录  '+label,...['大','竖屏','超大'].map(k=>{
    const post=get('post452'+k),s=post?.speed
    const status=!s?'无新版读取记录':!ref?'无共享结果':ref.at<=Date.now()-86400000?'结果过期':
      current.reason==='线路不符'?'线路不符':!current.revision?'线路待核对':s.rev===ref.rev?s.reason:
      post.begin<ref.rev?'等待新提交':s.rev?'仍为旧结果':s.reason
    return k+' · '+status+(s?.rev?' · 记录 '+stamp451(s.rev):'')
  })]
}
export function diagnostics(){
  const d=['大','竖屏','超大','小','中'].map(k=>get('diag452'+k)).filter(Boolean).sort((a,b)=>b.begin-a.begin)[0]
  const size=d?.size||'大'
  const b=previousBase(),task=get('work451'),q=versioned('quick451'),p=get('post452'+size)
  const log=history453(size),regular=regularHistory(size).filter(x=>x.version==='5.2.3'),dueAt=versioned('next454'+size)?.date
  const latest=regular[0]?.at
  const age=(at:number)=>at&&at<=Date.now()?Math.floor((Date.now()-at)/60000)+' 分钟前':'暂无'
  const health=['正常','注意','过期或无数据'][healthLevel(b?.when,d?.mcp!=='正常'||d?.cache==='写入失败')]
  const rows=previousBase()?.rows||null
  const cache=rows?cardLabel(measurement(rows),speedReading(rows)):'暂无有效基础快照'
  return [
    '设置 5.2.3 · '+size+'组件启动 '+(d?.version||'旧版或未知')+' · 提交 '+(p?.version||'旧版或未知'),
    '隧道运行 '+uptime518(b?.st?.uptimeSeconds)+' · 快照时长 · 维护入口 '+(maintenanceOn()?'允许':'关闭'),
    '本轮尝试 流媒体 '+(d?.mediaBatch||0)+' · AI '+(d?.aiBatch||0)+' · 成功写入 '+(d?.progress||0)+' · 可补测 '+(d?.untested??'—')+' · '+(task?.note||'暂无'),
    peerStatus(),platformCoverage(b),
    '分区刷新  '+(get('zone480')?.note||'暂无')+' · '+stamp451(get('zone480')?.when),
    ...['小','中','大','竖屏','超大'].map(k=>{
      const a=get('post452'+k),n=versioned('next454'+k)
      const reg=regularHistory(k).filter(x=>x.version==='5.2.3')
      const gaps=reg.slice(1,5).map((x,i)=>Math.round((reg[i].at-x.at)/6000)/10)
      const last=reg[0]
      const delta=last?.targetAt&&last.begin?Math.round((last.begin-last.targetAt)/6000)/10:null
      const late=delta==null?'':delta>0?' · 晚 '+delta+' 分':delta<0?' · 早 '+(-delta)+' 分':' · 按目标启动'
      const detail=last?(last.ok?last.reused?'复用':'完整':'降级'):'暂无'
      return k+' · '+(a?.version||'未提交')+' · 快照 '+stamp451(a?.basic)+' · 提交 '+stamp451(a?.at)+' · 目标 '+stamp451(n?.date)+(n?.why?' · '+n.why:'')+(n?.rounds?' · 无进展 '+n.rounds+(n.rounds>=4?'＋':'')+' 轮':'')+'\n最近常规 '+detail+late+(last?.media!=null?' · 入队 流媒体 '+last.media+' / AI '+last.ai:'')+' · 间隔（分钟） '+(gaps.join(' / ')||'等待两次提交')
    }),
    ...latencySync492(rows),
    ...speedSync491(rows),
    '本版近 24 小时 · 每种尺寸最多保留 120 条启动记录。距今单列，不计入已完成间隔。',
    ...sizes501.map(k=>{
      const a=get('wake500'+k)
      const wakes=(Array.isArray(a)?a:[]).filter(x=>recent(x?.at,86400000)&&!x.fast&&x.version==='5.2.3')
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
      const state=d?.stage!=='已提交'&&d?.begin>=Number(p?.begin||0)?(recent(d.begin,15000)?'执行中':'未确认提交 · '+(d.stage||'未知阶段')):lag>0&&d?.begin<t?'目标已过 '+lag+' 分，未记录后续启动':p?.version!=='5.2.3'?'检查版本绑定':!recent(p.basic,1200000)?'数据逾期':'提交已返回，桌面显示待确认'
      return k+' · '+state
    }),
    ...['竖屏','超大'].map(size=>get('diag452'+size)).filter(x=>x?.steps?.length).map(x=>x.size+' Radar '+x.version+' · '+x.steps.join(' → ')),
    'Radar '+size+'组件阶段  '+(d?.steps||[]).join(' → '),
    '升级请求  '+stamp451(get('upgrade523')?.when),
    p?.version!=='5.2.3'?d?.version==='5.2.3'?'新版已启动，尚无新版提交':'尚无新版组件启动记录，请核对桌面绑定':!p.card?'上次提交为简化界面':d?.begin>p.at?'本轮已启动，尚未提交':'已提交 5.2.3，调用已返回，桌面显示请核对版本号',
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
    '出口最近确认  '+stamp451(get('ip')?.ip?(get('ip')?.checked||get('ip')?.when):0),
    'IP  '+stamp451(get('ip')?.when)+' · DNS  '+stamp451(get('dns')?.when),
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
export function latest502(run:Run,b:any){
  const n=previousBase()
  if(!n&&b&&beforeReset(b.started??b.when)){markWidget(run,'隧道已切换',{basic:0,mcp:'降级',note:'等待新隧道快照'});return {...b,changed502:true,complete:false,rows:null,st:null,stats:null,mm:null,report:null,paths:[],when:0}}
  if(!n||!b||n.when<Number(b.when||0)||n.started<(b.started||0)||n.started===b.started&&n.when<=b.when)return b
  const changed=n.stats?.neId!==b.stats?.neId||scopeKey(n.st)!==scopeKey(b.st)||!Array.isArray(b.rows)||selection(n.rows)!==selection(b.rows)
  const large=['大','竖屏','超大'].includes(run.size)
  const routes=large?cachedRoutes(n):null
  const sync=routes?report(routes):null
  const q=large?backlog(routes):null
  markWidget(run,'对齐最新快照',{basic:n.when,mcp:'正常',cacheAt:n.when,cache:'复用共享快照',...(q?{untested:routes?q.pending:12,unresolved:q.missing>0,pending:q.pending+q.missing}:{}),...(changed?{changed:true,yt:'线路变化，等待核对',note:'提交前线路变化'}:{})})
  return {...b,...n,changed502:changed,complete:true,...(changed||sync?{report:sync,paths:routes?.paths}:{})}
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
function previousBase(){
  const b=get('basic451')
  if(!recent(b?.when,2*hour)||beforeReset(b.started??b.when)||!Array.isArray(b.rows))return null
  const t=savedBoard(0)
  if(t&&!t.partial&&t.id===b.stats?.neId&&t.at===b.stats.at510)return {...b,stats:{...b.stats,downloadBytes:t.down,uploadBytes:t.up}}
  return b
}
async function basic(end:number,owner='手动'){
  const started=Date.now()
  const prior=previousBase(),got:any={},errors:string[]=[]
  const collect=async(k:string,job:Promise<any>)=>{
    try{const data=await job;if(Date.now()<end)got[k]=data}
    catch(e){errors.push(e instanceof Error&&['检查授权','检查权限','检查端口','先运行设置'].includes(e.message)?e.message:'读取异常')}
  }
  await within(Promise.all([collect('st',read('loon_status',{},undefined,end)),collect('rows',policies(end)),
    collect('stats',read('loon_request_stats',{until:new Date(started).toISOString()},undefined,end)),collect('mm',read('loon_memory',{},undefined,end))]),end)
  if(errors.includes('检查授权')||errors.includes('先运行设置'))throw Error(errors.includes('检查授权')?'检查授权':'先运行设置')
  const st=got.st?.flowMode?{startedAt:Number.isFinite(got.st.startedAt)?got.st.startedAt:undefined,uptimeSeconds:Number.isFinite(got.st.uptimeSeconds)&&got.st.uptimeSeconds>=0?Math.floor(got.st.uptimeSeconds):undefined,flowMode:got.st.flowMode,activeProfile:got.st.activeProfile,globalPolicy:got.st.globalPolicy?.name??got.st.globalPolicy??got.st.policy}:null
  // A status-only response after reconnect must not inherit the previous tunnel's bytes.
  const restart=!!prior&&((st?.startedAt&&prior.st?.startedAt&&st.startedAt!==prior.st.startedAt)||
    (st?.uptimeSeconds!=null&&prior.st?.uptimeSeconds!=null&&st.uptimeSeconds+2<prior.st.uptimeSeconds)||
    (Number.isFinite(got.stats?.neId)&&got.stats.neId!==prior.stats?.neId))
  if(restart&&!beforeReset(started))memo('reset523',started)
  const prev=!restart&&(!st||scopeKey(prior?.st)===scopeKey(st))&&(!got.stats||got.stats.neId===prior?.stats?.neId)?prior:null
  const rows=got.rows?.map((r:any)=>({name:r.name,selected:r.selected}))
  const a=got.stats,m=got.mm
  const stats=Number.isFinite(a?.count)?{neId:a.neId,nodes:a.nodes,at510:started,count:a.count,downloadBytes:a.downloadBytes,uploadBytes:a.uploadBytes,statuses:{active:a.statuses?.active??0}}:null
  const mm=Number.isFinite(m?.usedBytes)?{usedBytes:m.usedBytes,availableBytes:m.availableBytes}:null
  const complete=!!(st&&rows&&stats&&mm)
  const when=complete?Date.now():prev?.when||0
  const newer=previousBase()
  if(newer&&Number.isFinite(newer.started)&&(newer.started>started||newer.started===started&&newer.when>started)&&newer.started<=Date.now()){
    return {...newer,complete:true,reused:true,fresh:true,issue:''}
  }
  const b={started,owner,st:st||prev?.st,rows:rows||prev?.rows||null,stats:stats||prev?.stats,mm:mm||prev?.mm,when}
  if(beforeReset(started))return {started,owner,when:0,st:null,stats:null,rows:null,mm:null,complete:false,reused:false,fresh:false,issue:'隧道已切换'}
  const saved=complete&&memo('basic451',b)
  return {...b,complete,reused:false,fresh:!!(st&&rows),issue:complete?(saved?'':'快照写入失败'):errors[0]||'基础接口超时或缺项'}
}
export async function force470(){
  const message=await manualBase()
  fastNext('强制重读')
  return message+' · 已请求 Radar 重新读取'
}
export async function manualBase(){
  let message=''
  try{
    const b=await basic(Date.now()+2300)
    message=b.complete&&!b.issue?'基础数据已更新':b.issue+'，保留可用数据'
  }catch{message='基础读取失败，请检查授权'}
  memo('manual451',{message,when:Date.now()})
  fastNext('基础按钮')
  return message
}
function remember(c:Context,rows:any[],st:any){
  if(!c.paths.slice(0,targets.length).some(Boolean))return
  memo('routes451',{key:scopeKey(st),selection:selection(rows),roots:c.roots,paths:c.paths,extra:c.extra,scope:c.scope,when:Date.now()})
}
function cachedRoutes(b:any){
  const v=get('routes451')
  if(!b.rows||!recent(v?.when,12*hour)||v.key!==scopeKey(b.st))return null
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
export async function frame(run:Run,large:boolean,onStats?:(s:any,reserve:boolean)=>void){
  markWidget(run,'基础读取')
  const initial=run.cold||run.interrupted
  const quick=!!run.id||initial||run.size==='竖屏'&&!get('post452竖屏')?.card
  const old=previousBase()
  if(initial&&old&&recent(old.when,['版本升级','快照逾期'].includes(run.source)?60000:900000)&&!['强制重读','保存授权','基础按钮','下载轻测','下载深测','节点延迟'].includes(run.source)){
    const cached=large?cachedRoutes(old):null
    const data=cached?report(cached):null
    markWidget(run,'本地首屏',{basic:old.when,mcp:'正常',cache:'首屏复用',skipFill:true,untested:large?(cached?backlog(cached).pending:12):0,unresolved:large&&backlog(cached).missing>0,cacheAt:old.when,note:'优先显示正式布局'})
    return {...old,complete:true,report:data,quick,paths:cached?.paths}
  }
  const budgetKey='budget523'+run.size
  const priorBudget=get(budgetKey)
  const misses=recent(priorBudget?.at,hour)?Number(priorBudget.skips||0):0
  const rescue=large&&!quick&&misses>=2
  const reuse=rescue&&old&&recent(old.when,900000)&&old.st&&old.stats&&old.rows
  const resumed=run.source==='快照逾期'&&old&&recent(old.when,10000)
  const cross=old&&(!run.id||['流媒体分区','AI 分区','IP 检测','下载轻测','下载深测','节点延迟'].includes(run.source))&&old.owner&&old.owner!==run.size&&recent(old.when,8000)
  const b=reuse||resumed||cross||(quick&&['强制重读','基础按钮'].includes(run.source)&&old&&recent(old.when,10000)&&get('manual451')?.message==='基础数据已更新')
    ?{...old,complete:true,fresh:true,issue:'',reused:true}:await basic(run.begin+(initial&&old?1250:2300),run.size)
  const queue=large&&b.complete&&onStats&&!quick?backlog(cachedRoutes(b)):null
  const board518=onStats?savedBoard():undefined
  const reserve=!!(queue&&(queue.pending||queue.missing)&&!quick)
  if(!initial&&b.complete&&!rescue&&(!reserve||Date.now()-run.begin<2100||!board518||!recent(board518.at,600000))&&(!reserve||!board518||board518.partial||board518.miss||board518.id!==b.stats.neId||!recent(board518.at,300000)))onStats?.(b.stats,reserve)
  const end=run.begin+4800
  const priorRoutes=get('routes451')
  const changed=!!(b.fresh&&priorRoutes&&(priorRoutes.key!==scopeKey(b.st)||priorRoutes.selection!==selection(b.rows)))
  const info={mem:b.complete&&!b.reused?b.mm?.usedBytes:undefined,basic:b.when,changed,cache:b.issue==='快照写入失败'?'写入失败':!b.complete?'部分读取，未写入':b.reused?'复用共享快照':'已写入',cacheAt:b.when,mcp:b.complete?'正常':b.fresh?'部分成功':'降级',note:b.issue||'正常'}
  markWidget(run,quick?'快速读取':'读取缓存',info)
  let missed=false
  let routes=run.source==='强制重读'?null:cachedRoutes(b)
  if(!initial&&large&&quick&&(!routes||changed||run.source==='强制重读')&&b.complete&&Date.now()-run.begin<1500){
    const checked=await within(context(b.st,b.rows).catch(()=>null),Math.min(end,Date.now()+1500))
    if(checked&&checked.paths.slice(0,targets.length).some(Boolean)){routes=checked;checked.saveRoutes?.()}
    else {missed=true;markWidget(run,'线路待核对',{note:'线路核对超时'})}
  }
  let data=large&&routes?report(routes):null
  if(data&&missed)data={...data,old:sites.map(()=>true),regions:sites.map(()=>'—'),cached:true}
  if(data&&!b.fresh){data={...data,cached:true,dnsOld:true,old:sites.map(()=>true)}}
  if(large&&quick&&routes)workState(routes,missed?'线路核对超时，历史结果':'快速刷新，仅核对缓存')
  let mediaBatch=0,aiBatch=0,attempted:number[]=[]
  const minimal=rescue||Date.now()-run.begin>=2100
  const skip=end-Date.now()<=1650
  if(large&&!quick&&b.complete&&skip)markWidget(run,'优先基础数据',{note:'基础读取较慢，诊断延后'})
  if(large&&b.complete&&!quick&&!skip){
    markWidget(run,'核对线路')
    const result=await within(autoRefresh(b.st,b.rows,end,ids=>{attempted=ids;mediaBatch=ids.filter(i=>i<6).length;aiBatch=ids.length-mediaBatch},minimal).catch(()=>null),end)
    if(result){data=result;routes=cachedRoutes(b)||routes;const note=get('work451')?.note;if(/延后|失败|超时|预算|中断/.test(note))markWidget(run,'部分降级',{note})}
    else markWidget(run,'限时降级',{note:result===null?'诊断读取失败':'诊断超时，沿用缓存'})
  }
  if(large){
    const entry=data?.entries?.[4]
    const yt=entry?[(data?.old?.[4]?'旧 ':'')+(data?.regions?.[4]||'—'),entry.state,data?.regions?.[4]!==entry.area?'线路未核对':entry.via,stamp451(entry.when)].join(' · '):'未测或线路待核对'
    const {pending:untested,missing}=backlog(routes)
    const progress=attempted.filter(i=>{const v=get('site'+i);return v?.ok&&v.when>=run.begin&&routes&&!due(routes,'site'+i)}).length
    const budgetSkip=!quick&&(b.complete||!!old&&Date.now()-run.begin>=2100)&&!attempted.length&&!!(untested||missing||!routes)&&(!b.complete||skip||Date.now()>=end-1600||/预算不足/.test(get('work451')?.note||''))
    if(!quick&&(b.complete||budgetSkip)&&get('diag452'+run.size)?.tag===run.tag){
      if(budgetSkip||attempted.length||!untested&&!missing&&routes)
        memo(budgetKey,{at:Date.now(),skips:budgetSkip?Math.min(6,misses+1):0})
    }
    markWidget(run,'待渲染',{retryAt:retryTarget(routes),yt,budgetSkip,minimal,untested:routes?untested:12,progress,unresolved:missing>0,mediaBatch,aiBatch,noBatch:!quick&&!skip&&b.complete&&!mediaBatch&&!aiBatch,skipFill:quick||skip||!b.complete,pending:untested+missing})
  }
  return {...b,report:data,quick,paths:routes?.paths}
}

type FlowRow={name:string,down:number,up:number}

type Board={drift:boolean,reasons:string[],partial:boolean,at:number,id:number,rows:FlowRow[],miss:number,total:number,down:number,up:number,scope:number,from:number}
export const ranges=['当前隧道','今日','近24h']
export function flowScope(){const n=get('nodeBoard510Range');return n===1||n===2?n:0}
export function chooseScope(n:number){return Number.isInteger(n)&&n>=0&&n<3&&memo('nodeBoard510Range',n)}
export function rangeFrom(n:number,at:number){
 if(n===2)return at-86400000
 if(n===1){const d=new Date(at);return new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()}
 return 0
}
export function savedBoard(scope=flowScope()){
 const b=get('nodeBoard510v4.'+scope) as Board|undefined
 return b&&!beforeReset(b.at)&&b.scope===scope&&recent(b.at,7200000)&&Array.isArray(b.rows)&&(scope!==1||b.from===rangeFrom(1,Date.now()))?b:undefined
}
export function flowBytes(n:number){
 if(!Number.isFinite(n)||n<0)return '—'
 const i=Math.min(4,Math.floor(Math.log2(Math.max(n,1))/10)),v=n/1024**i
 return v.toFixed(i===0||v>=100?0:v>=10?1:2)+' '+['B','KB','MB','GB','TB'][i]
}
export async function nodeBoard(base:any,end:number,scope=flowScope()):Promise<Board|undefined>{
 if(!Number.isFinite(base?.neId)||!Number.isFinite(base?.at510))return
 const at=base.at510,id=base.neId,from=rangeFrom(scope,at)
 if(beforeReset(at)||scope===1&&from!==rangeFrom(1,Date.now()))return
 const args={until:new Date(at).toISOString(),...(from?{since:new Date(from).toISOString()}:{})}
 const prev=savedBoard(scope)
 const fallback=prev&&prev.id===id&&(scope!==0||prev.at>=at||prev.down<=base.downloadBytes&&prev.up<=base.uploadBytes)?prev:undefined
 if(fallback&&(fallback.at>at||fallback.at===at&&!fallback.partial&&!fallback.miss))return fallback
 const ok=(n:any)=>Number.isSafeInteger(n)&&n>=0
 const valid=(x:any)=>x?.neId===id&&x.nodes&&ok(x.downloadBytes)&&ok(x.uploadBytes)&&ok(x.count)
 const fetchTotal=(until=end)=>within(read('loon_request_stats',args,undefined,until).catch(()=>undefined),until)
 const s=scope?await fetchTotal():base
 if(!valid(s)||Date.now()>=end)return fallback
 const names=Object.keys(s.nodes).filter(n=>n&&s.nodes[n]>0&&!/^REJECT$/i.test(n)).sort((a,b)=>s.nodes[b]-s.nodes[a])
 const reasons=new Set<string>()
 if(names.length>12)reasons.add('超出12节点上限')
 if(Object.keys(s.nodes).some(n=>/^REJECT$/i.test(n)&&s.nodes[n]>0))reasons.add('排除拒绝请求')
 const rows:FlowRow[]=[]
 let i=0
 async function worker(){
  while(i<Math.min(12,names.length)&&Date.now()<end-120){
   const name=names[i++]
   try{
    const r=await read('loon_request_stats',{...args,policy:name},undefined,end-100)
    if(!valid(r)||Object.keys(r.nodes).length!==1||r.nodes[name]!==s.nodes[name]||r.count!==s.nodes[name]){reasons.add('筛选结果不唯一或计数变化');continue}
    rows.push({name,down:r.downloadBytes,up:r.uploadBytes})
   }catch{reasons.add('分项超时或读取失败')}
  }
 }
 await within(Promise.all([worker(),worker(),worker()]),end-100)
 const list=rows.slice().sort((a,b)=>b.down+b.up-a.down-a.up)
 
 if(list.length<Math.min(names.length,12))reasons.add('分项未齐')
 const spare=end-Date.now()
 let final=names.length?await fetchTotal(spare>650?end-240:end):s
 const drifted=(v:any)=>v.downloadBytes!==s.downloadBytes||v.uploadBytes!==s.uploadBytes
 const same=(v:any)=>valid(v)&&v.count===s.count&&Object.keys(v.nodes).length===Object.keys(s.nodes).length&&Object.keys(s.nodes).every(k=>s.nodes[k]===v.nodes[k])
 if(final&&!same(final))return
 const drift=!!final&&drifted(final)
 if((!final||drift)&&end-Date.now()>=150&&scope===flowScope())final=(await fetchTotal())||final
 if(final&&!same(final))return
 const totals=final||s
 const down=totals.downloadBytes-list.reduce((v,x)=>v+x.down,0),up=totals.uploadBytes-list.reduce((v,x)=>v+x.up,0)
 const moving=drift||!!final&&drifted(final)||down<0||up<0
 if(!final)reasons.add('总量待复核')
 if(moving)reasons.add('统计期间字节变化')
 if(down<0||up<0){list.length=0;reasons.add('分项超过总量，暂不分配')}
 if((down||up)&&!reasons.size)reasons.add('未匹配到节点')
 const result:Board={drift:moving,reasons:Array.from(reasons),partial:!final||moving,at,id,scope,from,rows:list,miss:names.length-list.length,total:totals.downloadBytes+totals.uploadBytes,down:totals.downloadBytes,up:totals.uploadBytes}
 if(down<0||up<0)list.push({name:'待复核',down:totals.downloadBytes,up:totals.uploadBytes})
 else if(down+up)list.push({name:'其他 / 未归属',down,up})
 const last=savedBoard(scope)
 if(last&&last.at>at)return last.id===id?last:undefined
 if(last&&last.id===id&&last.at===at){
  if(!result.drift&&(!last.partial&&result.partial||last.partial===result.partial&&last.miss<=result.miss))return last
 }
 const latest=previousBase()
 if(latest?.stats?.neId!==undefined&&latest.stats.neId!==id&&latest.stats.at510>=at)return
 if(beforeReset(at)||scope===1&&from!==rangeFrom(1,Date.now()))return
 memo('nodeBoard510v4.'+scope,result)
 return result
}
export function trafficPercent(v:number,total:number){
 if(!Number.isFinite(total)||total<=0||!Number.isFinite(v)||v<0||v>total)return '—'
 if(!v)return '0%'
 if(v===total)return '100%'
 const pct=100*v/total
 return pct<0.1?'<0.1%':pct>=99.95?'>99.9%':pct.toFixed(1)+'%'
}
export function boardStamp(b:Board,stamp:number){
 const state=!stamp||b.at!==stamp||!recent(b.at,1200000)?'历史':''
 return [state,b.drift?'变化中':b.partial?'待复核':'',b.miss?'部分':b.reasons?.length&&!b.partial?'含未归属':''].filter(Boolean).join('·')
}
export function boardDetails(){
 const b=savedBoard(),s=previousBase()?.stats
 return !b||b.id!==s?.neId?'暂无同隧道统计，请刷新。':[ranges[b.scope]+' · '+new Date(b.at).toLocaleString()+(boardStamp(b,s.at510)?' · '+boardStamp(b,s.at510):''),...(b.reasons?.length?['核对 · '+b.reasons.join('、')]:[]),'合计 '+flowBytes(b.total)+'   ↓ '+flowBytes(b.down)+'   ↑ '+flowBytes(b.up),...b.rows.map(x=>x.name+'   '+trafficPercent(x.down+x.up,b.total)+'   ↓ '+flowBytes(x.down)+'   ↑ '+flowBytes(x.up))].join('\n')
}
export async function refreshBoard(){
 await manualBase()
 const s=previousBase()?.stats
 if(s&&recent(s.at510,10000))await nodeBoard(s,Date.now()+2400)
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
export function intervalSummary(version='5.2.3'){
 return sizes501.map(k=>{
 const h=regularHistory(k),points=points514(k,version,h)
 const mem=h.filter(x=>x.ok&&x.version===version&&Number.isFinite(x.mem)&&x.mem>0).map(x=>x.mem).sort((a,b)=>a-b),t=mem.length
 const raw=get('wake500'+k)
 const wakes:any[]=(Array.isArray(raw)?raw:[]).filter(w=>w?.version===version&&!w.fast&&recent(w.at,86400000))
 const nWake=wakes.length
 const rate=(flag:string)=>nWake?Math.round(100*wakes.filter(w=>w[flag]).length/nWake)+'%':'—'
 const detail=['5.2.0','5.2.1','5.2.2','5.2.3'].includes(version)&&nWake?' · 常规启动 '+nWake+' · 提交返回 '+rate('returned')+' · 近期快照提交 '+rate('snapshot')+' · 未确认 '+wakes.filter(w=>!w.returned&&!recent(w.at,30000)).length+' · 预算跳过 '+wakes.filter(w=>w.skip).length:''
 const offsets=(['5.2.0','5.2.1','5.2.2','5.2.3'].includes(version)?wakes.filter(w=>Number.isFinite(w.targetAt)&&w.targetAt>0).map(w=>[w.at,w.targetAt]):lagRows519(k,version,h)).map(x=>x[0]-x[1]).sort((a,b)=>a-b),m=offsets.length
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
function peerPaused(size:string){
 const state=get('peer523'+size)
 const last=Math.max(get('post452'+size)?.begin||0,get('diag452'+size)?.begin||0)
 return state?.attempts>=2&&last<=state.observed&&recent(state.at,hour)
}
export function requestPeers(run:Run){
 const now=Date.now(),p=versioned('post452'+run.size),sync=get('sync523')
 if(!sizes501.includes(run.size)||!p?.card||p.tag!==run.tag||!recent(p.basic,60000)||recent(sync?.at,60000))return false
 const due=sizes501.filter(k=>{
   if(k===run.size||peerPaused(k))return false
   const a=get('post452'+k),d=get('diag452'+k),q=get('peer523'+k)
   if(recent(q?.at,q?.failed?60000:600000))return false
   if(!recent(a?.at,86400000)&&!recent(d?.begin,86400000))return false
   const active=d?.stage!=='已提交'&&d?.begin>=Number(a?.begin||0)
   if(active&&recent(d.begin,15000))return false
   return active||a?.version!==run.version||!a?.card||!recent(a.basic,1200000)||!recent(a.at,1200000)
 })
 if(!due.length||!memo('sync523',{at:now,tag:run.tag,state:'已申请',sizes:due.join('、')})||get('sync523')?.tag!==run.tag)return false
 for(const k of due){
   const key='peer523'+k,q=get(key)
   const observed=Math.max(get('post452'+k)?.begin||0,get('diag452'+k)?.begin||0)
   memo(key,{...q,tag:run.tag,at:now,observed,waiting:true,failed:false,requests:(q?.requests||0)+1,
     attempts:observed===q?.observed?Number(q.attempts||0)+1:1})
 }
 return true
}
export function maintenanceOn(){return get('allow518')===true}
export function toggleMaintenance(){memo('allow518',!maintenanceOn());return maintenanceOn()}
export async function maintain518(){
 if(!maintenanceOn())return false
 const now=Date.now(),last=get('tick518')
 if(recent(last?.at,300000))return false
 const prev=previousBase(),work=prev&&cachedRoutes(prev)
 if(prev&&recent(prev.when,900000)&&work&&!backlog(work).pending&&!backlog(work).missing&&!due(work,'ip')&&!due(work,'dns'))return false
 const token=now+'-'+Math.random()
 if(!memo('tick518',{at:now,token})||get('tick518')?.token!==token)return false
 const b=await basic(now+2300,'维护')
 if(!b.complete||b.issue||!maintenanceOn())return false
 await within(autoRefresh(b.st,b.rows,now+6500).catch(()=>null),now+6500)
 return true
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
 const s=get('sync523')
 if(s?.tag!==run.tag)return
 for(const size of s.sizes.split('、')){
   const key='peer523'+size,q=get(key)
   if(q?.tag===run.tag)memo(key,{...q,failed:!ok,returns:(q.returns||0)+Number(ok)})
 }
 memo('sync523',{...s,state:ok?'请求返回':'请求失败'})
}
function peerStatus(){
 const s=get('sync523')
 if(!s?.sizes)return '跨尺寸恢复 · 暂无请求'
 const states=sizes501.map(k=>{
   const q=get('peer523'+k)
   if(!q)return ''
   return k+' '+(q.requests||0)+'/'+(q.returns||0)+'/'+(q.answers||0)+' '+(peerPaused(k)?'冷却中，最长60分':q.failed?'请求失败':q.waiting?'待提交':'已响应')
 }).filter(Boolean)
 return '跨尺寸恢复 · 申请/返回/后续有效提交（本版累计）\n'+states.join(' · ')
}
function platformCoverage(b:any){
 const c=b&&recent(b.when,7200000)?cachedRoutes(b):null
 if(!c)return '平台覆盖 · 等待有效线路快照'
 const d=report(c),q=backlog(c)
 const records=d.entries.filter(e=>e&&!e.old)
 const evidence=records.filter(e=>e.ok&&!['拒绝','分流差异','未知'].includes(e.state)).length
 const failed=records.filter(e=>!e.ok).length
 const counts=[0,6].map(i=>d.entries.slice(i,i+6).filter(e=>e&&!e.old).length)
 return '有效期内记录 '+(counts[0]+counts[1])+'/12 · 流媒体 '+counts[0]+'/6 · AI '+counts[1]+'/6 · 待补 '+q.pending+' · 待核对 '+q.missing+'\n有效证据 '+evidence+'/12 · 失败退避 '+failed+' · 其他 '+(records.length-evidence-failed)+'（有效证据不代表解锁）'
}
