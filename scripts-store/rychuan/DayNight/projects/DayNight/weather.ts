import {warnings,active,type Warning} from "./alert"

const hour=3600000
const minute=60000
const dayMs=24*hour

const placeKey="daynight.place.q47"
const prefix="daynight.q47."
const usageKey=prefix+"usage"
const geoCacheKey="daynight.q47.geo"
const defaultKey="0f342a8fe1bf4663b0082d6bcbc45157"
const defaultHost="m65rk95wd3.re.qweatherapi.com"

export const customKeyKey="daynight.q47.customKey"
export const customHostKey="daynight.q47.customHost"
export const defaultParamKey="daynight.q47.defaultParam"
export const historyKey="daynight.q47.history"

export type SourceName="now"|"hours"|"air"|"alert"
export type Point={code?:number,raw?:number,feels?:number,condition?:string,time:number,temp:number,light:boolean,icon:string}
export type Report={alerts:Warning[],checked:number,aqi:number|null,airUntil:number,hourly?:boolean,fixed?:boolean,yest?:Record<string,number>,city:string,at:number,condition:string,icon:string,now:Point,points:Point[],area:string,previous:boolean}
export type QuotaStats={used:number,limit:number,custom:boolean,times:Record<SourceName,number>}

type Place={latitude:number,longitude:number,timestamp:number}
type GeoEntry={query:string,city:string,latitude:number,longitude:number,at:number}
type HistoryEntry={area:string,slots:Record<string,number>,at:number}
type ResolvedPos={loc:Place,geocode:Place,previous:boolean,fixed?:boolean,fixedCity?:string}
type Result={info?:string,refs?:string[],data:Report|null,error:string,retry:boolean,started:number}
type Cache={alerts?:Warning[],area:string,at:number,items:Point[],refs:string[],aqi:number|null}

function normalizeHost(raw:string){
  return raw.trim().replace(/^https?:\/\//i,"").replace(/\/+$/,"")
}

export function getApiConfig(){
  const customKey=(Storage.get<string>(customKeyKey)||"").trim()
  const cleanHost=normalizeHost(Storage.get<string>(customHostKey)||"")
  if(customKey){
    return {key:customKey,host:cleanHost||"api.qweather.com",limit:120,custom:true}
  }
  return {key:defaultKey,host:cleanHost||defaultHost,limit:27,custom:false}
}

function recent(t:number,limit:number){
  const age=Date.now()-t
  return Number.isFinite(t)&&age>=0&&age<limit
}

function usageList(now=Date.now()){
  return (Storage.get<number[]>(usageKey)||[]).filter(t=>Number.isFinite(t)&&now-t>=0&&now-t<dayMs)
}

function recordUsage(stamp:number){
  const cur=usageList(stamp)
  Storage.set(usageKey,[...cur,stamp])
}

export function getQuotaStats():QuotaStats{
  const cfg=getApiConfig()
  const used=usageList().length
  const latest=(name:SourceName)=>{
    const list=Storage.get<Cache[]>(prefix+name)||[]
    return list.reduce((m,v)=>Math.max(m,Number(v?.at)||0),0)
  }
  return {
    used,
    limit:cfg.limit,
    custom:cfg.custom,
    times:{
      now:latest("now"),
      hours:latest("hours"),
      air:latest("air"),
      alert:latest("alert")
    }
  }
}

export function clearWeatherCache(){
  const names:SourceName[]=["now","hours","air","alert"]
  for(const name of names){
    Storage.set(prefix+name,[])
    Storage.set(prefix+name+".pause",0)
  }
  Storage.set(prefix+"warnings",{list:[],time:0})
  Storage.set(prefix+"city",null)
  Storage.set(prefix+"refs",[])
  Storage.set(geoCacheKey,[])
}

function updateHistory(area:string,nowPoint:Point,futurePoints:Point[]):Record<string,number>{
  const curMs=Date.now()
  const list=Storage.get<HistoryEntry[]>(historyKey)||[]
  const existing=list.find(v=>v?.area===area)
  const slots:Record<string,number>={}
  const curEh=Math.floor(nowPoint.time/hour)
  if(existing?.slots){
    for(const [k,v] of Object.entries(existing.slots)){
      const eh=Number(k)
      if(Number.isInteger(eh)&&eh>=curEh-54&&eh<=curEh+40&&typeof v==="number"&&Number.isFinite(v)){
        slots[k]=v
      }
    }
  }
  slots[String(curEh)]=nowPoint.temp
  for(const p of futurePoints){
    const eh=Math.floor(p.time/hour)
    if(eh>curEh&&eh<=curEh+40)slots[String(eh)]=p.temp
  }
  const entry:HistoryEntry={area,slots,at:curMs}
  const others=list.filter(v=>v&&v.area!==area&&recent(v.at,72*hour))
  Storage.set(historyKey,[entry,...others.slice(0,3)])
  return slots
}

// Estimate the solar elevation at each UTC instant if the provider omits daylight.
function lightAt(t:number,lat:number,lon:number){
  const r=Math.PI/180
  const date=new Date(t)
  const days=(t-Date.UTC(date.getUTCFullYear(),0,1))/86400000
  const g=2*Math.PI*(days-.5)/365.2422
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g))
  const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g)
  const angle=((t%86400000)/240000+lon+eq/4-180)*r
  return Math.sin(lat*r)*Math.sin(dec)+Math.cos(lat*r)*Math.cos(dec)*Math.cos(angle)>Math.sin(-.833*r)
}

