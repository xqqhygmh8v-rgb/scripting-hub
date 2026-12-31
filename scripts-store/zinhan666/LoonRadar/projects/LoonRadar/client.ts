import * as S from 'scripting'

export const vault = (globalThis as any).Keychain ?? (S as any).Keychain
const slot = 'loon.radar.share.key.v1'
const endpoint = 'http://127.0.0.1:9270/mcp'
export function hasKey() {
  try { return Boolean(vault?.get(slot)) } catch { return false }
}
export function saveToken(token: string) {
  vault.set(slot, token)
  if (vault.get(slot) !== token) throw Error('钥匙串不可用')
}
type Tool = 'loon_request_top' | 'loon_request_list' | 'loon_request_status' | 'loon_script_run' | 'loon_rule_match_batch' | 'loon_dns_query' | 'loon_status' | 'loon_policy_list' | 'loon_request_stats' | 'loon_memory' | 'loon_benchmark_node'
let id = 0
// Serialize Loon rule simulations across both diagnostics and trend sampling.
let matchTail480:Promise<void>=Promise.resolve()
// Keep response provenance on the thrown error, never the response payload.
export type Attempt820={name:string,ms:number,cap?:number,stage?:string,outcome:string,code?:number}
export type Read819={restored820?:boolean,path820?:Attempt820[],decision820?:string,avoided822?:boolean,policy822?:string,failedAt822?:number,newAt822?:number,tunnel820?:number,scope820?:string,ne820?:number,remote820?:string,stage?:string,headers?:number,body?:number,cap?:number,wait?:number,light?:number,guard?:()=>boolean}
export function read(tool: Tool, args: object = {}, token?: string,end?:number,mode?:'external-main'|'external-top'|'maintenance-first'|'maintenance-split'|'widget-split',trace?:Read819):Promise<any>{
  if(tool!=='loon_rule_match_batch')return read480(tool,args,token,end,mode,trace)
  const result=matchTail480.then(()=>read480(tool,args,token,end))
  matchTail480=result.then(()=>{},()=>{})
  return result
}
async function read480(tool: Tool, args: object = {}, token?: string,end?:number,mode?:'external-main'|'external-top'|'maintenance-first'|'maintenance-split'|'widget-split',trace?:Read819) {
  const key = token ?? vault?.get(slot)
  if (!key) throw Error('先运行设置')
  if(end!=null&&Date.now()>=end)throw Error('读取超时')
  // Let the initial maintenance scan use its own reserved window. All
  // reads remain bounded by the caller deadline, including split retries.
  const split=tool==='loon_request_stats'
  // A split-first collection may need almost the full 3.5 s base window.
  // Leave 200 ms to validate both partitions. Never extend the outer deadline.
  const cap=split&&mode==='external-main'?6500:tool==='loon_request_top'&&mode==='external-top'?5000:split&&mode==='maintenance-first'?3150:split&&mode==='maintenance-split'?
    (end?Math.min(3250,Math.max(2800,end-Date.now()-200)):2800):split&&mode==='widget-split'&&end?
    Math.max(2000,Math.min(2300,end-Date.now()-150)):tool==='loon_request_top'?2350:tool==='loon_rule_match_batch'?4500:2000
  const requestId = ++id
  const request = (S as any).fetch ?? globalThis.fetch
  const began=Date.now()
  if(trace){trace.stage='等待响应';trace.cap=Math.min(cap,(end??began+cap)-began)}
  const res = await request(endpoint, {
    method: 'POST', allowInsecureRequest: true, redirect: 'error',
    signal: (globalThis as any).AbortSignal?.timeout?.(end?Math.min(cap,Math.max(1,end-Date.now())):tool === 'loon_script_run' ? ((args as any).timeout===17?22000:13500) : tool === 'loon_benchmark_node' ? 12000 : 4500),
    headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream'},
    body: JSON.stringify({jsonrpc:'2.0', id:requestId, method:'tools/call',
      params:{name:tool, arguments:args}})
  })
  if(trace){trace.headers=Date.now()-began;trace.stage='响应头'}
  if(res.status===403&&tool!=='loon_status')throw Error('检查权限')
  if (res.status === 401 || res.status === 403) throw Error('检查授权')
  if (!res.ok) throw Error('检查端口')
  if(trace)trace.stage='读取正文'
  const raw: string = await res.text()
  if(trace){trace.body=Date.now()-began-(trace.headers||0);trace.stage='正文已读'}
  const frames = /^data:/m.test(raw) ? raw.split(/\r?\n\r?\n/).map(block =>
    block.split(/\r?\n/).filter(x => x.startsWith('data:')).map(x => x.slice(5)).join('\n')) : [raw]
  for (const frame of frames) {
    if (!frame.trim() || frame.trim() === '[DONE]') continue
    const obj = JSON.parse(frame)
    if (obj.id !== requestId) continue
    if(tool==='loon_benchmark_node'&&/benchmark_busy/i.test(frame))throw Error('测速繁忙')
    const result = obj.result
    if (!result || result.isError || obj.error) {
      const code=obj.error?.code
      if(code===-32601||/unknown tool|tool not found|unsupported tool|no such tool|method not found/i.test(frame))throw Error('接口不支持')
      if(/retention.{0,24}disabled|retention_disabled/i.test(frame))throw Error('请求留存关闭')
      if(code===-32602||/invalid params|invalid arguments/i.test(frame))throw Error('参数不兼容')
      if(/permission|denied|unauthorized|forbidden|not allowed|权限/i.test(frame))throw Error('检查权限')
      if(tool==='loon_request_stats'){
        // Inspect error fields only. Metadata or an echoed node named Timeout is not a failure signal.
        const rpc=obj.error!=null
        const detail=rpc?[obj.error?.message,obj.error?.data?.error,obj.error?.data?.message,obj.error?.data,obj.error?.code]:
          [result?.structuredContent?.error,result?.structuredContent?.error?.code,result?.structuredContent?.error?.message,result?.structuredContent?.message,...(Array.isArray(result?.content)?result.content.map((x:any)=>x?.text):[])]
        const text=detail.filter(v=>typeof v==='string').join(' ')
        const query=/\brequest_query_timeout\b/i.test(text)
        const timeout=query||/\b(?:timeout|timed\s+out)\b|超时/i.test(text)
        const source820=query?'查询超时':rpc?(timeout?'RPC超时':'RPC错误'):(timeout?'工具超时':'工具错误')
        throw Object.assign(Error(timeout?'读取超时':'统计响应异常'),{source820,code820:Number.isSafeInteger(code)?code:undefined})
      }
      if(/timeout|timed out/i.test(frame))throw Error('读取超时')
      throw Error('读取异常')
    }
    const value=result.structuredContent ?? JSON.parse(result.content[0].text)
    if(tool==='loon_request_stats'&&trace&&value?.error){
      const key=typeof value.error==='string'?value.error:value.error?.code
      if(key==='request_query_timeout')throw Object.assign(Error('读取超时'),{source820:'查询超时'})
      if(key==='timeout'||key==='tool_timeout')throw Object.assign(Error('读取超时'),{source820:'工具超时'})
    }
    return value
  }
  throw Error('无响应')
}

