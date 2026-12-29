import { fetch } from 'scripting'
import * as Core from './core'
const API='https://api.frankfurter.dev/v2'
const TEXT_SOURCES=new Set(['safe','fed','cbr'])
const store:Core.CacheStore={get:key=>Storage.get(key),set:(key,value)=>Storage.set(key,value)}
// 只允许淘汰正式历史键（含旧版）；索引中的配置键、未知键和重复项不得参与删除。
function isHistoryKey(key:unknown):key is string {
 if(typeof key!=='string')return false
 const match=/^(history\.ecb|intraday(?:\.v2)?)\.([A-Z]+)\.([A-Z]+)\.(\d+)(?:\.(\d{4}-\d{2}-\d{2}))?$/.exec(key)
 if(!match)return false
 const [,kind,base,quote,period,end]=match
 if(base===quote||!Core.CURRENCY_MAP.has(base)||!Core.CURRENCY_MAP.has(quote))return false
 if(kind==='history.ecb')return (!end||Core.validDate(end))&&Core.PERIODS.some(p=>!p.intraday&&String(p.days)===period)
 return !end&&(period==='24'||period==='168')&&(kind==='intraday'||(base!=='USD'&&quote!=='USD'))
}
function recordHistoryKey(key:string){
 const raw=Storage.get<unknown>('history.keys')
 const keys=new Set<string>()
 if(Array.isArray(raw))for(const item of raw)if(isHistoryKey(item)){keys.delete(item);keys.add(item)}
 keys.delete(key);keys.add(key)
 const ordered=[...keys]
 if(Storage.set('history.keys',ordered.slice(-60))){
  for(const old of ordered.slice(0,-60)){Storage.remove(old);Storage.remove(old+'.revision')}
 }
}
async function json(url:string,headers?:Record<string,string>):Promise<unknown>{const r=await fetch(url,{timeout:20,headers});if(!r.ok)throw new Error(`请求失败 HTTP ${r.status}`);return await r.json()}
async function sourceData(key:string,url:string):Promise<unknown>{
 if(key==='inforeuro'){const period=Core.inforEuroRequest();return {...period,rates:await json(period.url)}}
 if(TEXT_SOURCES.has(key)){const r=await fetch(url,{timeout:20});if(!r.ok)throw new Error(`请求失败 HTTP ${r.status}`);return await r.text()}
 return await json(url)
}
export function readConfig(){return Core.normalizeConfig(Storage.get('config.v1'))}
export function saveConfig(value:unknown){const c=Core.normalizeConfig(value);const v=value as Core.Config;if(!v||!Array.isArray(v.codes)||v.codes.length!==c.codes.length||v.codes.some((x,i)=>x!==c.codes[i])||v.base!==c.base||v.amount!==c.amount)throw new Error('配置格式不正确');if(!Storage.set('config.v1',c))throw new Error('配置保存失败');return c}
export function readSettings(){return Core.normalizeSettings(Storage.get('settings.v1'))}
export function saveSettings(value:unknown){const c=Core.normalizeSettings(value);const v=value as Core.Settings;if(!v||Object.keys(c).some(k=>v[k as keyof Core.Settings]!==c[k as keyof Core.Settings]))throw new Error('设置格式不正确');if(!Storage.set('settings.v1',c))throw new Error('设置保存失败');return c}
// 同一运行环境只合并相同来源的在途网络请求，不合并不同来源的缓存命中。
const pendingLatest=new Map<string,Promise<Awaited<ReturnType<typeof fetchLatest>>>>()
export async function latest(key=readSettings().source,force=false){
 const active=pendingLatest.get(key)
 if(active)return active
 return fetchLatest(key,force)
}
async function fetchLatest(key:string,force:boolean){
 const source=Core.SOURCE_MAP.get(key);if(!source)throw new Error('未知汇率源')
 const stampKey=source.cache+'.fetchedAt',attemptKey=source.cache+'.attemptAt',activeKey=source.cache+'.inFlight'
 const attempt=Storage.get<number>(attemptKey)
 // 另一实例已占用开放源的一小时额度时，最多等 7 秒（桌面预算 8 秒），不发第二个请求。
 if(key==='er'&&typeof attempt==='number'&&Date.now()>=attempt&&Date.now()-attempt<20000){
  for(let wait=60,spent=0;spent+wait<=7000;wait=Math.min(wait*2,400)){
   if(Storage.get(activeKey)!==attempt||Date.now()-attempt>=20000)break
   await new Promise<void>(resolve=>setTimeout(resolve,wait))
   spent+=wait
  }
 }
 const now=Date.now(),stamp=Storage.get<number>(stampKey)
 // 开放端点每小时最多请求一次；其他日更源也避免前后台反复取数。
 const ttl=key==='er'?3600000:20000
 if((!force||key==='er')&&typeof stamp==='number'&&now-stamp>=0&&now-stamp<ttl){try{const value=Core.validateSnapshot(store.get(source.cache));if(key==='inforeuro'){const period=Core.inforEuroRequest();if(value.date!==`${period.year}-${String(period.month).padStart(2,'0')}-01`)throw new Error('会计月份已变化')}return {value,offline:false,warning:'',fetchedAt:stamp,source:key}}catch{}}
 if(key==='er'&&typeof attempt==='number'&&now-attempt>=0&&now-attempt<3600000){try{return {value:Core.validateSnapshot(store.get(source.cache)),offline:true,warning:'开放端点请求限频，使用本源缓存',fetchedAt:typeof stamp==='number'?stamp:null,source:key}}catch{throw new Error('开放端点请求限频，且没有可用缓存，请稍后重试')}}
 if(key==='er'){Storage.set(activeKey,now);Storage.set(attemptKey,now)}
 const request=async()=>{
  let concurrentMatch=false,failed=false
  const result=await Core.cached(store,source.cache,async()=>{
   try{return Core.parseSource(key,await sourceData(key,source.url))}
   catch(e){failed=true;throw new Error(source.name+'：'+(e instanceof Error?e.message:'取数失败'))}
  },Core.validateSnapshot,(current,incoming)=>{
   // App 和小组件不共享内存；落盘前重新检查本源已有报价和本次请求期间的更新。
   const last=Storage.get<number>(stampKey)
   if(current.date!==incoming.date)return current.date>incoming.date
   if(typeof last!=='number'||last===stamp||last<now)return false
   // 其他组件已写入相同快照时，视为在线确认，不覆盖它的成功时间。
   const codes=Object.keys(current.rates)
   concurrentMatch=codes.length===Object.keys(incoming.rates).length&&codes.every(code=>current.rates[code]===incoming.rates[code])
   return concurrentMatch?'confirmed':true
  })
  const last=Storage.get<number>(stampKey)
  // 本次网络失败，但另一实例在请求期间已成功写入同源报价。仅承认这次更新，
  // 不能用请求开始前的旧时间戳掩盖断网，也不能把异价冲突改报成功。
  if(!force&&result.offline&&failed&&typeof last==='number'&&last!==stamp&&last>=now&&last<=Date.now()&&Date.now()-last<20000){
   try{return {value:Core.validateSnapshot(store.get(source.cache)),offline:false,warning:'',fetchedAt:last,source:key}}catch{/* 保留原异常 */}
  }
  const fetchedAt=(result.offline||concurrentMatch)?(typeof last==='number'?last:null):Date.now()
  if(!result.offline&&!concurrentMatch&&fetchedAt&&!result.warning&&!Storage.set(stampKey,fetchedAt))result.warning='成功取得时间保存失败'
  return {...result,fetchedAt,source:key}
 }
 const pending=request()
 pendingLatest.set(key,pending)
 try{return await pending}finally{
  pendingLatest.delete(key)
  if(key==='er'&&Storage.get(activeKey)===now)Storage.remove(activeKey)
 }
}
// 同一末点可以被后续行情修订，但不能让较早发起、较晚完成的请求改回旧值。
// 使用共用存储的递增序号区分同毫秒发起的请求。修订号只随成功写入的窗口保留。
function seriesRequest(key:string,backing:Core.CacheStore){
 const counter='history.request.sequence',revision=key+'.revision'
 const previous=Storage.get<number>(counter)
 const order=Math.max(Date.now(),typeof previous==='number'&&Number.isSafeInteger(previous)?previous+1:0)
 Storage.set(counter,order)
 const target:Core.CacheStore={get:backing.get,set:(k,v)=>{
  if(!backing.set(k,v))return false
  Storage.set(revision,order)
  return true
 }}
 function superseded(){
  const committed=Storage.get<number>(revision)
  return typeof committed==='number'&&committed>order
 }
 return {target,superseded}
}
function historyWindow(base:string,quote:string,days:number,end:string){
 const {from,to}=Core.historyRange(end,days)
 const legacy=`history.ecb.${base}.${quote}.${days}`,key=`${legacy}.${to}`
 const validate=(x:unknown)=>Core.parseHistory(x,base,quote,from,to)
 // 旧键未记查询截止日，只有末点正好落在所求截止日时才允许离线复用。
 const windowStore:Core.CacheStore={
  get:k=>{
   const rows=store.get(k)
   if(rows!=null)return rows
   const old=store.get(legacy)
   return Array.isArray(old)&&old[old.length-1]?.date===to?old:null
  },set:store.set,
 }
 return {key,from,to,validate,windowStore}
}
export async function history(params:{base:string;quote:string;days:number;end:string}){
 const {base,quote,days,end}=params
 if(!Core.CURRENCY_MAP.has(base)||!Core.CURRENCY_MAP.has(quote)||base===quote)throw new Error('请选择两个不同币种')
 const {key,from,to,validate,windowStore}=historyWindow(base,quote,days,end)
 const series=seriesRequest(key,windowStore)
 const result=await Core.cached(series.target,key,()=>json(`${API}/rates?providers=ECB&base=${base}&quotes=${quote}&from=${from}&to=${to}`),validate,(current,incoming)=>{
  const before=current[current.length-1].date,after=incoming[incoming.length-1].date
  if(before!==after)return before>after
  return series.superseded()?'confirmed':false
 })
 if(store.get(key)!=null)recordHistoryKey(key)
 return result
}
const quarterHour=15*60000
// Yahoo 的历史收盘价使用单精度；实时末点可能是原十进制数。只比较同一美元腿，
// 要求其中一个值本身就是另一值对应的 Float32，不按 UI 小数位或任意容差合并。
function sameYahooClose(current:Core.Rate,rate:number){
 if(rate===current.rate)return true
 if(current.base!=='USD'&&current.quote!=='USD')return false
 const reverse=current.quote==='USD'
 const a=reverse?1/current.rate:current.rate,b=reverse?1/rate:rate
 return Number.isFinite(a)&&Number.isFinite(b)&&(Math.fround(a)===b||Math.fround(b)===a)
}
// 过滤空柱前核对响应的覆盖范围。只认本币对已结束的交易时段，且末次
// 有价柱到收盘之间每个 15 分钟时间戳都存在、收盘价都明确为 null。
// 返回值只用于核对已有收盘末点，不作为价格时间，不生成任何行情点。
function coveredClose(body:unknown,code:string,lastTime:number):number|undefined{
 const row=(body as {chart?:{result?:Array<{
  meta?:{symbol?:string;currency?:string;instrumentType?:string;shortName?:string;dataGranularity?:string;currentTradingPeriod?:{regular?:{start:number;end:number}}}
  timestamp:number[];indicators:{quote:{close:(number|null)[]}[]}
 }>}})?.chart?.result?.[0]
 const meta=row?.meta,session=meta?.currentTradingPeriod?.regular
 if(!row||!session||meta?.dataGranularity!=='15m')return
 // 不能仅凭别名猜方向：例如 CNY=X 还须明确标注 USD/CNY 和计价币种。
 const alias=meta.symbol===`${code}=X`&&meta.instrumentType==='CURRENCY'&&meta.currency===code&&meta.shortName===`USD/${code}`
 if(meta.symbol!==`USD${code}=X`&&!alias)return
 const {start,end}=session
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start*1000>lastTime||end-start>86400)return
 const close=end*1000
 if(close<=lastTime||close+60000>Date.now()||close%60000!==0||lastTime%quarterHour!==0)return
 const ts=row.timestamp,prices=row.indicators.quote[0].close
 const index=ts.lastIndexOf(lastTime/1000)
 if(index<0||index===ts.length-1)return
 let next=lastTime+quarterHour
 for(let i=index+1;i<ts.length;i++,next+=quarterHour){
  if(next>=close||ts[i]!==next/1000||prices[i]!==null)return
 }
 if(next>=close)return close
}
function preferIntraday(current:Core.Rate,time:number,rate:number,hours:number,closedAt?:number):boolean|'confirmed'{
 const cached=Date.parse(current.date)
 if(time>=cached)return false
 if(hours!==24||!sameYahooClose(current,rate))return true
 // 同一根已结束的柱，或完整空柱覆盖至缓存末点所在的收盘分钟。
 if(time%quarterHour===0&&cached<time+quarterHour&&Date.now()>=time+quarterHour)return 'confirmed'
 if(closedAt!==undefined&&cached>=closedAt&&cached<closedAt+60000)return 'confirmed'
 return true
}
type YahooLeg={points:Core.Point[];closedAt?:number}
async function yahoo(code:string,range:string,interval:string,fastDay:boolean,isOlder:(p:Core.Point,closedAt?:number)=>boolean):Promise<YahooLeg|null>{
  if(code==='USD')return null
  let older=false
  const load=async(host:string,window:string)=>{
   const url=`https://${host}.finance.yahoo.com/v8/finance/chart/USD${code}=X?interval=${interval}&range=${window}`
   const body=await json(url,{'User-Agent':'Mozilla/5.0'})
   const points=Core.parseYahoo(body,code,interval),last=points[points.length-1]
   const closedAt=interval==='15m'?coveredClose(body,code,last.t):undefined
   if(isOlder(last,closedAt)){older=true;throw Error('日内行情早于已有缓存')}
   return {points,closedAt}
  }
  if(!fastDay)return load('query1',range).catch(()=>load('query2',range))
  // 组件默认只有 8 秒。主站慢时提前启动备用站，失败或旧数据则立即尝试。
  // 备用站取相同的 15 分钟粒度，统一由 crossIntraday 截取末 24 小时。
  const primary=load('query1',range).catch(()=>null)
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
   const early=await Promise.race([primary,new Promise<null>(r=>{timer=setTimeout(()=>r(null),2500)})])
   if(early)return early
  }finally{if(timer!==undefined)clearTimeout(timer)}
  const backup=load('query2','5d').catch(()=>null)
  // 先失败的一方不能终止另一方。只有胜出的数据进入后面的校验和写缓存流程。
  const leg=await Promise.race([primary,backup]) ?? await backup ?? await primary
  if(!leg)throw Error(older?'日内行情早于已有缓存':'未取得有效的 24 小时行情')
  return leg
}
// 旧交叉序列缺少两边各自的时间戳，不能验证时差；单边美元序列仍可复用。
function intradayKey(base:string,quote:string,hours:number){
 const prefix=base==='USD'||quote==='USD'?'intraday':'intraday.v2'
 return `${prefix}.${base}.${quote}.${hours}`
}
type IntradayParams={base:string;quote:string;hours:number}
const pendingIntraday=new Map<string,ReturnType<typeof fetchIntraday>>()
export async function intraday(params:IntradayParams,widget=false){
 const {base,quote,hours}=params
 if(!Core.CURRENCY_MAP.has(base)||!Core.CURRENCY_MAP.has(quote)||base===quote||(hours!==24&&hours!==168))throw new Error('日内周期无效')
 const key=intradayKey(base,quote,hours),pending=pendingIntraday.get(key)
 if(pending)return pending
 // 同一币对合并请求时，无论详情还是桌面先发起，24 时都使用短时限主备策略。
 const request=fetchIntraday(key,params,hours===24)
 pendingIntraday.set(key,request)
 try{
  const data=await request
  if(!widget&&hours===24)shareDay(base,quote,undefined,data.offline?undefined:data.value)
  return data
 }finally{pendingIntraday.delete(key)}
}
async function fetchIntraday(key:string,{base,quote,hours}:IntradayParams,fastDay:boolean){
 const range=hours===24?'2d':'7d',interval=hours===24?'15m':'30m'
 let closedAt:number|undefined
 const series=seriesRequest(key,store)
 const result=await Core.cached(series.target,key,async()=>{
  // 只以请求开始前的有效缓存作比较。双腿交叉允许一侧落后一个采样间隔。
  let last:Core.Rate|undefined
  if(fastDay){
   try{
    const cached=Core.validateIntraday(store.get(key),base,quote,hours)
    last=cached[cached.length-1]
   }catch{/* 无可用缓存时不限制首个响应 */}
  }
  const isOlder=(p:Core.Point,close?:number)=>{
   if(!last)return false
   if(base!=='USD'&&quote!=='USD')return p.t<Date.parse(last.date)-quarterHour
   return preferIntraday(last,p.t,base==='USD'?p.v:1/p.v,hours,close)===true
  }
  const leg=(code:string)=>yahoo(code,range,interval,fastDay,isOlder)
  const [a,b]=await Promise.all([leg(base),leg(quote)])
  // 只使用胜出的单一美元直盘响应，不把一侧的收盘信息套到双腿交叉行情。
  if(!a||!b)closedAt=(a??b)?.closedAt
  return Core.crossIntraday(base,quote,a?.points??null,b?.points??null,hours)
 },x=>Core.validateIntraday(x,base,quote,hours),(current,incoming)=>{
  const end=incoming[incoming.length-1]
  const before=current[current.length-1]
  if(before.date===end.date&&series.superseded())return 'confirmed'
  return preferIntraday(before,Date.parse(end.date),end.rate,hours,closedAt)
 })
 if(store.get(key)!=null)recordHistoryKey(key)
 return result
}

