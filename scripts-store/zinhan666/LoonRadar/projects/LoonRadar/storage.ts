// 设置、按请求口径隔离的缓存与启动记录编解码
import { vault } from './client'

export const radarVersion='8.1.2'
export const radarBuild='004'
export const radarLabel='v'+radarVersion
export const hour=3600000, prefix='loon.radar.share.470.'
const storage504=(key:string)=>prefix+(/^(?:access521|part520|env520|partial520|quick451|post452|diag452|next454|regularLog474|regular474|manual451|wake500|boot500|lastIssue451|nodeBoard510|upgrade5300|sync5300|peer5300|budget5300|basic451|reset523)/.test(key)?'instance504.':'')+key

// Settings and samples have separate keys. An old widget cannot rewrite a new sample.
const scoped525=(k:string)=>/^(basic451|part520\.stats|partial520|env520|nodeBoard510v)/.test(k)
export const raw525=(key:string)=>{try{return JSON.parse(vault.get(storage504(key))||'null')}catch{return null}}
// One widget run only. The snapshot and ranking records are read-only on the
// presentation path. Always fetch the current string and check the scope
// again. A concurrent write, revocation or reset must be visible immediately.
type FrameRead740={text:string,record:any}
// Keep the exact wire image of the last long wake log until its receipt.
// Compare it with Keychain before updating. A sibling may have rotated
// the log while this invocation was suspended in Widget.present.
type WakeWire750={slot:string,tag:string,anchor:number,text:string,head:any[],start:number,end:number}
let wire750:WakeWire750|undefined
let decoded740:Map<string,FrameRead740>|undefined
export function beginFrame740(){
 const reads=new Map<string,FrameRead740>()
 decoded740=reads
 wire750=undefined
 return ()=>{
   reads.clear()
   if(decoded740===reads){decoded740=undefined;wire750=undefined}
 }
}

function scopedRecord740(key:string){
 const k='requests525.'+key
 // The portrait can read the same current-tunnel board for byte totals,
 // row layout and final alignment. Never retain a second scope or a large list.
 if(key==='nodeBoard510v5.0')return decodeFrame780(k,8192)
 if(key!=='basic451'&&key!=='part520.stats')return raw525(k)
 return decodeFrame780(k,16384)
}

// Re-read the actual value on every handoff, but parse unchanged evidence once.
// Read-only, per-widget cache. Never used by sampling or commit code.
export function readFrame780(key:'ip'|'routes451'|'manual451.ipRoutes558'){
 return decodeFrame780(key,key==='routes451'?8192:4096)
}

function decodeFrame780(key:string,limit:number){
 if(!decoded740)return raw525(key)
 try{
   const text=vault.get(storage504(key))
   const hit=decoded740.get(key)
   if(hit&&text===hit.text)return hit.record
   decoded740.delete(key)
   if(!text)return null
   const record=JSON.parse(text)
   if(typeof text==='string'&&text.length<=limit)decoded740.set(key,{text,record})
   return record
 }catch{decoded740.delete(key);return null}
}

const choice525=()=>raw525('requestChoice525')
export const full525=()=>choice525()?.full!==false
export const epoch525=()=>choice525()?.epoch||'initial'

// Keep both wake writes atomic at the record level. Older installations
// can still read their own object history. Never compact unknown rows.
export const wakeKey=(key:string,legacy=false)=>(legacy?'manual451.wake533.':'manual451.wake534.')+key.slice(7)

const wakeVersions=new Set([radarVersion,'8.1.1','8.1.0','8.0.15','8.0.14','8.0.13','8.0.12','8.0.11','8.0.10','8.0.9','8.0.8','8.0.7','8.0.6','8.0.5','8.0.4','8.0.3','8.0.2','8.0.1','8.0.0','7.9.2','7.9.1','7.9.0','7.8.0','7.7.0','7.6.0','7.5.0','7.4.0','7.3.0','7.2.0','7.1.0','7.0.0','6.9.0','6.8.0','6.7.0','6.6.0','6.5.0','6.4.0','6.3.0','6.2.0','6.1.0','6.0.0','5.9.0','5.8.0','5.7.0','5.6.0','5.5.1','5.5.0','5.4.2','5.4.1','5.4.0','5.3.5','5.3.4'])
export function packWake(w:any,anchor:number){
 if(!wakeVersions.has(w?.version)||!Number.isSafeInteger(w.at)||typeof w.tag!=='string'||!w.tag.startsWith(w.at+'-'))return w
 const flags=(w.fast?1:0)|(w.peer?2:0)|(w.auto535?4:0)|(w.returned?8:0)|
   (w.snapshot?16:0)|(w.direct562?32:0)|(w.skip?64:0)|(w.maintenance570?128:0)|(w.interaction570?256:0)|(w.before812&&!w.returned?512:0)
 const tuple=[w.at-anchor,w.targetAt?w.targetAt-w.at:null,flags,w.tag.slice(String(w.at).length+1)]
 if(w.version!==radarVersion||flags&512)tuple.push(w.version===radarVersion?null:w.version)
 if(flags&512&&Number.isSafeInteger(w.stat812)&&w.stat812>0)tuple.push(w.stat812-w.at)
 return tuple
}

