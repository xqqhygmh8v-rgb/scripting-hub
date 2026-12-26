// 请求统计、同截止时间分来源查询和超时回退
import { read } from './client'
import { beforeReset, counter520, epoch525, fault520, full525, get, hidden521, memo, recent } from './storage'

export const all525=['normal','script','doh']
export const filter525=(kind:string)=>kind==='legacy'?{}:{source:kind==='regular'?all525.slice(0,2):all525}

export function label525(stats:any){
 return stats?.kind525==='legacy'?'兼容常规 · 来源参数不可用':stats?.kind525==='regular'?'常规 · 不含 DoH':stats?.kind525==='all'?'全部 · 含 DoH':'等待采集'
}

// If a long-lived tunnel times out, partition by disjoint sources at the
// exact same cutoff. Never add cached bytes or accept an incomplete pair.
async function splitStats553(until:string,end:number,epoch:string,maintenance:boolean){
 const readPart=(source:string[])=>read('loon_request_stats',{source,until},undefined,end,maintenance?'maintenance-split':'widget-split')
 const [a,b]=await Promise.all([readPart(all525.slice(0,2)),readPart(['doh'])])
 const id=counter520(a?.neId)
 const fail=()=>{throw Error('读取超时')}
 if(Date.now()>=end||epoch!==epoch525()||id==null||counter520(b?.neId)!==id||!a.nodes||!b.nodes||b.script>0)return fail()
 const add=(x:any,y:any)=>{
   if(!Number.isSafeInteger(x)||x<0||!Number.isSafeInteger(y)||y<0||!Number.isSafeInteger(x+y))return fail()
   return x+y
 }
 const active=(p:any)=>p.statuses?.active??p.activeCount??(p.statuses?0:undefined)
 const count=add(a.count,b.count),downloadBytes=add(a.downloadBytes,b.downloadBytes),uploadBytes=add(a.uploadBytes,b.uploadBytes)
 const n=add(active(a),active(b))
 if(n>count||count>0&&a.count===b.count&&a.downloadBytes===b.downloadBytes&&a.uploadBytes===b.uploadBytes)return fail()
 const nodes:Record<string,number>=Object.create(null)
 for(const part of [a,b]){
   if(active(part)>part.count||typeof part.nodes!=='object'||Array.isArray(part.nodes))return fail()
   let total=0
   for(const k of Object.keys(part.nodes)){
     nodes[k]=add(nodes[k]??0,part.nodes[k])
     total+=part.nodes[k]
   }
   if(total>part.count)return fail()
 }
 return {neId:id,count,downloadBytes,uploadBytes,nodes,statuses:{active:n},epoch525:epoch,kind525:'all',split553:true}
}

// A budget miss is a scheduling hint only. Never publish a late response
// as a sample, or supersede a newer successful read by another family.
export function slow560(started:number,epoch:string){
 if(!full525()||epoch!==epoch525()||beforeReset(started)||hidden521(started)||
    get('part520.stats')?.at>=started||get('manual451.slow553')?.at>=started)return
 memo('manual451.slow553',{at:started,epoch})
}

export async function stats525(started:number,end:number,maintenance=false){
 const epoch=epoch525(),kind=full525()?'all':'regular'
 const cutoff={until:new Date(started).toISOString()}
 const request=async(k:string,dated=true)=>{
   const r=await read('loon_request_stats',{...(dated?cutoff:{}),...filter525(k)},undefined,end)
   if(epoch!==epoch525())throw Error('统计来源已切换')
   if(r?.error==='request_query_timeout')throw Error('读取超时')
   return r&&{...r,kind525:k,epoch525:epoch,undated525:!dated}
 }
 const split=()=>splitStats553(cutoff.until,end,epoch,maintenance)
 // A timeout observed by a button or sibling can cover the next short read.
 // Only use a recent local hint, never cached counters. Two partitions share
 // the original cutoff and deadline. Keep the normal single request otherwise.
 // The foreground environment check keeps its full retry for older servers.
 const adaptive=maintenance||end-started<=3000
 const hint=adaptive?get('manual451.slow553'):null
 // The next 5 min retry is measured from submission, not from the start of
 // the failed read. Allow an unresolved timeout to survive the scheduled wake.
 // A newer valid counter ends the extension. Never read bytes from the hint.
 const retry559=!!(!maintenance&&kind==='all'&&hint?.epoch===epoch&&
   recent(hint.at,1200000)&&!recent(hint.at,300000)&&!(get('part520.stats')?.at>hint.at))
 if(adaptive&&kind==='all'&&end-Date.now()>=(maintenance?2000:1800)&&hint?.epoch===epoch&&
    (recent(hint.at,maintenance?1200000:300000)||retry559)&&!beforeReset(hint.at)&&!hidden521(hint.at)){
   try{return await split()}catch(e){
     if(epoch!==epoch525()||end-Date.now()<900||!['读取超时','读取异常','参数不兼容'].includes(fault520(e)))throw e
     return request(kind)
   }
 }
 try{return await request(kind)}catch(e){
   const problem=fault520(e)
   if(adaptive&&kind==='all'&&problem==='读取超时'&&epoch===epoch525()){
     slow560(started,epoch)
     // Short widget deadlines normally leave no room after the first read.
     // A fast error may leave enough time. Otherwise the next wake recovers.
     if(end-Date.now()>=(maintenance?850:1800))return split()
     throw e
   }
   if(end-Date.now()<350)throw e
   if(problem==='参数不兼容'){
     try{return await request('legacy')}catch(err){
       if(fault520(err)!=='参数不兼容'||end-Date.now()<350)throw err
       return request('legacy',false)
     }
   }
   if(!['读取超时','读取异常'].includes(problem)||end-Date.now()<650||epoch!==epoch525())throw e
   return request(kind)
 }
}