export async function policies(end?:number) {
  const rows: any[] = []
  let revision: string | undefined
  for (;;) {
    const page = await read('loon_policy_list', {limit:50, offset:rows.length, revision},undefined,end)
    if (!Array.isArray(page.items) || (revision && page.revision !== revision)) throw Error()
    revision = page.revision
    rows.push(...page.items)
    if (!page.hasMore) return rows
    if (!page.items.length || rows.length > 1000) throw Error()
  }
}

// 只显示地区。未知名称不回显，避免泄露节点或订阅信息。
const areas: [RegExp,string][] = [
  [/🇭🇰|香港|Hong Kong|\bHK\d*\b/i,'香港'], [/🇸🇬|新加坡|狮城|Singapore|\bSG\d*\b/i,'新加坡'],
  [/🇯🇵|日本|东京|大阪|Japan|Tokyo|\bJP\d*\b/i,'日本'], [/🇺🇸|美国|洛杉矶|United States|\bUSA?\d*\b/i,'美国'],
  [/🇹🇼|台湾|台灣|Taiwan|\bTW\d*\b/i,'台湾'], [/🇰🇷|韩国|首尔|Korea|\bKR\d*\b/i,'韩国'],
  [/🇬🇧|英国|伦敦|London|\b(UK|GB)\d*\b/i,'英国'], [/🇩🇪|德国|Germany|\bDE\d*\b/i,'德国'],
  [/🇦🇺|澳大利亚|澳洲|Australia|\bAU\d*\b/i,'澳洲'], [/🇨🇳|中国|\bCN\d*\b/i,'中国']
]
export function regionCode(node:string) {
  const flags = Array.from(node.match(/[🇦-🇿]{2}/u)?.[0] ?? '')
  if (flags.length===2) return flags.map(f=>String.fromCharCode(f.codePointAt(0)!-127397)).join('')
  return ['HK','SG','JP','US','TW','KR','GB','DE','AU','CN'][areas.findIndex(([re])=>re.test(node))]
}
export function resolve(rows: any[], group: string): { node?: string, label?: string } {
  const groups = new Map(rows.map(x => [x.name, x.selected]))
  let name = group
  if (!groups.has(name)) {
    const aliases=rows.filter(x=>typeof x.name==='string' && x.name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g,'')===group)
    if(!group||aliases.length!==1)return {label:'未找到'}
    name=aliases[0].name
  }
  const seen = new Set()
  while (groups.has(name)) {
    if (seen.has(name)) return {label:'循环引用'}
    seen.add(name)
    name = groups.get(name)
    if (typeof name !== 'string' || !name.trim()) return {label:'未选择'}
  }
  if (name === 'DIRECT') return {label:'直连'}
  if (/^REJECT/.test(name)) return {label:'拒绝'}
  if (['PROXY','—','FINAL','DEFAULT'].includes(name)) return {label:'未选择'}
  return {node:name}
}
export function region(rows: any[], group: string) {
  const {node:name, label} = resolve(rows,group)
  if (!name) return label ?? '—'
  const i = areas.findIndex(([re]) => re.test(name))
  const flags = ['🇭🇰','🇸🇬','🇯🇵','🇺🇸','🇹🇼','🇰🇷','🇬🇧','🇩🇪','🇦🇺','🇨🇳']
  return i < 0 ? '已选择' : flags[i] + ' ' + areas[i][1]
}

