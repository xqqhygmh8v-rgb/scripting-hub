// 请求统计、同截止时间分来源查询和超时回退
import { read } from './client'
import { claim526, release526, beforeReset, counter520, epoch525, fault520, full525, get, hidden521, hiddenByGate562, maintenanceOn, memo, period523, recent } from './storage'

export const all525=['normal','script','doh']
export const filter525=(kind:string)=>kind==='legacy'?{}:{source:kind==='regular'?all525.slice(0,2):all525}

export function label525(stats:any){
 return stats?.kind525==='legacy'?'兼容常规 · 来源参数不可用':stats?.kind525==='regular'?'常规 · 不含 DoH':stats?.kind525==='all'?'全部 · 含 DoH':'等待采集'
}

// Only Shortcuts may change strategy inside one primary lease. A completed
// server error is different from a local cancellation with work still in flight.
type External820=import('./client').Read819
const hint820='manual451.externalSplit820'
const remoteTimeout820=(reason?:string)=>['查询超时','工具超时','RPC超时'].includes(reason||'')
function current820(x:External820,started:number,epoch:string,end:number){
 if(Date.now()>=end)throw Error('读取超时')
 const st=get('part520.st'),gate=get('access521')
 const invalidAccess=hidden521(started)&&(!x.restored820||gate?.at>=started||gate?.cutoff>=started||get('part520.stats')?.at>=started)
 if(epoch!==epoch525()||beforeReset(started)||invalidAccess||!x.guard?.()||
   st?.at>started&&(st.tunnel!==x.tunnel820||st.scope!==x.scope820))throw Error('统计来源已切换')
}
async function scan820(args:any,end:number,x:External820,name:string){
 const t=Date.now(),part=name==='常规组'||name==='DoH组'
 const item:import('./client').Attempt820={name,ms:0,outcome:'执行中'}
 ;(x.path820??=[]).push(item)
 const trace:External820={}
 try{
   const data=await read('loon_request_stats',args,undefined,end,part?'maintenance-split':'external-main',trace)
   if(data?.error==='request_query_timeout')throw Object.assign(Error('读取超时'),{source820:'查询超时'})
   if(!data||data.error)throw Error('统计响应异常')
   item.outcome='已返回'
   return data
 }catch(e){
   const err=e as any
   const fault=fault520(e)
   if(Number.isSafeInteger(err?.code820))item.code=err.code820
   const source=['查询超时','RPC超时','工具超时','工具错误','RPC错误'].includes(err?.source820)?err.source820:null
   item.outcome=source||(Date.now()>=end?'预算耗尽':fault==='读取超时'?
     (trace.stage==='读取正文'?'正文超时':'等待响应超时'):e instanceof SyntaxError?'解析失败':fault)
   if(remoteTimeout820(item.outcome))x.remote820=item.outcome
   throw e
 }finally{
   item.ms=Date.now()-t;item.cap=trace.cap;item.stage=trace.stage
   if(!part||x.path820?.length===1)Object.assign(x,trace)
 }
}

// Commit advice only after the snapshot passed normal validation. The first
// success anchors the expiry so continued splits cannot suppress single reads forever.
export function remember820(x:External820,started:number,epoch:string,stats:any,saved:boolean){
 if(!x.path820?.length||!x.guard?.()||epoch!==epoch525()||hidden521(started)||beforeReset(started))return
 const old=get(hint820)
 if(old?.at>started)return
 const split=x.path820.some(i=>i.name==='常规组')
 // Local timeouts have no server acknowledgement. Never retry them in
 // this invocation. Two consecutive external misses can change the next
 // independent scan, provided no full result superseded the first miss.
 const first=x.path820[0]
 if(!saved&&full525()&&x.path820.length===1&&first.name==='单查'&&
    ['等待响应超时','正文超时'].includes(first.outcome)&&x.tunnel820&&x.scope820){
   const repeat=old?.local839&&old.at<started&&old.epoch===epoch&&old.tunnel===x.tunnel820&&
     old.scope===x.scope820&&old.ne===x.ne820&&recent(old.at,1200000)&&
     !(get('part520.stats')?.at>=old.at)&&!beforeReset(old.at)&&!hidden521(old.at)
   if(old?.failed821&&x.decision820==='双路冷却，仅单查')return
   memo(hint820,{at:started,since:repeat?old.at:started,epoch,tunnel:x.tunnel820,
     scope:x.scope820,ne:x.ne820,local839:true,alternate839:!!repeat})
   return
 }
 // A confirmed remote miss during the single-only cooldown buys ONE
 // grouped turn. Do not extend the cooldown, retry an unacknowledged read,
 // or suppress single reads indefinitely when both strategies fail.
 if(!saved&&old?.failed821&&old.at===x.failedAt822){
   if(x.decision820==='双路冷却，仅单查'&&remoteTimeout820(x.remote820)){
     if(!old.tried839)memo(hint820,{...old,at:started,alternate839:true})
     return
   }
   if(x.decision820==='冷却单查再超时，分组复查'){
     memo(hint820,{...old,at:started,alternate839:false,tried839:true})
     return
   }
 }
 // A completed remote failure in both plans cannot justify another
 // identical pair on every trigger. One primary still runs every time.
 if(!saved&&split&&x.path820.length>=2&&x.path820.every(i=>remoteTimeout820(i.outcome))){
   memo(hint820,{at:started,since:started,epoch,tunnel:x.tunnel820,scope:x.scope820,ne:x.ne820,failed821:true})
   x.decision820='双路超时，登记冷却（新统计可解除）'
   return
 }
 const ok=saved&&stats?.split553&&stats.kind525==='all'
 const retry=!split&&x.decision820==='下轮分组'
 if(!ok&&!retry){if(old&&old.tunnel===x.tunnel820&&old.scope===x.scope820)memo(hint820,null);return}
 const since=x.decision820==='沿用分组'&&old?.since?old.since:started
 memo(hint820,{at:started,since,epoch,tunnel:x.tunnel820,scope:x.scope820,ne:stats?.neId??x.ne820})
}