const widgetKey='widget.config.v1'
export function readWidget(){return Core.widgetConfig(Storage.get(widgetKey))}
export function saveWidget(input:unknown){
 const config=Core.widgetConfig(input)
 if(!input || Object.entries(config).some(([k,v])=>(input as Record<string,unknown>)[k]!==v))throw Error('小组件设置无效')
 if(!Storage.set(widgetKey,config))throw Error('小组件设置保存失败')
 return config
}
export type WidgetData={snapshot:Core.Snapshot; config:Core.WidgetConfig; source:string; date:string; rate:number; offline:boolean; records:Core.Rate[]; staleTrend:boolean;retryMinutes?:number}
function widgetQuote(config:Core.WidgetConfig,source:string,snapshot:Core.Snapshot,offline:boolean):WidgetData {
 const rate=Core.convert(1,config.base,config.quote,snapshot)
 return {snapshot,config,source,date:snapshot.date,rate,offline,records:[],staleTrend:false}
}
// 在扩展时间预算内尽量显示已取得的报价；超时只读取同源、同货币对及同周期缓存。
export function cachedWidget(config:Core.WidgetConfig,source:string,trend:boolean):WidgetData|null {
 const src=Core.SOURCE_MAP.get(source)
 if(!src)return null
 let data:WidgetData
 try{data=widgetQuote(config,source,Core.validateSnapshot(store.get(src.cache)),true)}catch{return null}
 if(trend){
  const {base,quote,days}=config
  try{
   if(days===1||days===7)data.records=Core.validateIntraday(store.get(intradayKey(base,quote,days*24)),base,quote,days*24)
   else {
    const {key,validate,windowStore}=historyWindow(base,quote,days,data.date)
    data.records=validate(windowStore.get(key))
   }
   data.staleTrend=true
  }catch{/* 无可用走势，不构造模拟点 */}
 }
 return data
}
// App 和桌面是独立运行环境。只交接 App 刚核验过的 24 时走势，
// 仍从正式缓存读取并逐点比对；桌面读取不延长有效期，失败不会签发确认。
const dayReceiptKey='widget.day.confirmed.v1'
const dayStatusKey='widget.day.status.v1'
// 桌面成功只供本次并发的其他尺寸核对，不跳过下次独立桌面刷新。
const desktopReceiptKey='widget.day.desktop.v1'
function desktopRevision(){
 try{return Storage.get<{revision:number}>(desktopReceiptKey)?.revision??0}catch{return 0}
}
const daySignature=(rows:Core.Rate[])=>JSON.stringify(rows.map(r=>[r.date,r.rate]))
function shareDay(base:string,quote:string,source:string|undefined,rows?:Core.Rate[],receipt=dayReceiptKey){
 try{
  const key=intradayKey(base,quote,24)
  if(rows&&rows.length>=2){
   const revision=receipt===desktopReceiptKey?desktopRevision()+1:0
   Storage.set(receipt,{key,source:source??readSettings().source,at:Date.now(),signature:daySignature(rows),revision})
  }
  else if(Storage.get<{key:string}>(receipt)?.key===key)Storage.remove(receipt)
 }catch{/* 交接不可用不影响 App 正常取数 */}
}
function recentDay(config:Core.WidgetConfig,source:string,receipt=dayReceiptKey){
 try{
  const {base,quote}=config,key=intradayKey(base,quote,24)
  const mark=Storage.get<{key:string;source:string;at:number;signature:string}>(receipt)
  if(mark?.key!==key||mark.source!==source||!Number.isSafeInteger(mark.at))return
  const age=Date.now()-mark.at
  if(age<0||age>=20000)return
  const value=Core.validateIntraday(store.get(key),base,quote,24)
  if(mark.signature===daySignature(value))return {value,offline:false,warning:''}
 }catch{/* 缺失或不一致时正常联网 */}
}