function validPlace(p:Place|null|undefined):p is Place{
  return !!p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&
    Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180
}

function areaOf(p:Place){
  return p.latitude.toFixed(2)+","+p.longitude.toFixed(2)
}

// A late response cannot overwrite a newer reading.
async function bounded<T>(ms:number,fn:()=>Promise<T>):Promise<T|null>{
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
    const expiry=new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),ms)})
    return await Promise.race([fn(),expiry])
  }catch{return null}
  finally{if(timer!==undefined)clearTimeout(timer)}
}

async function position(force:boolean,widget:boolean):Promise<ResolvedPos|null>{
  const saved=Storage.get<Place>(placeKey)
  const loc=await bounded(widget?3000:10000,async()=>{
    if(widget&&Location.isAuthorizedForWidgetUpdates===false)return null
    return await Location.requestCurrent({forceRequest:force||!saved||!recent(saved.timestamp,15*minute)})
  })
  if(validPlace(loc)){
    const t=Number(loc.timestamp)
    const stamp=Number.isFinite(t)&&t>0?(t<1e11?t*1000:t):Date.now()
    const now:Place={latitude:+loc.latitude.toFixed(2),longitude:+loc.longitude.toFixed(2),timestamp:stamp}
    if(recent(stamp,dayMs)&&(!validPlace(saved)||!recent(saved.timestamp,dayMs)||stamp>=saved.timestamp)){
      Storage.set(placeKey,now)
      return {loc:now,geocode:loc,previous:!recent(stamp,15*minute)}
    }
  }
  if(validPlace(saved)&&recent(saved.timestamp,dayMs))return {loc:saved,geocode:saved,previous:true}
  return null
}

async function resolveParam(param:string,host:string,key:string,widget:boolean,limit:number):Promise<ResolvedPos|null>{
  const coord=param.match(/^(?:([^|:，,\s]+)\s*[|:]\s*)?(-?\d+(?:\.\d+)?)\s*[,，]\s*(-?\d+(?:\.\d+)?)$/)
  if(coord){
    const lat=Number(coord[2]),lon=Number(coord[3])
    if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)return null
    const now=Date.now()
    const loc:Place={latitude:+lat.toFixed(2),longitude:+lon.toFixed(2),timestamp:now}
    return {loc,geocode:loc,previous:false,fixed:true,fixedCity:coord[1]||undefined}
  }

  const now=Date.now()
  const cachedList=(Storage.get<GeoEntry[]>(geoCacheKey)||[]).filter(v=>recent(v.at,30*dayMs))
  const hit=cachedList.find(v=>v.query===param)
  if(hit){
    const loc:Place={latitude:hit.latitude,longitude:hit.longitude,timestamp:now}
    return {loc,geocode:loc,previous:false,fixed:true,fixedCity:hit.city}
  }

  const saveGeo=(city:string,latitude:number,longitude:number)=>{
    const entry:GeoEntry={query:param,city,latitude,longitude,at:Date.now()}
    const others=cachedList.filter(v=>v.query!==param)
    Storage.set(geoCacheKey,[entry,...others].slice(0,12))
    const loc:Place={latitude,longitude,timestamp:entry.at}
    return {loc,geocode:loc,previous:false,fixed:true,fixedCity:city}
  }

  if(usageList(now).length<limit){
    const parts=param.split(/[\s,，]+/).filter(Boolean)
    const adm=parts.length>=2?parts[0]:""
    const locName=parts.length>=2?parts[1]:param
    const url="https://"+host+"/geo/v2/city/lookup?location="+encodeURIComponent(locName)+
      (adm?"&adm="+encodeURIComponent(adm):"")+"&lang=zh&number=1"
    let code=0
    const found=await bounded<{city:string,lat:number,lon:number}|null>(widget?6000:10000,async()=>{
      const r=await fetch(url,{headers:{"X-QW-Api-Key":key},timeout:widget?6:10})
      code=r.status
      if(code>0)recordUsage(Date.now())
      if(!r.ok)return null
      const b:any=await r.json()
      const item=b?.code==="200"?b.location?.[0]:null
      if(!item)return null
      const lat=Number(item.lat),lon=Number(item.lon)
      if(!Number.isFinite(lat)||Math.abs(lat)>90||!Number.isFinite(lon)||Math.abs(lon)>180)return null
      return {city:String(item.name||locName),lat:+lat.toFixed(2),lon:+lon.toFixed(2)}
    })
    if(found)return saveGeo(found.city,found.lat,found.lon)
  }

  const locApi=Location as any
  if(typeof locApi?.geocodeAddress==="function"){
    const geo=await bounded<any>(widget?4000:8000,async()=>{
      const res=await locApi.geocodeAddress(param)
      return Array.isArray(res)?res[0]:res
    })
    const lat=Number(geo?.latitude),lon=Number(geo?.longitude)
    if(Number.isFinite(lat)&&Math.abs(lat)<=90&&Number.isFinite(lon)&&Math.abs(lon)<=180){
      return saveGeo(param,+lat.toFixed(2),+lon.toFixed(2))
    }
  }
  return null
}

