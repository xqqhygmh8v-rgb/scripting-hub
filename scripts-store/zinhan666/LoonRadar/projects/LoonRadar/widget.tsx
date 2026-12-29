import { handledBoard814, history812, alignIP780, expired541, frame, latest502 } from './checks'
import { mixed630, standardRequest630, layout811, noteData620, portraitCard610, recordCard610, rescueState610, lightHint549, markWidget, probeText, receipt532, startWidget, wants527 } from './lifecycle'
import { mediumIP558, resultTimes } from './platforms'
import { nextRefresh, peerResult, requestPeers } from './schedule'
import { boot481, healthLevel, local481 } from './snapshots'
import { stats525 } from './statistics'
import { presentation813, atlasMode813, beginFrame740, trial540, radarLabel, view550, code530, get, hidden521, lightDelivery546, portraitMode527, slot527, within } from './storage'
import { reusable531 } from './delivery'
import { previousBase, boardStamp, classic561, distribution529, flowBytes, flowLayout, flowScope, includeDirectV53, ranges, savedBoard, widgetBoard526 } from './traffic'
import {Base532Intent,Range532Intent,Board532Intent,DownloadIntent,IPRefreshIntent,RefreshIntent,DirectIntent} from './app_intents'
import { read, regionCode, groupLabel, measurement, speedReading, hasKey } from './client'
import { plate814, pill814, portraitColumn814, cityLabel, resetControls531,controlMode,tapControl, theme500, ui542, Radar, PanelHeader, statistics558, purityTint558 } from './radar'
import { simulated } from './exit'
import { targets } from './probes'
import * as Runtime620 from 'scripting'
import { Link, VStack, HStack, ZStack, Text, Image, Spacer, Capsule, RoundedRectangle, Button, Path, Script, Widget } from 'scripting'
const {green:GREEN,amber:ORANGE,blue:BLUE,ink:T1,muted:T2,card:CARD}=theme500
const RED:typeof BLUE={light:'#B42A3D',dark:'#FF898E'}
function fmtBytes(n?: number): string {
  if (n === undefined || !Number.isFinite(n) || n < 0) return '—'
  if (n === 0) return '0 B'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.max(0, Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024))))
  const x=n/1024**i
  const digits=i===0||x>=999.95?0:i>=3&&x<9.995?2:1
  return x.toFixed(digits)+' '+u[i]
}
function pick(obj: any, k: string): number | undefined {
  const v = obj?.[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined
}
// Share the same flexible, centred column geometry as the large summary strip.
// Keep title and value on separate axes so short values do not follow the icon.
const compactColumn={minWidth:0,maxWidth:'infinity' as const,alignment:'center' as const}
function Cell(p: { icon: string; label: string; value: string; color?: any; valueColor?: any; platform?: boolean; file?: string }) {
  return (
    <VStack alignment="center" spacing={3} padding={{ horizontal: compact558.narrow?3:5, vertical: compact558.inset }}
      frame={compactColumn} background={<RoundedRectangle cornerRadius={ui542.radius} style="continuous" fill={CARD}/>}>
      <HStack spacing={compact558.narrow?2:3} frame={{height:15}}>
        {p.file ? <Image filePath={Path.join((Script as any).directoryPath ?? (Script as any).directory,'assets',p.file)} resizable frame={{width:15,height:15}} clipShape={{type:'rect',cornerRadius:3}}/> :
          p.platform ? <ZStack frame={{width:15,height:15}}><RoundedRectangle cornerRadius={4} fill={theme500.tile}/><Image systemName={p.icon} font={11} foregroundStyle={p.color}/></ZStack> :
          family471==='systemSmall'&&p.icon!=='gearshape'?null:<Image systemName={p.icon} font={11} foregroundStyle={p.color ?? BLUE} frame={{width:15,height:15,alignment:'center'}}/>}
        <Text font={compact558.narrow?9:ui542.label} fontWeight={p.platform?'semibold':'medium'} frame={{height:15}} foregroundStyle={p.platform?T1:T2} lineLimit={1} minScaleFactor={0.65}>{p.label}</Text>
      </HStack>
      <Text frame={{height:14}} font={p.platform?11:ui542.value} fontWeight={p.platform?'semibold':'bold'} monospacedDigit
        foregroundStyle={p.valueColor??(p.icon==='bolt.fill'?p.color:p.platform&&p.value==='直连'?GREEN:p.platform&&p.value==='拒绝'?RED:p.value==='—'?T2:T1)} lineLimit={1} minScaleFactor={0.68}>{p.value}</Text>
    </VStack>
  )
}
const family471=String(Widget.family)
const portrait=family471==='systemExtraLargePortrait'
const rawV53=String((Widget as any).parameter||'').trim().toLowerCase()
const partsV53=rawV53.split(/[\s,，+]+/)
function layout550(parts:string[]){
 const one=(r:RegExp)=>parts.filter(x=>r.test(x))
 const id=one(/^p[1-4]$/),flow=one(/^(summary|classic)$/),mode=one(/^(map|info|ip)$/)
 const media=portrait&&parts.includes('media'),tint=portrait&&parts.includes('tint')
 if(parts.length!==id.length+flow.length+mode.length+Number(media)+Number(tint)||Math.max(id.length,flow.length,mode.length)>1)return
 return {id:id[0],flow:flow[0],mode:mode[0],media,tint}
}
const param550=layout550(partsV53)
const slot=param550?.id?slot527(param550.id):'默认'
const flowParameter=param550?.flow||rawV53

const preset=portrait?portraitMode527():0
const compact484=preset===2||rawV53==='safe'
const supported=['systemSmall','systemMedium','systemLarge','systemExtraLargePortrait'].includes(family471)
const testing=rawV53==='tap'
// Only this instance may consume its explicit one-shot diagnostic request.
const heavy=portrait||family471==='systemLarge'
const mediumMap550=family471==='systemMedium'&&param550?.mode==='ip'
const usesDisplay550=heavy||mediumMap550
function readDisplay550(){
 const pref=usesDisplay550&&typeof view550==='function'?view550():undefined
 return {...pref,style:param550?.mode||(param550?.media&&pref?.style==='ip'?'map':pref?.style)||'map'}
}
let display550=readDisplay550()
let focus550=usesDisplay550&&display550.style==='ip'
let chart550=portrait&&!focus550
const canChoose610=portrait&&!testing&&!preset&&!compact484&&trial540()==='B'
let eligible610=canChoose610&&chart550
let pref811=eligible610?layout811(slot,true):null
let data620=pref811?.choice?.enabled?pref811.choice:null
const rescue610=eligible610&&!data620?portraitCard610(slot):null
const releaseReads740=typeof beginFrame740==='function'?beginFrame740():undefined
const run=supported&&!testing&&!rescue610?startWidget(compact484?'safe':family471,slot):null!
let pending610=eligible610&&!rescue610?rescueState610(slot,true):null
let restoring610=!!(!data620&&pending610?.first&&!pending610.failed&&!pending610.confirmed)
const recovery=portrait&&!testing&&!compact484&&!rescue610&&wants527(slot)
if(recovery)(run as any).repair527=true
// A missing request counter must not freeze a separately verified tunnel.
const modeName=({rule:'自动分流',proxy:'全局代理',global:'全局代理',direct:'全局直连'} as Record<string,string>)
function header551(base:any,stamp:number,mode:string){
 const st=base?.st,at=Number(base?.complete?base.started||stamp:base?.times?.st||0)
 const age=Date.now()-at,valid=!!st?.flowMode&&at>0&&age>=0&&age<900000
 const statusOnly=valid&&!!st.startedAt&&st.startedAt<=at&&at===base.started
 const confirmed=valid&&(base.complete||!!base.stats&&statusOnly)
 const label=modeName[st?.flowMode]
 // An independently confirmed status can still supply a timer when all
 // request counters are unavailable. Keep the partial-data label in that case.
 const sampled=base?.stats?Number(base.stats.at510??base.times?.stats??(base.complete?base.started:0)):0
 return {mode:confirmed&&label?label:mode,tunnelStamp:at||stamp,tunnelHealth:confirmed||statusOnly?0:2,
   counterAt680:sampled>0&&sampled<=Date.now()?sampled:0}
}
function dimension528(value:any,fallback:number){
 const n=Number(value)
 return Number.isFinite(n)&&n>=120&&n<=1600?Math.floor(n):fallback
}
const w528=dimension528((Widget as any).displaySize?.width,340)
const h528=dimension528((Widget as any).displaySize?.height,540)
// Keep the 22 pt native header, two 32 pt cell contents and 33 pt strip.
const compact558=(()=>{
  const medium=family471==='systemMedium'
  const h=medium?dimension528((Widget as any).displaySize?.height,148):174,narrow=medium&&w528<330
  const [inset,strip,gap,edge]=h>=169?[5,4,4,5]:h>=156?[4,3,3,3]:h>=148?[2,2,2,5]:h>=137?[1,1,2,3]:[0,0,1,1]
  const small=family471==='systemSmall'
  const tiny=small&&w528<155
  return {inset:tiny?w528<139?1:3:inset,strip,gap,edge,narrow:narrow||tiny}
})()
function mediumDownload558(v:any,hint:string){
  // Keep a failed attempt distinct from the prior successful measurement.
  const history=v.old||v.failed||v.age>=3
  const notice=/超时|权限不足|线路变化|检查连接|存储异常|忙碌|冷却|待核对|未完成/.exec(hint)?.[0]
  // A new failed tap may keep a valid same-node speed. Label both facts.
  if(notice&&v.ok){
    const reason=notice==='权限不足'?'权限':notice==='线路变化'?'换线':notice==='检查连接'?'连接':
      notice==='存储异常'?'存储':notice==='待核对'?'待核':notice==='未完成'?'失败':notice
    return {value:v.value+' Mbps',color:T2,label:reason+'·旧值 ›'}
  }
  if(notice&&!v.ok)return {value:notice,color:/冷却|忙碌|待核对/.test(notice)?T2:ORANGE}
  if(!v.ok)return {value:v.value==='未选组'?'需选组':v.reason==='线路不符'?'请重测':v.reason==='测速未完成'?'未完成':v.reason==='结果过期'?'已过期':'待测速',color:T2}
  return {value:v.value+' Mbps',color:history||notice?T2:BLUE,
    label:history||notice?'历史下载 ›':v.deep?'深测值 ›':'下载轻测 ›'}
}
function mediumPurity558(last:any){
  const ip=last?.ip,n=ip?.score
  const valid=typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100
  const disputed=/冲突|分歧|待核对/.test((last?.verification||'待核对')+(ip?.kind||''))
  if(!valid)return {value:ip?'未评分':last?'待重试':'待检测',color:T2}
  if(disputed)return {value:'待核对',color:ORANGE}
  if(last.cached)return {value:'历史 '+n,color:T2}
  return {value:String(n),color:purityTint558(n,false)}
}
const trial=run?.trial||'B'
const localTest=heavy&&(trial==='E'||trial==='F')
let standard620=eligible610&&!data620
let transition630=standard620?standardRequest630(slot,pending610):0
const fixedCode=slot!=='默认'||!!(run as any)?.reshow531||heavy&&(trial!=='B'||code530()||run?.staleTap)
let tagged=false,code528=''
const nativePass660=3
let rejectedInRun=false
// Persist only timing/route information in the existing per-instance journal.
// Never cache images, surface data or arbitrary host exception messages.
// Store at most one timestamp per passive block in the existing slot
// journal. An intervening native presentation must not renew the timer.
// Keep only an allowlisted category. Host messages may contain paths,
 // request information or user data. Never write them to the journal.
function reject809(error:unknown){
 try{
   const e=error as any
   const text=typeof e==='string'?e:typeof e?.message==='string'?e.message:''
   const s=text.slice(0,384)
   if(/out of memory|memory (pressure|limit)|allocation failed|内存不足/i.test(s))return '内存提示'
   if(/unsupported|not supported|不支持/i.test(s))return '不支持'
   if(/invalid (image )?size|non.finite|zero size|尺寸无效/i.test(s))return '尺寸提示'
   if(/serializ|decod|encod|编解码|序列化/i.test(s))return '编解码提示'
   if(/cancel|abort|取消/i.test(s))return '取消提示'
   if(/time[ -]?out|timed out|超时/i.test(s))return '宿主超时提示'
   return s?'未分类':'无说明'
 }catch{return '无说明'}
}
type Holds808=Record<string,{at:number,wait:number,reason809?:string}>
function holds808(prior:any,now:number){
 const kept:Holds808={}
 for(const k of ['地图','排行','AI','流媒体','统计','出口']){
   const entry=prior?.hold808?.[k],at=entry?.at
   if(Number.isSafeInteger(at)&&at<=now&&now-at<3600000&&(entry.wait===900000||entry.wait===1800000||entry.wait===3600000))kept[k]=entry
 }
 return Object.keys(kept).length?kept:undefined
}
type Draw760={issue809?:string,hold808?:Holds808,skipped808?:string,repeat807?:string,reject806?:string,tried804?:boolean,until?:number,stage?:string,attempts:number,used?:string,large?:boolean}
let draw760:Draw760|undefined
function cooling760(until:any,now:number){
  return Number.isSafeInteger(until)&&until>now&&until<=now+900000
}
// Re-read display options after collection. An explicit mode overrides the global
// style only. Skin, region and masking must follow the current preference.
function selectLayout660(){
 if(usesDisplay550){
   display550=readDisplay550()
   focus550=display550.style==='ip'
   chart550=portrait&&!focus550
 }
 if(canChoose610){
   const entering=chart550&&!eligible610
   eligible610=chart550
   pref811=eligible610?layout811(slot):null
   data620=pref811?.choice?.enabled?pref811.choice:null
   if(entering)pending610=rescueState610(slot,true)
   const standard=eligible610&&!data620
   if(standard!==standard620)transition630=standard?standardRequest630(slot,pending610):0
   standard620=standard
   restoring610=!!(standard&&pending610?.first&&!pending610.failed&&!pending610.confirmed)
 }
 atlas813=atlasPlan813()
 const selected813=selectedPresentation813()
 renderChoice814=selected813?.render814
 icons813=selected813?.icons
 clock813=selected813?.clock
 motion813=selected813?.motion
 const show=!compact484&&!testing&&(fixedCode||transition630||data620||restoring610)
 tagged=portrait&&!!show
 if(!show)code528=''
 else if(!code528)code528=String(Math.floor(Math.random()*10000)).padStart(4,'0')
}
function sameLayout660(){
 if(eligible610&&layout811(slot).choice?.id!==pref811?.choice?.id)return false
 if(atlas813!==atlasPlan813())return false
 const selected813=selectedPresentation813()
 if(renderChoice814!==selected813?.render814||clock813!==selected813?.clock||motion813!==selected813?.motion||icons813!==selected813?.icons)return false
 if(!usesDisplay550)return true
 const p=readDisplay550()
 return p.style===display550.style&&p.skin===display550.skin&&p.region===display550.region&&p.masked===display550.masked
}
function newerBase660(base:any){
 const full=get('basic451')
 // A partial may be completed by a sibling without changing its start.
  return full?.when>0&&(full.started>base.started||
    full.started===base.started&&(!base.complete||full.when>base.when)||
    !base.complete&&(base.statsOnly||base.issue==='请求统计读取超时')&&full.started>(base.times?.stats||0)&&full.started<base.started)||get('partial520')?.at>base.started
}
let saved812:ReturnType<typeof history812>
let assembly528=0,mode555=''
let renderChoice814:number|undefined,clock813:number|undefined,motion813:number|undefined,icons813:number|undefined
function selectedPresentation813(){
 return atlas813!==undefined&&typeof presentation813==='function'?presentation813():undefined
}
let atlas813:number|undefined
function atlasPlan813(){
 return standard620&&display550.style==='map'&&trial==='B'&&typeof atlasMode813==='function'?atlasMode813():undefined
}
let chartInfo:{sheet814?:boolean,ms814?:number,note814?:string,holdSheet814?:number,render814?:number,sections814?:number,atlas813?:number,tile813?:boolean,warm813?:boolean,tileMs813?:number,clock813?:number,leaf813?:number,controls813?:number,motion813?:number,icons813?:number,loadedIcons813?:number,triedIcons813?:number,skipIcons813?:boolean,pass813?:number,stage813?:string,path813?:boolean,layout811?:string,via811?:string,columns811?:boolean,count810?:number,svg810?:boolean,local810?:boolean,warm812?:boolean,rows:number,segments:number,ms:number,scope?:number,error?:boolean,layers620?:string,route630?:string,note630?:string,pass630?:number,request630?:number,rescue630?:string}|undefined
let filter541:number|undefined
const changedFilter541=()=>filter541!=null&&filter541!==flowScope()+3*Number(!!includeDirectV53())
let partialClocks551:any={}
let pending534=false,boardAt=0,submittedBasic533=0,part558=0
let coverage:number[]=[]
let firstDeadline=Infinity,lightRetry551=false
let latencyAt492=0,ipSample560=0,ipHistory580=0
let sync491:{rev:number,reason:string,sampleAt710?:number}|undefined
// The host may center a shorter content stack. Paint behind the root using
// the widget's point size, without changing its content proposal or tap bounds.
// Only widgetBackground supplies color, so tinted and transparent styles still work.
function canvas640(){
  const size=Widget.displaySize
  const valid=(v:number)=>Number.isFinite(v)&&v>=120&&v<=1600
  const frame=size&&valid(size.width)&&valid(size.height)
    ?{width:Math.ceil(size.width)+32,height:Math.ceil(size.height)+32}
    :{maxWidth:'infinity' as const,maxHeight:'infinity' as const}
  return <RoundedRectangle cornerRadius={0} frame={frame} fill="clear"
    widgetBackground={theme500.canvas} ignoresSafeArea={true}/>
}
function surface640(content:any) {
  return <ZStack frame={{maxWidth:'infinity',maxHeight:'infinity'}} background={canvas640()}>{content}</ZStack>
}
async function present(view:any,card=false,base?:any,current?:()=>boolean,native?:()=>any,rootCanvas=false,repeat804=false):Promise<boolean>{ 
  const ready555=Date.now()
  const timing555=assembly528?{prepare:Math.max(0,assembly528-run.begin),build:Math.max(0,ready555-assembly528),mode:mode555}:undefined
  // Normal scheduling is slot-aware. Also cover an overriding first-paint
  // deadline or a deadline expiring while the view was being constructed.
  // On a repeated, already returned same-slot snapshot preserve its actual
  // future deadline even inside the final minute. Never request an earlier
  // wake for a tap, failure, expired target or a newly sampled generation.
  const owner811=(run as any).priorView760
  const sameReturned813=card&&supported&&(!portrait||eligible610)&&!run.trial&&!run.tapAt&&!run.cold&&!run.interrupted&&
    base?.complete&&base.reused&&base.when>0&&owner811?.basic===base.when&&
    owner811.bridge>=owner811.at&&owner811.end>=owner811.bridge&&owner811.end<=run.begin
  const inherit811=sameReturned813&&owner811.deadline805>ready555+1000&&owner811.deadline805<ready555+60000&&
    (run.targetAt===owner811.deadline805||run.handoff546?.id&&run.handoff546.id===owner811.batch805)
  const earliest=ready555+(card&&!run.tapAt&&!inherit811?60000:1000)
  markWidget(run,'调用界面提交',{fallback:['大','竖屏'].includes(run.size)&&!card})
  // A duplicate cannot move the owner's next sampling opportunity later.
  const owner805=(run as any).priorView760
  const repeatedTap805=owner805?.sameTap805&&owner805.basic>0&&base?.complete&&base.reused&&owner805.basic===base.when
  const deadline805=run.handoff546||repeatedTap805?owner805?.deadline805:run.targetAt
  const keep804=card&&(repeat804||repeatedTap805)&&deadline805>earliest
  // Scheduling is independent of drawing. Keep one existing five-minute
  // check for a local repeat. Do not consume another delivery or tap.
  const ownerMatch813=sameReturned813&&run.source==='常规'&&!run.id&&!run.handoff546&&
    !transition630&&!restoring610&&
    owner811.stat>0&&owner811.stat===base.stats?.at510&&owner811.deadline805===run.targetAt
  const burst813=ownerMatch813&&owner811.latest803&&run.begin-owner811.end<=15000
  const layout814=portrait&&eligible610?(data620?'轻量数据':standard620?'标准布局':''):
    run.size==='大'&&!compact484&&!draw760?.used?'大':''
  const reuse813=!!(ownerMatch813&&layout814&&owner811.owner814===layout814&&
    ready555>=base.when&&ready555-base.when<=300000&&owner811.deadline805>=ready555+60000)
  const date=Math.max(earliest,Math.min(nextRefresh(run,burst813||reuse813?run.targetAt:0,reuse813),firstDeadline,inherit811?owner811.deadline805:keep804?deadline805:Infinity))
  const trigger=date===Math.max(earliest,firstDeadline)?(lightRetry551?'轻测缓存复查':'首屏复查'):undefined
  // Scripting may tear down this context at present(). Persist the attempt first.
  try{if(card&&run.cold&&hasKey())boot481(run)}catch{}
  if(current&&!current())return false
  // A routine native wake between two attempts keeps the original expiry.
  const previous808=owner805?.render
  const until=previous808?.until
  const hold808=!draw760&&trial==='B'&&heavy?holds808(previous808,ready555):undefined
  const render760=draw760||(trial==='B'&&(cooling760(until,ready555)||hold808)?
    {until:cooling760(until,ready555)?until:undefined,attempts:0,hold808,tried804:previous808?.tried804}:undefined)
  if(chartInfo&&card&&portrait&&eligible610){
    chartInfo.layout811=data620?'轻量数据':'标准布局'
    chartInfo.via811=pref811?.via
    const pending=owner811?.holdSheet814
    if(!chartInfo.holdSheet814&&Number.isSafeInteger(pending)&&pending>ready555&&pending-ready555<=3600000)
      chartInfo.holdSheet814=pending
  }
  try{markWidget(run,'已提交',{preparedOnly:true,card,date,render760,...partialClocks551,timing555,history812:saved812?.at510,outage812:!!base?.outage812,chart:chartInfo,readyAt:ready555,displayCode:code528,tapBasic:submittedBasic533,part558,boardAt,boardPending:pending534,coverage,coverageAt:Math.max(0,...coverage),trigger,speed:sync491,latencyAt:latencyAt492,ipSample560,ipHistory580})}catch{}
  // Persistent bookkeeping can span a reset or a filter change in a sibling.
  if(card&&base&&current&&!localTest&&(newerBase660(base)||heavy&&base.report?.bound780&&alignIP780(base)!==base)&&!current())return false
  if(card&&!sameLayout660())return false
  if(card&&saved812&&(!hasKey()||history812(base)?.at510!==saved812.at510))return false
  if(card&&base&&(expired541(base)||changedFilter541()||boardAt>0&&hidden521(boardAt)))throw Error('数据范围已变化')
  try{markWidget(run,'桥接调用',{at:Date.now()})}catch{}
  // Native return is not evidence that the Home Screen has adopted this view.
  try{
    await Widget.present((data620||standard620||rootCanvas)&&card?view:surface640(view),{policy:'after',date:new Date(date)})
  }catch(e){
    if(rejectedInRun||!native||!draw760?.used&&!chartInfo?.svg810&&!chartInfo?.tile813&&!chartInfo?.loadedIcons813&&!chartInfo?.sheet814)throw e
    rejectedInRun=true
    if(draw760){draw760.stage='图层提交拒绝';if(!draw760.tried804)draw760.until=Date.now()+900000;draw760.used=undefined}
    if(current&&!current())return false
    const plan=chartInfo
    const fallback=native()
    if(chartInfo&&plan)Object.assign(chartInfo,{layers620:'原生重试',route630:'原生',
      ...(plan.render814!=null?{render814:plan.render814}:{}),
      ...(plan.sheet814?{note814:'合成提交拒绝',holdSheet814:Date.now()+3600000}:
        plan.holdSheet814?{note814:plan.note814,holdSheet814:plan.holdSheet814}:{}),pass630:plan.pass630,count810:plan.count810,...(plan.loadedIcons813?{note630:'服务图标提交异常 · 文件重试',atlas813:plan.atlas813,pass813:plan.pass813,clock813:plan.clock813,leaf813:plan.leaf813,controls813:plan.controls813,motion813:plan.motion813,icons813:plan.icons813,triedIcons813:plan.triedIcons813,loadedIcons813:0}:{}),
      ...(plan.svg810||plan.tile813?{note630:'离线底图提交异常 · 路径重试',atlas813:plan.atlas813,pass813:plan.pass813,clock813:plan.clock813,leaf813:plan.leaf813,controls813:plan.controls813,motion813:plan.motion813,path813:true,stage813:plan.tile813?'提交':plan.stage813}:{}),
      request630:plan.request630,rescue630:plan.rescue630})
    return present(fallback,card,base,current,undefined,rootCanvas)
  }
  let newer=false
  try{newer=!!receipt532(run,base)}catch{}
  // A diagnostic write after a native return must never replace that view.
  try{if(data620&&card)noteData620(slot,data620,run.begin,code528,base,submittedBasic533||part558,assembly528)
  if(restoring610&&card&&!chartInfo?.error){
    const at=Date.now(),stamp=submittedBasic533||part558
    const kind=base?.complete?'完整':base?.times?.st||base?.times?.stats?'分项':'无数据'
    const restore={at,stamp,kind,code:code528,frame:run.begin,version:run.version}
    recordCard610(pending610,{standard620:restore,...(pending610.restored>(pending610.seen||pending610.first)||pending610.retry?{}:
        {restored:at,full:stamp,fullFrame:run.begin,fullCode:code528,kind})})
  }}catch{}
  if(trial==='A'&&card&&!newer&&(!run.handoff546||Date.now()-run.handoff546.at>=90000))try{
    if(requestPeers(run)){
      try{await within(Promise.resolve(Widget.reloadAll()).then(()=>peerResult(run,true),()=>peerResult(run,false)),Date.now()+250)}
      catch{peerResult(run,false)}
    }
  }catch{}
  return true
}
// All normal-path network work ends here. Only local alignment may rebuild a view.
async function collect540(large:boolean,fastFirst:boolean,indices:number[]){
  let trafficAt=0
  let trafficJob:ReturnType<typeof widgetBoard526>|undefined
  let scope=chart550&&!localTest?flowScope():0
  let groupStop=0
  const loadTraffic=(s:any)=>widgetBoard526(s,Math.min(run.begin+3900,Date.now()+(run.tapAt?2400:1650)),scope,run.size).catch(()=>undefined)
  const base=await frame(run,large,chart550&&!localTest?(s,reserve)=>{
    trafficAt=s.at510
    const stale=!scope&&!run.tapAt&&Date.now()-(savedBoard(0,true)?.at||0)>=600000
    if(stale){
      groupStop=Math.min(run.begin+3650,Date.now()+2150)
      if(groupStop>Date.now()+420)trafficJob=widgetBoard526(s,groupStop,scope,run.size,true).catch(()=>undefined)
    }else trafficJob=reserve?widgetBoard526(s,Math.min(run.begin+2800,Date.now()+850),scope,run.size).catch(()=>undefined):loadTraffic(s)
  }:undefined,transition630)
  const dataReady600=Date.now()
  markWidget(run,'实例读毕',{basic:base.when,sample:base.started,stat:base.stats?.at510,kind:base.stats?.kind525,
      path:base.owner||(base.when?'完整':'分项'),split:base.stats?.split553,reuse:base.reused||base.started<run.begin})
  const {stats,rows}=base,flow=base.st?.flowMode||''
  let routes:string[]=[]
  if(!large&&!base.report?.routeUnverified&&(base.quick||base.report)&&base.paths)routes=indices.map(i=>base.paths?.[i]||'')
  if(!large&&!routes.length&&rows&&flow==='rule'&&!base.quick&&Date.now()<run.begin+3000)
    routes=await within(simulated(indices.map(i=>targets[i]),rows,flow,undefined,run.begin+3400),run.begin+3400)||[]
  // A warm ranking must not hold the snapshot until the network budget runs out.
  const haveBoard=trafficJob&&savedBoard(scope)
  const boardTap=run.tapAt&&['节点流量','切换统计范围'].includes(run.source)
  const warm=haveBoard&&stats&&haveBoard.id===stats.neId&&haveBoard.kind525===stats.kind525&&haveBoard.at<=stats.at510&&Date.now()-haveBoard.at<600000
  const boardEnd=trafficJob?groupStop||Math.min(run.begin+4000,Date.now()+(boardTap?2700:warm?160:950)):0
  let board=trafficJob&&boardEnd>Date.now()?await within(trafficJob,boardEnd):undefined
  const waited814=handledBoard814.get(run)==='waited'
  let finalBase=localTest||large&&base.complete&&base.quick&&base.reused&&!trafficJob&&!waited814?base:latest502(run,base)
  if(!localTest&&chart550&&hasKey()){
    const switched=scope!==flowScope()
    if(switched){scope=flowScope();board=undefined}
    const current=finalBase.stats
    if(!handledBoard814.has(run)&&!fastFirst&&run.source!=='下载轻测'&&(switched||trafficJob&&trafficAt!==current?.at510)&&finalBase.complete&&current?.at510&&Date.now()-current.at510<15000&&Date.now()<run.begin+3350){
      board=await within(loadTraffic(current),Math.min(run.begin+3500,Date.now()+420))
      finalBase=latest502(run,finalBase)
    }
  }
  return {base:finalBase,initial:base===finalBase,board,routes,scope,dataReady600,rankWait600:!!trafficJob}
}
// A plain, single-root portrait, with the same host background as the recovery
// card. Use the prepared model, never create the richer dashboard off-screen.
function dataView620(p:any,board:any,b:any){
 const small=h528<510,space=small?5:9
 const clock=(n:number)=>n&&n<=Date.now()?new Date(n).toTimeString().slice(0,8):'—'
 const state=b?.complete?b.started:b?.times?.st
 const stat=b?.stats?.at510||b?.times?.stats||saved812?.at510
 const cached=stat&&(!b?.complete&&stat<b?.started||Date.now()-stat>=900000)
 const title=stat?(cached?'统计缓存 ':b?.complete?'统计 ':'分项统计 ')+clock(stat):'请求统计待更新'
 const summary=saved812?'历史请求 '+saved812.count:b?.stats?'请求 '+(b.stats.count??'—')+'    活跃 '+(p.active??'—')+'    内存 '+p.memory:
    (p.connected?'连接 '+p.count+'    ':'')+'内存 '+p.memory
 const transfer=b?.stats||saved812?'↓ '+p.download+'     ↑ '+p.upload:
   p.aggregate?'隧道流量 '+p.download:p.download!=='—'?'隧道 ↓ '+p.download+'   ↑ '+p.upload:'流量待更新'
 const info=p.report,ip=info?.ip,rate=p.downTest
 const place=ip&&!info.routeUnverified?cityLabel(String(ip.city||'—'))+'   '+(ip.asn||''):'出口待核对'
 const site=(i:number)=>!info||info.routeUnverified?'待核对':(info.old?.[i]?'历史 ':'')+(info.results?.[i]||info.why?.[i]||'待检测')
 const line=(s:string,font=12,color=T2,bold=false)=><Text font={font} foregroundStyle={color}
    fontWeight={bold?'semibold':'regular'} monospacedDigit lineLimit={1} minScaleFactor={.72}>{s}</Text>
 const args={family:family471,slot,stamp:p.stamp,frame:run.begin}
 const base=()=>line('↻ 刷新   '+clock(run.begin),13,BLUE,true)
 const change=()=>line('切回标准布局 ›',12,BLUE,true)
 const top=Array.isArray(board?.rows)?board.rows.filter((x:any)=>x&&!x.kind&&typeof x.name==='string'&&
   Number.isSafeInteger(x.down)&&x.down>=0&&Number.isSafeInteger(x.up)&&x.up>=0).slice(0,small?3:5):[]
 chartInfo={rows:top.length,segments:0,ms:0,scope:board?.scope}
 const label='节点流量 · '+ranges[board?.scope??flowScope()]+'    '+clock(board?.at)+
    (board?.partial||board?.retryMissing||board?.drift?' 待核对':'')
 return <VStack {...portraitColumn814(canvas640(),space,small?10:16)}>
   <HStack spacing={5}>
     {line('Loon Radar '+radarLabel,15,T1,true)}<Spacer minLength={2}/>
     {tapControl('base',()=><Button buttonStyle="plain" intent={Base532Intent(args)}>{base()}</Button>,base)}
   </HStack>
   {line('轻量数据 · '+slot+'   '+code528+'    '+p.mode+'   状态 '+clock(state),11)}
   <Spacer minLength={0}/>
   {line(title,12,cached||!stat?ORANGE:BLUE,true)}
   {line(transfer,small?17:20,T1,true)}
   {line(summary,12,T1)}
   <Spacer minLength={0}/>
   {line(place+(ip&&!info?.routeUnverified?'    '+(info.cached||info.ipError?'历史 ':'')+clock(info.ipWhen):''),13,T1,true)}
   {line('延迟 '+p.delay+'    下载 '+(rate?.ok?(rate.old?'历史 ':'')+rate.value+' Mbps':'待测速'),12)}
   <Spacer minLength={0}/>
   {line(label,12,BLUE,true)}
   {top.length?top.map((r:any,i:number)=><HStack key={String(i)} spacing={6}>
      <Text font={12} foregroundStyle={T1} lineLimit={1} frame={{minWidth:0,maxWidth:'infinity',alignment:'leading'}}>{String(i+1)+'   '+r.name.slice(0,66)}</Text>
      {line('↓ '+flowBytes(r.down)+'    ↑ '+flowBytes(r.up),11,T2)}
   </HStack>):line('等待节点采样')}
   <Spacer minLength={0}/>
   {line('ChatGPT  '+site(6)+'     YouTube  '+site(4),12,T1,true)}
   {line('Disney+  '+site(1)+'     DeepSeek  '+site(9),12,T1)}
   {controlMode()<2?<Button buttonStyle="plain" intent={Base532Intent({family:family471,slot,standard620:data620.id})}>{change()}</Button>:
     line('在诊断的「竖屏恢复」中切回标准布局',11)}
 </VStack>
}
// Single-use portrait bridge. No request, chart, file, path, dynamic clock,
// automatic global reload or ordinary submission receipt on this path.
async function bridge610(session:any){
 const first=session.first||Date.now(),until=first+120000
 const source=hasKey()?previousBase():null
 const b=reusable531(source)?source:null
 const time=(t:number)=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false,hour:'2-digit',minute:'2-digit',second:'2-digit'})
 const speed=b?speedReading(b.rows):null
 const measured=speed?.ok&&!speed.old&&!speed.deep&&speed.revision>=Date.now()-600000&&speed.revision<=Date.now()
 const action=controlMode()<2
 const body=<VStack spacing={14} padding={16} frame={{maxHeight:'infinity',maxWidth:'infinity'}} background={canvas640()}>
   <Text font={15} fontWeight="bold" foregroundStyle={T1}>{'Loon Radar '+radarLabel}</Text>
   <Text font={12} foregroundStyle={T2}>{'竖屏恢复 · '+slot+' · '+time(first)}</Text>
   <Text font={36} fontWeight="bold" monospacedDigit foregroundStyle={BLUE}>{session.code}</Text>
   {b?<VStack spacing={7}>
     <Text font={12} foregroundStyle={T2}>{'统计采样 '+time(b.started)}</Text>
     <Text font={17} fontWeight="semibold" foregroundStyle={T1}>{'↓ '+fmtBytes(b.stats.downloadBytes)+'   ↑ '+fmtBytes(b.stats.uploadBytes)}</Text>
     <Text font={13} foregroundStyle={T1}>{'请求 '+(b.stats.count??'—')}</Text>
     {measured?<Text font={12} foregroundStyle={GREEN}>{'轻测 '+speed!.value+' Mbps · '+time(speed!.revision)}</Text>:null}
   </VStack>:<Text font={12} foregroundStyle={T2}>近五分钟暂无可用完整快照</Text>}
   {action?<Button buttonStyle="plain" intent={Base532Intent({family:family471,slot,resume610:session.id})}>
     <Text font={14} fontWeight="semibold" foregroundStyle={BLUE} padding={10}>已看到，恢复完整界面</Text>
   </Button>:null}
   {action?<Text font={11} foregroundStyle={T2}>若仍在此页，45 秒后可重新请求标准页</Text>:null}
   <Text font={11} foregroundStyle={T2}>下一次竖屏启动直接提交标准页</Text>
 </VStack>
 if(b&&expired541(b))throw Error('数据范围已变化')
 if(!recordCard610(session,{first,until,posted:Date.now(),sample:b?.started})){
   // A stale callback must never present its recovery card over a newer one.
   const live=rescueState610(slot)
   if(live?.id!==session.id||live.seen||live.first)return
 }
 await Widget.present(body,{policy:'after',date:new Date(until)})
 recordCard610(session,{returned:Date.now()})
}
async function main() {
  resetControls531(heavy&&trial==='D'?3:undefined)
  if(rescue610)return bridge610(rescue610)
  if(testing){
    await Widget.present(surface640(<VStack padding={8} spacing={7}>
      <Text font={13} fontWeight="bold">Loon Radar · 自检</Text>
      <Text font={11} lineLimit={1} minScaleFactor={0.7}>{probeText()}</Text>
      <Button buttonStyle="plain" intent={DirectIntent({action:'probe'})}>
        <Text font={14} foregroundStyle="#FFFFFF" padding={{horizontal:12,vertical:8}} background={<Capsule fill="#1869C9"/>}>点击自检</Text>
      </Button>
      <Text font={10}>清空参数恢复面板</Text>
    </VStack>),{policy:'never'})
    return
  }
  if(!supported){
    await Widget.present(surface640(<Text font={14}>Loon Radar · 请选择小号、中号、大号或竖屏超大号</Text>),{policy:'never'})
    return
  }
  const small = Widget.family === 'systemSmall'
  const tight=dimension528((Widget as any).displaySize?.width,155)<155
  if(compact484){
    const key=hasKey()
    let snap=key?local481():null
    const attempt=Date.now()
    if(key&&!hidden521(attempt)){
      const r=await within(Promise.all([stats525(attempt,Date.now()+1200),read('loon_memory',{},undefined,Date.now()+1200)]).catch(()=>null),Date.now()+1300)
      if(r&&Number.isFinite(r[0]?.count))snap={stats:r[0],mm:r[1],when:attempt}
    }
    if(snap&&hidden521(snap.when))snap=null
    const stamp=snap?.when?new Date(snap.when).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):''
    const time=new Date(Date.now()).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
    const date=Date.now()+900000
    markWidget(run,'精简模式',{note:'仅读取基础信息'})
    markWidget(run,'已提交',{preparedOnly:true,date,card:'精简模式',mcp:'本地'})
    await Widget.present(surface640(<VStack padding={10} spacing={6}>
      <Text font={small?13:18} fontWeight="bold">Loon Radar</Text>
      <Text font={11} foregroundStyle="#347BDC">{radarLabel+' · 精简模式'}</Text>
      <Text font={11}>{'渲染 '+time}</Text>
      {stamp?<Text font={11}>{'快照 '+stamp+' · '+fmtBytes(snap.stats?.downloadBytes)}</Text>:null}
      {stamp&&!small?<Text font={12}>{'请求 '+(snap.stats?.count??'—')+' · 内存 '+fmtBytes(snap.mm?.usedBytes)}</Text>:null}
      <Text font={10}>{!key?'请运行脚本设置 Key':'仅更新基础信息'}</Text>
    </VStack>),{policy:'after',date:new Date(date)})
    try{receipt532(run)}catch{}
    return
  }
  const fastFirst=!run.tapAt&&(run.cold||run.interrupted||recovery)
  const indices=small?[6,4]:[6,4,1,9]
  let input:Awaited<ReturnType<typeof collect540>>|undefined,error='连接失败'
  try{
    if(!hasKey())throw Error('先运行设置')
    input=await collect540(heavy,fastFirst,indices)
  }catch(e){
    if(e instanceof Error&&['先运行设置','检查授权','检查权限','检查端口'].includes(e.message))error=e.message
  }
  return render540(input,error,indices,fastFirst,tight)
}
// Rendering consumes the prepared snapshot. Never dispatch collection on a rebuild.
async function render540(input:Awaited<ReturnType<typeof collect540>>|undefined,error:string,indices:number[],fastFirst:boolean,tight:boolean){
  const large=heavy,small=family471==='systemSmall'
  const setupURL = Script.createRunURLScheme((Script as any).name || (Script as any).metadata?.name || 'Loon Radar Share 504')
  let uptime:number|undefined,startedAt:number|undefined
  const initialDeadline=fastFirst?run.begin+300000:Infinity
  let mode=error,ok=false
  let stats: any, mm: any, rows: any[] | null = null
  let flow = ''
  let report:any=null
  let routes:string[]=[]
  let stamp=0,old=false,original:any=null
  function applyBase(b:any,first:boolean){
    original=b;startedAt=b.st?.startedAt;uptime=b.st?.uptimeSeconds;rows=b.rows;stats=b.stats;mm=b.mm;report=b.report
    ok=b.complete;old=!ok;stamp=b.when||b.partAt||0
    flow=b.st?.flowMode||''
    if(!first&&!large)routes=indices.map(i=>b.paths?.[i]||'')
    mode=old?(first&&b.when?'缓存':b.times?.stats&&b.times.stats<b.started?'统计缓存':first||stamp?'部分数据':'待刷新'):
      modeName[flow]??'已连接'
  }
  let board:any=input?.board,scope=input?.scope||0
  if(input){routes=input.routes;applyBase(input.base,input.initial)}
  if(!flow)markWidget(run,'基础异常',{mcp:mode,note:'无可用状态'})
  if (mode === '先运行设置' || mode === '检查授权') {
    firstDeadline=Infinity
    await present(<VStack spacing={9} padding={12} widgetURL={setupURL} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
      <Text font={12} fontWeight="bold">{'Loon Radar '+radarLabel}</Text>
      <Image systemName="key.fill" font={20} foregroundStyle={ORANGE}/>
      <Text font={15} fontWeight="semibold" foregroundStyle={T1}>{mode === '检查授权' ? 'Key 授权失败' : 'Loon Radar 未配置'}</Text>
      <Text font={13} fontWeight="semibold" foregroundStyle="#FFFFFF" padding={{horizontal:12,vertical:8}} background={<Capsule fill={BLUE}/>}>设置 MCP Key</Text>
    </VStack>)
    return
  }
  const selected = (index:number) => {
    const node=routes[index]
    if(flow==='direct'||node==='DIRECT')return '直连'
    if(flow==='global'||flow==='proxy')return '全局'
    if(!node)return '—'
    return node.startsWith('REJECT')?'拒绝':regionCode(node)||'代理'
  }
  const mapFrame700={}
  let aligned:any,nativeAfterChange=false
  for(let pass=0;pass<=nativePass660;pass++){
    if(pass){
      if(aligned)applyBase(aligned,false)
      // A layout change and a newer generation may have arrived together.
      // Pin a coherent generation immediately before the last synchronous build.
      if(pass===nativePass660&&!localTest&&original&&newerBase660(original))
        applyBase(latest502(run,original,true),false)
      filter541=undefined;chartInfo=undefined;boardAt=0;pending534=false
    }
    // Align before drawing as well as after asynchronous layers. No new network work.
    if(large&&trial!=='F'&&original&&!original.outage812&&(original.report?.bound780||!original.report&&get('ip'))){
      const updated=alignIP780(original)
      if(updated!==original)applyBase(updated,false)
    }
    firstDeadline=fastFirst&&old&&!original?.when?run.begin+60000:initialDeadline
    selectLayout660()
    // Rebuilds discard the bitmaps, not this attempt's cooldown.
    if(draw760)draw760.used=undefined
    if(!chart550)board=undefined
    const headerState=header551(original,stamp,mode)
    saved812=!small&&!localTest&&!focus550&&original?.outage812&&hasKey()?history812(original):undefined
    if(saved812){
      headerState.mode='历史统计'
      headerState.counterAt680=saved812.at510
      board=undefined
    }
    mode=headerState.mode
    submittedBasic533=ok?stamp:0
    part558=ok?0:stamp
    partialClocks551=ok?{}:{state551:original?.times?.st||0,stat551:original?.times?.stats||0}
    const alignedBase=(early=false)=>{
      if(!sameLayout660()){aligned=original;return false}
      if(!original||pass===nativePass660)return true
      if((early||pass)&&!newerBase660(original)){
        if(large&&original.report?.bound780&&trial!=='F'){
          const updated=alignIP780(original)
          if(updated!==original){aligned=updated;return false}
        }
        return true
      }
      aligned=latest502(run,original,true)
      return original===aligned
    }
    if(large&&trial==='F'){
      assembly528=Date.now();mode555='文字';chartInfo=undefined
      markWidget(run,'实例组装',{basic:submittedBasic533,sample:original?.started,stat:stats?.at510,kind:stats?.kind525,layout:mode555,rebuilt:!!pass})
      const time=(at:number)=>at?new Date(at).toLocaleTimeString('zh-CN',{hour12:false}):'暂无'
      const view=<VStack spacing={7} padding={10}>
        <Text font={16} fontWeight="bold">{'Loon Radar '+radarLabel}</Text>
        <Text font={15}>{run.size+' · '+slot+' · F · '+code528}</Text>
        <Text font={14}>{'启动 '+time(run.begin)}</Text>
        <Text font={14}>{(ok?'快照 ':'分项 ')+time(stamp)}</Text>
        <Text font={14}>{'请求 '+(stats?.count??'暂无')}</Text>
      </VStack>
      if(await present(view,true,original,alignedBase))return
      continue
    }
    const exit=groupLabel(rows)
    const needsGroup=exit==='请选组'
    const session=stats?null:original?.st
    const splitBytes=session?.downloadBytes!=null&&session?.uploadBytes!=null
    const aggregate=!splitBytes&&session?.totalBytes!=null
    const connected=session?.connections!=null
    const totals=()=>({
      aggregate,connected,active,memRatio,memory:fmtBytes(memUsed),count:saved812?.count??pick(stats,'count')??session?.connections,
      download:fmtBytes(saved812?.downloadBytes??pick(stats,'downloadBytes')??(aggregate?session.totalBytes:splitBytes?session.downloadBytes:undefined)),
      upload:fmtBytes(saved812?.uploadBytes??pick(stats,'uploadBytes')??(splitBytes?session.uploadBytes:undefined))
    })
    const active = pick(stats?.statuses,'active') ?? (stats?.statuses ? 0 : undefined)
    const result=measurement(rows),downTest=speedReading(rows)
    latencyAt492=result.at
    if(!small)sync491={rev:downTest.revision,reason:downTest.reason,sampleAt710:'sampleAt710' in downTest?downTest.sampleAt710:undefined}
    // A previous same-route success can still look valid until Keychain changes propagate.
    lightRetry551=!!run.lightRev551&&!(downTest.revision>=run.lightRev551)
    if(lightRetry551)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
    const delay=needsGroup?'—':result.value==='点刷新'?'待测速':result.value
    const delayTint=!/ms$/.test(delay)||result.age>=1?T2:parseInt(delay)<=100?GREEN:parseInt(delay)<=200?BLUE:parseInt(delay)<=400?ORANGE:RED
    const memUsed = pick(mm,'usedBytes'), avail = pick(mm,'availableBytes')
    const memRatio = memUsed !== undefined && avail !== undefined && memUsed + avail > 0 ? memUsed / (memUsed + avail) : undefined
    const assemblingV53=(layout:string)=>{
      coverage=resultTimes(report)
      markWidget(run,'实例组装',{basic:submittedBasic533,sample:original?.started,stat:stats?.at510,kind:stats?.kind525,
        rebuilt:!!pass,repeat600:original?.repeat600,rankWait600:input?.rankWait600,dataReady600:input?.dataReady600,direct540:original?.direct540,split:stats?.split553,reuse:original?.reused,layout,board:board?.at,ip:report?.ipWhen,
        pending:!!board&&(board.partial||!!board.retryMissing),platform:Math.max(0,...coverage.slice(0,12)),
        speed:sync491?.rev,latency:latencyAt492})
      assembly528=Date.now()
    }
    if(large||mediumMap550){
      if(chart550&&hasKey()&&stats){
        scope=flowScope();filter541=scope+3*Number(!!includeDirectV53())
        const fits=(b:any)=>b&&b.kind525===stats.kind525&&b.id===stats.neId&&b.scope===scope&&b.at<=stats.at510
        if(!fits(board))board=undefined
        const cached=savedBoard(scope,!!original?.complete)
        if(cached&&fits(cached)&&Date.now()-cached.at<7200000&&(scope!==0||cached.at>=stats.at510||(cached.rawDown??cached.down)<=stats.downloadBytes&&(cached.rawUp??cached.up)<=stats.uploadBytes)&&(!board||cached.at>=board.at))board=cached
        if(board&&!board.partial&&board.scope===0&&board.at===stats.at510){stats={...stats,downloadBytes:board.rawDown??board.down,uploadBytes:board.rawUp??board.up}}
      }
      if(!stats)board=undefined
      if(chart550&&hasKey()&&original?.times?.st&&!original.complete&&flowScope()===0){
        const sub=savedBoard(0,true)
        if(sub?.independent570&&sub.partial&&sub.tunnel570===original.st?.startedAt&&sub.at<=original.times.st&&
           (!stats||sub.id===stats.neId&&sub.kind525===stats.kind525&&sub.at>stats.at510)){
          scope=0;filter541=3*Number(!!includeDirectV53());board=sub
        }
      }
      if(chart550&&fastFirst&&!board)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
      const slow=Date.now()-run.begin>3500
      const syncLight=!!run.handoff546&&run.source!=='下载轻测'&&lightDelivery546()
      const compactRetry=!standard620&&(run.staleTap||restoring610)&&trial==='B'&&!focus550
      const light=!standard620&&(trial==='C'||syncLight||portrait&&(preset===1||slow||!run.tapAt&&(run.interrupted||run.cold&&!recovery&&!original?.complete)))
      const stable=portrait&&(preset===1||light&&trial!=='C')
      if(portrait&&(fastFirst||run.staleTap)&&preset===0)firstDeadline=Math.min(firstDeadline,Date.now()+120000)
      mode555=data620?'轻量数据':trial==='D'?'只读':trial==='E'?'本地':stable?'稳定':light?'轻量':restoring610?'恢复后原布局':compactRetry||standard620&&run.staleTap?'旧画面重提':run.handoff546?'维护直读':'标准'
      const single=chart550&&preset!==1&&flowParameter!=='classic'&&(flowParameter==='summary'||!classic561())
      if(!original?.outage812&&(mediumMap550||!report?.bound780&&!report?.ip&&!!original&&!report?.routeUnverified&&!!get('manual451.ipRoutes558'))){
        const matched=mediumIP558(original)
        if(matched)report={...report,...matched,cached:matched.cached||report?.ipWhen===matched.ipWhen&&report.cached}
        else if(report&&!report.routeUnverified&&!original?.complete)report={...report,routeUnverified:true}
      }
      ipHistory580=report?.ip&&report.cached&&report.matched570&&!report.routeUnverified?report.ipWhen:0
      ipSample560=report?.ip&&!report.cached&&!report.routeUnverified&&!report.ipError&&
        report.ipWhen>0&&report.ipWhen<=Date.now()?report.ipWhen:0
      assemblingV53(data620?mode555:mode555+(focus550?' · 独立地图':display550.style==='info'?' · 综合信息':' · 地图增强')+(chart550?(single?' · 分色':' · 双行'):''))
      if(!data620&&light&&preset!==1)markWidget(run,'轻量渲染',{note:'保留流量及平台数据，简化图标'})
      boardAt=board?.at||0
      pending534=!!(board?.partial||board?.retryMissing)
      // A full-size dashboard already has one expanding root. Attach the
      // host background there like portrait, including a native retry.
      const rootCanvas=family471==='systemLarge'&&display550.style==='map'&&trial==='B'&&!compact484
      const props={...headerState,clock813,motion813,mapFrame700,mediaPanel:param550?.media,canvas640:standard620||rootCanvas?canvas640():undefined,display550,mini550:mediumMap550,instanceCode:!chart550&&code528?slot+' '+code528:undefined,frame532:run.begin,light,compactRetry,stable,slot,uptime,startedAt,portrait,rows,delay,setupURL,stamp,health:healthLevel(stamp,old),report,result,downTest,...totals()}
      const sample=stats?.at510||stamp
      const plan:LayerPlan700={}
      const prior=(run as any).priorView760
      // A rapid duplicate must still present a complete interactive view.
      // Rebuild it natively instead of allocating the same passive layers.
      // A second delivery in the same slot still needs its own receipt.
      // Keep new batches, changed samples and direct interactions independent.
      const batch805=run.source==='维护同步'&&run.id&&run.id===run.handoff546?.id&&
        !run.handoff546?.partAt&&prior?.batch805===run.id&&prior.deadline805>run.begin
      const regular805=!run.id&&!run.handoff546&&run.source==='常规'&&prior?.latest803&&run.targetAt>run.begin
      const echo803=(standard620||run.size==='大'&&!compact484)&&!pass&&!transition630&&!restoring610&&trial==='B'&&
        !run.tapAt&&!run.cold&&!run.interrupted&&(regular805||batch805)&&
        original?.complete&&original.reused&&prior.basic===original.when&&
        prior.stat===sample&&prior.bridge>=prior.at&&prior.end>=prior.bridge&&
        prior.end<=run.begin&&run.begin-prior.end<=2000
      // A recently presented large sibling with this exact generation is
      // a useful resize hint, not an identity proof. Retain all controls and
      // the full portrait layout, omitting only the optional image passes.
      const sibling808=standard620&&trial==='B'&&!pass&&!transition630&&!restoring610&&!run.tapAt&&
        !run.id&&original?.complete&&original.reused&&!echo803?get('post452大'):null
      const resize808=!!(sibling808?.version===run.version&&sibling808?.slot===slot&&sibling808.card&&
        !sibling808.fallback&&sibling808.basic===original?.when&&sibling808.returnedAt<=run.begin&&
        run.begin-sibling808.returnedAt<=8000)
      // Default portrait uses no asynchronous renderer. Preserve the other trials
      // and older hosts, as well as the exact layout and native interaction areas.
      let direct810=false
      if(standard620&&trial==='B'&&!rejectedInRun)try{direct810=!!(Runtime620 as any).SVG}catch{}
      const native=direct810||resize808||echo803||nativeAfterChange||rejectedInRun||pass===nativePass660
      // A stale-screen tap or a material jump after a long gap is worth one
      // bounded map draw on large. Keep routine wakes and diagnostic modes native.
      const catching=prior?.stat>0&&prior.stat<=run.begin&&sample-prior.stat>=900000&&
        prior.end>=prior.bridge&&prior.bridge>=prior.at&&prior.end<=run.begin&&original?.complete
      const largeMap=!portrait&&!native&&trial==='B'&&!light&&!compact484&&
        display550.style==='map'&&!!report?.ip&&(run.staleTap||(run as any).reshow531||catching)
      // The final pass is synchronous and never allocates renderer layers.
      // Prepare the large dashboard here as well. A deferred <Radar> would
      // otherwise read the map and build the paths after the last clock check.
      let view:any
      if(data620)view=dataView620(props,board,original)
      else if(largeMap)view=await standardView620(props,board,sample,single,pass,alignedBase,plan,true)
      else if(!chart550)view=heavy?Radar(props):<Radar {...props}/>
      else if(native&&standard620){
        const sheet814:Sheet814|undefined=direct810&&renderChoice814===2&&!pass&&
          !transition630&&!restoring610&&!run.tapAt&&!pending610?.retry&&single&&
          !!original?.complete&&!!board&&!rejectedInRun?{}:undefined
        view=nativeStandard660(direct810?{...props,atlas813,icons813,flat810:true,render814:renderChoice814,sheet814}:props,board,sample,single,pass)
        if(sheet814&&typeof view==='function'){
          await passive814(sheet814,plan)
          // The submit path checks the clocks, layout, scope and measurements
          // again. Never paint a second copy after a late host result.
          view=view()
        }
        if(direct810&&chartInfo){
          chartInfo.svg810=!!(mapFrame700 as any).svg810
          if((mapFrame700 as any).local810)chartInfo.local810=true
          if((mapFrame700 as any).warm812)chartInfo.warm812=true
          chartInfo.note630='直绘'
          if(atlas813!==undefined){
            chartInfo.render814=renderChoice814
            if(renderChoice814===2&&!chartInfo.note814)
              chartInfo.note814=sheet814?'保留原生，布局未匹配':'保留原生，交互、分项或重对齐'
            chartInfo.atlas813=atlas813
            const tile=mapFrame700 as any
            chartInfo.pass813=4
            chartInfo.leaf813=tile.leaf813
            chartInfo.controls813=controlMode()
            chartInfo.motion813=motion813
            chartInfo.icons813=icons813
            if(icons813===1){
              chartInfo.triedIcons813=tile.triedIcons813||0
              chartInfo.loadedIcons813=tile.loadedIcons813||0
              if(tile.skipIcons813)chartInfo.skipIcons813=true
            }
            chartInfo.clock813=clock813
            if(tile.stage813)chartInfo.stage813=tile.stage813
            if(tile.path813)chartInfo.path813=true
            if(tile.tile813){chartInfo.tile813=true;chartInfo.warm813=!!tile.warm813}
            if(tile.tileMs813!=null)chartInfo.tileMs813=tile.tileMs813
          }
          if(chartInfo.svg810||chartInfo.tile813||chartInfo.loadedIcons813||chartInfo.sheet814)plan.native=()=>nativeStandard660(props,board,sample,single,pass)
        }
        if(resize808&&chartInfo)chartInfo.note630='跨尺寸同快照 · 保留原生'
        if(echo803&&chartInfo)chartInfo.note630=batch805?'同批维护复用 · 保留原生':'连续启动 · 保留原生'
      }
      else view=await standardView620(props,board,sample,single,pass,alignedBase,plan)
      // A canceled pass cannot publish stale data or consume the final attempt.
      if(view==null){board=undefined;continue}
      if(chartInfo&&typeof props.count==='number'&&Number.isSafeInteger(props.count))chartInfo.count810=props.count
      if(await present(view,true,original,()=>{
        if(!alignedBase()){board=undefined;return false}
        // Speed tests are independent of the shared snapshot. A button can
        // finish during an async draw, even on the same route and generation.
        if(plan.waited){
          const lag=measurement(rows),latest=speedReading(rows)
          if(lag.at!==result.at||lag.value!==result.value||latest.revision!==downTest.revision||
             latest.reason!==downTest.reason||latest.value!==downTest.value){
            aligned=original;nativeAfterChange=true
            return false
          }
        }
        if(board?.independent570){
          const fresh=savedBoard(0,true)
          if(!hasKey()||!fresh?.independent570||fresh.at!==board.at||fresh.id!==board.id||changedFilter541()){
            if(pass===nativePass660)throw Error('数据范围已变化')
            board=undefined;return false
          }
        }
        if(!pass&&chart550&&!board?.independent570&&!original?.complete&&original?.times?.st&&flowScope()===0){
          const incoming=savedBoard(0,true)
          if(incoming?.independent570&&incoming.at<=original.times.st&&incoming.at>(stats?.at510||0)&&
             incoming.tunnel570===original.st?.startedAt&&(!stats||incoming.id===stats.neId&&incoming.kind525===stats.kind525))return false
        }
        if(!chart550||!original||!stats)return true
        if(changedFilter541()){
          if(pass===nativePass660)throw Error('数据范围已变化')
          board=undefined
          return false
        }
        if(pass||board?.independent570)return true
        const pending=stats.at510&&(!board||board.at<stats.at510||board.partial||board.retryMissing)
        const arrived=pending?savedBoard(scope):null
        if(arrived&&arrived.scope===scope&&arrived.id===stats.neId&&arrived.kind525===stats.kind525&&
           arrived.at===stats.at510&&arrived.at<=Date.now()&&Date.now()-arrived.at<7200000&&
           !arrived.drift&&!arrived.partial&&!arrived.retryMissing){board=arrived;return false}
        return true
      },plan.native,rootCanvas,echo803))return
      continue
    }
    mode555=small?'小号':'中号'
    assemblingV53(mode555)
    const header = <PanelHeader {...headerState} slot={slot} instanceCode={code528?slot+' '+code528:undefined} frame532={run.begin} startedAt={startedAt} uptime={uptime} small={small} setupURL={setupURL} health={healthLevel(stamp,old)} stamp={stamp}/>
    const groupCell=needsGroup?<Link url={setupURL} frame={compactColumn}><Cell icon="gearshape" label="测速组" value={rows?'选择 ›':'待连接'} color={BLUE}/></Link>:<Cell icon="globe" label="测速组" value={exit} color={GREEN} />
    const latency=()=><Cell icon="bolt.fill" label="测延迟 ›" value={delay} color={delayTint}/>
    const delayCell=needsGroup?<Cell icon="bolt.fill" label="节点延迟" value="—" color={T2}/>:tapControl('latency',()=><Button buttonStyle="plain" frame={compactColumn} intent={RefreshIntent(undefined)}>{latency()}</Button>,latency)
    const mediumRows=()=>{
      const display={family:family471,slot,stamp,frame:run.begin}
      const hint=lightHint549(family471,slot,downTest)||''
      const speed=mediumDownload558(downTest,hint)
      const ipSample=original?.outage812?null:mediumIP558(original)
      ipHistory580=ipSample?.ip&&ipSample.cached&&ipSample.matched570?ipSample.ipWhen:0
      ipSample560=ipSample?.ip&&!ipSample.cached?Number(ipSample.ipWhen)||0:0
      if(ipSample?.ipChecked){
        coverage[12]=ipSample.ipChecked
      }
      const purity=mediumPurity558(ipSample)
      const speedCell=()=><Cell icon="arrow.down.circle.fill" label={speed.label||'下载轻测 ›'} value={speed.value}
        color={BLUE} valueColor={speed.color}/>
      const ipCell=()=><Cell icon="shield.lefthalf.filled" label="IP 纯净度 ›" value={purity.value} color={theme500.purple} valueColor={purity.color}/>
      const statsRow=statistics558(totals(),compact558.strip)
      const network=<HStack spacing={compact558.narrow?4:ui542.gap}>
        {groupCell}
        {delayCell}
        {needsGroup?<Cell icon="arrow.down.circle.fill" label="下载轻测" value="—" color={T2} valueColor={T2}/>: tapControl('download',()=><Button buttonStyle="plain" frame={compactColumn} intent={DownloadIntent(display)}>{speedCell()}</Button>,speedCell)}
        {tapControl('ip',()=><Button buttonStyle="plain" frame={compactColumn} intent={IPRefreshIntent(display)}>{ipCell()}</Button>,ipCell)}
      </HStack>
      return <VStack spacing={compact558.gap} padding={{vertical:compact558.edge,horizontal:compact558.narrow?10:12}}
        frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
        {header}{statsRow}{network}{iconRow}
      </VStack>
    }
    const service = (index:number, group: string, symbol: string, color: any, file?: string) => (
      <Cell platform icon={symbol} label={group} color={color} file={file} value={selected(index)}/>
    )
    const ai = service(0,'ChatGPT','sparkles',BLUE,'6448311069.jpg')
    const yt = service(1,'YouTube','play.fill',RED,'544007664.jpg')
    const iconRow = !small&&<HStack spacing={compact558.narrow?4:ui542.gap}>{ai}{yt}{service(2,'Disney+','play.fill',BLUE,'1446075923.jpg')}{service(3,'DeepSeek','globe',GREEN,'6737597349.jpg')}</HStack>
    const view = small ? (
      <VStack spacing={tight?3:6} padding={{horizontal:tight?6:9,vertical:tight?5:8}} widgetURL={setupURL} frame={{maxWidth:'infinity', maxHeight:'infinity'}}>
        {header}
        <HStack spacing={5}>
          {groupCell}
          {delayCell}
        </HStack>
        <HStack spacing={5}>{ai}{yt}</HStack>
      </VStack>
    ) : mediumRows()
    if(await present(view,true,original,alignedBase))return
  }
  throw Error('数据范围已变化')
}
const tones542:(typeof BLUE)[]=[
 {light:'#0DA2B7',dark:'#42D0E7'},{light:'#495FC5',dark:'#8998FF'},
 {light:'#8562D9',dark:'#B49AFF'},{light:'#D74F76',dark:'#FF7995'},
 {light:'#13A27A',dark:'#44D1A3'},{light:'#A26A49',dark:'#E49D73'},
 {light:'#DE8125',dark:'#FFB45A'}]
