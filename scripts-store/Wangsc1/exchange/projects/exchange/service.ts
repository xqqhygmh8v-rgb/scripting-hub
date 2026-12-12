import { fetch } from 'scripting'
import * as Core from './core'
const API='https://api.frankfurter.dev/v2'
const TEXT_SOURCES=new Set(['safe','fed','cbr'])
const store:Core.CacheStore={get:key=>Storage.get(key),set:(key,value)=>Storage.set(key,value)}
function recordHistoryKey(key:string){
 const raw=Storage.get<unknown>('history.keys'),keys=Array.isArray(raw)?raw.filter((x):x is string=>typeof x==='string'):[]
 const next=[...keys.filter(x=>x!==key),key]
 while(next.length>60){const old=next.shift();if(old)Storage.remove(old)}
 Storage.set('history.keys',next)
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
export async function latest(key=readSettings().source,force=false){
 const source=Core.SOURCE_MAP.get(key);if(!source)throw new Error('未知汇率源')
 const now=Date.now(),stampKey=source.cache+'.fetchedAt',stamp=Storage.get<number>(stampKey)
 // 开放端点每小时最多请求一次；其他日更源也避免前后台反复取数。
 const ttl=key==='er'?3600000:20000
 if((!force||key==='er')&&typeof stamp==='number'&&now-stamp>=0&&now-stamp<ttl){try{const value=Core.validateSnapshot(store.get(source.cache));if(key==='inforeuro'){const period=Core.inforEuroRequest();if(value.date!==`${period.year}-${String(period.month).padStart(2,'0')}-01`)throw new Error('会计月份已变化')}return {value,offline:false,warning:'',fetchedAt:stamp,source:key}}catch{}}
 const attemptKey=source.cache+'.attemptAt',attempt=Storage.get<number>(attemptKey)
 if(key==='er'&&typeof attempt==='number'&&now-attempt>=0&&now-attempt<3600000){try{return {value:Core.validateSnapshot(store.get(source.cache)),offline:true,warning:'开放端点请求限频，使用本源缓存',fetchedAt:typeof stamp==='number'?stamp:null,source:key}}catch{throw new Error('开放端点请求限频，且没有可用缓存，请稍后重试')}}
 if(key==='er')Storage.set(attemptKey,now)
 const result=await Core.cached(store,source.cache,async()=>{try{return Core.parseSource(key,await sourceData(key,source.url))}catch(e){throw new Error(source.name+'：'+(e instanceof Error?e.message:'取数失败'))}},Core.validateSnapshot)
 const fetchedAt=result.offline?(typeof stamp==='number'?stamp:null):Date.now()
 if(!result.offline&&fetchedAt&&!result.warning&&!Storage.set(stampKey,fetchedAt))result.warning='成功取得时间保存失败'
 return {...result,fetchedAt,source:key}
}
export async function history(params:{base:string;quote:string;days:number;end:string}){
  const {base,quote,days,end}=params
  if(!Core.CURRENCY_MAP.has(base)||!Core.CURRENCY_MAP.has(quote)||base===quote)throw new Error('请选择两个不同币种')
  const {from,to}=Core.historyRange(end,days)
  const key=`history.ecb.${base}.${quote}.${days}`
  const validate=(x:unknown)=>Core.parseHistory(x,base,quote,from,to)
  // 每个货币对/周期仅保留一份，最多60份；不会自动删除用户配置或最新缓存。
  const result=await Core.cached(store,key,()=>json(`${API}/rates?providers=ECB&base=${base}&quotes=${quote}&from=${from}&to=${to}`),validate)
  recordHistoryKey(key)
  return result
}
async function yahoo(code:string,range:string,interval:string):Promise<Core.Point[]|null>{
  if(code==='USD')return null
  const path=`/v8/finance/chart/USD${code}=X?interval=${interval}&range=${range}`,h={'User-Agent':'Mozilla/5.0'}
  try{return Core.parseYahoo(await json('https://query1.finance.yahoo.com'+path,h))}catch{return Core.parseYahoo(await json('https://query2.finance.yahoo.com'+path,h))}
}
export async function intraday(params:{base:string;quote:string;hours:number}){
  const {base,quote,hours}=params
  if(!Core.CURRENCY_MAP.has(base)||!Core.CURRENCY_MAP.has(quote)||base===quote||(hours!==24&&hours!==168))throw new Error('日内周期无效')
  const key=`intraday.${base}.${quote}.${hours}`,range=hours===24?'2d':'7d',interval=hours===24?'15m':'30m'
  const result=await Core.cached(store,key,async()=>{const [a,b]=await Promise.all([yahoo(base,range,interval),yahoo(quote,range,interval)]);return Core.crossIntraday(base,quote,a,b,hours)},x=>Core.validateIntraday(x,base,quote))
  recordHistoryKey(key)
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
export type WidgetData={snapshot:Core.Snapshot; config:Core.WidgetConfig; source:string; date:string; rate:number; offline:boolean; records:Core.Rate[]; staleTrend:boolean}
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
   if(days===1||days===7)data.records=Core.validateIntraday(store.get(`intraday.${base}.${quote}.${days*24}`),base,quote)
   else {
    const {from,to}=Core.historyRange(data.date,days)
    data.records=Core.parseHistory(store.get(`history.ecb.${base}.${quote}.${days}`),base,quote,from,to)
   }
   data.staleTrend=true
  }catch{/* 无可用走势，不构造模拟点 */}
 }
 return data
}
export async function widgetData(config:Core.WidgetConfig,source:string,trend:boolean,force=false,budget=8000):Promise<WidgetData>{
 let quoteOnly:WidgetData|undefined, timer:ReturnType<typeof setTimeout>|undefined
 const read=async()=>{
  const {base,quote,days}=config
  const result=await latest(source,force)
  const data=widgetQuote(config,source,result.value,result.offline)
  quoteOnly=data
  if(!trend)return data
  try{
   const series=days===1||days===7?await intraday({base,quote,hours:days*24}):await history({base,quote,days,end:data.date})
   return {...data,records:series.value,staleTrend:series.offline}
  }catch{return data}
 }
 try{
  const data=await Promise.race([read(),new Promise<null>(r=>{timer=setTimeout(()=>r(null),budget)})])
  if(data)return data
  const cache=cachedWidget(config,source,trend)
  if(quoteOnly)return cache?.date===quoteOnly.date?{...quoteOnly,records:cache.records,staleTrend:cache.staleTrend}:quoteOnly
  if(cache)return cache
  throw Error('汇率请求超时，暂无可用缓存')
 }finally{if(timer!==undefined)clearTimeout(timer)}
}