export function unpackWake(w:any,version:string,anchor?:number){
 if(!Array.isArray(w))return w
 const [offset,delta,f,suffix,origin]=w
 const at=(anchor??0)+offset,targetAt=anchor==null?delta:delta==null?undefined:at+delta
 return {version:origin||version,at,tag:at+'-'+suffix,targetAt:targetAt||undefined,
   fast:!!(f&1),peer:!!(f&2),auto535:!!(f&4),returned:!!(f&8),
   snapshot:!!(f&16),direct562:!!(f&32),skip:!!(f&64),...(f&128?{maintenance570:true}:{}),...(f&256?{interaction570:true}:{}),
   ...(f&512&&!(f&8)?{before812:true,stat812:Number.isSafeInteger(w[5])?at+w[5]:undefined}:{})}
}

// Keep the bounded 24 h log in its compact form while advancing its anchor.
// Mixed-version and pre-anchor records use the existing migration path.
function writeWake750(slot:string,entry:any,rows:any[]){
 try{
   const text=JSON.stringify({version:radarVersion,anchor:entry.at,rows})
   vault.set(storage504(slot),text)
   if(decoded740&&rows.length>=32&&text.length<=8192&&Array.isArray(rows[0])){
     const start=text.indexOf('[')+1,head=rows[0],token=JSON.stringify(head)
     if(start>0&&text.startsWith(token,start))
       wire750={slot,tag:entry.tag,anchor:entry.at,text,head,start,end:start+token.length}
   }
   return true
 }catch{return false}
}

export function patchWake750(slot:string,tag:string,flags:{returned?:boolean}){
 const last=wire750
 if(!last||last.slot!==slot||last.tag!==tag)return false
 wire750=undefined
 try{
   if(vault.get(storage504(slot))!==last.text)return false
   const row=unpackWake(last.head,radarVersion,last.anchor)
   if(row.tag!==tag)return false
   const head=packWake({...row,...flags},row.at)
   const token=JSON.stringify(head)
   const text=last.text.slice(0,last.start)+token+last.text.slice(last.end)
   vault.set(storage504(slot),text)
   if(!flags.returned)wire750={...last,text,head,end:last.start+token.length}
   return true
 }catch{return false}
}

export function prependWake740(key:string,entry:any){
 const slot=wakeKey(key),log=raw525(slot)
 let quick=entry.fast?1:0,regular=entry.fast?0:1
 const accept=(at:number,fast:boolean)=>recent(at,86400000)&&(fast?++quick<=12:++regular<=120)
 if(log?.version===radarVersion&&Number.isSafeInteger(log.anchor)&&Array.isArray(log.rows)&&
    log.rows.every((w:any)=>Array.isArray(w)&&(w.length===4||w.length===5||w.length===6)&&Number.isSafeInteger(w[0])&&Number.isSafeInteger(w[2]))){
   const rows=log.rows
   let n=0
   for(const w of rows){
     const at=log.anchor+w[0]
     if(!accept(at,!!(w[2]&1)))continue
     w[0]=at-entry.at
     rows[n++]=w
   }
   rows.length=n
   rows.unshift(packWake(entry,entry.at))
   return writeWake750(slot,entry,rows)
 }
 const a=log?.rows&&Array.isArray(log.rows)&&typeof log.version==='string'?
    log.rows.map((w:any)=>unpackWake(w,log.version,log.anchor)):log==null?get(key):raw525(key)
 return memo(key,[entry,...(Array.isArray(a)?a.filter(w=>accept(w?.at,w?.fast)):[])])
}