const direct542:typeof BLUE={light:'#298BE8',dark:'#61AEFF'}
const others542:typeof BLUE={light:'#728AA8',dark:'#94AACA'},unknown542:typeof BLUE={light:'#B4C4D9',dark:'#5E7493'}
void main().catch(async(error)=>{
  if(rescue610){recordCard610(rescue610,{failed:Date.now()});return}
  if(!supported||testing)return
  const changed=error?.message==='数据范围已变化'
  try{markWidget(run,'执行异常',changed?{note:'数据范围已变化，等待刷新',basic:0,mcp:'部分成功'}:{note:'渲染异常，已尝试简化界面'})}catch{}
  try{
    const date=Date.now()+(changed?60000:300000)
    try{markWidget(run,'已提交',{preparedOnly:true,date,fallback:true})}catch{}
    await Widget.present(surface640(<VStack padding={12} spacing={6}><Text font={13} fontWeight="bold">{'Radar '+radarLabel}</Text><Text font={12} foregroundStyle="#CE5246">{changed?'数据范围已变化 · 等待刷新':'界面提交异常 · 简化视图'}</Text><Text font={10}>请打开 Loon Radar Share 504 查看刷新记录</Text></VStack>),{policy:'after',date:new Date(date)})
    try{receipt532(run)}catch{}
  }catch{try{markWidget(run,'简化提交失败',{note:'未确认提交'})}catch{}}
}).finally(() => {releaseReads740?.();Script.exit()})
// The portrait branch constructs the node chart separately. Keep the shared metrics
// and platform sections even if one traffic record cannot be displayed.
type Block620=(key:string,width:number,view:any,height?:number)=>any
const table620=(block:Block620|undefined,w:number,body:any)=>block?block('排行',w,body):()=>body
// One per-frame render plan, even after a local alignment. Only passive
// blocks are rasterized. The five native controls, links and clock stay live.
let renderEnd630=0,rendererTimedOut630=false,remaining660=760000
// Reuse the last measured cost to skip layers that cannot fit on a rebuild.
const drawn660:Record<string,number>={}
function nativeStandard660(props:any,board:any,stamp:number,single:boolean,pass:number){
 const view=portraitView534(props,board,stamp,single)
 Object.assign(chartInfo!,{request630:transition630||undefined,rescue630:restoring610?pending610.id:undefined,
    pass630:pass||undefined,route630:'原生',note630:'本轮原生收尾',layers620:rejectedInRun?'原生重试':undefined})
 return view
}
type LayerPlan700={waited?:boolean,native?:()=>any}
type Layer700={width:number,view:any,height?:number,bitmap?:any}
// Scoped to a single widget execution, including local realignment passes.
type LayerHistory710={miss710?:Record<string,string>,native710?:string,draw760?:Draw760,unusable770?:number}
async function standardView620(props:any,board:any,stamp:number,single:boolean,pass:number,current:(early:boolean)=>boolean,plan:LayerPlan700,largeMap=false){
 if(!largeMap&&!standard620)return portraitView534(props,board,stamp,single)
 const history:LayerHistory710=props.mapFrame700
 // Keep direct taps and recovery passes eligible for their existing probes.
 // Routine native deliveries need neither deferred blocks nor a layer registry.
 const handoff809=!largeMap&&!pass&&!transition630&&!restoring610&&!run.tapAt&&
   trial==='B'&&run.source==='维护同步'&&run.id&&run.id===run.handoff546?.id&&
   run.handoff546?.origin==='外部维护'&&!run.handoff546.partAt
 if(!largeMap&&trial==='B'&&!pass&&!transition630&&!restoring610&&!run.tapAt&&!history.draw760&&!history.native710){
   const previous=(run as any).priorView760?.render
   const tick=Date.now(),cool=cooling760(previous?.until,tick)
   const kept=holds808(previous,tick)
   if(cool||handoff809&&kept){
     const native=nativeStandard660(props,board,stamp,single,pass)
     chartInfo!.note630=cool?'合成退避 · 保留原生':'近期图层拒绝 · 维护直读保留原生'
     history.draw760=draw760={attempts:0,hold808:kept,...(cool?
       {until:previous.until,tried804:previous.tried804,stage:'暂用原生'}:{})}
     return native
   }
 }
 const mixed=!largeMap&&mixed630(slot)
 const inputs=new Map<string,Layer700>()
 const block620:Block620=(key,width,view,height)=>{
   if(largeMap&&key!=='地图')return ()=>view
   const input:Layer700={width,view,height}
   inputs.set(key,input)
   return ()=>input.bitmap??input.view
 }
 const prepared=largeMap?Radar({...props,block620}):portraitView534({...props,block620},board,stamp,single)
 const compose=typeof prepared==='function'?prepared:()=>prepared
 if(largeMap&&!inputs.size)return compose()
 // Large has no ranking. Keep its draw report separate from chart diagnostics.
 const chart:NonNullable<typeof chartInfo>=largeMap?{rows:0,segments:0,ms:0}:chartInfo!
 const prior=(run as any).priorView760?.render
 const now=Date.now()
 const state:Draw760=history.draw760??{attempts:0,large:largeMap||undefined,hold808:holds808(prior,now)}
 history.draw760=draw760=state
 state.used=undefined
 // A failure in this slot is scoped to the current version and expires
 // from the failed attempt, not from the last skip. Do not extend on echoes.
 if(!state.attempts&&cooling760(prior?.until,now)){
   state.until=prior.until
   state.tried804=prior.tried804
   state.stage='暂用原生'
 }
 // Only an actual stale header tap can challenge a native portrait receipt.
 // A 5-minute timeout is never bypassed. Try a single small, passive table
 // only in the middle of a 15-minute cooldown and retain the old expiry.
 const last804=(run as any).priorView760
 const left804=(state.until||0)-now
 const probe804=!largeMap&&standard620&&trial==='B'&&!pass&&!restoring610&&!transition630&&
   run.source==='基础按钮'&&run.tapAt>0&&run.tapAt<=run.begin&&run.begin-run.tapAt<=300000&&run.staleTap&&last804?.native804&&
   last804.end>=last804.bridge&&last804.end<=run.tapAt-3000&&
   !state.tried804&&!state.attempts&&left804>300000&&left804<=780000&&
   chart.rows>0&&inputs.has('排行')
 chart.request630=transition630||undefined
 if(restoring610)chart.rescue630=pending610.id
 chart.pass630=pass||undefined
 chart.route630='原生'
 if(!renderEnd630)renderEnd630=Math.min(run.begin+4650,now+(largeMap?180:560))
 // A user-visible handoff should not be the probe for a renderer that
 // recently rejected this slot. Never renew the layer hold on a read.
 // Ordinary wakes and deliberate checks still probe on the original schedule.
 const handoff808=handoff809&&!probe804&&state.hold808
 if(history.native710)chart.note630=history.native710
 else if(!probe804&&cooling760(state.until,now))chart.note630='合成退避 · 保留原生'
 else if(handoff808)chart.note630='近期图层拒绝 · 维护直读保留原生'
 else if(w528>460||h528>760)chart.note630='尺寸保护'
 else if(rendererTimedOut630||renderEnd630-Date.now()<40)chart.note630='剩余时间不足'
 else{
   // Some host versions expose a lazy bridge. Resolving that member may
   // throw before toUIImage is invoked. The native tree is ready either way.
   if(probe804){
     state.tried804=true
     state.stage='旧页复查'
     chart.note630='旧页点击 · 单次排行复查'
     renderEnd630=Math.min(renderEnd630,now+180)
   }
   let renderer:any
   try{
     renderer=(Runtime620 as any).ImageRenderer
     if(typeof renderer?.toUIImage!=='function'){
       chart.note630='宿主未提供合成'
       return compose()
     }
   }catch{
     state.stage='合成接口不可用';if(!probe804)state.until=Date.now()+900000
     chart.note630='合成接口不可用 · 保留原生'
     return compose()
   }
   let firstLayer=true,unusable=history.unusable770||0
   const used:string[]=[],failed:string[]=[]
   // A repeated old-view tap after a layered submission selects a smaller
   // image footprint for this slot. All content and all controls remain.
   const services=props.mediaPanel?'流媒体':'AI'
   const order=largeMap?['地图']:probe804?['排行']:mixed?['排行',services]:['地图','排行',services,'统计','出口']
   for(const key of order){
     const input=inputs.get(key)
     if(!input)continue
     if(renderEnd630-Date.now()<35){failed.push('时间不足');break}
     const hold=state.hold808?.[key],rejectedAt808=hold?.at
     if(!probe804&&hold&&now-hold.at<hold.wait){
       state.skipped808=state.skipped808?state.skipped808+'、'+key:key
       continue
     }
     const {width,view}=input
     // A statistics handoff may discard a pass just after the map was
     // drawn. Reuse only this run's exact map view at the same output width.
     const map=key==='地图'?props.mapFrame700:null
     if(map?.bitmap&&map.view===view&&map.width===width){
       input.bitmap=map.bitmap;used.push(key);unusable=0;continue
     }
     const miss=history.miss710?.[key]
     if(miss){failed.push(key+miss);continue}
     if(!(width>0&&width<=460)){failed.push(key+'宽度受限');continue}
     if(remaining660<(input.height?4*width*input.height:drawn660[key]??40*width)){failed.push(key+'像素不足');continue}
     let reason='',stage='构建视图',oversize=false
     try{
       // A map has a known finite crop. Pass that height to the renderer
       // instead of asking the host to infer it from oversized vector paths.
       const fixed=input.height
       const content=<VStack spacing={0} frame={fixed?{width,height:fixed}:{width}}>{view}</VStack>
       plan.waited=true
       // An elapsed alarm cannot cancel native drawing. Distinguish it from
       // an explicit empty result and never start a second outstanding draw.
       state.attempts++
       stage='宿主调用'
       // Handle a rejected renderer promise separately from a timer or an
       // exception in the surrounding bridge. Never persist the exception.
       const job=Promise.resolve(renderer.toUIImage(content,{scale:2,opaque:false})).then(
         image=>({image,rejected:false,why:""}),e=>({image:undefined,rejected:true,why:reject809(e)}))
       stage='异步返回'
       const rendered=await within(job,renderEnd630)
       stage='图片校验'
       if(!rendered||Date.now()>=renderEnd630){
         rendererTimedOut630=true
         state.stage='合成超时';if(!probe804)state.until=Date.now()+300000
         failed.push(key+'超时');break
       }
       if(rendered.rejected){
         state.stage='异步返回'
         const issue=key+' '+rendered.why
         state.issue809=state.issue809?state.issue809+'、'+issue:issue
         if(!probe804){
           const held=state.hold808??(state.hold808={})
           // Quarantine just the failed portrait map. Keep the native
           // map in place. Other blocks retain their independent budgets.
           const map809=key==='地图'&&!largeMap
           const wait=map809?(rejectedAt808?3600000:1800000):rejectedAt808&&key!=='地图'?1800000:900000
           held[key]={at:Date.now(),wait,reason809:rendered.why}
         }
         state.reject806=state.reject806?state.reject806+'、'+key:key
         // One failed layer may leave four usable ones. Stop on the first
         // rejection only when the same slot recently entered a cooldown
         // after multiple rejections and the same leading layer fails again.
         const last=last804?.trace805?.cause
         if(!probe804&&!largeMap&&!used.length&&state.attempts===1&&
            rejectedAt808&&now-rejectedAt808<3600000){
           state.repeat807=key;failed.push(key+'再次异步拒绝')
           // Avoid reopening several expensive images on a repeat refusal.
           // The failing layer alone cools down, not the other blocks.
           history.native710='保留原生 '+failed.join('、')+' · 本轮停止合成'
           break
         }
         if(!probe804&&!largeMap&&key!=='地图'&&!used.length&&state.attempts===1&&
            last?.stage==='异步返回'&&last.until<=now&&now-last.until<900000&&
            (last.reject806?.startsWith(key+'、')||last.repeat807===key)){
           state.repeat807=key;failed.push(key+'再次异步拒绝')
           state.until=Date.now()+900000
           history.native710='保留原生 '+failed.join('、')+' · 本轮停止合成'
           break
         }
         reason='合成异常'
       }else{
         const image=rendered.image
         const iw=image?.width,ih=image?.height
         if(!image)reason='空结果'
         else if(!(iw>0&&ih>0&&Number.isFinite(iw)&&Number.isFinite(ih)))reason='尺寸无效'
         else{
           const measured=Math.round(width*ih/iw*2)/2
           const height=fixed||measured
           if(Math.abs(width*2-iw)>2&&Math.abs(width-iw)>1)reason='宽度不符'
           else if(!(measured>=10&&measured<=h528*.6)||fixed&&Math.abs(measured-fixed)>1)reason='高度受限'
           // A rejected image was still allocated. Charge its reported size
           // before building the Image or considering another draw.
           // Some hosts report point dimensions even at scale 2. Count the
           // actual reported height on rejection, not an expected crop.
           const points=Math.abs(width-iw)<=1
           const allocated=iw*ih*(points?4:1)
           const pixels=reason?allocated:Math.max(4*width*height,allocated)
           if(pixels>remaining660&&!reason)reason='像素不足'
           // A malformed result taking most of the remaining allowance is
           // enough to stop. A second unbounded probe could exceed the budget.
           oversize=!!reason&&pixels>remaining660/2
           remaining660=Math.max(0,remaining660-pixels)
           if(!reason){
             stage='构建图片'
             if(state.hold808)delete state.hold808[key]
             input.bitmap=<Image image={image} resizable frame={{width,height}}/>
             if(map&&map.view===view){map.bitmap=input.bitmap;map.width=width}
             drawn660[key]=pixels;used.push(key)
           }
         }
       }
     }catch{reason='合成异常';state.stage=stage}
     if(reason){
       failed.push(key+reason)
       if(probe804){state.stage=reason==='合成异常'?stage:reason;break}
       if(largeMap){
         state.stage=state.stage||reason;state.until=Date.now()+900000
         // An aligned retry in this execution must keep the native view.
         history.native710='保留原生 '+failed.join('、')
       }
       const misses=history.miss710??(history.miss710={})
       misses[key]=reason
       // A working map does not guarantee support for subsequent subtrees.
       // Keep a good layer, but stop probing after two consecutive failures.
       if(reason!=='像素不足'&&(++unusable>=2||oversize)){
         state.stage=state.stage||reason;state.until=Date.now()+900000
         history.native710='保留原生 '+failed.join('、')+' · 本轮停止合成'
         break
       }
       if(!remaining660)break
     }else unusable=0
     // One early checkpoint per pass. A sibling may publish during the first
     // asynchronous draw. Leave the full scope validation to the submit path.
     if(firstLayer&&!current(true)){
       history.unusable770=unusable
       return null
     }
     firstLayer=false
   }
   history.unusable770=unusable
   if(used.length){
     chart.route630=mixed?'混合':'分层'
     state.used=chart.layers620=used.join('、')
     // Reuse this frame's original subtrees on a rejected layered submit.
     plan.native=()=>{
       for(const input of inputs.values())input.bitmap=undefined
       props.mapFrame700.bitmap=undefined
       return compose()
     }
   }
   if(failed.length)chart.note630=history.native710||'保留原生 '+failed.join('、')
 }
 return compose()
}
// Passive sections only. Buttons, links, the map and live clock always
// remain native. One request per run, two appearances, no private raster
// written to disk. This is a separate, reversible experiment on the same
// five sections as the ordinary column.
type Strip814={width:number,source:JSX.Element,label:string,ready?:JSX.Element}
type Sheet814={totals?:Strip814,table?:Strip814,metricsHeight?:number}
function strip814(sheet:Sheet814,name:'totals'|'table',width:number,source:JSX.Element,label:string){
 const part:Strip814={width,source,label}
 sheet[name]=part
 return ()=>part.ready??source
}
async function passive814(sheet:Sheet814,plan:LayerPlan700){
 const c=chartInfo,t=sheet.totals,g=sheet.table,h=sheet.metricsHeight
 if(!c||c.error)return
 if(!t||!g||!h||!g.label){c.note814='保留原生，排行布局';return}
 const before=Date.now()
 const prior=(run as any).priorView760
 const until=prior?.holdSheet814
 if(Number.isSafeInteger(until)&&before<until&&until-before<=3600000){
   c.holdSheet814=until;c.note814='保留原生，合成冷却中'
   return
 }
 const end=Math.min(run.begin+4450,before+300)
 if(end-before<100){c.note814='保留原生，余时不足';return}
 // The host may report fractional points. The board already uses
 // dimension528 (floor). Give the offscreen stats strip exactly that
 // same grid. Do not round the two strips independently or resize the
 // original native controls and content when drawing is skipped.
 const width=w528-24
 const bounds814=width<270||width>380||h528<510?'区域尺寸':
   !Number.isFinite(t.width)||t.width<width||t.width>=width+1||g.width!==width-16?'分区宽度':
   !Number.isSafeInteger(h)||h<1||!Number.isSafeInteger(c.rows)||c.rows<1||c.rows>7?'排行尺寸':
   2*width*4*(h+2+54+23*c.rows)>824000?'像素上限':''
 if(bounds814){
   c.note814='保留原生，'+bounds814+' '+w528+'×'+h528
   return
 }
 const room=(threshold=12)=>{
   try{
     const available=typeof Device==='undefined'?0:Device.availableMemory
     return Number.isFinite(available)&&available>=threshold*1024*1024
   }catch{return false}
 }
 if(!room()){c.note814='保留原生，余量保护';return}
 const refuse=(why:string)=>{
   c.note814='保留原生，'+why
   c.holdSheet814=before+3600000
   t.ready=undefined;g.ready=undefined
 }
 try{
   const host=Runtime620.ImageRenderer
   if(typeof host?.toPNGData!=='function'||typeof UIImage==='undefined'||typeof UIImage.fromData!=='function'){
     refuse('宿主未提供绘图');return
   }
   // Two one-point rails check dimensions, theme propagation and crop
   // alignment before using either half. The rails never reach the screen.
   const pane=(colorScheme:'light'|'dark')=><VStack spacing={0} frame={{width}} environments={{colorScheme}}>
     <RoundedRectangle cornerRadius={0} frame={{width,height:1}} fill={theme500.ink}/>
     <VStack spacing={0} frame={{width,height:h}}>{t.source}</VStack>
     <RoundedRectangle cornerRadius={0} frame={{width,height:1}} fill={theme500.ink}/>
     <VStack spacing={0} frame={{width:g.width}}>{g.source}</VStack>
   </VStack>
   const imageView=<HStack spacing={0} alignment="top" frame={{width:2*width}}>{pane('light')}{pane('dark')}</HStack>
   plan.waited=true
   const task=Promise.resolve(host.toPNGData(imageView,{scale:2,opaque:false}))
     .then(data=>({data,failure:''}),e=>({data:null,failure:reject809(e)}))
   const result=await within(task,end)
   if(!result||Date.now()>=end){refuse('合成超时');return}
   if(!room(9)){refuse('合成后余量不足');return}
   if(!result.data){refuse(result.failure?'绘图拒绝 · '+result.failure:'无绘图结果');return}
   if(!(result.data.size>0&&result.data.size<=2097152)){refuse('数据大小异常');return}
   const raw=UIImage.fromData(result.data,2)
   if(!raw||raw.scale!==2||raw.width!==2*width||!Number.isFinite(raw.height)||
       raw.width*raw.height*4>824000||raw.height-h-2<35||raw.height>h528*.62){
     refuse('实际尺寸异常');return
   }
   for(const y of [0,(h+1)*2]){
     const a=raw.pixelColor(4,y),b=raw.pixelColor(2*width+4,y)
     if(!a||!b||a.alpha<.95||b.alpha<.95||a.red>.25||b.red<.75){
        refuse('外观校验未通过');return
     }
   }
   function replace(part:Strip814,top:number,height:number){
     const span=part===t?width:part.width
     const crop=(dx:number)=>raw!.croppedTo({x:dx+(width-span)/2,y:top,width:span,height})
     const light=crop(0),dark=crop(width)
     if(!light||!dark||[light,dark].some(x=>x.width!==span||x.height!==height||x.scale!==2))return false
     part.ready=<Image image={{light,dark}} resizable frame={{width:span,height}} accessibilityLabel={part.label}/>
     return true
   }
   if(Date.now()>=end){refuse('合成超时');return}
   if(!replace(t,1,h)||!replace(g,h+2,raw.height-h-2)){refuse('分区裁切未通过');return}
   if(Date.now()>=end){refuse('合成超时');return}
   c.sheet814=true;c.note814='统计和排行合成 · 双外观'
 }catch(e){refuse('合成异常 · '+reject809(e))}
 finally{if(plan.waited)c.ms814=Math.max(0,Date.now()-before)}
}