// If a long-lived tunnel times out, partition by disjoint sources at the
// exact same cutoff. Never add cached bytes or accept an incomplete pair.
async function splitStats553(until:string,end:number,epoch:string,maintenance:boolean,probe?:Probe816){
 // Do not race a single-scan retry against the other partition. Both
 // share the outer deadline. A denial takes precedence over a transient error.
 const readPart=async(source:string[])=>{
   try{
     const data=probe?.external?await scan820({source,until},end,probe.external,source.length===1?'DoH组':'常规组'):
       await read('loon_request_stats',{source,until},undefined,end,maintenance?'maintenance-split':'widget-split')
     if(data?.error==='request_query_timeout'&&probe)probe.query=true
     if(data?.error)throw Error(data.error==='request_query_timeout'?'读取超时':'统计响应异常')
     return {data}
   }catch(e){
     if(probe&&(e as any)?.source820==='查询超时')probe.query=true
     const fault=fault520(e)
     if(!['读取超时','读取异常','参数不兼容'].includes(fault))throw e
     return {fault}
   }
 }
 const ext=probe?.external
 const serial=async(x:External820)=>{
   const at=Date.parse(until)
   current820(x,at,epoch,end)
   const first=await readPart(all525.slice(0,2))
   if(first.fault)throw Error(first.fault)
   if(!first.data?.nodes||counter520(first.data.neId)==null)throw Error('字段缺失')
   current820(x,at,epoch,end)
   if(end-Date.now()<350){x.decision820='分组余量不足';throw Error('读取超时')}
   const second=await readPart(['doh'])
   current820(x,at,epoch,end)
   return [first,second]
 }
 const ordered=ext||(probe?.serial839?probe.alternate839:undefined)
 const pair=ordered?await serial(ordered):await Promise.all([readPart(all525.slice(0,2)),readPart(['doh'])])
 const failure=pair.find(x=>x.fault==='读取超时')||pair.find(x=>x.fault)
 if(failure)throw Error(failure.fault)
 const [a,b]=pair.map(x=>x.data)
 const id=counter520(a?.neId)
 const fail=(msg='分组总量异常'):never=>{throw Error(msg)}
 if(epoch!==epoch525())return fail('统计来源已切换')
 if(Date.now()>=end)return fail('读取超时')
 if(id==null||counter520(b?.neId)==null||!a.nodes||!b.nodes)return fail('字段缺失')
 if(counter520(b.neId)!==id)return fail('分组标识冲突')
 if(b.script>0)return fail('分组来源重叠')
 const add=(x:any,y:any)=>{
   if(x==null||y==null)return fail('字段缺失')
   if(!Number.isSafeInteger(x)||x<0||!Number.isSafeInteger(y)||y<0||!Number.isSafeInteger(x+y))return fail()
   return x+y
 }
 const active=(p:any)=>p.statuses?.active??p.activeCount??(p.statuses?0:undefined)
 const count=add(a.count,b.count),downloadBytes=add(a.downloadBytes,b.downloadBytes),uploadBytes=add(a.uploadBytes,b.uploadBytes)
 const n=add(active(a),active(b))
 if(n>count)return fail()
 if(count>0&&a.count===b.count&&a.downloadBytes===b.downloadBytes&&a.uploadBytes===b.uploadBytes)return fail('分组来源重叠')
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

type Probe816={gap836?:number,split:boolean,oneShot?:boolean,priorWrite730?:number,confirm740?:(at:number,firstAfter?:number)=>Promise<boolean>,
   alternate839?:External820,serial839?:boolean,chain?:string[],query?:boolean,recover?:boolean,busy818?:string,external?:import('./client').Read819}
export async function stats525(started:number,end:number,maintenance=false,probe?:Probe816,previous?:any){
 // Only a primary may take priority over an admitted auxiliary request.
 // Revoke its result without waiting for its transport or stealing another
 // primary's lease. A remote call already sent cannot be recalled here.
 const tag=claim526(primaryKey818,end)
 if(!tag||get(primaryKey818)?.tag!==tag){
   if(probe)probe.busy818='统计占用'
   throw Error('统计查询占用')
 }
 const other=get(scanKey818)
 if(other?.until>Date.now()){
   if(probe)probe.busy818='排行让路'
   if(get(scanKey818)?.tag===other.tag)memo(scanKey818,{...other,revoked:true})
 }
 try{
   const value=await primary818(started,end,maintenance,probe,previous)
   if(get(primaryKey818)?.tag!==tag)throw Error('统计查询占用')
   return value
 }finally{if(Date.now()<end)release526(primaryKey818,tag)}
}
const scanKey818='manual451.scan818',primaryKey818='manual451.primary818'
export async function rankRead818(tool:'loon_request_top'|'loon_request_stats',args:any,_unused:undefined,end:number,active?:()=>boolean,external=false){
 const busy=()=>get(primaryKey818)?.until>Date.now()||!!active&&!active()
 if(busy())throw Error('统计查询占用')
 const tag=claim526(scanKey818,end,Date.now())
 if(!tag)throw Error('统计查询占用')
 const valid=()=>{
   const owner=get(scanKey818)
   return owner?.tag===tag&&!owner.revoked&&!busy()
 }
 try{
   // Yield one microtask so a simultaneously starting primary can win
   // before the optional transport is sent. Never wait on the primary path.
   await Promise.resolve()
   if(!valid())throw Error('统计查询占用')
   const result=await read(tool,args,undefined,end,external&&tool==='loon_request_top'?'external-top':undefined)
   if(!valid())throw Error('统计查询占用')
   return result
 }finally{
   if(Date.now()<end&&(!active||active()))release526(scanKey818,tag)
 }
}
async function primary818(started:number,end:number,maintenance=false,probe?:Probe816,previous?:any){
 const epoch=epoch525(),kind=full525()?'all':'regular'
 const cutoff={until:new Date(started).toISOString()}
 let firstRead=true
 const request=async(k:string,dated=true)=>{
   if(probe?.external?.guard&&!probe.external.guard())throw Error('统计查询占用')
   const extend=maintenance&&firstRead&&end-Date.now()>2000
   firstRead=false
   const began=Date.now()
   if(probe){probe.chain?.push(k==='legacy'?'兼容':'单查');probe.query=false}
   const args={...(dated?cutoff:{}),...filter525(k)}
   const r=probe?.external?await scan820(args,end,probe.external,k==='legacy'?'兼容':'单查'):
     await read('loon_request_stats',args,undefined,end,extend?'maintenance-first':undefined)
   if(probe?.external)current820(probe.external,started,epoch,end)
   if(epoch!==epoch525())throw Error('统计来源已切换')
   if(r?.error==='request_query_timeout'){if(probe)probe.query=true;throw Error('读取超时')}
   if(r?.error)throw Error('统计响应异常')
   // A verified long scan can succeed in maintenance while exceeding
   // the short widget's 2 s limit. Store the original signal, never extend
   // it on partitioned reads. A fast single scan removes it.
   return r&&{...r,kind525:k,epoch525:epoch,undated525:!dated,
     slowAt700:k==='all'&&dated&&Date.now()-began>=2000?started:undefined}
 }
 const split=async()=>{
   if(probe){probe.split=true;probe.chain?.push('分组');probe.query=false}
   const began=Date.now()
   try{
     const result=await splitStats553(cutoff.until,end,epoch,maintenance,probe)
     const elapsed=Date.now()-began
     // Only a validated partition pair can advise a shorter future read.
     // Exclude other jobs, route lookups and write latency from this signal.
     return maintenance&&elapsed>=2300?{...result,longSplit740:true}:result
   }
   catch(e){
     const fault=fault520(e)
     // Invalid payloads carry no timing evidence.
     // Ordinary widgets and handoff repairs share the same short deadline.
     const limited=end-began<=2600&&Date.now()-began>=Math.min(1800,end-began)
     if(!probe?.external&&fault==='读取超时')
       slow560(started,epoch,true,fault==='读取超时'&&!!probe?.oneShot,
         fault==='读取超时'&&limited?'short':undefined)
     throw e
   }
 }
 // A timeout observed by a button or sibling can cover the next short read.
 // Only use a recent local hint, never cached counters. Two partitions share
 // the original cutoff and deadline. Keep the normal single request otherwise.
 // The foreground environment check keeps its full retry for older servers.
 const ext=probe?.external
 if(ext&&kind==='all'){
   const last=get(hint820)
   const usable=Number.isSafeInteger(last?.since)&&last.since<=last.at&&last?.epoch===epoch&&last.at<started&&recent(last.since,1200000)&&
     !hidden521(last.at)&&!beforeReset(last.at)&&last.tunnel===ext.tunnel820&&last.scope===ext.scope820&&
     (last.ne==null||ext.ne820==null||last.ne===ext.ne820)
   if(!usable&&probe?.gap836&&end-Date.now()>=6500&&ext.guard?.()&&get('partial520')?.at===probe.gap836&&
      get('part520.stats')?.at===previous?.at510&&get('basic451')?.started===previous?.at510){
     current820(ext,started,epoch,end)
     ext.decision820='间断后分组恢复'
     return split()
   }
   if(usable&&last.local839&&last.ne===ext.ne820&&last.alternate839&&end-Date.now()>=6500&&
      !(get('part520.stats')?.at>=last.since)&&!beforeReset(last.since)&&!hidden521(last.since)){
     ext.decision820='连续读取超时，跨轮分组'
     return split()
   }
   const newer822=usable&&last.failed821?get('part520.stats')?.at:undefined
   if(last?.failed821){
     ext.failedAt822=Number.isSafeInteger(last.at)?last.at:undefined
     ext.policy822=!usable?(Number.isSafeInteger(last.since)&&started-last.since>=1200000?'冷却已到期':'冷却上下文失效'):
       newer822>last.at?'新统计解除冷却':'冷却命中'
     if(newer822>last.at)ext.newAt822=newer822
   }
   if(usable&&last.failed821&&!(newer822>last.at)){
     if(last.alternate839&&!last.tried839&&last.ne===ext.ne820&&end-Date.now()>=6500&&
        !(get('part520.stats')?.at>last.since)&&!beforeReset(last.since)&&!hidden521(last.since)){
       ext.decision820='冷却单查再超时，分组复查'
       return split()
     }
     ext.decision820='双路冷却，仅单查'
   }else if(usable&&!last.failed821&&!last.local839&&end-Date.now()>=2000){
     ext.decision820='沿用分组'
     return split()
   }
 }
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
 if(!maintenance&&adaptive&&kind==='all'&&probe?.alternate839?.guard?.()&&
    !probe.external&&!probe.oneShot&&!probe.recover&&!longSplit740&&(!retry||!recent(previous.at510,1800000))&&!measured&&!delayed740&&
    !(hint?.splitFailed&&hint.epoch===epoch&&hint.at>=previous.at510)&&end-Date.now()>=1800){
   probe.serial839=true
   return split()
 }
 if(!probe?.external&&!probe?.recover&&!longSplit740&&(retry&&!preferSingle730||measured||delayed740)&&end-Date.now()>=(maintenance?2000:1800)){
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
   if(probe&&(e as any)?.source820==='查询超时')probe.query=true
   if(ext&&problem==='读取超时'){
     if(ext.decision820==='双路冷却，仅单查'&&remoteTimeout820(ext.remote820)){
       ext.avoided822=end-Date.now()>=2000
       throw e
     }
     if(kind==='all'&&remoteTimeout820(ext.remote820)){
       if(end-Date.now()>=2000){
         ext.decision820='远端超时转分组'
         return split()
       }
       ext.decision820='下轮分组'
     }else ext.decision820='不追加查询'
     throw e
   }
   if(epoch!==epoch525()||beforeReset(started)||hidden521(started))throw e
   if(adaptive&&kind==='all'&&problem==='读取超时'){
     slow560(started,epoch,false,false,maintenance&&Date.now()-started>=2000?'long':undefined)
     // Short widget deadlines normally leave no room after the first read.
     // A fast error may leave enough time. Otherwise the next wake recovers.
     if(!probe?.external&&!probe?.oneShot&&!probe?.recover&&!longSplit740&&end-Date.now()>=(maintenance?2000:1800))return split()
     throw e
   }
   if(probe?.oneShot||end-Date.now()<350)throw e
   if(problem==='参数不兼容'){
     try{return await request('legacy')}catch(err){
       if(fault520(err)!=='参数不兼容'||end-Date.now()<350||epoch!==epoch525()||beforeReset(started)||hidden521(started))throw err
       return request('legacy',false)
     }
   }
   if(probe?.external||!['读取超时','读取异常'].includes(problem)||end-Date.now()<650)throw e
   return request(kind)
 }
}