export const get=(key:string)=>{
 if(key.startsWith('wake500')){
   const log=raw525(wakeKey(key))??raw525(wakeKey(key,true))
   return typeof log?.version==='string'&&Array.isArray(log.rows)
     ?log.rows.map((w:any)=>unpackWake(w,log.version,log.anchor)):raw525(key)
 }
 if(!scoped525(key))return raw525(key)
 const x=scopedRecord740(key)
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

// A render choice belongs to the standard map only. The lightweight
// preference, widget parameter, network controls and scheduler are independent.
export const atlasModes813=['定幅 PNG','原 SVG','原生路径'] as const
export function atlasMode813(){
 const v=get('manual451.atlasMode813')
 return v===1||v===2?v:0
}
export function selectAtlas813(v:number){
 return Number.isInteger(v)&&v>=0&&v<atlasModes813.length&&
   (v===atlasMode813()||memo('manual451.atlasMode813',v)&&atlasMode813()===v)
}

// Only the standard portrait timer participates. A sampled display
// expires without a wake, write, background task or change to other slots.
export const clockModes813=['实时计时','定格对照','区间计时'] as const
// Keep the last live selection across a temporary reference. R2 records
// without an explicit return target resume the prior default for that trial.
function clockValue813(c:any):number{
 if(c?.mode===2||c?.mode===0)return c.mode
 if(c?.mode===1&&Number.isSafeInteger(c.at)&&c.at>0){
   const elapsed=Date.now()-c.at
   if(elapsed>=0&&elapsed<1800000)return 1
   return c.previous===2?2:0
 }
 return 0
}
// One read for independent standard portrait settings. This reuses
// the existing preference, never a per-tick read, timer, or new file.
// R2 records may lack both previous and motion. Do not renew a hold
// when toggling content transitions, even across a script upgrade.
const clockKey813='manual451.clock813'
export const motionModes813=['系统过渡','关闭内容过渡'] as const
export const iconModes813=['文件图标','预读图标'] as const
// This only controls the renderer for a full portrait. Never rewrite a
// saved per-instance layout or start a comparison timer on reading.
export const renderModes814=['原标准','分区标准','压平标准'] as const
function renderChoice814(c:any):number{
 return typeof c?.render814==='number'&&Number.isInteger(c.render814)&&
   c.render814>=0&&c.render814<renderModes814.length?c.render814:2
}
export function selectRender814(mode:number){
 if(!Number.isInteger(mode)||mode<0||mode>=renderModes814.length)return false
 const prior=get(clockKey813)
 if(renderChoice814(prior)===mode)return true
 const c=prior&&typeof prior==='object'&&!Array.isArray(prior)?prior:{}
 return memo(clockKey813,{...c,render814:mode})&&presentation813().render814===mode
}
// The renderer and the bridge can be compared independently. The
// default follows the renderer. Explicit choices survive clock changes.
export const submitModes810=['跟随布局','调用前登记','保留回执'] as const
export function selectSubmit810(mode:number){
 if(!Number.isInteger(mode)||mode<0||mode>=submitModes810.length)return false
 const prior=get(clockKey813)
 return memo(clockKey813,{...(prior&&typeof prior==='object'&&!Array.isArray(prior)?prior:{}),submit810:mode})&&presentation813().submit810===mode
}
export function presentation813(){
 const c=get(clockKey813)
 const render814=renderChoice814(c)
 return {submit810:c?.submit810===1||c?.submit810===2?Number(c.submit810):0,render814,renderSaved814:c?.render814===render814,clock:clockValue813(c),icons:c?.icons===1?1:0,motion:c?.motion===0||c?.motion===1?Number(c.motion):1}
}
export function clockMode813():number{return presentation813().clock}
export function selectClock813(mode:number){
 if(!Number.isInteger(mode)||mode<0||mode>=clockModes813.length)return false
 const {clock:previous,motion,icons,render814,renderSaved814,submit810}=presentation813()
 return previous===mode||memo(clockKey813,{mode,at:Date.now(),motion,...(submit810?{submit810}:{}),...(renderSaved814?{render814}:{}),...(icons?{icons}:{}),...(mode===1?{previous}:{})})&&clockMode813()===mode
}
export function selectIcons813(icons:number){
 if(icons!==0&&icons!==1)return false
 const prior=get(clockKey813)
 if((prior?.icons===1?1:0)===icons)return true
 const c=prior&&typeof prior==='object'&&!Array.isArray(prior)?prior:{}
 return memo(clockKey813,{...c,icons})&&presentation813().icons===icons
}
export function selectMotion813(motion:number){
 if(motion!==0&&motion!==1)return false
 const prior=get(clockKey813)
 if(prior?.motion===motion)return true
 const c=prior&&typeof prior==='object'&&!Array.isArray(prior)?prior:{}
 return memo(clockKey813,{...c,motion})&&presentation813().motion===motion
}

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


// Layout belongs to a widget. Measurement, retention and traffic preferences stay shared.
export function view550(){
 const v=get('manual451.ipView550')
 return {style:v?.style==='ip'||v?.style==='info'?v.style as string:'map',
  skin:v?.skin==='light'||v?.skin==='dark'?v.skin as string:'auto',
  region:v?.region===true,masked:v?.masked===true}
}
export function saveView550(v:ReturnType<typeof view550>){
 if(!['map','info','ip'].includes(v.style)||!['auto','light','dark'].includes(v.skin))return false
 const snapshot={style:v.style,skin:v.skin,region:!!v.region,masked:!!v.masked}
 return memo('manual451.ipView550',snapshot)&&JSON.stringify(snapshot)===JSON.stringify(view550())
}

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

// The widget runtime and foreground runtime can expose different timers.
export async function waitForOwner660(ms:number){
 if(ms<=0)return false
 const g=globalThis as any
 if(typeof g.setTimeout==='function')await new Promise<void>(r=>g.setTimeout(r,ms))
 else{
   const signal=g.AbortSignal?.timeout?.(Math.ceil(ms))
   if(!signal?.addEventListener)return false
   await new Promise<void>(r=>signal.addEventListener('abort',()=>r(),{once:true}))
 }
 return true
}

export function claim526(key:string,end:number,boardAt?:number){
 const at=Date.now(),prior=get(key)
 if(end<=at||prior?.until>at&&prior.until-at<=30000)return ''
 const tag=at+'-'+Math.random()
 return memo(key,{tag,at,until:Math.min(end+250,at+12000),boardAt})&&get(key)?.tag===tag?tag:''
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