function parse(v:any,loc:Place):Point|null{
  const time=Date.parse(v?.forecastTime||v?.validTime||v?.obsTime)
  const raw=v?.temperature?.value
  const c=Number(v?.condition?.code)
  const condition=v?.condition?.text
  if(!Number.isFinite(time)||!Number.isFinite(raw)||raw<-100||raw>70||!condition||!Number.isInteger(c))return null
  const feelsRaw=v?.feelsLike?.value
  const feels=Number.isFinite(feelsRaw)&&feelsRaw>=-100&&feelsRaw<=80?Math.round(feelsRaw):undefined
  const light=![150,151,152,153,350,351,456,457].includes(c)&&lightAt(time,loc.latitude,loc.longitude)
  let code:number
  if(c===100||c===150)code=0
  else if(c===102||c===152)code=1
  else if(c===101||c===151||c===103||c===153)code=2
  else if(c===104)code=3
  else if(c>=200&&c<300)code=20
  else if(c===503||c===504||c===507||c===508)code=55
  else if(c===502||c===511||c===512||c===513)code=52
  else if(c>=500&&c<600)code=45
  else if(c===302||c===303)code=95
  else if(c===304)code=96
  else if(c===313)code=66
  else if([301,351,307,308,310,311,312,315,316,317,318].includes(c))code=65
  else if(c===306||c===314)code=63
  else if(c>=300&&c<400)code=61
  else if(c===404||c===405||c===406||c===456)code=67
  else if(c===402||c===403||c===409||c===410)code=75
  else if(c===401||c===407||c===408||c===457)code=73
  else if(c>=400&&c<500)code=71
  else code=3
  const icon=
    code===20||code===55?"wind":
    code===0?(light?"sun":"moon"):
    code<3?(light?"part":"night"):
    code===3?"cloud":
    code===45||code===52?"fog":
    code>=95?"storm":
    code===67||code>=71?"snow":
    "rain"
  return feels!==undefined?{time,raw,feels,temp:Math.round(raw),condition,icon,code,light}:{time,raw,temp:Math.round(raw),condition,icon,code,light}
}

