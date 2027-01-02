export type Warning={id:string,rank:number,label:string,hue:string,headline:string,detail:string,source:string,start:number,end:number,issued:number}
const hues:Record<string,[string,number]>={red:["红色",4],orange:["橙色",3],yellow:["黄色",2],blue:["蓝色",1]}
function date(x:any,fallback:number){const t=Date.parse(x);return Number.isFinite(t)?t:fallback}
export function warnings(input:any[],time:number){
 const drop=new Set<string>()
 for(const a of input){
  if(["cancel","update"].includes(a?.messageType?.code)){
   for(const id of a.messageType.supersedes||[])drop.add(String(id))
  }
 }
 const result:Warning[]=[]
 for(const a of input){
  if(!a||drop.has(String(a.id))||!["alert","update"].includes(a.messageType?.code)||/解除|取消/.test(a.headline||""))continue
  const issued=date(a.issuedTime,time),start=date(a.effectiveTime,issued)
  const parsedExpire=Date.parse(a.expireTime)
  const end=Number.isFinite(parsedExpire)?Math.min(parsedExpire,time+6*3600000):time+3*3600000
  if(end<=time||end<=start)continue
  const hue=String(a.color?.code||"").toLowerCase()
  const [color,rank]=hues[hue]||["",({extreme:4,severe:3,moderate:2,minor:1} as Record<string,number>)[a.severity]||0]
  const event=String(a.eventType?.name||"气象").replace(/预警(信号)?$/,"")
  const label=event+color+"预警"
  result.push({id:String(a.id||label),label,rank,hue,start,end,issued,source:a.senderName||"",headline:a.headline||label,detail:[a.description,a.instruction].filter(Boolean).join("\n")})
 }
 return result.sort((a,b)=>b.rank-a.rank||b.issued-a.issued)
}
export function active(w:Warning[],t:number){return w.filter(x=>x.start<=t&&t<x.end)}