const groupSlot='loon.radar.share.group.v1'
export function currentGroup():string {try{return vault.get(groupSlot)||''}catch{return ''}}
export function chooseGroup(name:string){vault.set(groupSlot,name);if(currentGroup()!==name)throw Error('测速组保存失败')}
export function groupLabel(rows:any[]|null){
  const g=currentGroup()
  return g&&rows?.some(r=>r.name===g)?region(rows,g):'请选组'
}
function targetGroup(rows:any[]){
  const g=currentGroup()
  return g&&rows.some(r=>r.name===g)?resolve(rows,g):{label:'请选组',node:undefined}
}
const lastTest = 'loon.radar.share.latency.v1'
export function measurement(rows:any[]|null){
  const empty={value:'—',time:'',age:Infinity,at:0}
  if(!rows)return empty
  const {node,label}=targetGroup(rows)
  if(!node)return {...empty,value:label||'—'}
  try{
    const v=JSON.parse(vault.get(lastTest)||'null')
    const age=(Date.now()-v?.when)/3600000
    if(v?.node===node&&(!v.group||v.group===speedTarget(rows)?.group)&&age>=0&&age<24&&typeof v.value==='string'){
      const t=new Date(v.when)
      const clock=[t.getHours(),t.getMinutes()]
      if(age<1/6)clock.push(t.getSeconds())
      const time=clock.map(n=>String(n).padStart(2,'0')).join(':')
      return {value:v.value,time:age<1/6||t.toDateString()===new Date().toDateString()?time:'昨天 '+time,age,at:Number(v.when)}
    }
  }catch{}
  return {...empty,value:'点刷新'}
}
const speedSlot=lastTest+'.download.v1'
const deepSlot=speedSlot+'.deep'
const caps=[32,64,128]
export function budget(){
  try{const n=Number(vault.get(deepSlot+'.limit'));return caps.includes(n)?n:64}catch{return 64}
}
export function setBudget(n:number){
  if(!caps.includes(n))return false
  try{vault.set(deepSlot+'.limit',String(n));return budget()===n}catch{return false}
}
// Only fixed numeric presets enter the code. Group is passed separately.
function transferCode(limit:number){
  if(![4,...caps].includes(limit))throw Error()
  return `const chunk=1048576,start=Date.now(),limit=${limit},deep=limit!==4
let ends=[],attempts=0,done=false
function finish(ok){
  if(done)return
  done=true
  $done({out:JSON.stringify({ends,attempts,ok,elapsed:Date.now()-start})})
}
function next(){
  if(done)return
  const left=(deep?10000:4000)-(Date.now()-start)
  // Don't start a second slow block near the 7 s Loon limit.
  // Accept a completed first MiB only, never partial bytes or an aborted block.
  if(!deep&&ends.length===1&&ends[0]>=3250){finish(true);return}
  if(attempts>=limit||left<(deep?100:400)){finish(ends.length>0);return}
  const url='https://speed.cloudflare.com/__down?bytes='+chunk+'&r='+start+'-'+attempts
  const seq=++attempts
  $httpClient.get({url,node:$argument,'binary-mode':true,'auto-redirect':false,timeout:deep?Math.min(left+1200,6000):left,
    headers:{'Cache-Control':'no-store','Accept-Encoding':'identity'}},(err,r,b)=>{
    if(done||seq!==attempts)return
    if(err||r?.status!==200||b?.byteLength!==chunk){finish(false);return}
    ends.push(Date.now()-start)
    next()
  })
}
next()`
}
// Split the actual bytes over each block's time span. Tail beyond 10 s
// contributes to the overall average only, not the ten one-second windows.
export function summarize(v:any,limit:number){
  const ends:number[]=v?.ends,elapsed=v?.elapsed,deep=limit!==4
  if(![4,...caps].includes(limit)||!Array.isArray(ends)||v?.ok!==true||
    !ends.length||ends.length>limit||v.attempts!==ends.length||!Number.isInteger(elapsed)||
    elapsed<10||elapsed>(deep?15000:7000)||ends.length<limit&&elapsed<(deep?9900:3600)&&
    !(!deep&&ends.length===1&&ends[0]>=3250))return null
  const bins=Array(10).fill(0) as number[]
  let prev=0
  for(const end of ends){
    if(!Number.isInteger(end)||end<=prev||end>elapsed||prev>=(deep?10000:4000))return null
    for(let i=0;i<10;i++){
      const overlap=Math.max(0,Math.min(end,(i+1)*1000)-Math.max(prev,i*1000))
      bins[i]+=8.388608*overlap/(end-prev)
    }
    prev=end
  }
  const samples=bins.map((mb,i)=>elapsed<=i*1000?null:mb*1000/Math.min(1000,elapsed-i*1000))
  return {mbps:ends.length*8388.608/elapsed,count:ends.length,elapsed,limit,
    samples,peak:Math.max(...samples.map(x=>x??0)),capped:ends.length===limit}
}
type Summary=NonNullable<ReturnType<typeof summarize>>
export type SpeedReport=Summary & {node:string,time:string,area:string,delay:string}
function readSpeed(key:string,target:{node:string,group:string}){
  try{
    const v=JSON.parse(vault.get(key)||'null'),age=Date.now()-v?.when
    if(v?.node===target.node&&v.group===target.group&&age>=0&&age<86400000)return v
  }catch{}
  return null
}
export async function history():Promise<SpeedReport|null>{
  const rows=await policies(),t=speedTarget(rows)
  if(!t)return null
  const v=readSpeed(deepSlot,t)
  if(!v?.mbps||!Array.isArray(v.samples)||v.samples.length!==10)return null
  return {...v,time:new Date(v.when).toLocaleString('zh-CN'),area:region(rows,t.group),delay:measurement(rows).value}
}
function speedTarget(rows:any[]){
  const name=currentGroup()
  if(!name)return null
  const exact=rows.filter(x=>x.name===name)
  const matches=exact.length?exact:[]
  if(matches.length!==1)return null
  const group=matches[0].name
  const node=resolve(rows,group).node
  return node&&group&& !/^(DIRECT|REJECT|FINAL|DEFAULT|PROXY)$/i.test(group)?{node,group}:null
}
export function display500(){
  try{
    const o=JSON.parse(vault.get(speedSlot+'.display500')||'{}')
    return {version:o.version!==false,clock:o.clock!==false,dot:o.dot!==false}
  }catch{return {version:true,clock:true,dot:true}}
}
export function toggle500(key:'version'|'clock'|'dot'){
  const o=display500()
  try{vault.set(speedSlot+'.display500',JSON.stringify({...o,[key]:!o[key]}))}catch{}
  return display500()
}
export function relative491(){
  try{return vault.get(speedSlot+'.relative')!=='0'}catch{return false}
}
export function setRelative491(on:boolean){
  try{vault.set(speedSlot+'.relative',on?'1':'0')}catch{}
  return relative491()
}
export function speedStamp491(){
  try{
    const v=JSON.parse(vault.get(speedSlot)||'null')
    return v?.when>0&&v.when<=Date.now()?{at:Number(v.when),rev:Number(v.failedAt||v.when),ok:v.mbps>0,deep:!!v.deep}:null
  }catch{return null}
}
export function speedReading(rows:any[]|null){
  const empty={value:'—',time:'',age:Infinity,old:false,ok:false,deep:false,revision:0,reason:'线路待核对'}
  if(!rows)return empty
  const target=speedTarget(rows)
  if(!target)return {...empty,value:'未选组',reason:'线路待核对'}
  try{
    const v=JSON.parse(vault.get(speedSlot)||'null'),age=(Date.now()-v?.when)/3600000
    if(!v)return {...empty,reason:'未测速'}
    if(v.node!==target.node||v.group!==target.group)return {...empty,reason:'线路不符'}
    if(age>=24)return {...empty,reason:'结果过期'}
    if(age>=0&&age<24){
      const date=new Date(v.when)
      const fields=[date.getHours(),date.getMinutes()]
      const recentLight=age<1/6&&!v.deep
      if(recentLight)fields.push(date.getSeconds())
      const time=fields.map(x=>String(x).padStart(2,'0')).join(':')
      const ok=Number.isFinite(v.mbps)&&v.mbps>0
      const priorDay=!recentLight&&date.toDateString()!==new Date().toDateString()
      return {value:ok?v.mbps.toFixed(v.mbps>=100?0:1):'未完成',time:priorDay?'昨天 '+time:time,age,old:!!v.failedAt||age>=6||priorDay,ok,deep:!!v.deep,failed:!!v.failedAt,sampleAt710:ok?Number(v.when):undefined,revision:Number(v.failedAt||v.when),reason:!ok?'测速未完成':v.failedAt?'沿用历史':'已读取'}
    }
  }catch{}
  return empty
}
let downloading=false
export async function measureDownload(limit=4,step?:(phase:string)=>void){
  if(![4,...caps].includes(limit))return '无效流量档位'
  if(downloading)return '正在测速'
  downloading=true
  const deep=limit!==4,lock=speedSlot+'.lock'
  let sent=false
  const tag=String(Date.now())+'-'+Math.random()
  try{
    let prior=JSON.parse(vault.get(lock)||'null')
    // A tap just after a latency check may still see the other intent's lock.
    // Wait only for that owner. Never queue another transfer after a download.
    const latencyOwner=prior?.tag
    for(let i=0;!deep&&i<10&&prior?.kind==='latency'&&prior.tag===latencyOwner&&
        prior.until>Date.now()&&prior.until-Date.now()<=45000&&typeof (globalThis as any).setTimeout==='function';i++){
      if(!i)step?.('等待延迟检测结束')
      await new Promise<void>(done=>(globalThis as any).setTimeout(()=>done(),120))
      prior=JSON.parse(vault.get(lock)||'null')
    }
    if(prior?.until>Date.now()&&prior.until-Date.now()<=45000)return prior.done?'请稍后再测':'正在测速'
    vault.set(lock,JSON.stringify({tag,until:Date.now()+45000}))
    step?.('核对测速策略')
    const target=speedTarget(await policies())
    if(!target)return '请先选定有效的代理策略组'
    if(JSON.parse(vault.get(lock)||'null')?.tag!==tag)return '正在测速'
    let result:Summary|null=null
    let reason=''
    try{

      step?.('请求 Loon 执行测速')
      sent=true
      const r=await read('loon_script_run',{code:transferCode(limit),argument:target.group,timeout:deep?17:7})
      step?.('收到测速响应')
      result=summarize(JSON.parse(r?.result?.out||'{}'),limit)
    }catch(e:any){
      const why=String(e?.message||'')
      reason=/检查权限|检查授权/.test(why)?'脚本权限不足':/超时|timeout/i.test(why+' '+String(e?.name||''))?'测速超时':''
    }
    step?.('复核测速线路')
    const after=speedTarget(await policies())
    if(after?.node!==target.node||after?.group!==target.group||JSON.parse(vault.get(lock)||'null')?.tag!==tag)return '策略已变化，结果已丢弃'
    const when=Date.now()
    if(!result){
      const old=readSpeed(speedSlot,target)
      if(old?.mbps>0){
        vault.set(speedSlot,JSON.stringify({...old,failedAt:when}))
        return (reason||'本次未完成')+'，保留同节点上次成功值，已标为历史'
      }
      vault.set(speedSlot,JSON.stringify({...target,mbps:0,when,deep}))
      return reason||'未完成，请检查网络和 MCP 脚本执行权限'
    }
    const data={...target,...result,when,deep}
    vault.set(deep?deepSlot:speedSlot+'.quick',JSON.stringify(data))
    vault.set(speedSlot,JSON.stringify(data))
    if(readSpeed(speedSlot,target)?.when!==when)return '无法确认卡片缓存写入'
    return (deep?'深测':'轻测')+'均速 '+result.mbps.toFixed(1)+' Mbps · '+result.count+' MiB · '+(result.elapsed/1000).toFixed(3)+' 秒'
  }catch(e:any){
    const why=String(e?.message||'')
    if(/检查权限|检查授权/.test(why))return '策略读取权限不足'
    if(/超时|timeout/i.test(why+' '+String(e?.name||'')))return '策略读取超时'
    return '请检查本机 MCP 和策略读取权限'
  }
  finally{

    downloading=false
    try{if(JSON.parse(vault.get(lock)||'null')?.tag===tag)vault.set(lock,sent?JSON.stringify({done:true,until:Date.now()+(deep?10000:3000)}):'null')}catch{}
  }
}

