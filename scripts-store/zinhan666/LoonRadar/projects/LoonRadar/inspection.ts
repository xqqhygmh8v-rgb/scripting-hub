// 前台手动深度检测
import { policies, read, resolve } from './client'
import { ipSample, sources } from './exit'
import { pendingPair846, commit, due, enrich, extraURLs, hops, ipIndex, item, live, market, prefs, primaryReady, proxy, ready, report, route, sites, update, youtube, type Context, type Hop } from './platforms'
import { indices, probe, stability, stableURLs, targets } from './probes'
import { radarVersion, get, hour, put, recent, stamp451 } from './storage'

export async function serviceDetails(){
  const c=await live(),data=report(c),entries=data.entries,notes=get('skip518.batch')
  const stamp=(ms:number)=>new Date(ms).toLocaleString('zh-CN')
  return sites.map(([name],i)=>{
    const e=entries[i],v=get('site'+i),matched=item(c,'site'+i),last=matched?.lastOK||(matched?.ok?matched.when:0)
    const stage=pendingPair846(c,i)
    const why=stage?'首样本已复核 '+stamp(stage.at)+'，等待第二样本':
      matched?.stale&&matched.failedState846?'上次'+matched.failedState846+'，保留历史结果':!primaryReady(c,i)?'策略未确认':!ready(c,i)?'跳转需复核':!v?'首次待测':!item(c,'site'+i)?'线路或规则变化，待补测':due(c,'site'+i)?'已到期':!v.ok?'失败退避中':'有效'
    const retry=get('try451.'+i),skip=notes?.[i]
    const state=why+' · 最近成功检测 '+(last?stamp(last):'暂无')+(!stage&&retry>Number(v?.when||0)?' · 最近尝试未写入 '+stamp(retry):'')
    const hint=!stage&&skip?.at>Number(v?.when||0)&&recent(skip.at,hour)&&!skip.note?.startsWith('首样本已复核')?' · '+skip.note+' '+stamp(skip.at):''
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

export async function diagnose(progress:(s:string)=>void){
  return (await update(await live(),'full',false,progress)).message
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

export function environment520(){
  const r=get('env520')
  return r?.version===radarVersion&&r.at>=Number(get('reset523')||0)&&recent(r.at,24*hour)?r:null
}

export function summary520(){
  const r=environment520()
  const partial=get('partial520')
  if(!r){
    const note='暂无本隧道近期自检，请点重新检查环境。'
    return partial?.version===radarVersion&&partial.at>=Number(get('reset523')||0)&&partial.at>Number(get('basic451')?.started||0)&&recent(partial.at,24*hour)?[note,'最近一次分项读取 · '+stamp451(partial.at),...partial.lines,partial.tip].filter(Boolean).join('\n'):note
  }
  const last=partial?.version===radarVersion&&partial?.at>r.at&&partial.at>Number(get('basic451')?.started||0)&&recent(partial.at,24*hour)?['最近一次分项读取 · '+stamp451(partial.at),...partial.lines]:[]
  return ['Loon Radar '+radarVersion+' · '+stamp451(r.at),...r.lines,r.tip,...last].filter(Boolean).join('\n')
}