// 仅保存最后一次 24 时桌面结果的分类和时间，不保存请求内容或错误原文。
const dayIssues=['汇率源异常','走势请求失败','走势数据不足','走势报价较旧','走势超时','汇率超时'] as const
type DayIssue=typeof dayIssues[number]
type DayStatus={key:string;at:number;issue:DayIssue;retryStart:number}
function dayStatus(config:Core.WidgetConfig,source:string){
 const key=`${source}.${config.base}.${config.quote}`
 try{
  const status=Storage.get<DayStatus>(dayStatusKey)
  if(config.days===1&&status?.key===key&&dayIssues.includes(status.issue)&&Number.isSafeInteger(status.at)&&Number.isSafeInteger(status.retryStart)){
   const age=Date.now()-status.at
   if(age>=0&&age<86400000)return status
  }
 }catch{/* 状态读取失败不影响展示 */}
}
export function lastDayIssue(config:Core.WidgetConfig,source:string){return dayStatus(config,source)?.issue}
function recordDesktop(config:Core.WidgetConfig,source:string,issue?:DayIssue,allowRetry=true):number|undefined{
 const key=`${source}.${config.base}.${config.quote}`
 try{
  const previous=dayStatus(config,source)
  if(!issue){if(previous)Storage.remove(dayStatusKey);return}
  // 每个正常刷新周期最多提前重试一次。只调整本组件时间线，不触发 reloadAll。
  const at=Date.now()
  const retry=!previous||at-previous.retryStart>=config.minutes*60000
  const retryStart=retry?at:previous.retryStart
  // 重复重绘及同一批次的其他尺寸共用首个重试时刻，不因新一次绘制顺延。
  const remaining=retryStart+300000-at
  if(Storage.set(dayStatusKey,{key,at,issue,retryStart})&&allowRetry&&remaining>0&&remaining<=300000){
   return remaining/60000
  }
 }catch{/* 无法记录重试间隔时遵守原刷新周期 */}
}
function desktopResult(data:WidgetData,issue?:DayIssue,allowRetry=true):WidgetData{
 const retryMinutes=recordDesktop(data.config,data.source,issue,allowRetry)
 return retryMinutes?{...data,retryMinutes}:data
}