export function cueOf(d:Report):{text:string,precip:boolean,urgent?:boolean}{
  const isPrecip=(code?:number)=>(code??0)>=61
  const kind=(code?:number)=>(code??0)>=95?"雷雨":((code??0)>=71||code===67)?"雪":"雨"
  const base=Math.floor(d.at/hour)*hour
  const soon=d.points.filter(p=>p.time>base&&p.time<=base+3*hour)
  const curPrecip=isPrecip(d.now.code)
  for(const p of soon){
    const nextPrecip=isPrecip(p.code)
    if(!curPrecip&&nextPrecip){
      const hh=String(new Date(p.time).getHours()).padStart(2,"0")
      return {text:hh+":00 转"+kind(p.code),precip:true,urgent:true}
    }
    if(curPrecip&&!nextPrecip){
      const hh=String(new Date(p.time).getHours()).padStart(2,"0")
      return {text:hh+":00 "+kind(d.now.code)+"渐止",precip:true,urgent:true}
    }
  }
  const eh=Math.floor(d.at/hour)
  const yestTemp=d.yest?.[String(eh-24)]??d.yest?.[String(eh-23)]??d.yest?.[String(eh-25)]
  if(typeof yestTemp==="number"&&Number.isFinite(yestTemp)){
    const diff=d.now.temp-yestTemp
    if(Math.abs(diff)>=4){
      return {text:(diff<0?"比昨天冷 ":"比昨天暖 ")+Math.abs(diff)+"°",precip:false,urgent:true}
    }
  }
  if(d.now.feels!=null&&Math.abs(d.now.feels-d.now.temp)>=4){
    return {text:"体感 "+d.now.feels+"°",precip:false,urgent:false}
  }
  return {text:"",precip:false,urgent:false}
}

export function atTime(d:Report,t:number):Report|null{
  const slot=Math.floor(t/hour)*hour
  const alerts=active(d.alerts,t)
  const aqi=t<d.airUntil?d.aqi:null
  if(Math.floor(d.at/hour)*hour===slot)return {...d,alerts,aqi}
  const now=d.points.find(p=>p.time===slot)
  return now?.condition?{...d,alerts,now,aqi,condition:now.condition,at:slot,hourly:true,icon:now.icon,points:d.points.filter(p=>p.time>slot)}:null
}

