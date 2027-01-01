import {lightStandard823,view550,epoch525,hidden521,readFrame780} from './storage'
// 线路匹配、平台缓存与按预算补测
import { policies, read, resolve } from './client'
import { estimate, ipSample, networkType, simulated, sources } from './exit'
import { type ProbePhase, extended, extraIndices, indices, probe, redirect, success, targets } from './probes'
import { radarVersion, beforeReset, claim526, get, hour, maintenanceOn, memo, priority527, put, recent, release526, scopeKey, selection, within } from './storage'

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
const providers=sources.map(s=>'https://'+s[1]+s[2])
const urls=[...targets,...providers]
export const ipIndex=(host:string)=>urls.indexOf(providers.find(u=>u.split('/')[2]===host)||'')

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
type Standby={i:number,sample:number,path:string}
export type Context={standby?:Standby,renew835?:boolean,when?:number,frameSites548?:any[],tunnel?:number,roots?:Record<string,string>,selection?:string,saveRoutes?:()=>void,scope:string,paths:string[],extra:Record<string,string>,match:(u:string[],end?:number)=>Promise<string[]>}
export type Hop={k:number,url:string}
export const hops=(v:any):Hop[]=>Array.isArray(v?.hops)?v.hops.filter((x:Hop)=>Number.isInteger(x.k)&&x.k>=0&&x.k<targets.length&&typeof x.url==='string'&&x.url&&redirect(x.k,x.url)===x.url):[]

export async function context(st:any,rows:any[],ipOnly=false,end?:number,standby?:Standby):Promise<Context>{
  const scope=JSON.stringify([st.activeProfile,st.flowMode])
  const global=st.globalPolicy?.name??st.globalPolicy??st.policy
  const target=typeof global==='string'?resolve(rows,global):null
  const globalNode=target?.node||(target?.label==='直连'?'DIRECT':target?.label==='拒绝'?'REJECT':
    typeof global==='string'?global:'')
  const roots:Record<string,string>={}
  // Each phase supplies its own deadline. Verification can outlive the first match.
  const match=async (list:string[],stop?:number)=>st.flowMode==='rule'?simulated(list,rows,st.flowMode,roots,stop):
    list.map(()=>st.flowMode==='direct'?'DIRECT':(st.flowMode==='global'||st.flowMode==='proxy')?globalNode:'')
  const extras=ipOnly?[]:sites.flatMap((_,i)=>{
    const saved=get('detail'+i)
    const valid=saved?.when>Date.now()-6*hour&&saved.when<=Date.now()
    return [...hops(get('site'+i)).map(h=>h.url),...(valid?extraURLs(i,saved):[])]
  })
  // A standby is only a rule lookup in the existing provider batch.
  // Keep it out of both persisted route sets.
  const primaryUrls=ipOnly?(standby?[...providers,targets[standby.i]]:providers):urls
  const unique=[...new Set(extras.filter(url=>!primaryUrls.includes(url)))]
  const [primary,other]=await Promise.all([match(primaryUrls,end),match(unique,end)])
  const paths=urls.map((_,i)=>primary[ipOnly?i-targets.length:i]||'')
  const extra:Record<string,string>={}
  for(const u of extras){const i=primaryUrls.indexOf(u);extra[u]=(i>=0?primary[i]:other[unique.indexOf(u)])||''}
  const c:Context={when:Date.now(),tunnel:st.startedAt,scope,paths,extra,match,roots,selection:selection(rows)}
  if(ipOnly&&standby&&primary[providers.length]===standby.path)c.standby=standby
  if(!ipOnly)c.saveRoutes=()=>remember(c,rows,st)
  else c.saveRoutes=()=>memo('manual451.ipRoutes558',{tunnel:st.startedAt,key:scopeKey(st),selection:c.selection,
    paths:c.paths,scope:c.scope,when:Date.now()})
  return c
}

export async function live(ipOnly=false,end=Infinity){
  const [st,rows]=await Promise.all([read('loon_status'),policies()])
  const c=await context(st,rows,ipOnly,Number.isFinite(end)?end:undefined)
  if(!ipOnly&&Date.now()<end)c.saveRoutes?.()
  return c
}

export function route(c:Context,id:string,data:any={}){
  if(id==='dns')return c.scope
  if(id==='ip')return JSON.stringify(['430',c.scope,data.host?[data.host,...(data.used||[]),...(data.compared||[])].map(h=>[h,c.paths[ipIndex(h)]]):c.paths.slice(targets.length)])
  const i=Number(id.slice(4))
  return JSON.stringify([c.scope,ruleVersions[i],...indices(i).map(k=>[targets[k],c.paths[k]]),...hops(data).map(h=>[h.url,c.extra[h.url]])])
}
export function primaryReady(c:Context,i:number){return indices(i).every(k=>!!c.paths[k])}

// One synchronous view of the sites per render pass. Never save it with routes.
export function readSites548(c:Context):Context{
  return {...c,frameSites548:sites.map((_,i)=>get('site'+i))}
}