export async function widgetData(config:Core.WidgetConfig,source:string,trend:boolean,force=false,budget=8000):Promise<WidgetData>{
 const day=trend&&config.days===1
 let quoteOnly:WidgetData|undefined, timer:ReturnType<typeof setTimeout>|undefined
 const revision=day&&!force?desktopRevision():0
 const stampKey=Core.SOURCE_MAP.get(source)?.cache+'.fetchedAt'
 const started=Date.now(),initialStamp=day&&!force?Storage.get<number>(stampKey):null
 const shared=day&&!force?recentDay(config,source):undefined
 let trendIssue:DayIssue|undefined,allowRetry=true
 const finish=(data:WidgetData,timeout?:DayIssue)=>{
  if(!day)return data
  // 旧桌面请求的迟到失败不能盖掉本轮 App 或另一尺寸刚确认的走势。
  // 只复用逐点相符的走势，不用它替报价源的联网状态背书。
  if(!force&&!data.offline&&(data.staleTrend||data.records.length<2)){
   const newer=recentDay(config,source)??(desktopRevision()!==revision?recentDay(config,source,desktopReceiptKey):undefined)
   if(newer)return desktopResult({...data,records:newer.value,staleTrend:false})
  }
  const issue=timeout??(data.offline?'汇率源异常':trendIssue??(data.staleTrend?'走势请求失败':data.records.length<2?'走势数据不足':undefined))
  if(!force){
   if(!issue&&!shared)shareDay(config.base,config.quote,source,data.records,desktopReceiptKey)
   return desktopResult(data,issue,allowRetry&&!(source==='er'&&data.offline))
  }
  shareDay(config.base,config.quote,source,issue?undefined:data.records)
  return data
 }
 const read=async()=>{
  const {base,quote,days}=config
  // 日内走势不依赖报价日期，和报价并发读取，共用原有刷新预算。
  // 立即接住走势错误，避免在等待报价或报价失败时产生未处理的拒绝。
  const quoteRequest=latest(source,force)
  const intradayRequest=trend&&(days===1||days===7)
   ?(shared??intraday({base,quote,hours:days*24},true).catch(()=>null)):null
  const result=await quoteRequest
  if(result.offline&&/HTTP 4(?!08)\d\d|请求限频/.test(result.warning))allowRetry=false
  const data=widgetQuote(config,source,result.value,result.offline)
  quoteOnly=data
  if(!trend)return data
  try{
   const series=intradayRequest?await intradayRequest:await history({base,quote,days,end:data.date})
   if(!series){trendIssue='走势请求失败';return data}
   if(series.offline)trendIssue=/早于已有缓存|收到较旧报价/.test(series.warning)?'走势报价较旧':'走势请求失败'
   return {...data,records:series.value,staleTrend:series.offline}
  }catch{trendIssue='走势请求失败';return data}
 }
 try{
  const data=await Promise.race([read(),new Promise<null>(r=>{timer=setTimeout(()=>r(null),budget)})])
  if(data)return finish(data)
  const cache=cachedWidget(config,source,trend)
  if(quoteOnly)return finish(cache?.date===quoteOnly.date?{...quoteOnly,records:cache.records,staleTrend:cache.staleTrend}:quoteOnly,'走势超时')
  if(cache){
   // 报价请求一直悬挂时也检查本轮其他组件的成功写入，不能只在网络抛错时核对。
   if(day&&!force){
    const stamp=Storage.get<number>(stampKey)
    if(typeof stamp==='number'&&stamp!==initialStamp&&stamp>=started&&stamp<=Date.now()&&Date.now()-stamp<20000){
     return finish({...cache,offline:false})
    }
   }
   return finish(cache,'汇率超时')
  }
  throw Error('汇率请求超时，暂无可用缓存')
 }catch(error){
  // 无快照时仍要登记临时网络故障并交给渲染层安排一次重试。配置错误不重试。
  if(day&&!force&&error instanceof Error&&/暂无可用缓存|没有可用缓存/.test(error.message)){
   const limited=source==='er'||/请求限频|HTTP 4(?!08)\d\d/.test(error.message)
   const retryMinutes=recordDesktop(config,source,error.message.includes('超时')?'汇率超时':'汇率源异常',!limited)
   if(retryMinutes)throw Object.assign(error,{retryMinutes})
  }
  throw error
 }finally{if(timer!==undefined)clearTimeout(timer)}
}
