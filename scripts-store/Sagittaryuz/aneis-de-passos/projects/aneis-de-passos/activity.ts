// Display order is independent of the data slots used by Health readers.
export const metrics = [
  {slot:2,type:"sleepAnalysis",name:"Sono",goal:480,color:"#F7114E",track:"#451329",symbol:"moon.fill"},
  {slot:1,type:"stepCount",name:"Passos",goal:10000,color:"#A4FC00",track:"#263B13",symbol:"figure.walk"},
  {slot:0,type:"activeEnergyBurned",name:"Calorias",goal:800,color:"#38E7E4",track:"#15393C",symbol:"flame.fill"},
] as const
type Metric = typeof metrics[number]
export const num = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:0})
export type Values = [number|null,number|null,number|null]
export type Day = {date:Date,values:Values}
export type Report = {now:Date,week:Day[],today:Day,steps:number|null}
const empty=():Values=>[null,null,null]
export const normalize=(n:unknown):number|null=>typeof n==="number"&&Number.isFinite(n)&&n>=0?n:null
export function localStart(d:Date){return new Date(d.getFullYear(),d.getMonth(),d.getDate())}
function dayPlus(d:Date,n:number){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
export function weekDates(now:Date){
  const sunday=dayPlus(localStart(now),-now.getDay())
  return Array.from({length:7},(_,i)=>dayPlus(sunday,i))
}
export function nextRefresh(now:Date,missing:boolean){return new Date(Math.min(+dayPlus(now,1),+now+(missing?15:20)*60000))}
export function progress(value:number|null,goal:number){return value===null||goal<=0?0:Math.min(1,Math.max(0,value/goal))}
const key=(d:Date)=>[d.getFullYear(),d.getMonth(),d.getDate()].join("/")
type RingQuantity = "activeEnergyBurned"|"stepCount"
type SleepSample = {startDate:Date,endDate:Date,state:"asleep"|"awake"}
type Span = {start:number,end:number}
const minute=60000
export function duration(minutes:number){
  const n=Math.round(minutes),h=Math.floor(n/60),m=n%60
  return h+"h"+(m?String(m).padStart(2,"0"):"")
}
export function metricValue(m:Metric,n:number){
  return m.type==="sleepAnalysis"?duration(n):num.format(n)+(m.type==="activeEnergyBurned"?" kcal":"")
}
export function pillValue(m:Metric,n:number|null){
  if(m.type==="sleepAnalysis")return (n===null?"\u2013":duration(n))+" / "+duration(m.goal)
  if(m.type==="activeEnergyBurned")return (n===null?"\u2013":num.format(n))+" / "+m.goal+" kcal"
  return (n===null?"\u2013":num.format(n))+"/"+num.format(m.goal)
}
function union(spans:Span[]){
  const merged:Span[]=[]
  for(const span of spans.sort((a,b)=>a.start-b.start||a.end-b.end)){
    const last=merged[merged.length-1]
    if(last&&span.start<=last.end)last.end=Math.max(last.end,span.end)
    else merged.push({...span})
  }
  return merged
}
export function sleepByWakeDay(samples:SleepSample[],now:Date){
  const asleep:Span[]=[],awake:Span[]=[]
  for(const s of samples){
    const start=+s.startDate,end=+s.endDate
    if(!(s.startDate instanceof Date&&s.endDate instanceof Date)||
       !Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>+now)continue
    ;(s.state==="asleep"?asleep:awake).push({start,end})
  }
  const wake=union(awake), segments:Span[]=[]
  // Join overlapping sleep stages/sources, then exclude recorded awake time.
  for(const span of union(asleep)){
    let cursor=span.start
    for(const hole of wake){
      if(hole.end<=cursor)continue
      if(hole.start>=span.end)break
      if(hole.start>cursor)segments.push({start:cursor,end:hole.start})
      cursor=Math.max(cursor,hole.end)
      if(cursor>=span.end)break
    }
    if(cursor<span.end)segments.push({start:cursor,end:span.end})
  }
  const byDay=new Map<string,number>()
  let end=0,total=0
  const save=()=>{
    if(!total)return
    const day=key(new Date(end))
    byDay.set(day,Math.max(byDay.get(day)??0,total/minute))
  }
  for(const span of segments){
    // Brief awakenings keep the night together, without counting the gap.
    if(total&&span.start-end>90*minute){save();total=0}
    total+=span.end-span.start
    end=span.end
  }
  save()
  return byDay
}
type Workout = {startDate:Date,endDate:Date,kcal:number|null}
type Readers = {
  stat:(type:RingQuantity,start:Date,end:Date)=>Promise<unknown>
  history?:(type:RingQuantity,dates:Date[],start:Date,end:Date)=>Promise<Map<string,number>>
  workouts?:(start:Date,end:Date)=>Promise<Workout[]>
  sleep?:(start:Date,end:Date)=>Promise<SleepSample[]>
}
const kcalPerStep=.04 // Fixed, approximate display factor, not a personalized measurement.
async function quantity(read:Readers,type:RingQuantity,start:Date,end:Date){
  return normalize(await read.stat(type,start,end))
}
export async function dayCalories(read:Readers,steps:number|null,workouts:Workout[],day:Date,end:Date){
  if(+day>=+end)return steps===0?0:null
  const entries=workouts.flatMap(w=>{
    const start=+w.startDate,finish=+w.endDate
    if(!Number.isFinite(start)||!Number.isFinite(finish)||start>=finish||start>=+end||finish<=+day)return []
    return [{start:Math.max(start,+day),end:Math.min(finish,+end),duration:finish-start,kcal:normalize(w.kcal)}]
  })
  const spans=union(entries.map(({start,end})=>({start,end})))
  const parts=await Promise.all(spans.map(async span=>{
    const from=new Date(span.start),to=new Date(span.end)
    const records=entries.filter(e=>e.start<span.end&&e.end>span.start)
    const estimated=records.flatMap(e=>e.kcal===null?[]:[e.kcal*(e.end-e.start)/e.duration])
    try{
      // Isolated complete workouts keep their recorded energy. Overlapping
      // workouts use one energy reading over the merged window, not their sum.
      const fullSingle=records.length===1&&records[0].duration===span.end-span.start
      const kcal=(fullSingle?records[0].kcal:null)
        ??await quantity(read,"activeEnergyBurned",from,to).catch(()=>null)
        ??(records.length===1?estimated[0]??null:null)
      if(kcal===null||kcal===0)return null
      const included=steps===null?0:await quantity(read,"stepCount",from,to)??0
      return {kcal,included}
    }catch{return null} // Can't rule out duplicate steps; retain the steps-only estimate.
  }))
  const known=parts.flatMap(p=>p?[p]:[])
  if(steps===null&&!known.length)return null
  const workoutKcal=known.reduce((total,p)=>total+p.kcal,0)
  const workoutSteps=known.reduce((total,p)=>total+p.included,0)
  return Math.max(0,(steps??0)-workoutSteps)*kcalPerStep+workoutKcal
}
export async function assemble(read:Readers,now:Date):Promise<Report>{
  const dates=weekDates(now),start=localStart(now)
  const [steps,workouts,sleep]=await Promise.all([
    +start===+now?Promise.resolve(null):quantity(read,"stepCount",start,now).catch(()=>null),
    Promise.resolve().then(()=>read.workouts?.(dates[0],now)??[]).catch(()=>[]),
    Promise.resolve().then(()=>read.sleep?.(dayPlus(dates[0],-1),now)??[]).catch(()=>[])
  ])
  const sleepMinutes=sleepByWakeDay(sleep,now)
  const week=dates.map(date=>{
    const values=empty()
    if(date<=start)values[2]=sleepMinutes.get(key(date))??null
    return {date,values}
  })
  const previous=week.filter(d=>d.date<start)
  if(read.history&&previous.length){
    try{
      const found=await read.history("stepCount",previous.map(d=>d.date),dates[0],start)
      for(const d of previous)d.values[1]=normalize(found.get(key(d.date)))
    }catch{/* No historical reading; leave the cell empty. */}
  }
  const today=week.find(d=>key(d.date)===key(now))!
  today.values[1]=steps
  await Promise.all(week.filter(d=>d.date<=start).map(async d=>{
    d.values[0]=await dayCalories(read,d.values[1],workouts,d.date,d.date<start?dayPlus(d.date,1):now)
  }))
  return {now,week,today,steps}
}
export function readToday(now=new Date()):Promise<Report>{
  return assemble({
    async stat(type,startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable)return null
      const raw=await Health.queryStatistics(type,{startDate,endDate,statisticsOptions:"cumulativeSum"})
      const unit=type==="stepCount"?HealthUnit.count():HealthUnit.kilocalorie()
      return raw?.sumQuantity(unit)??null
    },
    async history(type,dates,startDate,endDate){
      const found=new Map<string,number>()
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryStatisticsCollection!=="function"||typeof DateComponents!=="function")return found
      const collection=await Health.queryStatisticsCollection(type,{startDate,endDate,anchorDate:startDate,
        intervalComponents:new DateComponents({day:1}),statisticsOptions:"cumulativeSum"})
      const unit=type==="stepCount"?HealthUnit.count():HealthUnit.kilocalorie()
      for(const date of dates){
        // Use civil noon to reliably select the daily interval at DST boundaries.
        const noon=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12)
        const value=normalize(collection?.statisticsFor(noon)?.sumQuantity(unit))
        if(value!==null)found.set(key(date),value)
      }
      return found
    },
    async sleep(startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryCategorySamples!=="function")return []
      const v=typeof HealthCategoryValueSleepAnalysis==="undefined"?null:HealthCategoryValueSleepAnalysis
      const asleep=new Set([v?.asleepUnspecified??1,v?.asleepCore??3,v?.asleepDeep??4,v?.asleepREM??5])
      const awake=v?.awake??2
      const records=await Health.queryCategorySamples("sleepAnalysis",{startDate,endDate})
      return records.flatMap((r):SleepSample[]=>asleep.has(r.value)
        ?[{startDate:r.startDate,endDate:r.endDate,state:"asleep"}]
        :r.value===awake?[{startDate:r.startDate,endDate:r.endDate,state:"awake"}]:[])
    },
    async workouts(startDate,endDate){
      if(typeof Health==="undefined"||!Health.isHealthDataAvailable||typeof Health.queryWorkouts!=="function")return []
      const records=await Health.queryWorkouts({startDate,endDate,requestPermissions:["activeEnergyBurned"]})
      return records.map(r=>{
        let kcal:number|null=null
        try{kcal=normalize(r.allStatistics?.activeEnergyBurned?.sumQuantity(HealthUnit.kilocalorie()))}catch{}
        return {startDate:r.startDate,endDate:r.endDate,kcal}
      })
    }
  },now)
}
