// 请求统计、同截止时间分来源查询和超时回退
import { read } from './client'
import { beforeReset, counter520, epoch525, fault520, full525, get, hidden521, hiddenByGate562, maintenanceOn, memo, period523, recent } from './storage'

export const all525=['normal','script','doh']
export const filter525=(kind:string)=>kind==='legacy'?{}:{source:kind==='regular'?all525.slice(0,2):all525}

export function label525(stats:any){
 return stats?.kind525==='legacy'?'兼容常规 · 来源参数不可用':stats?.kind525==='regular'?'常规 · 不含 DoH':stats?.kind525==='all'?'全部 · 含 DoH':'等待采集'
}

// If a long-lived tunnel times out, partition by disjoint sources at the
// exact same cutoff. Never add cached bytes or accept an incomplete pair.
async function splitStats553(until:string,end:number,epoch:string,maintenance:boolean){
 // Do not race a single-scan retry against the other partition. Both
 // share the outer deadline. A denial takes precedence over a transient error.
 const readPart=async(source:string[])=>{
   try{
     const data=await read('loon_request_stats',{source,until},undefined,end,maintenance?'maintenance-split':'widget-split')
     if(data?.error)throw Error(data.error==='request_query_timeout'?'读取超时':'读取异常')
     return {data}
   }catch(e){
     const fault=fault520(e)
     if(!['读取超时','读取异常','参数不兼容'].includes(fault))throw e
     return {fault}
   }
 }
 const pair=await Promise.all([readPart(all525.slice(0,2)),readPart(['doh'])])
 const failure=pair.find(x=>x.fault==='读取超时')||pair.find(x=>x.fault)
 if(failure)throw Error(failure.fault)
 const [a,b]=pair.map(x=>x.data)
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
export function slow560(started:number,epoch:string,splitFailed=false,shortRepair=false,window730?:'long'|'short'){
 if(!full525()||epoch!==epoch525()||beforeReset(started))return
 const part=get('part520.stats')
 if(part?.at>=started||hiddenByGate562(started,part))return
 const key='manual451.slow553',last=get(key)
 // A failed partition can supersede its own first timeout, never a newer decision.
 if(last?.epoch===epoch&&(last.at>started||last.at===started&&(!splitFailed||last.splitFailed)))return
 // A widget deadline alone cannot predict the faster strategy. Retain
 // the pair for maintenance only after a verified handoff or an earlier
 // long single-scan timeout with no intervening successful single scan.
 const retryLong=window730==='short'&&last?.epoch===epoch&&last.longSingle730&&
   recent(last.at,1200000)&&!beforeReset(last.at)&&!hiddenByGate562(last.at,part)&&
   (!(part?.at>=last.at)||part.value?.split553)
 // One isolated miss after a successful single scan is weaker evidence
 // than two consecutive misses. Remember the exact sample, not its totals.
 const firstAfter730=!splitFailed&&part?.at&&part.value?.at510===part.at&&
   part.value.epoch525===epoch&&part.value.kind525==='all'&&!part.value.split553&&
   (last?.epoch!==epoch||last.at<part.at)?part.at:undefined
 memo(key,{at:started,epoch,splitFailed,firstAfter730,...((shortRepair||retryLong)&&splitFailed?{shortRepair:true}:{}),
   ...(retryLong&&shortRepair&&splitFailed?{longAt740:last.at}:{}),
   ...(window730==='long'&&!splitFailed?{longSingle730:true}:{})})
}

export async function stats525(started:number,end:number,maintenance=false,probe?:{split:boolean,oneShot?:boolean,priorWrite730?:number,confirm740?:(at:number,firstAfter?:number)=>Promise<boolean>},previous?:any){
 const epoch=epoch525(),kind=full525()?'all':'regular'
 const cutoff={until:new Date(started).toISOString()}
 let firstRead=true
 const request=async(k:string,dated=true)=>{
   const extend=maintenance&&firstRead&&end-Date.now()>2000
   firstRead=false
   const began=Date.now()
   const r=await read('loon_request_stats',{...(dated?cutoff:{}),...filter525(k)},undefined,end,extend?'maintenance-first':undefined)
   if(epoch!==epoch525())throw Error('统计来源已切换')
   if(r?.error==='request_query_timeout')throw Error('读取超时')
   // A verified long scan can succeed in maintenance while exceeding
   // the short widget's 2 s limit. Store the original signal, never extend
   // it on partitioned reads. A fast single scan removes it.
   return r&&{...r,kind525:k,epoch525:epoch,undated525:!dated,
     slowAt700:k==='all'&&dated&&Date.now()-began>=2000?started:undefined}
 }
 const split=async()=>{
   if(probe)probe.split=true
   const began=Date.now()
   try{
     const result=await splitStats553(cutoff.until,end,epoch,maintenance)
     const elapsed=Date.now()-began
     // Only a validated partition pair can advise a shorter future read.
     // Exclude other jobs, route lookups and write latency from this signal.
     return maintenance&&elapsed>=2300?{...result,longSplit740:true}:result
   }
   catch(e){
     const fault=fault520(e)
     // A quick error or a failed long attempt still disables split-first.
     // Ordinary widgets and handoff repairs share the same short deadline.
     const limited=end-began<=2600&&Date.now()-began>=Math.min(1800,end-began)
     if(['读取超时','读取异常','参数不兼容','接口不支持'].includes(fault))
       slow560(started,epoch,true,fault==='读取超时'&&!!probe?.oneShot,
         fault==='读取超时'&&limited?'short':undefined)
     throw e
   }
 }
 // A timeout observed by a button or sibling can cover the next short read.
 // Only use a recent local hint, never cached counters. Two partitions share
 // the original cutoff and deadline. Keep the normal single request otherwise.
 // The foreground environment check keeps its full retry for older servers.
 const adaptive=maintenance||end-started<=3000
 const hint=adaptive?get('manual451.slow553'):null
 // When split reads have actually worked, remember the strategy through
 // the next normal wake. Bound it from the timeout, never from a reuse.
 // A newer successful single scan supersedes the timeout hint.
 const hintValid=kind==='all'&&hint?.epoch===epoch&&(!hint.splitFailed||maintenance&&hint.shortRepair)&&recent(hint.at,1800000)
 const signal=previous?.slowAt700
 const slow=adaptive&&kind==='all'&&previous?.epoch525===epoch&&previous.kind525==='all'&&
   Number.isSafeInteger(signal)&&signal<=previous.at510&&previous.at510<started&&recent(signal,1800000)&&
   !(hint?.epoch===epoch&&hint.at>=signal&&hint.splitFailed)&&!beforeReset(signal)&&!hidden521(signal)
 const last=hintValid||slow?get('part520.stats'):null
 const newer=last?.at>=hint?.at
 const proven=newer&&last.value?.split553&&last.value.kind525==='all'&&
   last.value.epoch525===epoch&&last.value.at510===last.at&&recent(last.at,1800000)
 const measured=slow&&last?.at===previous.at510&&last.value?.slowAt700===signal
 const retry=hintValid&&(proven||!newer&&recent(hint.at,1200000))&&!beforeReset(hint.at)&&!hiddenByGate562(hint.at,last)
 // A recently verified single scan that fitted comfortably within the
 // widget cap gets one more turn before doubling the number of queries.
 // A handoff repair always keeps its alternate, one-shot strategy.
 const verified=hint?.firstAfter730
 const preferSingle730=!!(retry&&!probe?.oneShot&&verified&&verified===previous?.at510&&
   verified===last?.at&&previous.epoch525===epoch&&previous.kind525==='all'&&
   !previous.split553&&!previous.undated525&&!previous.slowAt700&&recent(verified,900000)&&
   !beforeReset(verified)&&!hiddenByGate562(verified,last)&&
   probe?.priorWrite730&&probe.priorWrite730>verified&&probe.priorWrite730-verified<=1800)
 // A split that only fits the maintenance window cannot justify two
 // short scans. Prefer a single read for the next widget attempt. A newer
 // timeout, changed generation or one-shot handoff keeps its own strategy.
 const longSplit740=!!(!maintenance&&!probe?.oneShot&&(proven||measured)&&
   previous?.longSplit740&&previous.split553&&previous.at510===last?.at&&
   previous.epoch525===epoch&&last?.value?.longSplit740&&recent(last.at,900000)&&
   !(hint?.epoch===epoch&&hint.at>last.at)&&!beforeReset(last.at)&&!hiddenByGate562(last.at,last))
 // Long maintenance intervals and infrequent widget wakes can both
 // outlive the 20-minute retry hint. Allow one alternate at the next
 // validated opportunity. Never extend the lifetime of the counters.
 const lateAt740=maintenance?(hint?.longSingle730&&!hint.splitFailed?hint.at:
   hint?.shortRepair&&hint.splitFailed?hint.longAt740:0):
   !probe?.oneShot&&hint&&!hint.splitFailed&&!hint.longSingle730?hint.at:0
 let delayed740=false
 if(lateAt740&&kind==='all'&&!retry&&!measured&&hint?.epoch===epoch&&
   lateAt740<=hint.at&&recent(hint.at,2100000)&&!recent(hint.at,1200000)&&
   recent(lateAt740,2100000)&&!(previous?.at510>=lateAt740)&&
   (maintenance?end-Date.now()>=3300&&period523()===30&&maintenanceOn():end-Date.now()>=2250)&&
   !beforeReset(lateAt740)&&!hidden521(lateAt740)){
   delayed740=!!await probe?.confirm740?.(lateAt740,verified)
   if(epoch!==epoch525()||beforeReset(started)||hidden521(started))throw Error('读取异常')
   if(delayed740){
     const current=get('manual451.slow553')
     delayed740=current?.at===hint.at&&current.epoch===epoch&&current.splitFailed===hint.splitFailed&&
       recent(lateAt740,2100000)&&end-Date.now()>=(maintenance?3150:2050)
   }
 }
 if(!longSplit740&&(retry&&!preferSingle730||measured||delayed740)&&end-Date.now()>=(maintenance?2000:1800)){
   try{
     const result=await split()
     return measured?{...result,slowAt700:signal}:result
   }catch(e){
     const reason=fault520(e),left=end-Date.now()
     if(probe?.oneShot||left<900||!['读取超时','读取异常','参数不兼容'].includes(reason)||
        reason==='读取超时'&&left<(maintenance?2000:1800)||epoch!==epoch525()||beforeReset(started)||hidden521(started))throw e
     return request(kind)
   }
 }
 try{return await request(kind)}catch(e){
   const problem=fault520(e)
   if(epoch!==epoch525()||beforeReset(started)||hidden521(started))throw e
   if(adaptive&&kind==='all'&&problem==='读取超时'){
     slow560(started,epoch,false,false,maintenance&&Date.now()-started>=2000?'long':undefined)
     // Short widget deadlines normally leave no room after the first read.
     // A fast error may leave enough time. Otherwise the next wake recovers.
     if(!probe?.oneShot&&!longSplit740&&end-Date.now()>=(maintenance?2000:1800))return split()
     throw e
   }
   if(probe?.oneShot||end-Date.now()<350)throw e
   if(problem==='参数不兼容'){
     try{return await request('legacy')}catch(err){
       if(fault520(err)!=='参数不兼容'||end-Date.now()<350||epoch!==epoch525()||beforeReset(started)||hidden521(started))throw err
       return request('legacy',false)
     }
   }
   if(!['读取超时','读取异常'].includes(problem)||end-Date.now()<650)throw e
   return request(kind)
 }
}