function portraitView534(props:any,board:any,stamp:number,single:boolean){
 const active=props.render814>=1&&props.flat810&&props.portrait&&
   props.display550?.style==='map'&&!props.mini550&&!props.block620
 const mark=tagged&&slot!=='默认'?slot:''
 if(active){
   const sheet:Sheet814|undefined=props.sheet814
   const capture814=sheet?(width:number,body:JSX.Element,height:number)=>{
     sheet.metricsHeight=height
     const label=[props.aggregate?'会话流量':'累计下载',props.download,'累计上传',props.upload,
       props.connected?'连接总数':'请求总数',props.count==null?'—':Number(props.count).toLocaleString('en-US'),
       '活跃请求',props.active==null?'—':Number(props.active).toLocaleString('en-US'),
       '内存',props.memRatio!=null?Math.round(100*Math.min(1,Math.max(0,props.memRatio)))+'%':'',props.memory].join(' ')
     return strip814(sheet,'totals',width,body,label)
   }:undefined
   const composeTraffic814=()=>{
     const make=portraitRows814(props,board,stamp,single)
     return typeof make==='function'?make:()=>make
   }
   const result=Radar({...props,height528:h528,mark,composeTraffic814,capture814})
   if(chartInfo&&!chartInfo.error)chartInfo.sections814=5
   return result
 }
 const chart=portraitRows814(props,board,stamp,single)
 return Radar({...props,chart,height528:h528,mark})
}
function portraitRows814(props:any,board:any,stamp:number,single:boolean){
 const available=Math.max(100,w528-40)
 const room=Math.max(0,h528-(single?(h528>=590?346:h528>=555?330:302):332))
 let chart
 try{
   const bar=single||!props.stable&&!!distribution529()
   const chartStart=Date.now()
   const layout=flowLayout(board,available,room,bar,single)
   const flat811=props.flat810&&!props.block620?{used:false,compact814:props.render814>=1}:undefined
   const block=props.sheet814&&layout.single&&layout.shown.length&&!layout.compact&&
     layout.shown.every(x=>x.lines===1&&!/[\r\n]/.test(x.name))?
     (_:string,width:number,body:JSX.Element)=>{
       const labels=layout.shown.map((x,i)=>x.name+' 占比 '+layout.pct[i]+' 下载 '+flowBytes(x.down)+' 上传 '+flowBytes(x.up))
       const label=[board?.at?new Date(board.at).toTimeString().slice(0,5):null,board&&boardStamp(board,stamp,true),...labels].filter(Boolean).join('，')
       return strip814(props.sheet814,'table',width,body,label)
     }:props.block620
   chart=NodePanel({board,stamp,stable:props.stable,available,layout,block,flat811})
   chartInfo={columns811:flat811?.used||undefined,rows:layout.shown.length,segments:layout.distribution.filter(x=>x>0).length,
     scope:board?.scope,ms:Math.max(0,Date.now()-chartStart)}
 }catch{
   chart=controlMode()===3?<Text font={10}>排行暂不可用</Text>:<Link url={props.setupURL}><Text font={11}>{tagged?slot+' '+code528+' · ':''}节点流量 · 排行显示异常，查看明细 ›</Text></Link>
   chartInfo={rows:0,segments:0,ms:0,error:true}
 }
 return chart
}
function NodePanel({board,stamp,stable,available,layout,block,flat811}:{flat811?:{used:boolean,compact814?:boolean},block?:Block620,stable:boolean,board:any,stamp:number,available:number,layout:ReturnType<typeof flowLayout>}){
 const {card,blue,purple,muted,ink}=theme500
 const {shown,scale,pct,compact,distribution,spacious}=layout
 const gap=compact?2:3,thick=compact?4:5
 const state=board?boardStamp(board,stamp,layout.single&&distribution.length>0)||'':''
 const simple=layout.single&&shown.length>0
 const time=board?new Date(board.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:run.tapAt?'2-digit':undefined}):''
 const details=Script.createRunURLScheme((Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504',{view:'traffic',scope:String(board?.scope??flowScope())})
 const pill={height:18}
 const rangeLabel=()=><HStack spacing={3} frame={pill} padding={{horizontal:5}} background={flat811?.compact814?pill814(theme500.soft):<Capsule fill={theme500.soft}/>}><Text font={ui542.caption} lineLimit={1} minScaleFactor={0.75} fontWeight="semibold" foregroundStyle={blue}>{ranges[board?.scope??flowScope()]}</Text>{controlMode()===3?null:<Image systemName="arrow.left.arrow.right" font={8} foregroundStyle={blue}/>}</HStack>
 const header=<HStack spacing={3}>
   {controlMode()===3?<Text font={ui542.title} lineLimit={1} minScaleFactor={0.7} fontWeight="bold" foregroundStyle={ink}>{tagged?'节点流量 '+slot+' '+code528:'节点流量'}</Text>:<Link url={details}><HStack spacing={2}>
    <Image systemName="chart.bar.fill" foregroundStyle={blue} font={10}/>
    <Text font={ui542.title} fontWeight="bold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={ink}>{!tagged?'节点流量 ›':'节点流量 '+slot+' '+code528+' ›'}</Text>
   </HStack></Link>}
   {tapControl('range',()=>(<Button buttonStyle="plain" intent={Range532Intent({family:family471,slot})}>{rangeLabel()}</Button>),rangeLabel)}
   <Spacer minLength={0}/>
   {!simple&&state?<Text font={8} lineLimit={1} minScaleFactor={0.65} foregroundStyle={state==='独立采样'?blue:state.endsWith('分钟前')?muted:theme500.amber}>{state}</Text>:null}
   {simple?<Text font={compact||tagged?12:14} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.72} foregroundStyle={ink}>{flowBytes(board.total)}</Text>:
      <Text font={8} lineLimit={1} minScaleFactor={0.65} monospacedDigit foregroundStyle={muted}>{board?time+((compact||tagged||!!run.tapAt)&&state?'':' · '+flowBytes(board.total)):'暂无'}</Text>}
   {controlMode()===3?null:tapControl('board',()=><Button buttonStyle="plain" intent={Board532Intent({family:family471,slot,scope:board?.scope??flowScope(),stamp:board?.at||0,frame:run.begin})}><Text font={ui542.caption} fontWeight="semibold" foregroundStyle={blue} lineLimit={1} frame={pill} padding={{horizontal:6}} background={flat811?.compact814?pill814(theme500.soft):<Capsule fill={theme500.soft}/>}>↻ 刷新</Text></Button>,()=><Text font={9} foregroundStyle={blue}>↗ 刷新</Text>)}
  </HStack>
 if(simple)return summaryPanel(layout,available,board,header,state,time,!!param550?.tint&&!stable&&trial!=='C',block,flat811)
 const shades=(['#145BA1','#2881CC','#59A4DB','#82BFE7','#A5D4EF','#C7E4F7'] as const)
 const darkShades=(['#A2D9FF','#6AB6F0','#458CCB','#346C9F','#305680','#263F62'] as const)
 const sw=available
 const shade=(i:number)=>shown[i]?.kind?muted:{light:shades[Math.min(i,shades.length-1)],dark:darkShades[Math.min(i,darkShades.length-1)]}
 const num=Math.min(compact?43:50,Math.floor(available*.25))
 const share=Math.min(compact?31:35,Math.floor(available*.2))
 const bw=Math.max(4,available-2*num-share-9)
 const firstSummary=shown.findIndex(x=>!!x.kind)
 const groupDown:typeof BLUE={light:'#567697',dark:'#90A8C1'},groupUp:typeof BLUE={light:'#9080AD',dark:'#B9AACC'}
 const alert=(x:typeof shown[number])=>x.kind==='review'||x.kind==='residual'&&(x.down+x.up)>=board.total*.05
 const col=(title:string,width:number,color:any)=><Text font={8} foregroundStyle={color} lineLimit={1} minScaleFactor={0.65} frame={{width,alignment:'trailing'}}>{title}</Text>
 const fraction=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(n,1)):0
 const rows630=table620(block,available,<VStack spacing={gap}>
  {!stable&&distribution.length?<HStack spacing={0} frame={{width:sw,height:5}}>
    {distribution.map((part,i)=>part>0?<RoundedRectangle key={String(i)} cornerRadius={0} fill={shade(i)} frame={{width:sw*fraction(part),height:5}}/>:null)}
  </HStack>:null}
  {shown.length?<HStack spacing={3}>
   <Text font={8} foregroundStyle={muted} frame={{width:bw,alignment:'leading'}} lineLimit={1} minScaleFactor={0.6}>{stable?'合计':'相对流量'}</Text>
   {col('占比',share,muted)}{col('↓ 下载',num,blue)}{col('↑ 上传',num,purple)}
  </HStack>:null}
  {!shown.length?<Text font={10} padding={6} foregroundStyle={muted}>{board?.unverifiedDirect?'直连差额待核':board?'暂无流量':'节点明细待统计'}</Text>:null}
  {shown.map((x,i)=><VStack key={String(i)} spacing={spacious?2:0}>
   {i===firstSummary&&i>0?<Capsule fill={theme500.line} frame={{height:0.5}}/>:null}
   <HStack spacing={3}>
    <Text font={x.font} minScaleFactor={0.8} fontWeight="semibold" foregroundStyle={alert(x)?theme500.amber:x.kind?muted:ink} frame={{maxWidth:'infinity',alignment:'leading'}}>{x.name}</Text>
    {x.showTotal&&!stable?<Text font={8.5} monospacedDigit fontWeight="medium" foregroundStyle={muted} frame={{width:62,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.7}>{'共 '+flowBytes(x.down+x.up)}</Text>:null}
   </HStack>
   <HStack spacing={3}>
    {stable?<Text font={9} lineLimit={1} foregroundStyle={muted} frame={{width:bw,alignment:"leading"}}>{flowBytes(x.down+x.up)}</Text>:<HStack spacing={0} frame={{width:bw,height:thick,alignment:'leading'}} background={<RoundedRectangle cornerRadius={2} fill={{light:"#DCE5F0",dark:"#404958"}}/>}>
     {x.down>0?<RoundedRectangle cornerRadius={1} fill={alert(x)?theme500.amber:x.kind?groupDown:blue} frame={{width:bw*fraction(x.down/scale),height:thick}}/>:null}
     {x.up>0?<RoundedRectangle cornerRadius={1} fill={x.kind?groupUp:purple} frame={{width:bw*fraction(x.up/scale),height:thick}}/>:null}
    </HStack>}
    <Text font={9} monospacedDigit fontWeight="semibold" lineLimit={1} minScaleFactor={0.68} foregroundStyle={x.kind?muted:ink} frame={{width:share,alignment:'trailing'}}>{pct[i]}</Text>
    <Text font={9} monospacedDigit foregroundStyle={blue} frame={{width:num,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.68}>{flowBytes(x.down)}</Text>
    <Text font={9} monospacedDigit foregroundStyle={purple} frame={{width:num,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.68}>{flowBytes(x.up)}</Text>
   </HStack>
  </VStack>)}
  </VStack>)
 return ()=> <VStack spacing={gap} padding={compact?6:8} frame={{maxWidth:'infinity'}} background={flat811?.compact814?plate814():<RoundedRectangle cornerRadius={ui542.radius} style="continuous" fill={card}/>}>
  {header}
  {rows630()}
 </VStack>
}
// Keep one colour per visible identity across rank changes. Reserve colours for
// synthetic categories so a real node called “未归属” cannot impersonate them.
function nodePalette(rows:ReturnType<typeof flowLayout>['shown']){
 const names=new Map<string,typeof BLUE>(),used=new Set<number>()
 // Reserve primary colours before resolving collisions. Reordering never
 // changes the mapping, and unrelated collisions cannot displace a primary.
 const taken=[...new Set(rows.filter(x=>!x.kind&&x.name!=='DIRECT').map(x=>x.name))].sort()
 const pending:string[]=[]
 for(const name of taken){
   let hash=0
   for(const c of name)hash=(31*hash+c.codePointAt(0)!)>>>0
   const n=hash%tones542.length
   if(used.has(n)){pending.push(name);continue}
   used.add(n);names.set(name,tones542[n])
 }
 let free=0
 for(const name of pending){
   while(used.has(free))free++
   names.set(name,tones542[free++]||theme500.amber)
 }
 return rows.map(r=>r.kind==='group'?others542:r.kind==='residual'?unknown542:r.kind?theme500.amber:r.name==='DIRECT'?direct542:names.get(r.name)!)
}
function summaryPanel(layout:ReturnType<typeof flowLayout>,available:number,board:any,header:any,state:string,time:string,tintRows:boolean,block?:Block620,flat811?:{used:boolean,compact814?:boolean}){
 const {down,up,muted,ink,card,line,amber}=theme500
 const {shown,pct,distribution,compact,columns}=layout
 const {amount,share,gutter,dot,space}=columns
 // Keep the existing selection and wrap budget. Only redistribute space in the rendered rows.
 const leading=columns.leading+(!compact&&h528>=590?Math.min(1.5,10/Math.max(1,shown.length)):0)
 const barHeight=compact?5:6.5
 const received:typeof BLUE={light:'#395D83',dark:'#ADCAE9'},sent:typeof BLUE={light:'#625684',dark:'#CAC0E6'}
 const colors=nodePalette(shown)
 const parts=distribution.map((v,i)=>({i,v})).filter(x=>x.v>0)
 const gap=0.8
 const usable=available-Math.max(0,parts.length-1)*gap
 const fs=compact?9:10.25
 const label=(text:string,width:number,color:any)=><Text font={compact?8:9} fontWeight="semibold" lineLimit={1} minScaleFactor={0.75} foregroundStyle={color} frame={{width,alignment:'trailing'}}>{text}</Text>
 const first=shown.findIndex(x=>x.kind)
 // Separate the age of this ranking from its coverage and the column names.
 const split=state.match(/^(时间待核|历史|待刷新|\d+ 分钟前|独立采样)(?:·|$)/)
 const age=split?.[1]||''
 const fact=state.slice(split?.[0].length||0)
 const residual=fact==='部分'&&shown.some(r=>r.kind==='residual'&&r.down+r.up>0)
 const status=board.total===0?'暂无流量':fact==='部分'?(residual?'部分流量未归属':'仅部分节点'):fact||(!parts.length?'待核对':'')
 const ageColor=age&&age!=='独立采样'?amber:muted
 // Group only uniform, single-line rows. Keep native text,
 // dynamic colors and the original per-row fallback for wrapping and tint.
 const n=first<0?shown.length:first
 const packed=!!flat811&&!tintRows&&!compact&&n>=3&&amount>=51&&share>=36&&
   shown.slice(0,n).every((x,i)=>x.lines===1&&x.font===shown[0].font&&
     !/[\r\n]/.test(x.name)&&flowBytes(x.down).length<=7&&flowBytes(x.up).length<=7&&pct[i].length<=5)
 const columns811=()=>{
   const items=shown.slice(0,n),pitch=leading+space,height=pitch*n-space
   // At 10.25 pt the estimated system numeric line box is 12.25 pt.
   // Center the short block. Leave multi-line and long values to the rows.
   const values=(lines:string[],width:number,tint:any)=>
    <Text font={fs} fontWeight="medium" monospacedDigit foregroundStyle={tint}
      multilineTextAlignment="trailing" lineLimit={n} minScaleFactor={.85} lineSpacing={pitch-12.25}
      frame={{width,height,alignment:'trailing'}}>{lines.join('\n')}</Text>
   // A uniform short Latin name column has the same fixed pitch as the
   // number columns. Keep individual rows for mixed scripts, emoji, and
   // names that might wrap or need independent scaling.
   const nameWidth=available-amount*2-share-dot-gutter*4-3
   const font=items[0].font
   const simple=font===9.5&&items.every(x=>/^[a-zA-Z0-9._ -]+$/.test(x.name)&&
     x.name.trim()===x.name&&x.name.length*font*1.1<=nameWidth)
   return <HStack spacing={gutter} frame={{width:available,height}}>
     <VStack spacing={space}>
       {items.map((_,i)=><Capsule key={String(i)} frame={{width:dot,height:dot}} fill={colors[i]} padding={{vertical:(leading-dot)/2}}/>)}
     </VStack>
     {simple?<Text font={font} fontWeight="semibold" foregroundStyle={ink}
       frame={{minWidth:0,maxWidth:'infinity',height,alignment:'leading'}} lineLimit={n}
       lineSpacing={pitch-11.5} minScaleFactor={.7}>{items.map(x=>x.name).join('\n')}</Text>:
     <VStack spacing={space} frame={{minWidth:0,maxWidth:'infinity',alignment:'leading'}}>
       {items.map((x,i)=><Text key={String(i)} font={x.font} fontWeight="semibold" foregroundStyle={ink}
         frame={{minWidth:0,maxWidth:'infinity',minHeight:leading,maxHeight:leading,alignment:'leading'}} lineLimit={1} minScaleFactor={.7}>{x.name}</Text>)}
     </VStack>}
     {values(pct.slice(0,n),share,ink)}
     {values(items.map(x=>flowBytes(x.down)),amount,received)}
     {values(items.map(x=>flowBytes(x.up)),amount,sent)}
   </HStack>
 }
 if(flat811)flat811.used=packed
 const rows630=table620(block,available,<VStack spacing={space}>
  <HStack spacing={4} frame={{height:11}}>
    <Text font={ui542.caption} lineLimit={1} minScaleFactor={0.75} monospacedDigit foregroundStyle={ageColor}>{time+(age?' · '+age:'')}</Text>
    <Spacer minLength={0}/>
    {status?<Text font={ui542.caption} fontWeight="medium" lineLimit={1} minScaleFactor={0.72} foregroundStyle={board.total?amber:muted}>{status}</Text>:null}
  </HStack>
  {parts.length?<HStack spacing={gap} frame={{width:available,height:barHeight}} clipShape={{type:'rect',cornerRadius:3}}>
   {parts.map(({v,i})=><RoundedRectangle key={String(i)} cornerRadius={0} fill={colors[i]} frame={{width:v*usable,height:barHeight}}/>)}
  </HStack>:null}
  <HStack spacing={gutter}>
   <Text font={compact?8:9} fontWeight="semibold" foregroundStyle={muted} frame={{maxWidth:'infinity',alignment:'leading'}} lineLimit={1}>节点</Text>
   {label('占比',share,muted)}{label('↓ 下载',amount,down)}{label('↑ 上传',amount,up)}
  </HStack>
  {packed?columns811():null}
  {shown.slice(packed?n:0).map((x,j)=>{
    const i=packed?n+j:j
    const warn=x.kind==='review'||x.kind==='residual'&&x.down+x.up>=board.total*.05
    // Reuse the verified share without rounding or scaling to the largest node.
    // Offset the centered background so it starts at the left edge of the bar.
    const width=tintRows&&!x.kind&&distribution[i]>0?available*distribution[i]:0
    return <HStack key={String(i)} spacing={gutter} frame={{minHeight:leading}}
      background={width?<RoundedRectangle cornerRadius={3} fill={colors[i]} opacity={.11} frame={{width}} offset={{x:(width-available)/2,y:0}}/>:undefined}>
      <Capsule frame={{width:dot,height:dot}} fill={colors[i]}/>
      <Text font={x.font} fontWeight={x.kind?'medium':'semibold'} foregroundStyle={warn?amber:x.kind?muted:ink} frame={{minWidth:0,maxWidth:'infinity',alignment:'leading'}}>{x.name}</Text>
      <Text font={fs} monospacedDigit lineLimit={1} minScaleFactor={0.7} fontWeight="medium" foregroundStyle={x.kind?muted:ink} frame={{width:share,alignment:'trailing'}}>{pct[i]}</Text>
      <Text font={fs} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.7} foregroundStyle={x.kind?muted:received} frame={{width:amount,alignment:'trailing'}}>{flowBytes(x.down)}</Text>
      <Text font={fs} fontWeight="medium" monospacedDigit lineLimit={1} minScaleFactor={0.7} foregroundStyle={x.kind?muted:sent} frame={{width:amount,alignment:'trailing'}}>{flowBytes(x.up)}</Text>
    </HStack>
  }).flatMap((row,i)=>i+(packed?n:0)===first&&first>0?[<Capsule key="subtotal" fill={line} frame={{height:0.5}}/>,row]:[row])}
  </VStack>)
 return ()=> <VStack spacing={space} padding={compact?6:8} frame={{maxWidth:'infinity'}} background={flat811?.compact814?plate814():<RoundedRectangle cornerRadius={ui542.radius} style="continuous" fill={card}/>}>
  {header}
  {rows630()}
 </VStack>
}