function parseLatency(data:any,node:string){
  const raw=data?.results?data.results[node]:data?.result??data
  const parts=typeof raw==='string'?raw.split(','):[]
  const first=typeof raw==='number'?raw:raw?.tcpMs??raw?.latencyMs??raw?.delayMs??raw?.ms??parts[0]
  const ms=(x:any)=>{
    const n=typeof x==='number'?x:Number(/^\s*(\d+(?:\.\d+)?)\s*ms\s*$/i.exec(String(x))?.[1])
    return Number.isFinite(n)&&n>0?Math.max(1,Math.round(n)):null
  }
  const latency=ms(first)
  const state=latency?'正常':/^\s*reused\s*$/i.test(first)?'复用':/timeout|timed out|超时|失败|failed|^\s*fail\s*$|unreachable|拒绝连接/i.test(String(first??raw?.error??''))?'失败':'未确认'
  return {latency,state}
}
const latencyLock=speedSlot+'.lock'
async function exclusive(work:()=>Promise<string>){
  const tag=String(Date.now())+Math.random()
  let restoreUntil=0
  try{
    const prev=JSON.parse(vault.get(latencyLock)||'null')
    if(prev?.until>Date.now()&&prev.until-Date.now()<=45000){
      // A completed download cools down future transfers, not a TCP benchmark.
      if(prev.done!==true)return '测速进行中或冷却中'
      restoreUntil=prev.until
    }
    vault.set(latencyLock,JSON.stringify({tag,kind:'latency',until:Date.now()+45000}))
    if(JSON.parse(vault.get(latencyLock)||'null')?.tag!==tag)return '测速进行中'

    return await work()
  }catch{return '测速未完成，请检查 MCP'}
  finally{try{if(JSON.parse(vault.get(latencyLock)||'null')?.tag===tag)vault.set(latencyLock,restoreUntil>Date.now()?JSON.stringify({done:true,until:restoreUntil}):'null')}catch{}}
}
async function bench(node:string){
  for(let i=0;i<3;i++){
    try{
      const d=await read('loon_benchmark_node',{node})
      if(!/benchmark_busy/i.test(JSON.stringify(d)))return parseLatency(d,node)
    }catch(e){if(!(e instanceof Error)||e.message!=='测速繁忙')throw e}
    if(i===2||typeof (globalThis as any).setTimeout!=='function')break
    await new Promise<void>(done=>(globalThis as any).setTimeout(()=>done(),350*(i+1)))
  }
  throw Error('测速繁忙')
}
export async function measureSelected(){
  return exclusive(async()=>{
    const target=speedTarget(await policies()),node=target?.node
    if(!node||node==='DIRECT')return '请先选择代理组'
    const p=await bench(node)
    const after=speedTarget(await policies())
    if(after?.node!==node||after.group!==target?.group)return '策略已变化，结果已丢弃'
    vault.set(lastTest,JSON.stringify({node,group:after.group,when:Date.now(),value:p.latency?p.latency+' ms':p.state==='失败'?'超时':p.state}))
    return p.latency?'节点延迟 '+p.latency+' ms':p.state
  })
}

export async function lightLatency(end:number,valid551=()=>true){
 return exclusive(async()=>{
  const target=speedTarget(await policies(end))
  if(!target?.node||target.node==='DIRECT'||Date.now()+750>=end)return '跳过'
  const p=parseLatency(await read('loon_benchmark_node',{node:target.node},undefined,end),target.node)
  if(!p.latency||Date.now()>=end)return '未取得新值'
  const after=speedTarget(await policies(end))
  if(!after||after.node!==target.node||after.group!==target.group||Date.now()>=end||!valid551())return '延后'
  vault.set(lastTest,JSON.stringify({node:after.node,group:after.group,when:Date.now(),value:p.latency+' ms'}))
  return '完成'
 })
}
