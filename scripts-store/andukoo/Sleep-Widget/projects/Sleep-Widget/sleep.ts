// @ts-nocheck
// Local overnight window, labelled by morning date.
function summarize(rows, now = new Date()){
  const anchor = new Date(now)

  return Array.from({length:Math.max(7,now.getDate())},(_,i)=>{
    const d = new Date(anchor)
    d.setDate(d.getDate()+i-Math.max(7,now.getDate())+1)
    const year=d.getFullYear()
    const label=(d.getMonth()+1)+"/"+d.getDate()
    const end = Math.min(+now,d.setHours(14,0,0,0))
    d.setDate(d.getDate()-1)
    const start = d.setHours(18,0,0,0)
    const spans = rows.map(r=>[Math.max(start,+r.startDate),Math.min(end,+r.endDate),Number(r.value)])
      .filter(([a,b,v])=>b>a && v>=1 && v<=5)
    const cuts = [...new Set(spans.flatMap(s=>s.slice(0,2)))].sort((a,b)=>a-b)
    const sum=[0,0,0,0,0,0], parts=[]
    for(let j=1;j<cuts.length;j++){
      const a=cuts[j-1], b=cuts[j]
      const active=spans.filter(s=>s[0]<b && s[1]>a).map(s=>s[2])
      const v=[2,4,5,3,1].find(k=>active.includes(k))||0
      sum[v]+=b-a
      parts.push([a,b,v])
    }
    const asleep=parts.filter(s=>s[2] && s[2]!==2)
    const total=Math.round((sum[1]+sum[3]+sum[4]+sum[5])/60000)
    return {date:year+"/"+label,label,total,sum:sum.map(t=>Math.round(t/60000)),parts:asleep.length?parts.filter(s=>s[0]>=asleep[0][0]&&s[1]<=asleep[asleep.length-1][1]):[]}
  })
}
async function readWeek(){
  const now=new Date(), startDate=new Date(now)
  startDate.setDate(now.getDate()-33)
  return summarize(await Health.queryCategorySamples("sleepAnalysis",{startDate,endDate:now,limit:10000}),now)
}
const cacheKey="sleep.summary.v1"
const period=12*60*60*1000
const retry=15*60*1000

// Store only daily totals and the latest night's 36 display bins.
function snapshot(days,now){
  const latest=days.filter(d=>d.total).pop()
  return {time:+now,days:days.filter(d=>d.total).map(d=>({
    date:d.date,total:d.total,sum:d.sum,
    bins:d===latest?bins(d.parts):[]
  }))}
}
function cachedDays(now){
  try{
    const saved=JSON.parse(Storage.get(cacheKey)||"null")
    if(!saved || !Number.isFinite(saved.time) || +now-saved.time>7*86400000 || saved.time>+now)return null
    const days=summarize([],now).map(d=>{
      const old=saved.days.find(v=>v.date===d.date)
      if(!old || !Number.isFinite(old.total) || old.total<=0 || !Array.isArray(old.sum) || old.sum.length!==6 || !old.sum.every(Number.isFinite) || !Array.isArray(old.bins))return d
      return {...d,total:old.total,sum:old.sum,parts:old.bins.map((v,i)=>[i,i+1,v])}
    })
    return days.some(d=>d.total)?{days,time:saved.time}:null
  }catch{return null}
}
async function loadSleep(force=false){
  const now=new Date(), previous=cachedDays(now)
  if(!force && previous && +now-previous.time<period){
    return {...previous,failed:false,next:previous.time+period}
  }
  let failed=false
  try{
    const days=await readWeek()
    if(days.some(d=>d.total)){
      const time=Date.now()
      let stored=false
      try{stored=Storage.set(cacheKey,JSON.stringify(snapshot(days,new Date(time))))!==false}catch{}
      return {days,time,failed:false,stored,next:time+period}
    }
  }catch{failed=true}
  return {days:previous?.days||summarize([],now),time:previous?.time||0,
    failed:failed||!!previous,next:Date.now()+retry}
}
function bins(parts){
  return Array.from({length:36},(_,i)=>{
    const t=parts.length?parts[0][0]+(parts[parts.length-1][1]-parts[0][0])*(i+.5)/36:0
    return parts.find(s=>s[0]<=t&&t<s[1])?.[2]||0
  })
}
const colors=["#ECECF5","#AAAED6","#F1B6B0","#7065DD","#393887","#81BCFA"]
function strip(parts,palette=colors){
  let out=""
  const stages=bins(parts)
  for(let i=0;i<36;i++){
    const v=stages[i]
    out+='<rect x="'+(4*i+.4)+'" y="0" width="3.2" height="10" rx="1.6" fill="'+palette[v]+'"/>'
  }
  return out
}
function svg(body,h){return '<svg xmlns="http://www.w3.org/2000/svg" width="432" height="'+h*3+'" viewBox="0 0 144 '+h+'">'+body+'</svg>'}
function fmt(n){return n>=60?Math.floor(n/60)+"h"+String(n%60).padStart(2,"0")+"m":n+"m"}

export {loadSleep,readWeek,summarize,colors,fmt,svg,strip}
