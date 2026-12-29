import { fetch as request, AbortSignal as Signal811 } from 'scripting'
import { read, resolve, regionCode } from './client'
// Match the fetch module's token. Older hosts only provided the global constructor.
const requestSignal811={timeout:(ms:number)=>typeof Signal811?.timeout==='function'?Signal811.timeout(ms):AbortSignal.timeout(ms) as unknown as Signal811}
// Scripting uses handleRedirect. Preserve the existing flags for web-compatible hosts.
const policy811={credentials:'omit',redirect:'error',handleRedirect:async()=>null} as const


// Egern radar (lylywayr / ErrBin) weights, using only one provider's flags.
export function classify(v:any) {
  const clean=(s:unknown)=>typeof s==='string' && /^[\p{L}\p{N} .,&()'-]{1,100}$/u.test(s)
    && !/\d+\.\d+\.\d+\.\d+/.test(s) ? s.trim() : ''
  const code=/^[A-Z]{2}$/.test(v?.location?.country_code) ? v.location.country_code : ''
  if(!code || v.error) return null
  const city=[code,clean(v.location.city)].filter(Boolean).join(' ')
  const isp=clean(v.asn?.org)||clean(v.company?.name)||(Number.isInteger(v.asn?.asn)?'AS'+v.asn.asn:'未知')
  // The provider's organization type describes the network, not a household.
  const orgTypes=new Map([['isp','运营商'],['hosting','托管服务商'],['business','其他机构'],['government','政务机构'],['banking','金融机构'],['education','教育机构']])
  const orgLabels=[v.company?.type,v.asn?.type].map(x=>orgTypes.get(String(x||'').toLowerCase())).filter(Boolean)
  const dc=v.is_datacenter===true
  const kind=dc?'商业机房':v.is_mobile===true?'移动网络':new Set(orgLabels).size===1?orgLabels[0]||'未知':'未知'
  const kindScope=dc||v.is_mobile===true?'IP 属性':kind==='未知'?'':'机构类型'
  const number=String(v.asn?.asn??'').match(/^(?:AS)?(\d{1,10})$/i)?.[1]??isp.match(/^AS(\d+)\b/i)?.[1]
  const base={city,isp,kind,kindScope,code,asn:number?'AS'+number:undefined}
  if (!['is_tor','is_abuser','is_proxy','is_vpn','is_datacenter'].every(k=>typeof v[k]==='boolean'))
    return {...base,score:null,risk:'未知'}
  const n=Number(v.is_proxy)+Number(v.is_vpn)
  let score=dc?78:kind==='移动网络'?92:72
  score-= (dc?8:0)+(v.is_tor?55:0)+(v.is_abuser?35:0)+(n===2?30:n===1?16:0)
  if(kind==='移动网络' && !n && !v.is_tor && !v.is_abuser) score+=3
  score=Math.max(0,score)
  const risk=v.is_tor||v.is_abuser||score<45||(n===2&&score<60)?'高风险':
    score<75||dc||n?'中风险':'低风险'
  return {...base,score,risk}
}
export const sources = [
  ['ipapi.is','api.ipapi.is','/'],
  ['IPQuery','api.ipquery.io','/?format=json'],
  ['ipwho.is','ipwho.is','/?lang=zh-CN'],
  ['IPinfo','ipinfo.io','/json'],
  ['IPScope','api.ipscope.io','/v1/ip/me'],
  ['IPBGP','api.ipbgp.org','/v1/me']
]
function signals(host:string,v:any) {
  if(host==='api.ipscope.io')return {is_tor:v.security?.is_tor_exit,is_proxy:v.security?.is_proxy,is_vpn:v.security?.is_vpn,is_datacenter:v.connection?.is_hosting??v.security?.is_hosting,is_mobile:v.connection?.is_mobile}
  if(host==='api.ipbgp.org')return {...v.classification,is_abuser:v.abuse?.is_abuser,is_proxy:v.anonymization?.is_proxy,is_vpn:v.anonymization?.is_vpn,is_tor:v.anonymization?.is_tor}
  if(host==='api.ipquery.io')return v?.risk
  if(host==='ipwho.is'){
    const s=v?.security
    return {is_tor:s?.tor,is_proxy:s?.proxy,is_vpn:s?.vpn,is_mobile:s?.mobile??v?.mobile,is_datacenter:s?.hosting??v?.hosting}
  }
  if(host==='api.ipapi.is'&&v?.is_vpn&&typeof v.is_vpn==='object')return {...v,is_vpn:Boolean(v.is_vpn)}
  return v
}
function normalize(host:string,v:any) {
  if (!v || v.error || v.success===false) return null
  if(host==='api.ipapi.is'){
    const asn=typeof v.asn==='object'?v.asn:{asn:String(v.asn||'').match(/^(?:AS)?(\d+)\b/i)?.[1]}
    return classify({...signals(host,v),asn,location:{city:v.location?.city||v.city,country_code:v.location?.country_code||v.country_code||v.country}})
  }
  if(host==='api.ipscope.io'||host==='api.ipbgp.org'){
    const geo=v.geo||v.geography,f=signals(host,v)
    return classify({location:{country_code:geo?.country_code||geo?.country_iso_code||geo?.country,city:geo?.city},
      asn:{asn:v.network?.asn,org:v.network?.organization},is_datacenter:f.is_datacenter,is_mobile:f.is_mobile})
  }
  if(host==='api.ipquery.io') {
    const f=v.risk
    const base=classify({location:v.location,asn:{org:v.isp?.org||v.isp?.isp,asn:v.isp?.asn,type:v.isp?.type},
      is_datacenter:f?.is_datacenter===true,is_mobile:f?.is_mobile===true})
    if(!base) return null
    const risk=f?.risk_score
    if(!Number.isInteger(risk)||risk<0||risk>100) return base
    const score=100-risk
    return {...base,score,risk:score<45?'高风险':score<75?'中风险':'低风险'}
  }
  const who=host==='ipwho.is',security=signals(host,v)
  return classify({location:{country_code:who?v.country_code:v.country,city:v.city},
    asn:{org:who?v.connection?.isp||v.connection?.org:v.org,asn:v.connection?.asn,type:v.connection?.type},is_mobile:security?.is_mobile===true,is_datacenter:security?.is_datacenter===true})
}
// RIPEstat returns a prefix and origin ASNs, not an address echo.
export function containsAddress(address:string,prefix:unknown){
  if(typeof prefix!=='string'||!/^([a-f\d:.]+)\/\d{1,3}$/i.test(prefix))return false
  function bits(s:string){
    if(s.includes(':')){
      if(!/^[a-f\d:]+$/i.test(s))return ''
      const halves=s.split('::'),left=halves[0]?halves[0].split(':'):[],right=halves[1]?halves[1].split(':'):[]
      const pad=8-left.length-right.length
      if(halves.length>2||(halves.length===1?pad!==0:pad<1))return ''
      const groups=[...left,...Array(pad).fill('0'),...right]
      return groups.every(g=>g.length&&g.length<=4)?groups.map(g=>parseInt(g,16).toString(2).padStart(16,'0')).join(''):''
    }
    const b=s.split('.')
    return b.length===4&&b.every(x=>/^(0|[1-9]\d{0,2})$/.test(x)&&Number(x)<256)?b.map(x=>Number(x).toString(2).padStart(8,'0')).join(''):''
  }
  const [base,n]=prefix.split('/'),a=bits(address),b=bits(base),length=Number(n)
  return length>0&&length<=a.length&&a.length===b.length&&a.slice(0,length)===b.slice(0,length)
}
// PeeringDB describes the network, never the subscriber or individual address.
export async function networkType(asn:string,timeout=3000):Promise<string>{
  const digits=/^AS([1-9]\d{0,9})$/.exec(asn)?.[1]
  if(!digits||Number(digits)>4294967295)return ''
  try{
    const res=await request('https://www.peeringdb.com/api/net?asn='+digits+'&depth=0',{
      ...policy811,headers:{Accept:'application/json'},signal:requestSignal811.timeout(timeout)
    })
    if(res.status!==200)return ''
    const payload=await res.json()
    const entries=payload?.data
    if(!Array.isArray(entries)||entries.length!==1)return ''
    const net=entries[0]
    if(String(net?.asn)!==digits||(net.status&&net.status!=='ok'))return ''
    const values=Array.isArray(net.info_types)&&net.info_types.length?net.info_types:[net.info_type]
    const labels=new Map([['Cable/DSL/ISP','运营商'],['NSP','网络服务商'],['Enterprise','企业网络'],
      ['Educational/Research','科教网络'],['Content','内容网络'],['Government','政务网络']])
    const types=Array.from(new Set<string>(values))
    return types.length===1?labels.get(types[0])||'':''
  }catch{return ''}
}

// Never pass an address through to a widget. No masked text is created by default.
export function mask550(addr:string){
 const v4=addr.split('.')
 if(v4.length===4&&v4.every(n=>/^\d{1,3}$/.test(n)&&Number(n)<256))return v4[0]+'.*.*.'+v4[3]
 const v6=addr.toLowerCase().match(/^([a-f0-9]{1,4}):[a-f0-9:]*:([a-f0-9]{1,4})$/)
 return v6?v6[1]+':*:*:'+v6[2]:''
}
type Options={
  masked550?:boolean,
  until780?:number,
  outcome809?:(source:string,state:string,elapsed:number)=>void,
  only?:string,marker?:(address:string)=>string,
  path?:(domain:string)=>string, health?:any, save?:(state:any)=>void,
  backup?:string, bgpKey?:string, retry?:boolean
}
// Fixed destinations only. No Keychain material in the Loon script.
export const lookupCode = `
const a=JSON.parse($argument),ip=a.ip;
const url=a.who?'https://ipwho.is/'+encodeURIComponent(ip)+'?lang=zh-CN':'https://api.ipapi.is/?q='+encodeURIComponent(ip);
$httpClient.get({url,node:a.node,'auto-redirect':false,headers:{Accept:'application/json','Cache-Control':'no-cache'}},(err,r,b)=>{
 let v;try{v=JSON.parse(b)}catch{}
 const ok=r?.status===200&&v?.ip?.toLowerCase()===ip&&!v.error&&v.success!==false;
 const out={status:r?.status||0,ok};
 if(ok){
   const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x?.[k]]).filter(([k,y])=>typeof y==='boolean'||typeof y==='number'||typeof y==='string'&&y.length<=100&&!y.includes(ip)));
   const base=pick(v,['country_code','country','city','is_mobile','is_datacenter','is_proxy','is_tor','is_abuser','is_vpn','mobile','hosting']);
   if(v.is_vpn&&typeof v.is_vpn==='object')base.is_vpn=true;
   out.data={...base,location:pick(v.location,['city','country_code']),asn:typeof v.asn==='object'?pick(v.asn,['asn','type','org']):pick(v,['asn']).asn,
     company:pick(v.company,['name','type']),connection:pick(v.connection,['asn','org','isp','type']),security:pick(v.security,['vpn','proxy','tor','mobile','hosting'])};
 }
 $done({out:JSON.stringify(out)})
})`
async function alternate(ip:string,node:string,who:boolean){
  const r=await read('loon_script_run',{code:lookupCode,argument:JSON.stringify({ip,node,who}),timeout:10})
  const v=JSON.parse(r?.result?.out||'{}')
  if(!v.ok||v.status!==200||!v.data)throw Error('backup')
  return {...v.data,ip}
}
function homeEvidence(host:string,v:any){
  const c=host==='api.ipscope.io'?v?.connection:v?.classification
  if(!c)return ''
  if(c.is_residential===true){
    if(c.is_mobile===true||c.is_hosting===true||c.is_datacenter===true||c.is_business===true||!['residential','isp'].includes(c.connection_type))return '冲突'
    return '住宅信号'
  }
  return c.is_residential===false?'非住宅信号':''
}

// Raw addresses and provider payloads never leave this call.
export async function ipSample(timeoutMs=5000,allowed:(host:string)=>boolean=()=>true,deep=false,
  permit?:(host:string,urls:string[])=>Promise<boolean[]>,opts:Options={}) {
  const factorKeys=['is_vpn','is_proxy','is_tor','is_datacenter','is_abuser','is_mobile']
  const labels=['VPN','代理','Tor','机房','滥用','移动网络']
  const flags=(raw:any)=>factorKeys.map(k=>typeof raw?.[k]==='boolean'?raw[k]:null)
  type Item={ip:NonNullable<ReturnType<typeof classify>>,address:string,domain:string,name:string,rank:number,home:string,detail:string,flags:(boolean|null)[]}
  const notes:string[]=[],items:Item[]=[]
  const identity=(value:unknown)=>{
    if(typeof value!=='string')return ''
    const v=value.trim().toLowerCase()
    if(/^\d{1,3}(\.\d{1,3}){3}$/.test(v)&&v.split('.').every(n=>String(Number(n))===n&&Number(n)<=255)&&v!=='0.0.0.0')return v
    if(/^[0-9a-f:]+$/.test(v)&&v.includes(':')&&v!=='::'&&!v.includes(':::')){
      const sides=v.split('::'),groups=sides.flatMap(t=>t?t.split(':'):[])
      if(groups.every(t=>t&&t.length<=4)&&(sides.length===2?groups.length<8:sides.length===1&&groups.length===8))return v
    }
    return ''
  }
  const health=opts.health||{}
  // Auto probes share one absolute deadline across provider waves. Leave
  // the final 50 ms to hand the result back before the collector closes.
  const stop780=Number.isFinite(opts.until780)?Math.floor(opts.until780!)-50:Infinity
  const path=(d:string)=>opts.path?.(d)||''
  const state=(d:string)=>health[d]?.path===path(d)?health[d]:null
  const cooling=(d:string)=>state(d)?.until>Date.now()&&state(d).until-Date.now()<=6*3600000
  const query=async ([name,domain,pathPart]:string[],target='',custom='')=>{
    const keyed=domain==='api.ipbgp.org'
    if(opts.backup&&!custom&&domain!=='api.ipquery.io'&&domain!=='api.ipscope.io')return
    if(keyed&&(!deep||!opts.bgpKey))return
    const start809=opts.outcome809?Date.now():0
    const observe809=(s:string)=>{
      if(custom||keyed||!opts.outcome809)return
      // Only provider labels and fixed states cross the diagnostic boundary.
      try{opts.outcome809(name,/^[1-5]\d\d$/.test(s)?'HTTP '+s:
        ['正常','线路不可用','冷却','预算不足','超时','字段不足','TLS 失败','连接关闭','未响应','格式错误'].includes(s)?s:'未确认',
        Math.max(0,Math.min(60000,Date.now()-start809)))}catch{}
    }
    if(!custom&&!allowed(domain)){observe809('线路不可用');notes.push(name+' 路线不可用，未请求');return}
    if((!deep||state(domain)?.reason==='429')&&cooling(domain)){observe809('冷却');notes.push(name+' 冷却中');return}
    const alt=!!custom&&!!opts.backup
    if(custom)name+=alt?'（备用）':'（指定）'
    function record(reason:string){
      if(custom||keyed)return
      observe809(reason||'正常')
      const fails=reason?Math.min((state(domain)?.fails||0)+1,5):0
      const wait=reason==='429'?360:reason==='连接关闭'?120:reason==='TLS 失败'?60:15
      health[domain]={path:path(domain),fails,when:Date.now(),reason,until:reason?Date.now()+Math.min(360,wait*2**(fails-1))*60000:0}
    }
    const fail=(reason:string)=>{notes.push(name+' '+reason);record(reason)}
    let clipped780=false
    for(let attempt=0;attempt<2;attempt++)try{
      let raw:any
      if(alt)raw=await alternate(target,opts.backup!,domain==='ipwho.is')
      else{
        const headers:Record<string,string>={'Cache-Control':'no-cache',Accept:'application/json'}
        if(keyed)headers.Authorization='Bearer '+opts.bgpKey
        const left=stop780===Infinity?Infinity:stop780-Date.now()
        if(left<200){observe809('预算不足');notes.push(name+' 本轮时间不足');return}
        clipped780=left<timeoutMs
        const r=await request(custom||'https://'+domain+pathPart,{...policy811,headers,signal:requestSignal811.timeout(Math.min(timeoutMs,left))})
        if(r.status!==200)return fail(String(r.status))
        raw=await r.json()
        if(keyed)raw=raw?.data||raw
      }
      const ip=normalize(domain,raw),address=identity(raw?.ip)
      if(!address||!ip)return fail('字段不足')
      if(target&&address!==target)return fail('地址不符')
      const rank=(ip.score!=null?16:0)+(ip.isp!=='未知'?4:0)+(ip.asn?2:0)+(ip.kind!=='未知'?3:0)+(ip.city!==ip.code?1:0)
      const p=raw.trust?.residential_probability,t=raw.classification?.type_confidence
      const detail=keyed?[typeof p==='number'&&p>=0&&p<=1?'住宅概率 '+Math.round(p*100)+'%':'',Number.isFinite(t)?'类型置信度 '+t:''].filter(Boolean).join(' · '):''
      items.push({ip,address,name,domain,rank,flags:flags(signals(domain,raw)),home:homeEvidence(domain,raw),detail})
      notes.push(name+(ip.score==null?' 无评分':' 已评分'))
      record('')
      return
    }catch(e){
      const reason=e instanceof SyntaxError?'格式错误':/tls|ssl|证书/i.test(String(e))?'TLS 失败':/timeout|abort|超时/i.test(String(e))?'超时':/closed|reset|关闭|重置/i.test(String(e))?'连接关闭':alt?'备用失败或地址不符':'未响应'
      // A local cutoff must not put an otherwise healthy source in cooldown.
      if(clipped780&&(reason==='超时'||Date.now()>=stop780)){observe809('预算不足');notes.push(name+' 本轮时间不足');return}
      if(!attempt&&!custom&&!keyed&&opts.retry&&reason==='超时')continue
      return fail(reason)
    }
  }
  const order=[1,4,0,2,3].sort((a,b)=>(state(sources[a][1])?.fails||0)-(state(sources[b][1])?.fails||0))
  if(opts.only){
    const s=sources.find(x=>x[1]===opts.only)
    if(s)await query(s)
  }else if(deep)await Promise.all(sources.map(s=>query(s)))
  else{
    const ranked=order.filter(i=>i===1||i===0)
    // If the preferred primary cannot run, do not let the secondary
    // consume the entire automatic sampling window before trying its peer.
    // query() still checks the path, cooldown and absolute deadline.
    if(Number.isFinite(stop780)&&!opts.backup){
      const eligible=(i:number)=>!cooling(sources[i][1])&&allowed(sources[i][1])
      if(!eligible(ranked[0])&&eligible(ranked[1]))ranked.reverse()
    }
    await Promise.all([query(sources[ranked[0]]),query(sources[4])])
    if(!items.some(x=>x.ip.score!=null)||!items.some(x=>x.ip.isp!=='未知'&&x.ip.isp!==x.ip.asn||x.home))await query(sources[ranked[1]])
    // With a usable address, skip the final pair if only a few hundred
    // milliseconds remain. Keep the full fallback path when no address exists.
    if((!items.length||stop780-Date.now()>=450)&&(!items.some(x=>x.ip.score!=null)||!items.some(x=>x.ip.asn)))
      await Promise.all(order.filter(i=>i===2||i===3).map(i=>query(sources[i])))
  }
  try{opts.save?.(health)}catch{}
  const weight=(x:Item)=>x.domain==='api.ipquery.io'&&(x.ip.score!=null||!!opts.backup)?40:x.domain==='api.ipbgp.org'?-1:x.rank
  items.sort((a,b)=>weight(b)-weight(a)||sources.findIndex(x=>x[1]===a.domain)-sources.findIndex(x=>x[1]===b.domain))
  const first=items[0]
  const addr=first?.address||''
  let bgp='',originConflict=false
  if(permit&&deep&&first){
    const v4=addr.split('.').map(Number)
    const publicAddress=addr.includes(':')?/^[23][0-9a-f]{3}:/.test(addr)&&!containsAddress(addr,'2001:db8::/32')&&!containsAddress(addr,'2002::/16')&&!containsAddress(addr,'3fff::/20'):
      !['192.0.0.0/24','192.0.2.0/24','198.18.0.0/15','198.51.100.0/24','203.0.113.0/24'].some(p=>containsAddress(addr,p))&&v4.length===4&&v4[0]>0&&v4[0]<224&&![10,127].includes(v4[0])&&!/^(?:192\.168|169\.254|172\.(?:1[6-9]|2\d|3[01]))\./.test(addr)&&!(v4[0]===100&&v4[1]>=64&&v4[1]<128)
    if(publicAddress){
      const arg=encodeURIComponent(addr)
      const links=['https://api.ipapi.is/?q='+arg,'https://ipwho.is/'+arg+'?lang=zh-CN','https://stat.ripe.net/data/network-info/data.json?resource='+arg]
      const ok=await permit(first.domain,links)
      await Promise.all(links.map(async (url,i)=>{
        const s=sources[i===0?0:2]
        const name=i===2?'RIPEstat':s[0]
        if(!opts.backup&&i!==2&&items.some(x=>x.address===addr&&x.domain===s[1])){notes.push(name+' 已有同地址样本，未重复提交');return}
        if(i===2&&opts.backup)return
        if(!ok[i]){notes.push(name+' 路线未确认或不同，跳过');return}
        if(i!==2){await query(s,addr,url);return}
        try{
          const r=await request(url,{...policy811,signal:requestSignal811.timeout(timeoutMs)})
          const json=await r.json()
          const a=json?.data?.asns
          if(r.status!==200||!containsAddress(addr,json?.data?.prefix)||!Array.isArray(a))throw Error()
          const asns=a.map(String).filter(x=>/^\d{1,10}$/.test(x)).map(n=>'AS'+n)
          originConflict=!!first.ip.asn&&asns.length>0&&!asns.includes(first.ip.asn)
          bgp=asns.length?'BGP 起源 · '+asns.join(' / ')+(first.ip.asn?(asns.includes(first.ip.asn)?' · 与主来源一致':' · 与主来源不同'):''):'未查到起源 ASN'
        }catch{bgp='RIPEstat 未确认起源 ASN'}
      }))
    }else notes.push('未确认公网地址，已跳过指定查询')
  }
  const ip=first?{...first.ip}:null
  const used:string[]=[],supplement:string[]=[]
  if(ip&&first.address){
    for(const x of items.slice(1)){
      if(x.address!==first.address||x.ip.code!==ip.code||ip.asn&&x.ip.asn&&x.ip.asn!==ip.asn)continue
      const fields:string[]=[]
      if(!ip.asn&&x.ip.asn){ip.asn=x.ip.asn;fields.push('ASN')}
      if(ip.isp==='未知'&&x.ip.isp!=='未知'){ip.isp=x.ip.isp;fields.push('ISP')}
      if(x.ip.kind!=='未知'&&(ip.kind==='未知'||ip.kindScope==='机构类型'&&x.ip.kindScope==='IP 属性')){ip.kind=x.ip.kind;ip.kindScope=x.ip.kindScope;fields.push(x.ip.kindScope)}
      if(ip.city===ip.code&&x.ip.city!==ip.code){ip.city=x.ip.city;fields.push('城市')}
      if(fields.length){used.push(x.domain);supplement.push(x.name+' 补全'+fields.join('、'))}
    }
  }
  const corroborated=items.filter(x=>x===first||!!addr&&x.address===addr&&x.ip.code===ip?.code&&(!ip?.asn||!x.ip.asn||x.ip.asn===ip.asn))
  const addressKinds=new Set(corroborated.filter(t=>t.ip.kindScope==='IP 属性').map(t=>t.ip.kind))
  const orgKinds=new Set(corroborated.filter(t=>t.ip.kindScope==='机构类型').map(t=>t.ip.kind))
  if(ip&&(addressKinds.size>1||!addressKinds.size&&orgKinds.size>1)){
    ip.kind='属性冲突'
    ip.kindScope=addressKinds.size?'IP 属性':'机构类型'
  }
  const homes=corroborated.filter(x=>x.home)
  const positive=homes.some(x=>x.home==='住宅信号')
  const conflict=homes.some(x=>x.home==='冲突')||positive&&(homes.some(x=>x.home==='非住宅信号')||addressKinds.size>0||originConflict||corroborated.some(x=>x.flags[3]||x.flags[5]||x.ip.kind==='托管服务商'))
  const verdict=conflict?'属性冲突':positive?'疑似住宅':'未确认'
  if(ip&&verdict!=='未确认'){ip.kind=verdict;ip.kindScope='IP 属性'}
  for(const x of homes){
    if(x!==first&&!used.includes(x.domain))used.push(x.domain)
    supplement.push(x.name+' · '+x.home+(x.detail?' · '+x.detail:''))
  }
  if(items.some(x=>!corroborated.includes(x)))notes.push('地址、地区或 ASN 不一致的样本已隔离')
  if(conflict)for(const x of corroborated)if(x!==first&&!used.includes(x.domain))used.push(x.domain)
  const factors=labels.map((label,i)=>{
    const values=new Set(corroborated.map(x=>x.flags[i]).filter(v=>v!==null))
    return label+' · '+(values.size>1?'来源冲突':values.has(true)?'有标记':values.has(false)?'未标记':'未知')
  })
  const evidence=corroborated.map(x=>x.name+' · '+(x.ip.kindScope?x.ip.kindScope+' ':'')+x.ip.kind+(x.ip.asn?' · '+x.ip.asn:''))
  const same=addr?items.filter(x=>x.address===addr):[]
  const matchCount=new Set(corroborated.map(x=>x.domain)).size
  const disagrees=originConflict||conflict||ip?.kind==='属性冲突'||same.some(x=>!corroborated.includes(x))||factors.some(x=>x.includes('来源冲突'))
  const verification=!ip||!addr?'待检测':disagrees?'有分歧':matchCount>=3?'多源核对':matchCount===2?'双源核对':'单源'
  const compared=[...new Set(same.filter(x=>x!==first&&!used.includes(x.domain)).map(x=>x.domain))]
  const audit=[verification,'主来源 · '+(first?.name||'无')+' · 同地址可比来源 '+(addr?corroborated.length:0)+' 个',...evidence,...supplement,'住宅属性 · '+verdict+'。运营商、风险低及未标记机房均不能确认住宅用途。',...factors,bgp,...notes].filter(Boolean)
  if(ip&&addr&&opts.masked550&&!disagrees)Object.assign(ip,{mask550:mask550(addr)})
  return {ip,verification,compared,tag:addr?opts.marker?.(addr):undefined,used,supplement,audit,originConflict,ipError:ip?'':'查询失败',host:first?.domain||'',source:first?.name||'',summary:[...notes,...supplement].join(' · ')}
}
export async function simulated(urls:string[],rows:any[],flow:string,roots?:Record<string,string>,end?:number):Promise<string[]> {
  if(flow!=='rule'||!urls.length) return []
  if(urls.length>20){
    const parts=await Promise.all(Array.from({length:Math.ceil(urls.length/15)},(_,i)=>simulated(urls.slice(i*15,i*15+15),rows,flow,roots,end)))
    return parts.flat()
  }
  try {
    const requests=urls.map(url=>({host:url.split('/')[2],url,protocol:'https',port:443,resolve:true}))
    const r=await read('loon_rule_match_batch',{requests},undefined,end)
    if(end!=null&&Date.now()>=end)return urls.map(()=>'')
    const list=r.results??r.items
    if(!Array.isArray(list))return urls.map(()=>'')
    const ordered=list.length===urls.length&&list.every((x,i)=>x?.host===requests[i].host)
    return requests.map(({host},i)=>{
      const byHost=list.filter(x=>x?.host===host)
      const item=ordered?list[i]:byHost.length===1&&requests.filter(x=>x.host===host).length===1?byHost[0]:null
      if(!item || (item.status && item.status!=='matched')) return ''
      const name=item.policy??item.match?.policy??item.rule?.policy??item.result?.policy
      if(typeof name!=='string'||!name.trim()) return ''
      if(roots)roots[urls[i]]=name
      if(name==='DIRECT'||name.startsWith('REJECT')) return name
      if(!rows.some(x=>x.name===name)) return ['FINAL','DEFAULT','PROXY'].includes(name)?'':name
      const target=resolve(rows,name)
      return target.node??(target.label==='直连'?'DIRECT':target.label==='拒绝'?'REJECT':'')
    })
  } catch {return urls.map(()=>'')}
}
export function estimate(node:string) {
  if(!node) return '—'
  if(node==='DIRECT') return '直连'
  const cc=regionCode(node)
  return cc?'≈'+cc:'—'
}
