// 设置、按请求口径隔离的缓存与启动记录编解码
import { vault } from './client'

export const radarVersion='5.4.1'
export const hour=3600000, prefix='loon.radar.share.470.'
const storage504=(key:string)=>prefix+(/^(?:access521|part520|env520|partial520|quick451|post452|diag452|next454|regularLog474|regular474|manual451|wake500|boot500|lastIssue451|nodeBoard510|upgrade5300|sync5300|peer5300|budget5300|basic451|reset523)/.test(key)?'instance504.':'')+key

// Settings and samples have separate keys. An old widget cannot rewrite a new sample.
const scoped525=(k:string)=>/^(basic451|part520\.stats|partial520|env520|nodeBoard510v)/.test(k)
export const raw525=(key:string)=>{try{return JSON.parse(vault.get(storage504(key))||'null')}catch{return null}}
const choice525=()=>raw525('requestChoice525')
export const full525=()=>choice525()?.full!==false
export const epoch525=()=>choice525()?.epoch||'initial'

// Keep both wake writes atomic at the record level. Older installations
// can still read their own object history. Never compact unknown rows.
export const wakeKey=(key:string,legacy=false)=>(legacy?'manual451.wake533.':'manual451.wake534.')+key.slice(7)

export function packWake(w:any,anchor:number){
 if((w?.version!==radarVersion&&w?.version!=='5.4.0'&&w?.version!=='5.3.5'&&w?.version!=='5.3.4')||!Number.isSafeInteger(w.at)||typeof w.tag!=='string'||!w.tag.startsWith(w.at+'-'))return w
 const flags=(w.fast?1:0)|(w.peer?2:0)|(w.auto535?4:0)|(w.returned?8:0)|
   (w.snapshot?16:0)|(w.direct562?32:0)|(w.skip?64:0)
 const tuple=[w.at-anchor,w.targetAt?w.targetAt-w.at:null,flags,w.tag.slice(String(w.at).length+1)]
 if(w.version!==radarVersion)tuple.push(w.version)
 return tuple
}

export function unpackWake(w:any,version:string,anchor?:number){
 if(!Array.isArray(w))return w
 const [offset,delta,f,suffix,origin]=w
 const at=(anchor??0)+offset,targetAt=anchor==null?delta:delta==null?undefined:at+delta
 return {version:origin||version,at,tag:at+'-'+suffix,targetAt:targetAt||undefined,
   fast:!!(f&1),peer:!!(f&2),auto535:!!(f&4),returned:!!(f&8),
   snapshot:!!(f&16),direct562:!!(f&32),skip:!!(f&64)}
}

export const get=(key:string)=>{
 if(key.startsWith('wake500')){
   const log=raw525(wakeKey(key))??raw525(wakeKey(key,true))
   return typeof log?.version==='string'&&Array.isArray(log.rows)
     ?log.rows.map((w:any)=>unpackWake(w,log.version,log.anchor)):raw525(key)
 }
 if(!scoped525(key))return raw525(key)
 const x=raw525('requests525.'+key)
 return x&&x.epoch===epoch525()?x.value:null
}

export const put=(key:string,v:any)=>{
 if(key.startsWith('wake500')&&Array.isArray(v)){
   const anchor=v[0]?.at||0
   vault.set(storage504(wakeKey(key)),JSON.stringify({version:radarVersion,anchor,rows:v.map(w=>packWake(w,anchor))}))
   return
 }
 const scoped=scoped525(key)
 vault.set(storage504(scoped?'requests525.'+key:key),JSON.stringify(scoped?{epoch:epoch525(),value:v}:v))
}

export function choose525(full:boolean){
 if(full===full525())return true
 const epoch=Date.now()+'-'+Math.random()
 return memo('requestChoice525',{full,epoch})&&epoch525()===epoch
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
export const memo=(key:string,value:any)=>{try{put(key,value);return true}catch{return false}}
export const recent=(at:any,age:number)=>Number.isFinite(at)&&at<=Date.now()&&Date.now()-at<age
export const scopeKey=(st:any)=>JSON.stringify([st?.activeProfile,st?.flowMode,st?.globalPolicy?.name??st?.globalPolicy??st?.policy])
export const selection=(rows:any[])=>JSON.stringify(rows.map(r=>[r.name,r.selected]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))))

export function versioned(key:string){
  const row=get(key)
  return row?.version===radarVersion?row:null
}
export const sizes501=['小','中','大','竖屏']
export const stamp451=(n:number)=>n?new Date(n).toLocaleString('zh-CN'):'暂无'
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

export function slot527(s:string){
 return /^p[1-4]$/.test(s)?s:'默认'
}
export function code530(){return get('portrait530.code')===true}
export function toggle530(on:boolean){return memo('portrait530.code',on)&&code530()===on}

// A single setting keeps compact widgets from issuing reloads during a large-widget trial.
export const trials540=['A','B','C','D','E','F']

export function trial540(){
 const key=get('manual451.render540')
 return trials540.includes(key)?String(key):'B'
}

export function select540(key:string){
 return trials540.includes(key)&&memo('manual451.render540',key)&&trial540()===key
}

export function controls531():number{
 const n=get('manual451.portraitControl531')
 return [1,2,3].includes(n)?n:0
}

export function choose531(n:number){
 return [0,1,2,3].includes(n)&&memo('manual451.portraitControl531',n)&&controls531()===n
}

export function priority527(){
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

// Keep the revocation boundary even after access is restored.
export function hiddenByGate562(at:number,part:any){
  const gate=get('access521')
  return gate?.disabled||part?.disabled||!!gate?.cutoff&&at<=gate.cutoff
}

export function hidden521(at:number){
  return hiddenByGate562(at,get('part520.stats'))
}

export function beforeReset(at:number){
 const reset=get('reset523')
 return recent(reset,2*hour)&&at<reset
}

// Accept unambiguous numeric aliases only. Connections and requests are different counters.
export function counter520(...values:any[]):number|undefined{
  for(const v of values){
    const n=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v
    if(Number.isSafeInteger(n)&&n>=0)return n
  }
}

export function fault520(e:any){
  const msg=String(e?.message||'')
  if(['检查授权','检查权限','检查端口','先运行设置','接口不支持','请求留存关闭','参数不兼容','字段缺失','读取超时'].includes(msg))return msg
  return /abort|timeout|timed out/i.test(String(e?.name)+msg)?'读取超时':'读取异常'
}

// WidgetKit may start several families together. Verify ownership before work and
// before publication. A short expiry lets a later wake recover from interruption.
export function helpers526(){return get('helpers526')!==false}
export function toggleHelpers526(){memo('helpers526',!helpers526());return helpers526()}

export function claim526(key:string,end:number){
 const at=Date.now(),prior=get(key)
 if(end<=at||prior?.until>at&&prior.until-at<=30000)return ''
 const tag=at+'-'+Math.random()
 return memo(key,{tag,at,until:Math.min(end+250,at+12000)})&&get(key)?.tag===tag?tag:''
}

export function release526(key:string,tag:string){
 if(tag&&get(key)?.tag===tag)memo(key,null)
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

export function period523(){
 const n=get('period523')
 return [10,15,30].includes(n)?n:15
}
export function lightDelivery546(){return get('manual451.light546')===true}
export function toggleLight546(){memo('manual451.light546',!lightDelivery546());return lightDelivery546()}
export function maintenanceOn(){return get('allow518')===true}
export function latencyAuto(){return get('latencyOpt5216')===true}