export async function load(force=false,widget=false,rawParam?:string):Promise<Result>{
  const started=Date.now()
  const cfg=getApiConfig()
  const fail=(error:string):Result=>({data:null,error,started,retry:true})
  const param=(rawParam??Storage.get<string>(defaultParamKey)??"").trim()

  const pos=param
    ?await resolveParam(param,cfg.host,cfg.key,widget,cfg.limit)
    :await position(force,widget)
  if(!pos)return fail(param?"无法解析位置参数，请用 城市|纬度,经度":"请打开脚本并允许定位")

  const {loc,previous}=pos,area=areaOf(loc)
  const status:Record<string,string>={}
  const localHour=new Date(started).getHours()
  const nowTtl=force?2500:(localHour>=0&&localHour<6?6*hour:2*hour)

  // Priority order ensures core forecast/current data claim remaining quota first.
  const specs:{name:SourceName,path:string,ttl:number,maxAge:number}[]=[
    {name:"hours",path:"weather/v1/hourly",ttl:12*hour,maxAge:dayMs},
    {name:"now",path:"weather/v1/current",ttl:nowTtl,maxAge:6*hour},
    {name:"alert",path:"weatheralert/v1/current",ttl:force?30*minute:3*hour,maxAge:6*hour},
    {name:"air",path:"airquality/v1/current",ttl:6*hour,maxAge:6*hour}
  ]

  let remaining=Math.max(0,cfg.limit-usageList(started).length)
  const plans=specs.map(spec=>{
    const id=prefix+spec.name
    const saved=Storage.get<Cache[]>(id)?.find(v=>v.area===area)
    const old=saved&&saved.area===area&&recent(saved.at,spec.maxAge)?saved:null
    const ttl=spec.name==="alert"&&old?.alerts?.length?Math.min(spec.ttl,hour):spec.ttl
    if(old&&recent(old.at,ttl)){
      status[spec.name]="缓存"
      return {...spec,id,old,action:"cache" as const}
    }
    const pause=Storage.get<number>(id+".pause")??0
    if(pause>started){
      status[spec.name]="冷却"
      return {...spec,id,old,action:"pause" as const}
    }
    if(remaining<=0){
      status[spec.name]="本机限额"
      return {...spec,id,old,action:"quota" as const}
    }
    remaining--
    return {...spec,id,old,action:"fetch" as const}
  })

  async function runPlan(plan:(typeof plans)[number]):Promise<Cache|null>{
    if(plan.action!=="fetch")return plan.old
    const {name,path,id,old}=plan
    const isAlert=name==="alert"
    Storage.set(id+".pause",started+20000)
    let code=0
    const fresh=await bounded<Cache|null>(widget?8500:12500,async()=>{
      const r=await fetch("https://"+cfg.host+"/"+path+"/"+loc.latitude.toFixed(2)+"/"+loc.longitude.toFixed(2)+"?lang=zh"+(name==="hours"?"&hours=37":""),{headers:{"X-QW-Api-Key":cfg.key},timeout:widget?8:12})
      code=r.status
      if(code>0)recordUsage(started)
      if(!r.ok)return null
      const b:any=await r.json()
      const refs:string[]=(b.metadata?.attributions||[]).filter((v:any)=>typeof v==="string")
      const items:Point[]=[]
      let aqi:number|null=null
      if(isAlert){
        if(!Array.isArray(b.alerts)&&b.metadata?.zeroResult!==true)return null
        return {area,items,at:started,aqi,refs,alerts:warnings(b.alerts||[],started)}
      }
      if(name==="air"){
        const n=b.indexes?.find((v:any)=>v.code==="cn-mee")?.aqi
        if(!Number.isInteger(n)||n<0||n>500)return null
        aqi=n
      }else{
        for(const v of name==="now"?[b]:b.hours||[]){
          const p=parse(v,loc)
          if(p&&(name==="now"?Math.abs(started-p.time)<=2*hour:p.time>=Math.floor(started/hour)*hour))items.push(p)
        }
        if(!items.length)return null
        items.sort((a,b)=>a.time-b.time)
      }
      return {area,items,at:started,aqi,refs}
    })
    status[name]=fresh?"200":code===200?"数据缺失":code?String(code):"连接失败"
    Storage.set(id+".pause",fresh?0:code===0?started+minute:started+([401,403,429].includes(code)?3*hour:10*minute))
    if(fresh){
      const others=(Storage.get<Cache[]>(id)||[]).filter(v=>v.area!==area&&recent(v.at,dayMs))
      Storage.set(id,[fresh,...others.slice(0,3)])
    }
    return fresh||old
  }

  const storedCity=Storage.get<{area:string,city:string,at:number}>(prefix+"city")
  const cityHit=pos.fixedCity||(storedCity&&storedCity.area===area&&recent(storedCity.at,dayMs)?storedCity.city:null)
  const [h,c,z,a,place]=await Promise.all([
    runPlan(plans[0]),
    runPlan(plans[1]),
    runPlan(plans[2]),
    runPlan(plans[3]),
    cityHit?null:bounded(1500,async()=>(await Location.reverseGeocode(pos.geocode))?.[0])
  ])

  const checkNow=Date.now()
  const alerts=active(z?.alerts||[],checkNow)
  Storage.set(prefix+"warnings",{list:alerts,time:z?.at||0})
  const info=(pos.fixed?"固定位置 · ":previous?"上次位置 · ":"")+"预警 "+status.alert+" · 实况 "+status.now+" · 逐小时 "+status.hours+" · 空气 "+status.air
  const refs=Array.from(new Set([...(c?.refs||[]),...(h?.refs||[]),...(a?.refs||[]),...(z?.refs||[])]))
  Storage.set(prefix+"refs",refs)

  const slot=Math.floor(checkNow/hour)*hour
  const cItem=c?.items[0]
  const freshActual=cItem&&checkNow-cItem.time<=90*minute&&cItem.time<=checkNow+30*minute?cItem:null
  const staleActual=cItem&&recent(cItem.time,3*hour)?cItem:null
  const predicted=h?.items.find(p=>p.time===slot)
  const now=freshActual||predicted||staleActual
  if(!now?.condition)return {...fail(info),refs}
  const hourly=!freshActual&&now===predicted
  const isStaleActual=!freshActual&&!predicted&&now===staleActual
  const points=h?.items.filter(p=>p.time>Math.floor(now.time/hour)*hour)||[]
  const district=[place?.subLocality,(place as any)?.subAdministrativeArea,place?.locality].find(v=>typeof v==="string"&&/(区|县|旗)$/.test(v))
  const city=pos.fixedCity||cityHit||district||place?.locality||place?.subLocality||place?.administrativeArea||"当前位置"
  if(!pos.fixedCity&&!cityHit&&city!=="当前位置")Storage.set(prefix+"city",{city,area,at:started})
  const yest=updateHistory(area,now,points)
  const data:Report={alerts,checked:z?.at||0,at:now.time,city,area,previous,fixed:pos.fixed,yest,now,points,condition:now.condition,icon:now.icon,hourly,aqi:a?.aqi??null,airUntil:a?a.at+6*hour:0}
  return {started,data,error:isStaleActual?"显示上次实况":"",info,refs,retry:!h||!a||!z}
}