export function ready(c:Context,i:number,sample:any=get('site'+i)){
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

export function item(c:Context,id:string,ip780?:any){
  const i=id.startsWith('site')?Number(id.slice(4)):-1
  let v=i>=0&&c.frameSites548?c.frameSites548[i]:id==='ip'&&ip780!==undefined?ip780:get(id)
  if(i>=0&&!ready(c,i,v))return null
  if(id==='ip'&&v?.host&&!c.paths[ipIndex(v.host)])return null
  if(!v||!Number.isFinite(v.when)||!Number.isFinite(v.next)||v.next<=v.when||v.path!==route(c,id,v)||v.when>Date.now())return null
  if((priorTunnel(c,v.when)||i<0&&beforeReset(v.when))&&!(v.state==='限流'&&v.next>Date.now()))return null
  if(id==='ip'&&v.ip){const ip=location845(v);if(ip!==v.ip)v={...v,ip}}
  if(v.ok&&!v.stale&&v.next>v.when+ttl(id,v.state))return {...v,next:v.when+ttl(id,v.state)}
  return v
}

export function ipPause580(c:Context,ip:any){
  const last=get('manual451.ip538')
  return last?.retryAt>Date.now()&&recent(last.at,1800000)&&last.tunnel===c.tunnel&&
    !beforeReset(last.at)&&last.path===route(c,'ip')&&
    !(Math.max(ip?.when||0,ip?.failedAt||0,ip?.checkAttempt||0)>last.at)?last:null
}

export function due(c:Context,id:string){
  const v=item(c,id)
  return !v||Date.now()>=v.next
}

// One atomic record, two clocks. A marker match never renews location or risk.
function rechecked845(v:any){
  return !!(v?.ok&&v.ip&&v.tag&&v.host&&!v.changed&&!v.ipError&&!v.stale&&
    v.checked>v.when&&recent(v.checked,hour/2)&&v.checked>=(v.checkAttempt||0)&&v.checked>(v.failedAt||0)&&
    !/冲突|分歧|待检测/.test((v.verification||'')+(v.ip.kind||'')))
}
function visibleExit845(v:any){
  return recent(v?.when,2*hour)||recent(v?.when,6*hour)&&rechecked845(v)
}
function location845(v:any){
  if(!v.ip)return v.ip
  const risk=v.risk845
  // Pre-045 entries use their original sample time, never the check time.
  if(!v.basic845&&recent(v.when,hour)&&!v.stale&&!v.changed&&!v.ipError&&!v.failedAt&&
     !(v.checkAttempt>(v.checked||0))&&(!risk||risk.at===v.when&&risk.tag===v.tag&&risk.host===v.host))
    return risk?{...v.ip,score:risk.score,risk:risk.risk}:v.ip
  return {...v.ip,score:null,risk:'未知'}
}

// A pair is not a site sample. Keep only classified evidence, the route
// signature and an optional allowlisted hop. Never persist a response body.
const pairKey=(i:number)=>'manual451.pair846.'+i
type FirstSample846={at:number,first:NonNullable<ProbePhase['first']>,hop?:Hop}
type Stages846=Map<number,FirstSample846|undefined>
// The policy label can stay unchanged after a new exit is observed.
function pairExit846(c:Context){
  const ip=item(c,'ip')
  return ip?.changed?'changed.'+ip.when:ip?.tag||''
}
export function pendingPair846(c:Context,i:number):FirstSample846|undefined{
  if(!c.tunnel||indices(i).length!==2||!primaryReady(c,i))return
  const v=get(pairKey(i))
  if(!v)return
  const latest=get('site'+i)
  if(v.version!==radarVersion||v.tunnel!==c.tunnel||v.selection!==c.selection||
     v.path!==route(c,'site'+i)||!recent(v.at,hour/2)||priorTunnel(c,v.at)||beforeReset(v.at)||
     v.epoch!==epoch525()||v.exit!==pairExit846(c)||
     !(v.at>Math.max(latest?.when||0,latest?.failedAt||0))||!v.first?.status||
     !Number.isInteger(v.first.status)||v.first.status<100||v.first.status>=500||
     !['解锁','不可用','可用','受限','待登录','拒绝','跳转','未知','可达'].includes(v.first.state)||
     typeof v.first.reason!=='string'||typeof v.first.cc!=='string'||typeof v.first.origin!=='string'||
     !Number.isFinite(v.first.wait)||v.first.wait<0||v.first.wait>86400000||
     (v.hop&&(!hops({hops:[v.hop]}).length||v.hop.k!==i||c.extra[v.hop.url]&&c.extra[v.hop.url]!==c.paths[i])))return
  return v
}

export function commit(c:Context,id:string,data:any,failed:boolean){
  const now=Date.now(),old=item(c,id)
  const attempts=failed?(old?.attempts||0)+1:0
  const cap=id==='ip'||id==='dns'||['超时','连接失败'].includes(data.state)?hour/2:data.state==='异常'?hour:data.state==='验证'?2*hour:6*hour
  const transient=id.startsWith('site')&&['超时','连接失败'].includes(data.state)
  const retry=now+Math.max(Math.min((transient?300000:data.retry||(id==='ip'?300000:hour/4))*2**Math.min(attempts-1,4),cap),data.wait||0)
  // A transport failure is not new platform evidence. Preserve the original
  // sample age and the normal retry clock. Explicit challenges always win.
  if(failed&&transient&&old?.ok&&!['未知','拒绝','分流差异'].includes(old.state)&&
     old.path===route(c,id,data)&&!beforeReset(old.when)&&now-old.when<ttl(id)*2){
    put(id,{...old,attempts,failedAt:now,failedState846:data.state,stale:true,next:retry})
    return 'history'
  }
  if(failed&&!data.changed&&old?.ok&&now-old.when<ttl(id)*2&&!['验证','限流'].includes(data.state)&&!id.startsWith('site')){
    put(id,{...old,attempts,failedAt:now,stale:true,next:retry})
    return
  }
  if(id==='ip'&&!failed&&data.ip){
    const {score,risk,...location}=data.ip
    const scored=!data.basic845&&Number.isFinite(score)&&score>=0&&score<=100&&
      !/分歧|冲突|待检测/.test((data.verification||'')+(location.kind||''))
    data={...data,ip:{...location,score:null,risk:'未知'},risk845:scored?{at:now,host:data.host,tag:data.tag,score,risk}:undefined}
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
  const same=ip?.ok&&ip.ip&&!ip.old&&!ip.ipError&&!/冲突|分歧|待检测/.test((ip.verification||'')+(ip.ip.kind||''))&&node===c.paths[ipIndex(ip.host)]
  if(same)return {area:'≈'+ip.ip.code,via:'同一最终节点的 IP 样本'+note}
  const area=estimate(node)
  return {area,via:(area==='直连'?'直连线路':area==='—'?'无出口证据':'节点名称推断')+note}
}

function ipEvidence580(ip:any){
  const attempt=ip?.checkAttempt||0,checked=ip?.checked||0
  const failed=Math.max(ip?.failedAt||0,attempt>checked?attempt:0)
  return {ipRechecked:checked>ip?.when&&checked>failed?checked:undefined,
    ipChecked:checked||ip?.when,failed570:failed||undefined,
    cached:!!(ip?.old||ip?.stale||failed>checked)}
}

export function report(c:Context){
  if(!c.frameSites548)c=readSites548(c)
  const visible=(id:string)=>{
    const v=item(c,id,id==='ip'?readFrame780('ip'):undefined)
    if(!v||(id==='ip'?!visibleExit845(v):Date.now()-v.when>=ttl(id)*2))return null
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
  // Reuse the same site record for readiness and the empty-state label.
  // latest502 takes a separate, fresh pass immediately before presentation.
  const why=entries.map((e,i)=>{
    if(e)return ''
    if(!primaryReady(c,i))return '待核对'
    const v=c.frameSites548?c.frameSites548[i]:get('site'+i)
    if(!ready(c,i,v))return '待复核'
    const x=skips[i]
    if(x&&recent(x.at,1200000)&&!priorTunnel(c,x.at)&&x.at>(v?.when||0))
      return /预算|窗口/.test(x.note)?'限时延后':/未获得/.test(x.note)?'待重试':/批次/.test(x.note)?'排队中':'待复核'
    return v?'待补测':'待测'
  })
  return {entries,why,bound780:true,routeUnverified:false,...ipEvidence580(ip),dnsWhen:d?.when,ip:ip?.ip,verification:ip?.verification,source:ip?.source,ipWhen:ip?.when,
    matched570:!!(ip?.ok&&ip.ip),ipError:ip?.ipError,
    a:d?.a,aaaa:d?.aaaa,dnsOld:d?.old,results:entries.map(e=>e?.state),regions:entries.map(e=>e?.area),old:entries.map(e=>e?.old)}
}

export async function enrich(result:Awaited<ReturnType<typeof ipSample>>,widget:boolean){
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

function priorityAI524(i:number,skip:any,written:number,tunnel?:number,attempt=get('try451.'+i)){
  return i>=6&&recent(skip?.at,hour)&&skip.at>Math.max(written||0,tunnel||0)&&
    /预算|较长窗口/.test(skip.note||'')&&!recent(attempt,240000)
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

export function lightCheckAt(ip:any){
 return ip?.ok&&!ip.stale&&ip.ip&&ip.host&&!ip.host.includes('ipbgp')?ip.checkAfter||ip.when+hour/2:0
}

export function ipPlan580(c:Context){
 const ip=item(c,'ip'),now=Date.now(),checkAt=lightCheckAt(ip)
 const full=!ip||ip.next<=now,light=checkAt>0&&checkAt<=now
 const pause=(full||light)&&ipPause580(c,ip)
 return {ip,full:!pause&&full,light:!pause&&light,ready:!pause&&(full||light),pause}
}

export function retryTarget(c?:Context|null){
 let next=Infinity
 const ip=c?item(c,'ip'):null
 if(c&&(ip||c.paths.slice(targets.length,-1).some(x=>x&&!x.startsWith('REJECT')))){
   const target=ip?Math.min(lightCheckAt(ip)||Infinity,ip.next||Infinity):0
   next=target>Date.now()?target:ipPause580(c,ip)?.retryAt||Date.now()+300000
 }
 if(c)for(let i=0;i<12;i++){
   const e=item(c,'site'+i)
   // A retained result is usable as history, but its latest transport
   // failure still owns the original retry deadline (including Retry-After).
   const failure=e?.stale?e.failedState846:!e?.ok?e?.state:undefined
   if(failure&&['超时','连接失败'].includes(failure)&&e.next>Date.now())next=Math.min(next,e.next)
 }
 return Number.isFinite(next)?next:0
}

export function backlog(c?:Context|null){
  let pending=0,missing=0
  for(let i=0;i<12;i++){
    if(!c||!primaryReady(c,i))missing++
    else if(due(c,'site'+i))pending++
  }
  return {pending,missing}
}

// Populated only for the external maintenance owner. No extra widget reads/writes.
export type AuxWindow8310={available:number,routeMs?:number,reserve?:number,room?:number,slots?:number,sent?:number,short?:boolean,
  decision?:number,reason?:string,exit?:string,ipDue?:boolean,written?:number,detail?:string}

export async function update(c:Context,mode:'auto'|'full'|'ip'|'media'|'ai',widget:boolean,progress:(s:string)=>void,end=Infinity,onBatch?:(indices:number[])=>void,minimal=false,origin='组件',onIdle?:(reason:string)=>void,valid551=()=>true,aux?:AuxWindow8310){
  const managed551=mode==='auto'&&origin==='维护'
  const zone=widget&&(mode==='media'||mode==='ai')
  const auto=mode==='auto'||zone,only=mode==='ip'
  const reasons:Record<number,{at:number,note:string}>={}
  const writtenSites=new Map<number,number>()
  let dispatched809:number[]=[],dispatchAt809=0
  const staged:Stages846=new Map()
  const phase809:Record<number,string>={}
  const outcome809:string[]=[]
  const observe809=(source:string,state:string,elapsed:number)=>{
    if(outcome809.length<6)outcome809.push(source+' '+state+' '+elapsed+'ms')
  }
  const skipReason=(i:number,note:string)=>{
    if(!only&&(mode!=='ai'||i>=6)&&(mode!=='media'||i<6))reasons[i]={at:Date.now(),note}
  }
  try{
  // Queue selection is synchronous. Cache only this pass, never use these
  // samples for route verification, commits, or the post-probe report.
  const renew=mode==='auto'&&c.renew835===true
  const queue=mode==='auto'&&!renew?readSites548(c):c
  if(mode==='auto'&&!renew)workState(queue,'已核对队列')
  const batch527=mode==='auto'?get('batch526'):null
  const plan=ipPlan580(c),cachedIP=plan.ip
  const ipOnly527=mode==='auto'&&!managed551&&plan.ready&&batch527&&c.tunnel&&
    batch527.tunnel===c.tunnel&&recent(batch527.at,60000)
  const jobs=renew?[]:sites.map((_,i)=>i).filter(i=>{
    if(ipOnly527)return false
    if(!primaryReady(c,i)){skipReason(i,'等待策略核对');return false}
    if((mode==='media'&&i>=6)||(mode==='ai'&&i<6)||only)return false
    const v=item(queue,'site'+i)
    if(v?.state==='限流'&&v.next>Date.now())return false
    return zone||!auto||!v||Date.now()>=v.next
  })
  // Reuse time inside the original deadline. Preserve the verification pass
  // and the full reserve on roomy windows, manual operations and zone taps.
  const partialMaintenance=managed551&&minimal
  const room810=end-Date.now()
  // Recent budget misses share at most one candidate per lane in maintenance.
  // Do not allocate another network window or penalize the source on timeout.
  const skips810=mode==='auto'?get('skip518.batch'):undefined
  // Rotation replaces a skip note with 'waiting'. A recent actual budget
  // miss survives in the two small per-lane receipts until a newer write.
  const stalled811=(i:number)=>{
    if(!skips810)return false
    const rows=skips810[i<6?'media809':'ai809']
    if(!Array.isArray(rows))return false
    const last=rows.slice(0,2).find(x=>x?.version===radarVersion&&recent(x.at,hour)&&
      x.at>Math.max(c.tunnel||0,queue.frameSites548?.[i]?.when||0)&&!beforeReset(x.at)&&
      Array.isArray(x.entries)&&x.entries.some((e:any)=>e?.i===i))
    return /预算|未获得完整响应/.test(last?.entries.find((e:any)=>e?.i===i)?.state||'')
  }
  const slow810=!!skips810&&jobs.some(i=>stalled811(i)||recent(skips810[i]?.at,hour)&&/预算|未获得完整响应/.test(skips810[i]?.note||''))
  const pair812=mode==='auto'&&jobs.some(i=>indices(i).length>1)
  const reserve810=mode==='auto'?Math.max(800,Math.min(partialMaintenance?1000:1350,
    room810-(slow810?(managed551?3350:2600):managed551?(pair812?3350:3150):pair812&&!plan.ready?2300:plan.full?2150:plan.light?2050:1950))):zone?1800:1350
  const cutoff=end-reserve810
  let short8310=false,borrow8311=false,spare836=false
  const sharedKey='manual451.exitShare8311'
  let nextSite:number|undefined
  if(aux)Object.assign(aux,{reserve:reserve810,room:Math.max(0,cutoff-Date.now()),slots:0,sent:0,ipDue:plan.full,
    ...(renew?{reason:'出口优先复查',decision:Math.max(0,cutoff-Date.now())}:{})})
  // Admission only. A short single-source lookup replaces a slot, never a
  // second request or a shorter route verification. Scope misses to this owner.
  const room845=cutoff-Date.now(),key845='manual451.exitBudget845'
  const narrow845=mode==='auto'&&plan.full&&c.tunnel&&room845>=800&&room845<1200
  // A failed exit must not take every shared turn in the 1200..1549 ms gap.
  // The first check, dedicated renewal, ordinary cooldown and roomy windows
  // keep their original admission. Only an actual dispatch consumes a turn.
  const lastExit=mode==='auto'&&!renew&&plan.full&&c.tunnel&&jobs.length&&room845>=800&&room845<1550
    ?get('manual451.ip538'):null
  const rotateExit=!!(lastExit&&lastExit.tunnel===c.tunnel&&!lastExit.light&&
    recent(lastExit.at,hour/2)&&!beforeReset(lastExit.at)&&lastExit.at>=Number(c.tunnel)&&
    (!lastExit.scope846||lastExit.scope846===c.scope)&&
    /超时|查询失败|未取得响应|中断|复核未完成/.test(lastExit.state)&&
    (!cachedIP?.ok||cachedIP.stale||cachedIP.changed)&&
    (batch527?.tunnel!==c.tunnel||batch527.at<lastExit.at)&&valid551()&&!priority527()&&
    jobs.some(i=>i!==6&&i!==7&&!recent(get('try451.'+i),300000)&&!c.paths[i].startsWith('REJECT')))
  let basicHost=''
  if(mode==='auto'&&plan.full&&c.tunnel&&(narrow845||renew||cachedIP?.stale||cachedIP?.ok===false)&&
     valid551()&&!priority527()&&(!managed551||maintenanceOn())){
    const prev=get(key845),sample=cachedIP?.when||0
    const prior=prev?.tunnel===c.tunnel&&prev.sample===sample&&prev.scope===c.scope&&
      recent(prev.at,hour/2)&&!beforeReset(prev.at)?prev:null
    const misses=prior?.misses||0
    const last=get('manual451.ip538')
    const failedFull=last?.tunnel===c.tunnel&&!last.light&&!last.basic845&&recent(last.at,hour/2)&&
      !beforeReset(last.at)&&last.at>=sample-(last.ms||0)&&/超时|查询失败|未取得响应|中断/.test(last.state)
    const reserved=misses===2&&!renew&&get('manual451.exitWindow835')
    const protect=reserved?.allowSolo&&reserved.tunnel===c.tunnel&&reserved.deniedSample===sample&&recent(reserved.at,hour/2)
    // A previously confirmed marker already waited through the missed
    // full windows. At the next due check, do not start that wait again.
    const dueAgain=cachedIP?.checked>cachedIP?.when&&plan.light&&!recent(cachedIP.checked,hour/2)&&
      !(last?.basic845&&last.at>cachedIP.checked&&recent(last.at,hour/2))
    if(!rotateExit&&room845>=800&&!rechecked845(cachedIP)&&!protect&&
       (narrow845&&(dueAgain||misses>=2||!sample&&misses>=1)||failedFull&&(renew||cachedIP?.stale||cachedIP?.ok===false))){
      const {health}=prefs(c)
      const eligible=(h:string)=>!!c.paths[ipIndex(h)]&&!c.paths[ipIndex(h)].startsWith('REJECT')&&
        !(health[h]?.until>Date.now())
      const hosts=[1,4,0,2,3].map(i=>sources[i][1]).filter(eligible)
      const preferred=hosts.includes(cachedIP?.host)&&!cachedIP.stale?cachedIP.host:''
      const avoid=last?.basic845&&last.state!=='一致'&&last.state!=='采样完成'?prior?.tried:''
      basicHost=preferred&&preferred!==avoid?preferred:hosts.find(h=>h!==avoid)||hosts[0]||''
    }
    if(basicHost||narrow845&&!rechecked845(cachedIP)){
      memo(key845,{at:Date.now(),scope:c.scope,tunnel:c.tunnel,sample,misses:basicHost?0:Math.min(5,misses+1),tried:basicHost||prior?.tried})
    }
  }
  if(basicHost){
    jobs.length=0
    if(aux)Object.assign(aux,{reason:'基础定位 · 单源',decision:Math.max(0,cutoff-Date.now())})
  }else if(auto&&!renew){
    const cursor=Number(get('cursor451'))||0
    const order=(i:number)=>(i+12-cursor)%12
    const tries:number[]=[],ages:number[]=[],deferred:number[]=[]
    for(const i of jobs){
      const n=tries[i]=get('try451.'+i)||0
      ages[i]=item(queue,'site'+i)?.when||0
      deferred[i]=n&&recent(n,1200000)&&n>((queue.frameSites548?queue.frameSites548[i]:get('site'+i))?.when??0)?1:0
    }
    jobs.sort((a,b)=>deferred[a]-deferred[b]||ages[a]-ages[b]||tries[a]-tries[b]||order(a)-order(b))
    if(!zone){
      const priorSkips=skips810||{}
      const delayed=(i:number)=>priorityAI524(i,priorSkips[i],ages[i],c.tunnel,tries[i])
      // Allow one previously deferred page in a near-miss window. Keep
      // the normal route verification reserve, IP priority and batch cap.
      const room807=cutoff-Date.now()
      // Use one endpoint per short turn. Keep the lightweight IP check
      // alone when it is due; never add a staged request alongside it.
      if(pair812&&room807<2450){
        for(let j=jobs.length-1;j>=0;j--){
          const i=jobs[j]
          if(indices(i).length===1)continue
          const split=room807<1550||stalled811(i)&&room807<2250
          if(split&&(!plan.light||plan.full)&&room807>=800&&c.tunnel&&c.tunnel<=Date.now()&&!recent(tries[i],300000)&&
             !c.paths[i].startsWith('REJECT')&&indices(i).every(k=>c.paths[k]===c.paths[i])){
            staged.set(i,pendingPair846(c,i))
            continue
          }
          if(split){
            skipReason(i,'双样本预算不足，等待较长窗口')
            jobs.splice(j,1)
          }
        }
      }
      if(room807<1620){
        const one=room807>=1420&&!plan.ready&&!recent(get('rescue527'),300000)
          ?jobs.find(i=>(i===6||i===7)&&delayed(i)&&!recent(tries[i],300000)):undefined
        for(let j=jobs.length-1;j>=0;j--){
          const i=jobs[j]
          if((i===6||i===7)&&i!==one){skipReason(i,'组件预算不足，等待较长窗口');jobs.splice(j,1)}
        }
      }
      // Prefer the oldest deferred AI entry. Keep the existing media turn and server cooldown.
      const waitingAI=(i:number)=>i>=6&&priorSkips[i]?.at>Math.max(ages[i],c.tunnel||0)&&
        recent(priorSkips[i].at,hour)&&/等待后续批次|未获得完整响应/.test(priorSkips[i].note||'')&&
        !recent(tries[i],300000)
      const rank527=(i:number)=>delayed(i)||waitingAI(i)?Number(priorSkips[i].at):Infinity
      const single808=minimal||!managed551&&plan.full&&cachedIP&&(!cachedIP.ok||cachedIP.stale)
      const rescueAI=!(single808&&get('turn520')==='media'&&recent(get('forcedAI526'),hour)&&jobs.some(i=>i<6))&&jobs.some(i=>delayed(i)||waitingAI(i))&&!recent(get('rescue527'),300000)
      // A skipped slow page needs the next sufficiently long maintenance window.
      // For equal skip times, put budget deferrals ahead of ordinary queue rotation.
      if(rescueAI)jobs.sort((a,b)=>rank527(a)-rank527(b)||(origin==='维护'?Number(delayed(b))-Number(delayed(a)):0))
      // Keep a recent dispatch without a corresponding write behind
      // never-attempted peers. Age a skipped media item on its own lane,
      // without stealing an AI turn or resetting a provider's next date.
      const mediaWait808=(i:number)=>{
        const s=priorSkips[i]
        return i<6&&s?.at>Math.max(ages[i],tries[i],c.tunnel||0)&&recent(s.at,hour)&&
          !recent(tries[i],300000)&&/等待后续批次|未获得完整响应|预算/.test(s.note||'')?s.at:Infinity
      }
      const media808=jobs.filter(i=>i<6).sort((a,b)=>deferred[a]-deferred[b]||mediaWait808(a)-mediaWait808(b))
      let m808=0
      for(let j=0;j<jobs.length;j++)if(jobs[j]<6)jobs[j]=media808[m808++]
      const pair=partialMaintenance&&jobs.some(i=>i<6)&&jobs.some(i=>i>=6)
      const cap=minimal?(pair?2:1):(origin==='维护'||backlog(queue).pending>8?4:3)
      // A due failed IP already shares the widget window. Keep at most
      // one automatic service in that window. Maintenance keeps both lanes.
      const exitRetry808=!managed551&&plan.full&&cachedIP&&(!cachedIP.ok||cachedIP.stale)
      // Single slot rotates between lanes. No extra wake, timer or retry.
      // One external turn per confirmed exit sample can go to a single fast
      // service. Never borrow a renewal, a changed/failed exit, or the final
      // half hour of map validity. No concurrent IP/DNS work on this turn.
      const remaining=aux?Math.min(room807,cutoff-Date.now()):room807
      if(aux)aux.decision=Math.max(0,remaining)
      const tight=!!aux&&managed551&&remaining>=800&&remaining<1550&&valid551()&&!priority527()
      borrow8311=!!(tight&&plan.full&&c.tunnel&&cachedIP?.ok&&cachedIP.ip&&!cachedIP.stale&&
        !cachedIP.changed&&!cachedIP.failedAt&&cachedIP.when>=c.tunnel&&(
          recent(cachedIP.when,90*60000)&&get(sharedKey)?.sample!==cachedIP.when||
          rechecked845(cachedIP)&&get(sharedKey)?.checked845!==cachedIP.checked))
      // A full exit check cannot start below its existing 1200 ms floor.
      // The unused slot can serve a single short site, even on a cold IP.
      spare836=tight&&remaining<1200&&plan.full&&!plan.pause&&!!c.tunnel||
        rotateExit&&remaining>=800&&remaining<1550
      if(spare836)borrow8311=false
      short8310=spare836||borrow8311||tight&&remaining<1000&&!plan.ready&&!due(c,'dns')
      if(short8310){
        // A short-window miss can outlive every other due item in its
        // lane. Reuse only an idle slot after the existing deferral period.
        const fits=(i:number)=>(indices(i).length===1||staged.has(i))&&i!==6&&i!==7&&!recent(tries[i],300000)&&
          !c.paths[indices(i)[0]].startsWith('REJECT')
        const idle=!jobs.some(i=>fits(i)&&!stalled811(i))
        for(let j=jobs.length-1;j>=0;j--){
          const i=jobs[j]
          if(!fits(i)||stalled811(i)&&!(idle&&tries[i]>0&&tries[i]<=Date.now()&&!deferred[i])){
            skipReason(i,'短窗预算不足，等待较长窗口')
            jobs.splice(j,1)
          }
        }
      }
      const slots810=short8310?1:remaining<1000||plan.full&&remaining<1550?0:
        remaining<1850||plan.full||exitRetry808?1:remaining<2450||plan.light?2:cap
      // Do not repeatedly spend a short window on the same slow page.
      // Keep the other lane eligible and rotate back on the next long window.
      if(slow810&&room807<2000&&jobs.some(i=>!stalled811(i))){
        for(let j=jobs.length-1;j>=0;j--)if(stalled811(j)){
          skipReason(jobs[j],'预算不足，等待较长窗口')
          jobs.splice(j,1)
        }
      }
      if((spare836||borrow8311)&&!jobs.length)spare836=borrow8311=short8310=false
      // Finish a confirmed first sample before it ages out. Otherwise take
      // single-page services first. balancedJobs still separates the lanes.
      if(staged.size){
        const rank=(i:number)=>staged.get(i)?0:staged.has(i)?2:1
        jobs.sort((a,b)=>rank(a)-rank(b))
      }
      // Extra time is for each response, not additional concurrent jobs.
      const oldWindow811=room810-Math.max(800,Math.min(partialMaintenance?1000:1350,
        room810-(managed551?2550:plan.full?2100:1850)))
      const max811=oldWindow811<1850?1:oldWindow811<2450?2:cap
      const limit810=Math.min(cap,max811,slots810,slow810?(managed551?2:1):cap)
      // With only one usable slot, a queued AI rescue must not
      // repeatedly displace the other lane after an AI dispatch.
      if(aux){
        aux.slots=limit810
        aux.short=short8310
        aux.reason=short8310&&jobs.length&&jobs.every(stalled811)?'空闲短窗轮转补测':remaining<800?'净窗口不足':rotateExit&&spare836?'出口失败后轮转补测':spare836?'全查窗口不足，单项补测':borrow8311?'平台单项轮转':
          plan.full&&!limit810?'出口优先':!jobs.length?'无匹配单项':!limit810?'短窗条件不足':
          short8310?'短窗补测':'常规分配'
      }
      const mediaTurn=limit810===1&&get('turn520')!=='ai'&&
        jobs.some(i=>i<6&&(short8310||staged.size>0||(!!aux&&managed551)||Number.isFinite(mediaWait808(i))))
      const chosen=balancedJobs(jobs,limit810,rescueAI&&!mediaTurn)
      if(slow810&&chosen.length===2&&(chosen[0]<6)===(chosen[1]<6))chosen.pop()
      if(rescueAI&&chosen.some(i=>delayed(i)||waitingAI(i))&&Date.now()<cutoff-620)memo('rescue527',Date.now())
      for(const i of jobs)if(!chosen.includes(i)&&!delayed(i)&&!waitingAI(i))skipReason(i,slots810?'等待后续批次':'预算不足，等待较长窗口')
      if(spare836&&chosen.length){
        // Keep only an index, never a URL or a cached route. Prefer the other lane.
        const other=(i:number)=>i!==chosen[0]&&(i<6)!==(chosen[0]<6)
        nextSite=jobs.find(other)??jobs.find(i=>i!==chosen[0])
      }
      // A larger follow-up window can finish a short-window pair without
      // downloading the first page again. Manual probes always run in full.
      for(const i of chosen)if(!staged.has(i)&&indices(i).length===2){
        const first=pendingPair846(c,i)
        if(first)staged.set(i,first)
      }
      jobs.splice(0,jobs.length,...chosen)
    }
  }else if(renew&&aux&&managed551&&c.standby&&plan.full&&cachedIP?.when===c.standby.sample){
    const {i,path}=c.standby,prior=get('site'+i),room=cutoff-Date.now()
    // A single extra route can turn a borderline full check into a miss.
    // At the existing regular-site floor, keep one providers-only opportunity
    // after the shared turn and cooldown. Never schedule another wake.
    if(room>=1000&&room<1200&&valid551()&&!priority527()){
      const last=get('manual451.exitWindow835')
      if(last?.tunnel===c.tunnel&&last?.deniedSample===cachedIP.when&&!last.shared835&&recent(last.at,aux.available))
        memo('manual451.exitWindow835',{...last,allowSolo:true})
    }
    // Only the path confirmed in the current provider batch can be used.
    if(room>=800&&room<1200&&cachedIP.ok&&!cachedIP.stale&&!cachedIP.changed&&!cachedIP.failedAt&&
       recent(cachedIP.when,90*60000)&&!recent(get('try451.'+i),300000)&&
       (!prior||prior.next<=Date.now())&&!hops(prior).length&&!stalled811(i)){
      c={...c,paths:c.paths.slice(),saveRoutes:undefined}
      c.paths[i]=path
      jobs.push(i)
      short8310=spare836=true
      Object.assign(aux,{slots:1,short:true,decision:room,reason:'出口窗口不足，轮转补测'})
    }
  }
  if(auto&&!basicHost&&(!renew||jobs.length)){
    if(onIdle&&!jobs.length){
      const notes=Object.values(reasons)
      onIdle(ipOnly527?'本轮仅复查 IP':notes.some(x=>/预算/.test(x.note))?'剩余时间不足':
        notes.some(x=>x.note==='等待策略核对')?'等待线路核对':'没有到期平台或仍在冷却')
    }
    if(Date.now()>=cutoff-620||short8310&&cutoff-Date.now()<800){
      if(aux&&jobs.length)aux.reason='派发前时间不足'
      if(jobs.length)onIdle?.('剩余时间不足')
      for(const i of jobs)skipReason(i,'预算不足')
      jobs.length=0
      if(cutoff-Date.now()<400||!managed551&&!plan.light)return {c,message:'本轮预算不足'}
    }
    if(short8310&&jobs.length){
      const checked=item(c,'ip')
      if(!valid551()||priority527()||(!checked&&!spare836)||checked?.when!==cachedIP?.when||
         borrow8311&&(!checked.ok||checked.stale||checked.changed||checked.failedAt||!recent(checked.when,90*60000))){
        if(aux)aux.reason='派发前条件变化'
        onIdle?.('维护条件已变化')
        return {c,message:'维护条件已变化'}
      }
      // If rotation cannot be recorded, leave the exit its original priority.
      if(borrow8311&&!memo(sharedKey,{sample:cachedIP.when,tunnel:c.tunnel,checked845:cachedIP.checked})){
        jobs.length=0
        if(aux){aux.slots=0;aux.short=false;aux.reason='轮转记录不可用'}
        onIdle?.('出口优先复查')
      }
    }
    if(jobs.length){
      if(aux){
        aux.sent=jobs.length
        if(jobs.length===1)aux.detail=sites[jobs[0]][0]+' · 等待响应'
      }
      if(!zone){if(c.tunnel)memo('batch526',{at:Date.now(),tunnel:c.tunnel});if(minimal||jobs.length===1)memo('forcedAI526',jobs[0]>=6?Date.now():0);onBatch?.(jobs);memo('turn520',jobs[0]<6?'ai':'media')}
      for(const i of jobs){memo('try451.'+i,Date.now());skipReason(i,'已尝试，尚未写入')}
      if(!zone)memo('cursor451',(jobs[jobs.length-1]+1)%12)
    }
  }
  // Each candidate is still filtered by its own resolved, non-rejected route.
  // A missing route for yesterday's provider must not disable every other source.
  const lightDue=plan.light
  const platformOnly=mode==='media'||mode==='ai'||jobs.length>0&&(spare836||borrow8311||minimal&&!plan.ready&&!due(c,'dns'))
  // Do not mark a provider down for an unusably short window. An unstarted
  // sample stays due and can use the next owner's normal collection.
  const canExit810=mode!=='auto'||cutoff-Date.now()>=(plan.full?1200:800)
  const wantIP=!!basicHost||canExit810&&!platformOnly&&(!auto||plan.full&&c.paths.slice(targets.length,-1).some(x=>!!x&&!x.startsWith('REJECT')))
  const light=canExit810&&auto&&!platformOnly&&!wantIP&&lightDue
  const wantDNS=!basicHost&&!renew&&!platformOnly&&!only&&(!auto||due(c,'dns'))
  if(aux)aux.exit=basicHost?'基础定位中':(borrow8311||rotateExit&&spare836)&&jobs.length?'本轮让给平台':wantIP?'全查中':light?'轻查中':
    plan.pause?'退避中':!plan.ready?'未到期':!canExit810?(narrow845?'全查不足 '+Math.round(room845)+'ms':'时间不足'):'无可用线路'
  // A missed *start* has no provider failure receipt. Remember it only for
  // this validated sample, without touching its timestamps or scheduling a wake.
  if(!basicHost&&aux&&managed551&&!renew&&plan.full&&!canExit810&&!rechecked845(cachedIP)&&c.tunnel&&cachedIP?.ok&&cachedIP.ip&&
     !cachedIP.stale&&!cachedIP.changed&&!cachedIP.failedAt&&cachedIP.when>=c.tunnel&&
     recent(cachedIP.when,90*60000)&&valid551()&&!priority527()&&get('ip')?.when===cachedIP.when){
    const prior=get(sharedKey)
    if(prior?.sample!==cachedIP.when||!prior.noRoom)
      memo(sharedKey,{sample:cachedIP.when,tunnel:c.tunnel,noRoom:Date.now(),nextSite})
  }
  const deferredAI=()=>Object.entries(reasons).some(([i,r])=>Number(i)>=6&&/预算|较长窗口/.test(r.note))
  if(!light&&!wantIP&&!wantDNS&&!jobs.length)return {c,message:plan.ready&&!canExit810?'IP 预算不足，等待下轮':deferredAI()?'预算不足，延后 AI':''}
  const start=Date.now()
  if(mode==='auto'&&!basicHost&&(!renew||jobs.length)){
    dispatchAt809=start;dispatched809=jobs.slice()
    memo('manual451.jobs538',{at:start,origin,jobs:dispatched809})
  }
  const pending:{id:string,data:any,failed:boolean}[]=[]
  let summary=''
  const ticket551=managed551?get('tick518')?.token:undefined
  const pairActive=jobs.some(i=>staged.has(i))
  const e551=managed551||pairActive?epoch525():''
  const exit846=pairActive?pairExit846(c):''
  const live551=()=>!managed551?valid551():(!ticket551||get('tick518')?.token===ticket551)&&maintenanceOn()&&
    valid551()&&e551===epoch525()&&!hidden521(start)&&!beforeReset(start)&&!priority527()
  const attemptedIP=wantIP||light
  let ipState='等待响应'
  // A changed local address marker invalidates the old location immediately.
  // Never wait for the slower regional lookup or route verification to finish.
  let invalidated780=0
  const invalidate780=()=>{
    if(!cachedIP?.ok||!live551()||beforeReset(start)||auto&&priority527())return false
    const cur=item(c,'ip')
    if(!cur||cur.when!==cachedIP.when||cur.tag!==cachedIP.tag||cur.path!==cachedIP.path||
      Math.max(cur.when,cur.checked||0,cur.checkAttempt||0,cur.failedAt||0)>start)return false
    const at=Date.now()
    const ok=memo('ip',{when:at,next:at+300000,path:cur.path,host:cur.host,used:cur.used,compared:cur.compared,
      ok:false,attempts:1,changed:true,ipError:'出口变化',change780:start})
    if(ok)invalidated780=at
    return ok
  }
  const ipTask=async(cutoff:number)=>{
    if(!wantIP&&!light)return
    // Carry the most recent completed rounds in the same two existing
    // checkpoints. No provider payload, address or route in the history.
    const prior809=get('manual451.ip538')
    const history809=prior809?.tunnel===c.tunnel&&Array.isArray(prior809.history809)?
      prior809.history809.filter((x:any)=>recent(x?.at,24*hour)&&!beforeReset(x.at)).slice(0,4):[]
    if(basicHost&&(!live551()||cutoff-Date.now()<800||item(c,'ip')?.when!==cachedIP?.when)){
      if(aux)aux.exit='基础定位未启动，条件变化'
      return
    }
    memo('manual451.ip538',{at:start,origin,light,basic845:!!basicHost,renew835:renew,state:'检测中',scope846:c.scope,tunnel:c.tunnel,history809})
    let changed=''
    if(basicHost){
      const opts=prefs(c)
      const single=await ipSample(Math.min(2050,cutoff-Date.now()),h=>h===basicHost,false,undefined,
        {...opts,only:basicHost,marker,until780:cutoff,outcome809:observe809,
         save:v=>{if(Date.now()<cutoff&&live551())opts.save(v)}})
      const {ip,host,tag,source,verification}=single
      const sameHost=host===cachedIP?.host
      if(sameHost&&cachedIP?.ok&&cachedIP.tag&&tag&&tag!==cachedIP.tag&&!invalidate780())return
      if(Date.now()>=cutoff){ipState='采集超时';return}
      if(!ip||!tag||host!==basicHost||single.ipError||!/^[A-Z]{2}$/.test(ip.code)||
         verification!=='单源'||/冲突|分歧/.test(ip.kind)){
        ipState='未取得响应'
        return
      }
      ipState='等待线路复核'
      const prev=cachedIP?.ip
      if(sameHost&&cachedIP?.ok&&prev&&cachedIP.tag===tag&&!cachedIP.stale&&!cachedIP.changed&&
         !cachedIP.ipError&&prev.code===ip.code&&prev.city===ip.city&&prev.asn===ip.asn&&
         recent(cachedIP.when,5.5*hour)&&!/冲突|分歧|待检测/.test((cachedIP.verification||'')+(prev.kind||''))){
        pending.push({id:'ip',data:{...cachedIP,checkOnly:true,verified:true},failed:false})
      }else{
        pending.push({id:'ip',data:{ip:{code:ip.code,asn:ip.asn,isp:ip.isp,city:ip.city,kind:'未知',kindScope:''},
          host,tag,source,verification,basic845:true,used:[],compared:[]},failed:false})
      }
      return
    }
    if(light&&cachedIP.tag){
      const single=await ipSample(Math.max(1,Math.min(2000,cutoff-Date.now())),h=>h===cachedIP.host,false,undefined,
        {...prefs(c),only:cachedIP.host,marker,until780:cutoff,outcome809:observe809}).catch(()=>{
          if(!outcome809.length)outcome809.push('轻查中断')
          return {tag:''}
        })
      if(!single.tag||single.tag===cachedIP.tag){
        if(Date.now()>=cutoff)return
        pending.push({id:'ip',data:{...cachedIP,checkOnly:true,verified:!!single.tag},failed:!single.tag})
        return
      }
      if(!invalidate780())return
      changed=single.tag
      ipState='出口变化，等待新采样'
      if(Date.now()+500>=cutoff)return
    }
    const sample=await ipSample(auto?Math.max(1,Math.min(2050,cutoff-Date.now())):widget?1800:5000,host=>Date.now()<cutoff&&!!c.paths[ipIndex(host)]&&!c.paths[ipIndex(host)].startsWith('REJECT'),false,undefined,{...prefs(c),outcome809:observe809,masked550:view550().masked,marker,until780:auto?cutoff:undefined,save:v=>{if(Date.now()<cutoff)prefs(c).save(v)}})
    if(!changed&&auto&&cachedIP?.tag&&sample.tag&&sample.host===cachedIP.host&&sample.tag!==cachedIP.tag&&!invalidate780())return
    if(Date.now()>=cutoff){ipState='采集超时';return}
    ipState='等待线路复核'
    if(!auto||Date.now()+1950<cutoff)await enrich(sample,widget).catch(()=>undefined)
    const {ip,verification,compared,source,host,tag,ipError,used,supplement,summary:notes}=sample
    summary=(ip?'采用 '+source:'IP 查询失败')+' · '+notes
    if(changed){
      if(!ip||tag!==changed||!host||c.paths[ipIndex(host)]!==c.paths[ipIndex(cachedIP.host)]){
        ipState='出口变化，等待新采样'
        return
      }
    }
    pending.push({id:'ip',data:{ip,verification,compared,source,host,tag,ipError,used,supplement},failed:!ip})
  }
  const dnsTask=async(cutoff:number)=>{
    if(!wantDNS)return
    const [a,aaaa]=await Promise.all([dns('A',auto?cutoff:undefined),dns('AAAA',auto?cutoff:undefined)])
    if(auto&&Date.now()>=cutoff)return
    pending.push({id:'dns',data:{a,aaaa},failed:(!a.ok&&!a.empty)||(!aaaa.ok&&!aaaa.empty)})
  }

  const serviceTask=async(jobs:number[],cutoff:number)=>{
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
        const single=(message:string)=>{if(aux&&jobs.length===1)aux.detail=sites[i][0]+' · '+message}
        const first=staged.get(i)
        const phase:ProbePhase|undefined=staged.has(i)?{first:first?.first}:undefined
        if(phase)single(first?'等待第二样本':'等待首样本')
        const result=await probe(i,auto,async(k,url)=>{
          if(Date.now()>=cutoff){unsafe=true;return false}
          const n=c.extra[url]||(await c.match([url],auto?cutoff:undefined))[0]
          if(!n){unsafe=true;return false}
          if(n!==c.paths[k]||n.startsWith('REJECT')){links.push({k,url});c.extra[url]=n;return false}
          links.push({k,url})
          c.extra[url]=n
          return Date.now()<cutoff
        },false,auto?cutoff-120:cutoff,zone&&mode==='ai',phase).catch(e=>{
          single(e?.message==='budget'?'探测预算不足':'探测中断')
          if(auto&&e?.message==='budget'){skipReason(i,(managed551?'维护':'组件')+'预算不足，保留上次结果 · '+Math.max(0,cutoff-start)+'ms');return null}
          throw e
        })
        if(!result)return
        if(Date.now()>=cutoff){single('响应超时');return}
        single(unsafe?'跳转线路未核实':'等待复核')
        // A short attempt may preserve the last valid result. Explicit
        // rate limits and verification challenges still go through as usual.
        if(short8310&&(result.state==='超时'||result.state==='连接失败')){
          single(result.state+'，保留上次结果')
          skipReason(i,'短窗未获得完整响应，保留上次结果')
          return
        }
        if(links.some(h=>c.extra[h.url]!==c.paths[h.k])){
          if(phase)phase.pending=undefined
          result.state='分流差异';result.reason='跳转线路不同，已停止跟随';result.cc='';result.origin='地区冲突'
        }
        if(!unsafe){
          const data=phase?.pending?{i,hops:links,first846:phase.pending}:{...result,i,hops:links}
          pending.push({id:'site'+i,data,failed:!!result.retry})
        }
    })
  }
  let count=0,done=0,ipSaved=false,lastContext=c
  const source=mode==='auto'?origin:zone?'分区手动':'设置'
  const committed=new Set<string>()
  const flush=async(finished:typeof pending,end:number)=>{
    const dnsOnly=auto&&finished.every(t=>t.id==='dns')
    const status=dnsOnly?await within(read('loon_status',{},undefined,end),end):null
    const after=dnsOnly?(status&&JSON.stringify([status.activeProfile,status.flowMode])===c.scope?c:null)
      :auto?await within(verifyBatch480(c,finished,end,staged),end):await live(only)
    const checkedStart=status?.startedAt??after?.tunnel
    if(tunnelChanged(c,{startedAt:checkedStart})){
      noteReconnect(c,checkedStart)
      return {c,message:'隧道切换，检测延后'}
    }
    if(!after||Date.now()>=end)return {c,message:renew&&jobs.length&&Date.now()<end?'复核未通过，保留缓存':'复核超时，保留缓存'}
    const extra=finished.flatMap(t=>hops(t.data).map(h=>h.url)).filter(url=>!after.extra[url])
    if(extra.length){
      const more=auto?(await within(after.match(extra,end),end)||[]):await after.match(extra)
      extra.forEach((url,i)=>after.extra[url]=more[i]||'')
    }
    if(!live551()||Date.now()>=end)return {c,message:'已由新一轮接替'}
    if(!dnsOnly&&!beforeReset(start))after.saveRoutes?.()
    if(!dnsOnly)lastContext=after
    for(const {id,data,failed} of finished){
      if(mode==='auto'&&priority527()||Date.now()>=end||beforeReset(start)||origin==='维护'&&!maintenanceOn())break
      if(committed.has(id))continue
      if(id==='ip')ipState='线路变化或已有较新样本'
      if(id==='ip'&&data.host&&!c.paths[ipIndex(data.host)])continue
      if(id.startsWith('site'))phase809[data.i]='线路复核未通过'
      if(id.startsWith('site')&&(!primaryReady(after,Number(id.slice(4)))||hops(data).some(h=>!after.extra[h.url])))continue
      const sameRoute=route(c,id,data)===route(after,id,data)
      if(id.startsWith('site')&&staged.has(data.i)){
        const first=staged.get(data.i)
        // A missing check can be retried. A confirmed change invalidates
        // this receipt only, never a newer one from a concurrent owner.
        const hopPath=first?.hop?after.extra[first.hop.url]:undefined
        if(!sameRoute||after.tunnel!==c.tunnel||after.selection!==c.selection||!after.tunnel||
           e551!==epoch525()||pairExit846(after)!==exit846||
           (hopPath&&hopPath!==after.paths[data.i])){
          if(first&&get(pairKey(data.i))?.at===first.at)memo(pairKey(data.i),null)
          phase809[data.i]='线路或出口变化，双样本需重测'
          continue
        }
        if(first?.at!==pendingPair846(after,data.i)?.at)continue
        if(first?.hop){
          if(!hopPath)continue
          data.hops=[first.hop,...data.hops]
        }
      }else if(!sameRoute)continue
      if(id.startsWith('site'))phase809[data.i]='已有较新样本'
      const prior=get(id)
      if(id==='ip'&&invalidated780){
        if(!prior?.changed||prior.change780!==start||prior.when!==invalidated780)continue
      }else if(prior?.when>start||id==='ip'&&Math.max(prior?.checked||0,prior?.checkAttempt||0,prior?.failedAt||0)>start)continue

      if(data.first846){
        const pendingAt=get(pairKey(data.i))?.at
        if(Math.max(prior?.when||0,prior?.failedAt||0)>=start||
           pendingAt>=start&&pendingAt<=Date.now())continue
        const saved=memo(pairKey(data.i),{at:start,version:radarVersion,epoch:e551,exit:exit846,tunnel:c.tunnel,
          selection:c.selection,path:route(after,id),first:data.first846,hop:data.hops[0]})
        phase809[data.i]=saved?'首样本已复核，待第二样本':'首样本暂存失败'
        skipReason(data.i,phase809[data.i])
        committed.add(id)
        continue
      }
      if(id==='ip'&&data.checkOnly){
        const cur=item(after,id)
        if(cur?.when===data.when&&cur?.tag===data.tag){
          const at=Date.now()
          if(memo(id,{...cur,checkAttempt:at,checked:data.verified?at:cur.checked,checkAfter:at+(data.verified?hour/2:600000)})){
            committed.add(id)
            ipState=data.verified?'一致':'未确认，保留样本'
            memo('write5300.ip',{name:basicHost?'基础定位':'IP 轻查',at,origin:source,state:ipState})
          }else ipState='写入失败'
        }
        continue
      }
      if(id.startsWith('site')){
        data.collector=mode==='auto'?(origin==='维护'?'维护':'组件自动 · '+origin):zone?'手动分区':'设置检测'
        data.collectedVersion=radarVersion
      }
      if(id.startsWith('site'))phase809[data.i]='写入未确认'
      try{
        if(commit(after,id,data,failed)==='history'){
          committed.add(id)
          phase809[data.i]=data.state+'，保留历史结果'
          skipReason(data.i,phase809[data.i])
          continue
        }
      }catch{if(id==='ip')ipState='写入失败';continue}
      committed.add(id)
      if(id==='ip')ipState=failed?'查询失败':'采样完成'
      const key=id.startsWith('site')?(data.i<6?'media':'ai'):id
      memo('write5300.'+key,{name:id.startsWith('site')?sites[data.i][0]:id==='ip'&&basicHost?'基础定位':id.toUpperCase(),at:Date.now(),origin:source,state:data.state||(failed?'失败':'完成')})
      if(id.startsWith('site')){done++;if(success(data.state))count++;delete reasons[data.i]}
      if(id.startsWith('site')){
        const bucket=mode!=='auto'?'manualSites527.':origin==='维护'?'maintSites527.':'autoSites5300.'
        const written=get(id)
        if(written?.when>=start&&written.collector===data.collector&&written.collectedVersion===data.collectedVersion){
          writtenSites.set(data.i,written.when)
          phase809[data.i]=failed?'已记录'+data.state:
            staged.get(data.i)&&data.attempted===2?'双样本已合并':'已写入'
          memo(bucket+data.i,{at:written.when,size:origin,state:data.state,valid:written.ok&&!['拒绝','分流差异','未知'].includes(data.state),version:data.collectedVersion})
        }
      }
      if(id==='ip')ipSaved=true
    }
    return null
  }
  // Common route verification stays batched. Isolate budgets and failure of
  // the four network jobs. No new transports or retries for manual actions.
  const limit551=(ms:number)=>managed551?Math.min(cutoff,start+ms):cutoff
  const ipEnd=limit551(2100),dnsEnd=limit551(1250)
  const lanes=managed551?[jobs.filter(i=>i<6),jobs.filter(i=>i>=6)]:[jobs]
  const work551=(task:Promise<void>,stop:number)=>managed551?within(task.catch(()=>undefined),stop):auto?task.catch(()=>undefined):task
  try{
  const ipWork=ipTask(ipEnd)
  const tasks=Promise.all([work551(auto?ipWork.catch(()=>{ipState='查询中断'}):ipWork,ipEnd),work551(dnsTask(dnsEnd),dnsEnd),
    ...lanes.filter(x=>x.length).map(group=>{
      const stop=limit551(slow810||group.some(i=>indices(i).length>1)?3350:3150)
      return work551(serviceTask(group,stop),stop)
    })])
  const early=new Set<string>()
  if(auto){
    // One bounded checkpoint while slow peers are still loading.
    if(cutoff-Date.now()>1150){
      const ready=await within(tasks,Date.now()+650)
      if(!ready&&pending.length&&!beforeReset(start)){
        const chunk=pending.slice()
        await flush(chunk,Math.min(cutoff,Date.now()+850)).catch(()=>null)
        for(const x of chunk)if(committed.has(x.id)||!(x.id==='ip'&&invalidated780)&&(get(x.id)?.when||0)>=start)early.add(x.id)
      }
    }
    await within(tasks,cutoff)
  }else await tasks
  const finished=pending.slice()
  const remaining=finished.filter(x=>!early.has(x.id))
  if(auto)for(const i of jobs)if(!early.has('site'+i)&&!reasons[i]?.note.includes('预算不足'))skipReason(i,finished.some(t=>t.id==='site'+i)?'等待线路复核':'未获得完整响应')
  if(!finished.length||Date.now()>=end)return {c:lastContext,message:'检测超时，保留缓存'}
  if(beforeReset(start))return {c,message:'隧道切换，检测延后'}
  // DNS only needs tunnel/profile confirmation. A slow rule check must not discard it.
  const independent=auto&&remaining.length>1?remaining.filter(t=>t.id==='dns'):[]
  const rest=independent.length?remaining.filter(t=>t.id!=='dns'):remaining
  const [issue]=await Promise.all([rest.length?flush(rest,end):Promise.resolve(null),
    independent.length?flush(independent,end).catch(()=>null):Promise.resolve(null)])
  if(issue&&aux&&jobs.length===1&&!writtenSites.size&&rest.some(t=>t.id==='site'+jobs[0]))
    aux.detail=sites[jobs[0]][0]+' · '+issue.message
  if(issue){if(!committed.has('ip'))ipState=issue.message;return {...issue,c:lastContext}}
  const after=lastContext
  if(wantIP&&!ipSaved)summary='IP 线路变化或有更新结果，本次未写入。'
  if(auto)return {c:after,message:(deferredAI()?'预算不足，延后 AI · ':'')+(wantIP&&!ipSaved?'IP 延后 · ':'')+'平台更新 '+done+' / '+jobs.length+(finished.some(t=>t.failed)?' · 部分失败':'')+(finished.length<jobs.length+Number(wantIP||light)+Number(wantDNS)?' · 部分延后':'')}
  return {c:after,message:(only?'':'已更新 '+done+'/'+(platformOnly?6:12)+'，确认解锁或可用 '+count+' 项。')+summary}
  }finally{
    if(attemptedIP){
      const last=get('manual451.ip538')
      if(last?.at===start&&last.origin===origin&&!beforeReset(start)&&live551()){
        if(!committed.has('ip')&&ipState==='等待响应')ipState=Date.now()>=ipEnd?'采集超时':'未取得响应'
        if(!committed.has('ip')&&ipState==='等待线路复核')ipState='复核未完成'
        if(aux)aux.exit=(basicHost?'基础定位':light?'轻查':'全查')+' '+ipState
        const stalled=auto&&!committed.has('ip')&&['采集超时','未取得响应','查询中断','复核未完成','复核超时，保留缓存'].includes(ipState)
        const row809={at:start,light,basic845:!!basicHost,renew835:renew,state:ipState,items:outcome809.slice(),ms:Math.min(60000,Math.max(0,Date.now()-start))}
        const history809=[row809,...(Array.isArray(last.history809)?last.history809:[])].slice(0,4)
        memo('manual451.ip538',{...last,state:ipState,ms:row809.ms,end:Date.now(),history809,
          ...(stalled?{path:route(c,'ip'),retryAt:Date.now()+300000}:{})})
      }
    }
  }
  }finally{
    if(aux){
      aux.written=writtenSites.size
      if(dispatched809.length===1){
        const i=dispatched809[0]
        const state=phase809[i]
        if(state)aux.detail=sites[i][0]+' · '+state
        else if(/等待(响应|首样本|第二样本)$/.test(aux.detail||''))aux.detail=sites[i][0]+' · 未取得完整响应'
        else if(aux.detail?.endsWith('等待复核'))aux.detail=sites[i][0]+' · 复核未完成'
      }
    }
    if(writtenSites.size||Object.keys(reasons).length){
      const notes=get('skip518.batch')||{}
      for(const [i,at] of writtenSites)if(notes[i]?.at<=at)delete notes[i]
      for(const [key,r] of Object.entries(reasons)){
        const i=Number(key)
        if(!(notes[i]?.at>r.at)&&(writtenSites.get(i)??0)<r.at&&!(get('site'+i)?.when>=r.at))notes[i]=r
      }
      // Retain two plans per lane in the existing checkpoint. Do not
      // let an older completion displace a newer dispatch.
      if(dispatched809.length&&!beforeReset(dispatchAt809)){
        for(const group of [0,1]){
          const entries=dispatched809.filter(i=>Number(i>=6)===group).map(i=>({
            i,state:phase809[i]||reasons[i]?.note||'未确认'
          }))
          if(!entries.length)continue
          const key=group?'ai809':'media809'
          const old=Array.isArray(notes[key])?notes[key]:[]
          notes[key]=[{at:dispatchAt809,origin,entries,version:radarVersion},
            ...old.filter((x:any)=>x?.version===radarVersion&&x.at!==dispatchAt809&&recent(x.at,24*hour)&&!beforeReset(x.at))]
            .sort((a,b)=>b.at-a.at).slice(0,2)
        }
      }
      memo('skip518.batch',notes)
    }
  }
}

// Recheck just the dispatched site. Never publish a partial platform table,
// re-date IP routes, or persist an unverified redirect from this short turn.
async function verifyStandby(c:Context,entry:{id:string,data:any},end:number){
  const s=c.standby
  if(!s||entry.id!=='site'+s.i||hops(entry.data).length||get('ip')?.when!==s.sample)return null
  const [path]=await c.match([targets[s.i]],end)
  const ip=get('ip'),full=get('routes451')
  if(!ip?.ok||ip.when!==s.sample||ip.stale||ip.changed||ip.failedAt||full?.tunnel!==c.tunnel||
     full.scope!==c.scope||full.selection!==c.selection||full.paths?.[s.i]!==s.path)return null
  const paths=c.paths.slice()
  paths[s.i]=path||''
  return {...c,paths,saveRoutes:undefined}
}

async function verifyBatch480(c:Context,batch:{id:string,data:any}[],end:number,staged:Stages846){
  const [st,rows]=await Promise.all([read('loon_status',{},undefined,end),policies(end)])
  if(tunnelChanged(c,st)){
    noteReconnect(c,st.startedAt)
    return null
  }
  if(c.renew835){
    // Recheck only the IP routes and keep the full platform-route record intact.
    if(!st.startedAt||st.startedAt!==c.tunnel||JSON.stringify([st.activeProfile,st.flowMode])!==c.scope||selection(rows)!==c.selection)return null
    const site=batch.length===1&&batch[0].id.startsWith('site')
    const next=site?await verifyStandby(c,batch[0],end):await context(st,rows,true,end)
    const newer=(key:string)=>get(key)?.when>(c.when||0)
    if(newer('routes451')||newer('manual451.ipRoutes558')||priority527())return null
    return next
  }
  if(st.flowMode!=='rule'||JSON.stringify([st.activeProfile,st.flowMode])!==c.scope||selection(rows)!==c.selection)return context(st,rows,false,end)
  const keys=new Set<number>(),extra=new Set<string>()
  for(const {id,data} of batch){
    if(id==='ip'){
      if(!data.host)return context(st,rows,false,end)
      for(const h of [data.host,...(data.used||[]),...(data.compared||[])]){const k=ipIndex(h);if(k>=0)keys.add(k)}
    }else if(id.startsWith('site')){
      indices(Number(id.slice(4))).forEach(k=>keys.add(k))
      hops(data).forEach(h=>extra.add(h.url))
      const hop=staged.get(data.i)?.hop
      if(hop)extra.add(hop.url)
    }
  }
  const list=[...keys],links=[...extra],checking=Date.now()
  const match=await c.match([...list.map(k=>urls[k]),...links],end)
  const after:Context={...c,paths:c.paths.slice(),extra:{...c.extra}}
  list.forEach((k,j)=>after.paths[k]=match[j]||'')
  links.forEach((url,j)=>after.extra[url]=match[list.length+j]||'')
  // A slow site-only checkpoint cannot re-date and republish the old IP routes.
  // Rebase unchecked keys at write time. Prefer an independent IP route
  // published while this batch was still waiting for the resolver.
  after.saveRoutes=()=>{
    const full=get('routes451'),solo=get('manual451.ipRoutes558')
    const newer=(v:any)=>v?.when>=(c.when||0)&&recent(v.when,2*hour)&&Array.isArray(v.paths)
    const same=(v:any)=>v.tunnel===c.tunnel&&v.scope===c.scope&&v.selection===c.selection
    if(newer(full)){
      if(!same(full))return
      for(let k=0;k<urls.length;k++)if(!keys.has(k)||k>=targets.length&&full.when>checking)after.paths[k]=full.paths[k]||''
      for(const u of Object.keys(full.extra||{}))if(!extra.has(u))after.extra[u]=full.extra[u]
    }
    if(newer(solo)&&solo.when>=(full?.when||0)){
      if(!same(solo))return
      for(let k=targets.length;k<urls.length;k++)if(!keys.has(k)||solo.when>checking)
        after.paths[k]=solo.when===full?.when&&solo.paths[k]!==full.paths[k]?'':solo.paths[k]||''
    }
    remember(after,rows,st)
  }
  return after
}

export async function refreshZone(mode:'media'|'ai'){
  const start=Date.now(),end=start+7800,key='lock',tag='zone'+start+Math.random()
  const lock=get(key)
  if(!lock?.background&&lock?.until>start&&lock.until-start<=30000)return '已有检测，请稍后重试'
  put(key,{tag,until:end+500})
  try{
    const c=await within(live(false,end-2500),end-2500)
    if(!c||get(key)?.tag!==tag)return '分区线路未核对'
    const res=await within(update(c,mode,true,()=>{},end),end)
    const note=res?.message||'分区超时或没有可检测项'
    workState(res?.c||c,note)
    return (mode==='ai'?'AI':'流媒体')+' · '+note
  }catch{return '分区检测失败，保留已核对的缓存'}
  finally{if(get(key)?.tag===tag)put(key,null)}
}

export function workState(c:Context,note:string){
  const {pending,missing}=backlog(c)
  memo('work451',{pending,missing,note,when:Date.now()})
}

function cachedReport(c:Context|null,note:string){
  if(!c)return null
  const samples=readSites548(c)
  if(note)workState(samples,note)
  return report(samples)
}

// Borrow one existing auxiliary window for a full location sample before the
// two-hour display cutoff. No extra timer, owner, provider or transport retry.
function reserveExit835(st:any,end:number,origin:string,rows:any[],external:boolean):boolean|Standby{
  let deniedSample:number|undefined,i:number|undefined
  const now=Date.now()
  if(!['大','竖屏','维护'].includes(origin)||end-now<2100||!st?.startedAt||lightStandard823()!==2)return false
  const sample=get('ip')
  const attempt=get('manual451.ip538')
  const cold=!sample||sample.when<st.startedAt||beforeReset(sample.when)
  if(cold){
    const timeout=get('manual451.routeTimeout600')
    // Try the cheaper provider-only route pass on the next admitted turn
    // only after a real timeout in this tunnel. A healthy shared turn wins.
    if(!timeout||timeout.tunnel!==st.startedAt||timeout.at<st.startedAt||!recent(timeout.at,1800000)||beforeReset(timeout.at)||
       get('routes451')?.when>=timeout.at||get('manual451.ipRoutes558')?.when>=timeout.at)return false
  }else if(!Number.isFinite(sample.when)||sample.when>now||!Number.isFinite(sample.next)||sample.next>now)return false
  // An overdue full check that lost its route/verification window can
  // use the smaller provider-only match on the next admitted turn.
  if(!cold&&rechecked845(sample))return false
  const missed=!cold&&attempt?.tunnel===st.startedAt&&attempt.at>sample.when&&!attempt.light&&
    recent(attempt.at,1800000)&&!beforeReset(attempt.at)&&
    ['采集超时','未取得响应','查询中断','复核未完成','复核超时，保留缓存'].includes(attempt.state)
  if(!cold&&sample.ok&&now-sample.when<90*60000&&!missed){
    if(origin!=='维护')return false
    const denied=get('manual451.exitShare8311')
    if(sample.changed||sample.stale||sample.failedAt||!sample.ip||denied?.sample!==sample.when||denied.tunnel!==st.startedAt||!(denied.noRoom>sample.when)||
       !recent(denied.noRoom,1800000)||beforeReset(denied.noRoom)||attempt?.at>=denied.noRoom)return false
    deniedSample=sample.when
    i=denied.nextSite
  }
  if(attempt?.tunnel===st.startedAt&&recent(attempt.at,1800000)&&attempt.retryAt>now)return false
  const last=get('manual451.exitWindow835')
  // After a missed renewal, give the next eligible turn to the shared
  // queue even if every wake is more than ten minutes apart.
  if(last?.tunnel===st.startedAt&&recent(last.at,1800000)&&!beforeReset(last.at)){
    if(!last.shared835){
      memo('manual451.exitWindow835',{...last,shared835:true})
      return false
    }
    if(recent(last.at,600000))return false
    if(deniedSample&&last.deniedSample===deniedSample){
      if(!last.allowSolo)return false
      i=undefined // one pure IP turn, without a standby or another allowance
    }
  }
  if(!memo('manual451.exitWindow835',{at:now,tunnel:st.startedAt,deniedSample}))return false
  if(external&&deniedSample&&typeof i==='number'&&Number.isInteger(i)&&i>=0&&i<sites.length&&
     i!==6&&i!==7&&indices(i).length===1){
    const full=get('routes451'),path=full?.paths?.[i]
    if(full?.tunnel===st.startedAt&&full.key===scopeKey(st)&&full.selection===selection(rows)&&
       recent(full.when,1800000)&&typeof path==='string'&&path&&!path.startsWith('REJECT'))
      return {i,sample:deniedSample,path}
  }
  return true
}

export async function autoRefresh(st:any,rows:any[],end=Date.now()+5350,onBatch?:(indices:number[])=>void,minimal=false,origin='组件',onIdle?:(reason:string)=>void,valid551=()=>true,aux?:AuxWindow8310){
  if(priority527()){onIdle?.('用户操作优先');return null}
  const tag526=claim526('autoLease526',end)
  if(!tag526){
    onIdle?.('其他尺寸正在检测')
    return cachedReport(cachedRoutes({st,rows}),'其他尺寸正在检测，复用缓存')
  }
  try{
  const existing=get('lock')
  if(existing?.until>Date.now()&&existing.until-Date.now()<=30000){
    onIdle?.('已有检测进行中')
    return cachedReport(cachedRoutes({st,rows}),'已有检测，延后')
  }
  // Independent of the heavy counter. Stop a slow rule match before it consumes
  // the entire widget deadline, while leaving maintenance time for verification.
  const start812=Date.now()
  // Recover a recently slow rule check only inside a roomy maintenance
  // window. Leave the normal widget deadline and verification reserve alone.
  const extra812=origin==='维护'&&recent(get('manual451.routeTimeout600')?.at,1800000)
    ?Math.min(450,Math.max(0,end-start812-4850)):0
  const stop600=Math.min(end,start812+(origin==='维护'?2150+extra812:1650))
  const reservation=valid551()&&reserveExit835(st,end,origin,rows,!!aux)
  const renew=!!reservation
  const standby=typeof reservation==='object'?reservation:undefined
  if(renew&&!standby)onIdle?.('出口优先复查')
  const routeStart=aux?Date.now():0
  if(aux)aux.reason='线路或执行权未就绪'
  const c=await within(context(st,rows,renew,stop600,standby),stop600)
  if(aux)aux.routeMs=Math.max(0,Date.now()-routeStart)
  if(priority527()){onIdle?.('用户操作优先');return null}
  const timedOut=!c||Date.now()>=stop600
  if(timedOut||!valid551()){
    if(aux)aux.reason=timedOut?'线路核对超时':'维护条件变化'
    onIdle?.(timedOut?'线路核对未及时完成':'维护条件已变化')
    if(timedOut&&valid551()&&get('autoLease526')?.tag===tag526)memo('manual451.routeTimeout600',{at:Date.now(),origin,tunnel:st.startedAt})
    return null
  }
  if(get('autoLease526')?.tag!==tag526||tunnelChanged(c,get('part520.st')?.value)){onIdle?.('执行权或隧道变化');return null}
  const outage=!c.paths.slice(0,targets.length).some(Boolean)
  const saved=cachedRoutes({st,rows})
  if(renew){
    // Do not overwrite a newer route sample while waiting for the resolver.
    if(get('routes451')?.when>start812||get('manual451.ipRoutes558')?.when>start812)return null
    c.renew835=true
    c.saveRoutes?.()
    c.when=get('manual451.ipRoutes558')?.when||c.when
  }else remember(c,rows,st)
  const now=Date.now(),lock=get('lock')
  if(lock?.until>now&&lock.until-now<=30000){onIdle?.('已有检测进行中');return cachedReport(c,'已有检测，延后')}
  const tag=String(now)+Math.random()
  put('lock',{tag,background:true,until:now+10000})
  try{
    if(get('lock')?.tag!==tag)return report(c)
    const result=await update(c,'auto',true,()=>{},end,onBatch,minimal,origin,onIdle,()=>valid551()&&get('lock')?.tag===tag&&get('autoLease526')?.tag===tag526,aux)
    if(renew){
      if(standby&&!aux?.sent)onIdle?.('出口优先复查')
      const routes=cachedRoutes({st,rows})
      const base=routes&&routes.scope===c.scope?routes:null
      const merged=base?{...base,paths:[...base.paths.slice(0,targets.length),...result.c.paths.slice(targets.length)]}:result.c
      return cachedReport(merged,valid551()&&Date.now()<end?(aux?.sent?aux.reason||'轮转补测':'出口优先复查'):'')
    }
    const samples=readSites548(result.c)
    if(Date.now()<end&&valid551()){
      workState(samples,!samples.paths.slice(0,targets.length).some(Boolean)?'平台线路核对失败，等待复核':result.message||'缓存有效')
    }
    const current=report(samples)
      if(saved&&samples.scope===saved.scope){
        let stale:ReturnType<typeof report>|undefined
        for(let i=0;i<sites.length;i++){
          if(current.entries[i]||ready(samples,i,samples.frameSites548![i]))continue
          if(!indices(i).every(k=>!samples.paths[k]||samples.paths[k]===saved.paths[k]))continue
          if(!stale)stale=report({...saved,frameSites548:samples.frameSites548})
          if(stale.entries[i]){
            current.entries[i]={...stale.entries[i],old:true,area:'—'}
            current.results[i]=stale.results[i];current.regions[i]='—';current.old[i]=true
          }
        }
        if(outage)return {...current,routeUnverified:!current.matched570,regions:sites.map(()=>'—'),old:sites.map(()=>true)}
      }
      return current
  }catch{return cachedReport(c,Date.now()<end?'检测中断':'')}
  finally{if(get('lock')?.tag===tag)put('lock',null)}
  }finally{release526('autoLease526',tag526)}
}

export async function refreshIP(progress:(s:string)=>void,widget=false){
  progress('正在查询 IP…')
  return (await update(await live(true),'ip',widget,progress)).message
}

export function extraURLs(i:number,data:any){
  const extra=extraIndices(i)
  const base=extra.map(k=>extended[k-targets.length])
  const links:Hop[]=Array.isArray(data?.links)?data.links:[]
  return [...base,...links.filter(h=>extra.includes(h.k)&&typeof h.url==='string'&&h.url&&redirect(h.k,h.url)===h.url).map(h=>h.url)]
}

export function prefs(c:Context){
  const path=(h:string)=>JSON.stringify([c.scope,c.paths[ipIndex(h)]])
  const previous=()=>{const a=get('health43');return Array.isArray(a)?a:[]}
  const health:Record<string,any>={}
  for(const h of previous())if(h?.path===path(h.domain)&&h.when<=Date.now()&&Date.now()-h.when<86400000)health[h.domain]=h
  return {path,health,save:(v:any)=>{
    const entries=[...Object.keys(v).map(domain=>({...v[domain],domain})),...previous()].sort((a,b)=>b.when-a.when)
    put('health43',entries.filter((x,i)=>entries.findIndex(y=>y.domain===x.domain&&y.path===x.path)===i).slice(0,48))
  }}
}
export const youtube=['https://www.youtube.com/']
export const proxy=(node:string)=>!!node&&!/^(DIRECT|REJECT|DEFAULT|FINAL|PROXY)/i.test(node)
export const market=(s:string)=>/市场|片库|页面地区/.test(s)

function remember(c:Context,rows:any[],st:any){
  if(!c.paths.slice(0,targets.length).some(Boolean)){
    // Do not replace the good platform cache with an outage. A provider-only
    // route change, including loss of all providers, still revokes old maps.
    memo('manual451.ipRoutes558',{tunnel:st.startedAt,key:scopeKey(st),selection:selection(rows),
      paths:c.paths,scope:c.scope,when:Date.now()})
    return
  }
  memo('routes451',{tunnel:st.startedAt,key:scopeKey(st),selection:selection(rows),roots:c.roots,paths:c.paths,extra:c.extra,scope:c.scope,when:Date.now()})
}

export function cachedRoutes(b:any,v=readFrame780('routes451')){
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

// Read only the IP entry. A medium render must not create platform work or
// use a stale route after a network change. IP-only paths require an exact selection.
export function mediumIP558(b:any){
 return matchedIP780(b,readFrame780('ip'))?.view||null
}

// Bind the IP and dependent platform labels to one read of each route record.
// The full context remains local, outside the report and the widget tree.
export function matchedIP780(b:any,sample:any){
 if(!sample||!visibleExit845(sample)||!b?.st?.startedAt||!Array.isArray(b.rows)||b.report?.routeUnverified||beforeReset(b.started||b.when))return null
 const full=readFrame780('routes451'),solo=readFrame780('manual451.ipRoutes558')
 const ref=solo?.when>(full?.when||0)&&recent(solo.when,2*hour)?solo:full
 if(!ref||!Array.isArray(ref.paths))return null
 const platform=Array.isArray(full?.paths)?cachedRoutes(b,full):null
 const routes=ref===full?platform:cachedRoutes(b,ref)
 if(!routes)return null
 const ip=item(routes,'ip',sample)
 if(!ip||!recent(ip.when,2*hour)&&(!routes.tunnel||routes.tunnel!==b.st.startedAt||routes.selection!==selection(b.rows)||b.outage812))return null
 if(full?.when===solo?.when&&(!Array.isArray(solo.paths)||!cachedRoutes(b,solo)||route(solo,'ip',ip)!==ip.path))return null
 const trusted=b.complete||b.fresh||b.times?.st===b.started&&b.times?.rows===b.started&&!!b.started
 if(!trusted&&!recent(ip.when,2*hour))return null
 const ev=ipEvidence580(ip)
 return {platform,view:{...ev,bound780:true,ipNode780:ip.host?routes.paths[ipIndex(ip.host)]:'',ip:ip.ip,ipWhen:ip.when,verification:ip.verification,source:ip.source,ipError:ip.ipError,
    matched570:!!(ip.ok&&ip.ip&&trusted),
    cached:ev.cached||!ip.ok||!recent(ip.when,hour)||Date.now()>=ip.next||!trusted}}
}

// One timestamp per service plus IP and DNS. A later DNS result must not mask a missing site.
export function resultTimes(data:any){
  const stamp=(at:any)=>Number.isFinite(at)&&at>0&&at<=Date.now()?at:0
  if(data?.routeUnverified)return []
  return [...sites.map((_,i)=>stamp(data?.entries?.[i]?.when)),stamp(data?.ipChecked),stamp(data?.dnsWhen)]
}

export function newerResult(p:any,a:any){
  if(Array.isArray(p.coverage)&&Array.isArray(a?.coverage))
    return p.coverage.some((at:number,i:number)=>at>0&&recent(at,300000)&&at>Number(a.coverage[i]||0))
  return recent(p.coverageAt,300000)&&p.coverageAt>Math.max(a?.coverageAt||0,a?.at||0)
}
