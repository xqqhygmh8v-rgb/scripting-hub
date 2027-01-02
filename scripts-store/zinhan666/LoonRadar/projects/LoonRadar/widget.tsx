import {appearance35,canvas35,environment35} from './appearance'
import {lightStandard823} from './storage'
import {map823,world836} from './radar'
import { checkpoint812 } from './journal'
import { handledBoard814, history812, alignIP780, expired541, frame, latest502 } from './checks'
import { lightHint549, markWidget, receipt532, startWidget, wants527 } from './lifecycle'
import { mediumIP558, resultTimes } from './platforms'
import { nextRefresh} from './schedule'
import { boot481, healthLevel} from './snapshots'

import { sites } from './platforms'
import { beginFrame740, radarLabel, view550, get, hidden521, slot527, within } from './storage'
import { fits546, pendingDelivery562, recordDelivery546} from './delivery'
import { planBoard812, boardStamp, flowBytes, flowLayout, flowScope, includeDirectV53, ranges, historicalBoard8311, selectBoard816, savedBoard, widgetBoard526 } from './traffic'
import {Base532Intent,Range532Intent,DownloadIntent,IPRefreshIntent,RefreshIntent} from './app_intents'
import { read, regionCode, groupLabel, measurement, speedReading, hasKey } from './client'
import { freshnessDot47, modeTint556, plate814, pill814, portraitColumn814, cityLabel, resetControls531,controlMode,tapControl, theme500, ui542, PanelHeader, TunnelClock, statistics558, failedService830, pendingService830, sectionStatus, purityTint558 } from './radar'
import { simulated } from './exit'
import { success, targets } from './probes'
import * as Runtime620 from 'scripting'
import { Link, VStack, HStack, ZStack, Text, Image, LazyHGrid, LazyVGrid, Capsule, RoundedRectangle, Button, Path, Script, Widget } from 'scripting'
const {green:GREEN,amber:ORANGE,blue:BLUE,ink:T1,muted:T2}=theme500
const RED=theme500.red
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
function Cell(p: { icon: string; label: string; value: string; color?: any; valueColor?: any; platform?: 'ai'|'media'; file?: string }) {
  return (
    <VStack alignment="center" spacing={3} padding={{ horizontal: compact558.narrow?3:5, vertical: compact558.inset }}
      frame={compactColumn} background={plate814(p.platform?theme500[p.platform]:theme500.exit)}>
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
 const media=parts.includes('media'),tint=portrait&&parts.includes('tint')
 if(parts.length!==id.length+flow.length+mode.length+Number(media)+Number(tint)||Math.max(id.length,flow.length,mode.length)>1)return
 return {id:id[0],flow:flow[0],mode:mode[0],media,tint}
}
const param550=layout550(partsV53)
const slot=param550?.id?slot527(param550.id):'默认'


const preset:number=0,compact484=false
const supported=['systemSmall','systemMedium','systemLarge','systemExtraLargePortrait'].includes(family471)
const testing=false
const heavy=portrait||family471==='systemLarge'
const chart550=portrait,eligible610=portrait
const releaseMode=()=>heavy?lightStandard823():0
let b1823=releaseMode()
let terminalSent810=false
const releaseReads740=typeof beginFrame740==='function'?beginFrame740():undefined
const run=supported?startWidget(family471,slot):null!
const recovery=portrait&&wants527(slot)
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
  return {inset:tiny?w528<139?1:3:small&&dimension528((Widget as any).displaySize?.height,155)>=168?7:inset,strip,gap,edge,narrow:narrow||tiny}
})()
// Reachability has a positive tint but does not change the success count.
function serviceTint39(state:string,historical:boolean,waiting:boolean){
  if(historical||waiting)return undefined
  if(failedService830(state))return RED
  return success(state)||state==='可达'?GREEN:ORANGE
}
// All download cells use the same sample validity rules. Only the medium
// tile has a separate tap receipt. Never fetch one while drawing a large card.
function downloadDisplay(v:ReturnType<typeof speedReading>,hint=''){
  const notice=hint&&/超时|权限不足|线路变化|检查连接|存储异常|忙碌|冷却|待核对|未完成/.exec(hint)?.[0]
  if(!v?.ok){
    if(notice){
      const color=/冷却|忙碌|待核对|线路变化/.test(notice)?T2:notice==='超时'?ORANGE:RED
      return {value:notice==='线路变化'?'请重测':notice,color}
    }
    if(v?.reason==='测速未完成')return {value:'未完成',color:RED}
    const value=v?.value==='未选组'?'需选组':v?.reason==='线路不符'?'请重测':
      v?.reason==='结果过期'?'已过期':v?.reason==='线路待核对'?'待核对':'待测速'
    return {value,color:T2}
  }
  const value=v.value+' Mbps'
  if(notice){
    const reason=notice==='权限不足'?'权限':notice==='线路变化'?'换线':notice==='检查连接'?'连接':
      notice==='存储异常'?'存储':notice==='待核对'?'待核':notice==='未完成'?'失败':notice
    return {value,color:T2,label:reason+'·旧值 ›'}
  }
  const history=v.old||('failed' in v&&v.failed)||v.age>=3
  return {value,color:history?T2:theme500.down,label:history?'历史下载 ›':v.deep?'深测值 ›':'下载轻测 ›'}
}
function latencyTint(value:string,age:number){
  if(age>=1)return T2
  if(!/ms$/.test(value))return /超时/.test(value)?ORANGE:/失败/.test(value)?RED:T2
  const ms=parseInt(value)
  return ms<=100?GREEN:ms<=200?BLUE:ms<=400?ORANGE:RED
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
const localTest=false,standard620=portrait,code528='',nativePass660=3
let rejectedInRun=false
function sameLayout660(){return b1823===releaseMode()}
function newerBase660(base:any){
 const full=get('basic451')
 // A partial may be completed by a sibling without changing its start.
  return full?.when>0&&(full.started>base.started||
    full.started===base.started&&(!base.complete||full.when>base.when)||
    !base.complete&&(base.statsOnly||base.issue==='请求统计读取超时')&&full.started>(base.times?.stats||0)&&full.started<base.started)||get('partial520')?.at>base.started
}
let saved812:ReturnType<typeof history812>
let assembly528=0,mode555=''
let chartInfo:any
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
    widgetBackground={canvas35(appearance35(),false,!heavy)} ignoresSafeArea={true}/>
}
function surface640(content:any) {
  return <ZStack frame={{maxWidth:'infinity',maxHeight:'infinity'}} background={canvas640()} environments={environment35(appearance35())}>{content}</ZStack>
}
async function present(view:any,card=false,base?:any,current?:()=>boolean,native?:()=>any,rootCanvas=false,repeat804=false):Promise<boolean>{ 
  const ready555=Date.now()
  const timing555=assembly528?{prepare:Math.max(0,assembly528-run.begin),build:Math.max(0,ready555-assembly528),mode:mode555}:undefined
  // Normal scheduling is slot-aware. Also cover an overriding first-paint
  // deadline or a deadline expiring while the view was being constructed.
  // On a repeated, already scheduled same-slot snapshot preserve its actual
  // future deadline even inside the final minute. Never request an earlier
  // wake for a tap, failure, expired target or a newly sampled generation.
  const owner811=(run as any).priorView760
  // A terminal checkpoint may cap a repeat's deadline. It never grants a receipt.
  const ownerAt810=owner811?.end||owner811?.attempt810
  const samePlan810=card&&supported&&(!portrait||eligible610)&&!run.trial&&!run.tapAt&&!run.cold&&!run.interrupted&&
    base?.complete&&base.reused&&base.when>0&&owner811?.basic===base.when&&
    owner811.bridge>=owner811.at&&ownerAt810>=owner811.bridge&&ownerAt810<=run.begin
  const inherit811=samePlan810&&owner811.deadline805>ready555+1000&&owner811.deadline805<ready555+60000&&
    (run.targetAt===owner811.deadline805||run.handoff546?.id&&run.handoff546.id===owner811.batch805)
  const earliest=ready555+(card&&!run.tapAt&&!inherit811?60000:1000)
  markWidget(run,'调用界面提交',{fallback:['大','竖屏'].includes(run.size)&&!card})
  // A duplicate cannot move the owner's next sampling opportunity later.
  const owner805=(run as any).priorView760
  const repeatedTap805=owner805?.sameTap805&&owner805.basic>0&&base?.complete&&base.reused&&owner805.basic===base.when
  const deadline805=run.handoff546||repeatedTap805?owner805?.deadline805:run.targetAt
  const turn812=!!((run as any).rankRepeat812&&base?.complete&&base.reused&&base.when===(run as any).rankRepeat812)
  const keep804=card&&(repeat804||repeatedTap805||turn812)&&deadline805>earliest
  // Scheduling is independent of drawing. Keep one existing five-minute
  // check for a local repeat. Do not consume another delivery or tap.
  const ownerMatch813=samePlan810&&run.source==='常规'&&!run.id&&!run.handoff546&&
    owner811.stat>0&&owner811.stat===base.stats?.at510&&owner811.deadline805===run.targetAt
  const burst813=ownerMatch813&&owner811.latest803&&run.begin-ownerAt810<=15000
  const layout814=portrait?'标准布局':run.size==='大'?'大':''
  const reuse813=!!(ownerMatch813&&layout814&&owner811.owner814===layout814&&
    ready555>=base.when&&ready555-base.when<=300000&&owner811.deadline805>=ready555+60000)
  const date=Math.max(earliest,Math.min(nextRefresh(run,burst813||reuse813?run.targetAt:0,reuse813),firstDeadline,inherit811?owner811.deadline805:keep804?deadline805:Infinity))
  const trigger=date===Math.max(earliest,firstDeadline)?(lightRetry551?'轻测缓存复查':'首屏复查'):undefined
  // Scripting may tear down this context at present(). Persist the attempt first.
  try{if(card&&run.cold&&hasKey())boot481(run)}catch{}
  if(current&&!current())return false
  if(chartInfo&&card&&portrait)chartInfo.layout811='标准布局'
  try{markWidget(run,'已提交',{preparedOnly:true,card,date,...partialClocks551,timing555,history812:saved812?.at510,outage812:!!base?.outage812,chart:chartInfo,readyAt:ready555,displayCode:code528,tapBasic:submittedBasic533,part558,boardAt,boardPending:pending534,coverage,coverageAt:Math.max(0,...coverage),trigger,speed:sync491,latencyAt:latencyAt492,ipSample560,ipHistory580})}catch{}
  // Persistent bookkeeping can span a reset or a filter change in a sibling.
  if(card&&base&&current&&!localTest&&(newerBase660(base)||heavy&&base.report?.bound780&&alignIP780(base)!==base)&&!current())return false
  if(card&&!sameLayout660())return false
  if(card&&saved812&&(!hasKey()||history812(base)?.at510!==saved812.at510))return false
  if(card&&base&&(expired541(base)||changedFilter541()||boardAt>0&&hidden521(boardAt)))throw Error('数据范围已变化')
  // Keep tap, partial maintenance, restore, error and comparison receipts intact.
  const sentDelivery813=run.handoff546?pendingDelivery562.get(run):undefined
  const maintenanceComplete813=!!(run.source==='维护同步'&&run.handoff546&&!run.handoff546.partAt&&
    run.id===run.handoff546.id&&base?.complete&&base.when===run.handoff546.basic&&
    base.stats?.at510===base.started&&(!run.handoff546.started||base.started===run.handoff546.started)&&
    sentDelivery813?.id===run.handoff546.id&&sentDelivery813.ok&&sentDelivery813.basic===base.when&&
    fits546(run.handoff546,base))
  const routine813=run.source==='常规'&&!run.id&&!run.handoff546
  const terminal810=!!(card&&portrait&&chartInfo?.render814===2&&base?.complete&&!chartInfo.error&&
    (routine813||maintenanceComplete813)&&!run.tapAt&&!rejectedInRun)
  let rankWake812:number|undefined
  try{
    if(card&&portrait&&eligible610&&chart550&&base?.complete&&!chartInfo?.error&&
       !turn812&&!(run as any).repair527&&
       !rejectedInRun&&!run.trial&&
       !run.id&&!run.tapAt&&!run.handoff546&&!run.cold&&!run.interrupted&&
       run.source==='常规'&&handledBoard814.get(run)==='deferred')
      rankWake812=planBoard812(base,run.slot,date)
  }catch{}
  try{markWidget(run,'桥接调用',{at:Date.now(),terminal810,rankWake812})}catch{}
  // Native return is not evidence that the Home Screen has adopted this view.
  try{
    if(terminal810){
      releaseReads740?.()
      terminalSent810=true
      // SDK returns void. A host shim may deliver an asynchronous
      // rejection. It must follow the same bounded retry as a throw.
      const result:unknown=Widget.present(view,{policy:'after',date:new Date(rankWake812??date)})
      if(result&&typeof (result as any).then==='function')await result
      return true
    }
    await Widget.present((standard620||rootCanvas)&&card?view:surface640(view),{policy:'after',date:new Date(rankWake812??date)})
  }catch(e){
    terminalSent810=false
    if(terminal810){
      try{checkpoint812(run,false)}catch{}
      if(run.handoff546)try{recordDelivery546(run,'提交异常',0,false)}catch{}
    }
    if(rejectedInRun||!native)throw e
    rejectedInRun=true
    if(current&&!current())return false
    const fallback=native()
    return present(fallback,card,base,current,undefined,rootCanvas)
  }
  try{receipt532(run,base)}catch{}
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
  }:undefined,0)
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
// B1 uses independent row names, a fixed numeric grid and a read-only map.
function lightView823(p:any,board:any,b:any,map:boolean){
 const t=Date.now(),w=w528-36,small=!portrait||h528<530,sz=w<310?9:10
 const {shown,pct,distribution}=flowLayout(board,w,300,true,true)
 const colors=nodePalette(shown),info=p.report,raw=info?.ip
 const age=t-info?.ipWhen,old=info?.cached||age>=3600000
 const city=/^([A-Z]{2})(?: |$)/.exec(raw?.city||'')?.[1]
 const extended=age>=7200000&&age<21600000&&info.bound780&&info.matched570&&!b?.outage812&&
   info.ipRechecked>info.ipWhen&&info.ipRechecked<=t&&t-info.ipRechecked<1800000
 const candidate=raw&&age>=0&&(age<7200000||extended)&&!info.routeUnverified&&!info.ipError&&info.matched570!==false&&
   (!old||info.matched570)&&(!city||!raw.code||city===raw.code)&&info.verification!=='待检测'&&
   !/冲突|分歧/.test((info.verification||'')+(raw.kind||''))?raw:null
 // Only an already bound, locally revalidated sample can show an amber pin.
 // Never fetch, prepare tiles, or extend the sample lifetime from a widget.
 const historical=!!((map||extended)&&old&&candidate&&info.bound780&&info.matched570&&
   !b?.outage812&&b?.st?.startedAt>0&&info.ipWhen>=b.st.startedAt&&
   !/待检测|出口变化/.test((info.verification||'')+(raw.kind||'')))
 const local=historical?mediumIP558(b):null
 const sameExit=local?.matched570&&!local.ipError&&local.ipWhen===info.ipWhen&&
   local.ip?.code===candidate?.code&&local.ip?.city===candidate?.city&&local.ip?.asn===candidate?.asn&&
   (!info.ipNode780||info.ipNode780===local.ipNode780)
 const ip=extended&&(!sameExit||local.ipRechecked!==info.ipRechecked)?null:
   candidate&&age>=3600000&&candidate.score!=null?{...candidate,score:null,risk:'未知'}:candidate
 // Use the previous height budget on every phone, with a 40:60 split inside the card.
 // Cap height-sensitive crops on short, wide displays before the service rows start shrinking.
 const mapLimit=portrait?166:h528<340?133:h528<366?150:Math.min(174,h528-210)
 const mapHeight=Math.min(mapLimit,Math.round((w528-24)*(portrait ? .47 : .48)))*90/(110*1.13)
 // Guard against narrow hosts and panoramic crops that cut off the world overview.
 const inner=w528-24
 const mapWidth=Math.min(Math.round(inner*.60),Math.max(Math.round(inner*.4),inner-112),Math.floor(mapHeight*2.04))
 const region=map&&ip&&(!old||sameExit)?map823(ip,p.display550,false,mapWidth,!!old,mapHeight):null
 const image=region||(map?world836(p.display550,mapWidth,mapHeight):null)
 const clock=(v:number)=>v>0?new Date(v).toTimeString().slice(0,5):'—'
 const stat=saved812?.at510||b?.stats?.at510||b?.times?.stats
 const stale=!b?.complete||!stat||t-stat>=900000
 const narrow=w528<355, tight=!portrait&&h528<340
 // Large has no flexible ranking section. Its service grid takes the remaining height.
 const roomy=!portrait&&h528>=366
 const compact=small&&!roomy
 // Only the ranking column grows on portrait. Leave the map and service
 // text at their intrinsic height; reclaim gaps before squeezing rows.
 const short=portrait&&h528<570
 const dense=portrait&&h528<520
 const gap=portrait?(dense?3:short?5:6):tight?4:compact?5:7
 const inset=portrait?(dense?5:short?6:8):tight?5:compact?7:9
 const edge=portrait?(dense?4:short?6:9):tight?6:roomy?10:8
 const grow={maxHeight:'infinity' as const}
 // SwiftUI gives a vertical lazy grid its intrinsic row height. On a large
 // widget the three rows need to share the available vertical proposal.
 const flexRow={size:{type:'flexible' as const,min:0},spacing:2,alignment:'leading' as const}
 const brandSize=narrow?10:ui542.brand, caption=narrow?8:ui542.label
 const stretch={minWidth:0,maxWidth:'infinity' as const}
 const leftFrame={...stretch,alignment:'leading' as const}
 const center={...stretch,alignment:'center' as const}
 const card=plate814(theme500.exit)
 const line=(s:string,size=10,c=T1)=><Text font={size} foregroundStyle={c}>{s}</Text>
 const colorsByAge=!stat?T2:stale||saved812?ORANGE:BLUE
 const symbol=(name:string,size:number,c:typeof T1)=><Image systemName={name} font={size} foregroundStyle={c}/>
 const speed=downloadDisplay(p.downTest)
 const base=()=><HStack spacing={narrow?2:3} font={narrow?8.5:10} foregroundStyle={colorsByAge}
   padding={{horizontal:narrow?2:3,vertical:narrow?3:4}} background={stale||saved812?pill814(stat?{light:'#FFF3DE',dark:'#412F20'}:theme500.soft):undefined}>
   {freshnessDot47(colorsByAge===BLUE?GREEN:colorsByAge)}
   <Text>{!stat?'待更新':saved812?'历史':stale?'缓存':'统计'}</Text><Image systemName="arrow.clockwise" font={narrow?9:11}/>
   {stat?<Text fontWeight="semibold">{clock(stat)}</Text>:null}
 </HStack>
 const range=()=><Text font={9} foregroundStyle={BLUE} padding={{horizontal:6,vertical:3}}
   background={pill814(theme500.soft)}>{ranges[board?.scope??flowScope()]+' ⇄'}</Text>
 const serviceSize=w528<320?9:narrow?9.5:portrait?10:roomy?10.5:10

 const panelInset=portrait?(short||narrow?5:7):inset
 const serviceWidth=Math.floor(((w528-24-gap)/2-2*panelInset-3)/2)
 const rowGap=portrait?(short?2:h528<595?3:4):tight?2:4
 const site=(i:number)=>{
   const state=!info||info.routeUnverified?'待核对':info.results?.[i]||info.why?.[i]||'待测'
   const area=info?.old?.[i]?'历史':info?.regions?.[i]
   const waiting=pendingService830(state)
   const prefix=area&&area!=='—'&&!info.routeUnverified&&!waiting?area+' · ':''
   // A leading typographic em is preserved in widget rich text even when
   // paragraph indents are ignored. Match the dot plus its space (~9 pt).
   // iOS styled runs need their own size, even when the grid specifies a font.
   const detail=prefix+(state==='限时延后'?'延后检测':state)
   const tint=serviceTint39(state,area==='历史',waiting)
   return <Text key={i} frame={portrait?undefined:{width:serviceWidth,alignment:'leading'}} foregroundStyle={tint} styledText={{content:[
     {content:'● ',font:8,foregroundColor:brand[i]},
     {content:sites[i][0]+'\n',font:serviceSize,fontWeight:'semibold',foregroundColor:'label'},
     {content:'\u2003'+detail,font:narrow?8.5:9}]}}/>
 }
 const risk=ip?(ip.risk&&ip.risk!=='未知'?ip.risk:'风险待核'):
   info?.routeUnverified?'线路待核':info?.ipError==='出口变化'?'出口变化':
   info?.ipError==='查询失败'?'查询失败':info?.ipError==='查询超时'?'查询超时':'待核对'
 const group=groupLabel(p.rows),place=ip?cityLabel(ip.city||ip.code||'—'):'待定位'
 const clean=(s:string)=>s.replace(/[^A-Za-z0-9\u4e00-\u9fff]/g,'')
 const [country,...locality]=place.split(' · ')
 const route=ip&&[clean(country),clean(place)].includes(clean(group))?'':group
 // One shared report, even for the side-by-side service panels.
 const servicePanel=portrait?stretch:{...stretch,minHeight:0,...grow}
 const mediaPlate=plate814(theme500.media)
 const aiPlate=plate814(theme500.ai)
 const results=info&&!info.routeUnverified?info.results||[]:[]
 const panel=(first:number)=>{
   const {done:count,failed:issues}=sectionStatus(results,info?.old,first)
   const summary='已测 '+count+'/6'+(issues?' 异常'+issues:'')
   const title=first?'AI 服务':'流媒体'
   return <VStack frame={servicePanel} alignment="leading" spacing={rowGap}
     padding={panelInset} background={first?aiPlate:mediaPlate}>
     <HStack spacing={3}>
       {symbol(first?'sparkles':'play.rectangle.fill',portrait||roomy?11:10,first?GREEN:BLUE)}
       <Text font={narrow?10:ui542.title} fontWeight="bold" foregroundStyle="label">{title}</Text>
       <Text font={narrow?8:9} frame={{maxWidth:"infinity",alignment:"trailing"}} foregroundStyle={issues?RED:undefined}>{summary}</Text>
     </HStack>
     {portrait?<LazyVGrid columns={[{size:serviceWidth,spacing:3,alignment:"leading"},{size:serviceWidth,alignment:"leading"}]}
       spacing={rowGap} lineLimit={2}>
       {[0,1,2,3,4,5].map(j=>site(first+j))}
     </LazyVGrid>:
     <LazyHGrid rows={[flexRow,flexRow,flexRow]} spacing={3} lineLimit={2}
       frame={{minHeight:0,...grow,alignment:'leading'}}>
       {/* Column-major insertion keeps the same visible order as portrait. */}
       {[0,2,4,1,3,5].map(j=>site(first+j))}
     </LazyHGrid>}
   </VStack>
 }
 const tap={family:family471,slot,stamp:p.stamp,frame:run.begin}
 const reading=(icon:string,label:string,time:string,c:typeof T1)=>{
   const when=(time||'—').replace(/(\d\d:\d\d):\d\d$/,'$1')
   // Reserve the icon only on line one. Both lines now share the column
   // centre, including the timestamp when the number changes width.
   const size=image?(narrow?10:11):narrow?10.5:compact?11.5:12
   const bolt=icon==='bolt.fill'
   const prefix=bolt?'\u2003\u2009':'\u2003\u2004\u200a'
   const measurement=/^(\d+(?:\.\d+)?)\s*(ms|Mbps)$/.exec(label)
   const first=measurement?[
     {content:prefix+measurement[1],font:size,fontWeight:'bold' as const},
     {content:'\u202f'+measurement[2]+'\n',font:size-2,fontWeight:'semibold' as const}
   ]:[{content:prefix+label+'\n',font:size,fontWeight:'bold' as const}]
   return <ZStack frame={center} alignment="topLeading" foregroundStyle={c}>
     <Image systemName={icon} font={size-1.5} offset={{x:0,y:bolt?1.25:.75}}/>
     <Text multilineTextAlignment="center" lineLimit={2} styledText={{content:[
       ...first,{content:when,font:narrow?8:8.5,fontWeight:'medium',foregroundColor:'secondaryLabel'}]}}/>
   </ZStack>
 }
 const latency=()=>reading('bolt.fill',p.delay,p.result?.time,latencyTint(p.delay,p.result?.age))
 const download=()=>reading('arrow.down.circle.fill',speed.value,p.downTest?.time,speed.color)
 const rule=(height:number)=><Capsule frame={{width:.5,height}} fill={theme500.line}/>
 const infoGap=tight?3:4, infoInset=image?3:roomy?10:6
 // Balance both gaps around the speed row. Above a 94 pt map, the
 // centred column gets half the extra height below it. Split that
 // space again, rounding to half points. Without a map use actual insets.
 const speedShift=image
   ?Math.min(6,Math.max(0,Math.round((mapHeight-94)/2)/2))
   :(infoInset-infoGap)/2
 const keys=<HStack spacing={image?1:2} offset={speedShift?{x:0,y:speedShift}:undefined}>
   {tapControl('latency',()=><Button buttonStyle="plain" intent={RefreshIntent(tap)}>{latency()}</Button>,latency)}
   {rule(22)}
   {tapControl('download',()=><Button buttonStyle="plain" intent={DownloadIntent(tap)}>{download()}</Button>,download)}
 </HStack>
 const meta=ip?[...locality,ip.asn,route].filter(Boolean).join(' · '):route&&route!=='—'?'测速组 · '+route:''
 const tint=!ip||old?T2:ip.risk==='低风险'?GREEN:ip.risk==='高风险'?RED:ip.risk==='中风险'?ORANGE:T2
 const hasRows=shown.length>0
 const stampBoard=board?boardStamp(board,stat,true):''
 const subtotal=stampBoard.endsWith('小计·总量待核')
 const note=stampBoard.replace(/·?小计·总量待核$/,'').replace(/^部分$/,'部分流量未归属').replace(/\s*·\s*/g,' · ')
 const total=board?flowBytes(board.total):'—'
 const warning=portrait&&(subtotal||p.oldBoard||/待刷新|历史|待核|复核|变化中/.test(note))
 const captionNote=portrait&&hasRows?[p.oldBoard&&!note.includes('历史')?'历史':'',note,subtotal?'总量待核':''].filter(Boolean).join('  ·  '):''
 // 24 fixed character cells. Align each heading with the end of its
 // corresponding run (6 + 9 + 9), including spaces between columns.
 const col=sz*14.7/24
 const num=(a:string,d:string,u:string)=><Text fontDesign="monospaced" frame={{width:col*24,alignment:'trailing'}}>{a.padStart(6)+' '+d.padStart(8)+' '+u.padStart(8)}</Text>
 let left=0
 const bands=distribution.flatMap((v,i)=>{
   const x=left;left+=v
   return v>0?[{location:Math.min(1,x),color:colors[i]},{location:Math.min(1,left),color:colors[i]}]:[]
 })
 // A single set of stops for the opaque rail. Row labels retain adaptive contrast.
 const bar={startPoint:'leading' as const,endPoint:'trailing' as const,stops:bands.map(x=>({location:+x.location.toFixed(4),color:x.color}))}
 // Apply the card background after its padding, with the same outer width in all four panels.
 // Share the foreground confirmation route. Keep speed controls outside the IP links.
 const ipURL=controlMode()===3?null:Script.createRunURLScheme((Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504',{view:'tap',task:'ip'})
 const badge=<Text font={image?(narrow?8:9):caption} foregroundStyle={ip&&old?ORANGE:BLUE} padding={{horizontal:image?4:5,vertical:2}} background={pill814(ip&&old?{light:'#FEF2DC',dark:'#40301E'}:theme500.chip)}>{ip?(old?'历史 ':'IP ')+clock(info.ipWhen):ipURL?'复查 IP ›':'IP 待测'}</Text>
 const exitBadge=ipURL?<Link url={ipURL}>{badge}</Link>:badge
 const tree=<VStack {...portraitColumn814(canvas640(),gap,edge,{instant:true})} environments={environment35(appearance35())} lineLimit={1} minScaleFactor={.7}>
   <HStack spacing={narrow?2:3} lineLimit={1}>
    {symbol('waveform.path.ecg',narrow?11:13,BLUE)}
    <Text foregroundStyle={T1} styledText={{content:[{content:'Loon Radar ',font:brandSize,fontWeight:'bold'},{content:radarLabel,font:narrow?7.5:8.5}]}}/>
    {tapControl('base',()=><Button buttonStyle="plain" intent={Base532Intent({family:family471,slot,stamp:p.stamp,frame:run.begin})}>{base()}</Button>,base)}
    <TunnelClock inlineFont={caption} startedAt={p.startedAt} seconds={p.uptime} stamp={p.tunnelStamp} health={b?.outage812?2:p.tunnelHealth}/>
    <Text font={caption} fontWeight="medium" foregroundStyle={modeTint556(p.mode||'')}>{p.mode||'—'}</Text>
    {controlMode()!==3?<Link url={Script.createRunURLScheme((Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504',{view:'tap',task:'b1'})}>{symbol('gearshape',narrow?12:14,T2)}</Link>:null}
   </HStack>
   <HStack frame={stretch} spacing={0} background={card} clipShape={{type:'rect',cornerRadius:11}}>
     <VStack frame={leftFrame} alignment="leading" spacing={infoGap} padding={{leading:inset,trailing:image?2:inset,vertical:infoInset}}>
       <HStack spacing={3}>
         <Text frame={leftFrame} font={image?(narrow?13:16):narrow?14:17} fontWeight="bold" foregroundStyle={T1}>{country}</Text>
         {exitBadge}
       </HStack>
       {line(meta||ip?.kind||'等待出口采样',narrow?8.5:9.5,T2)}
       <HStack spacing={3}>
         <Text font={caption} foregroundStyle={tint} padding={{horizontal:4,vertical:2}} background={pill814(tint===GREEN?theme500.positive:tint===RED?{light:'#FDEBED',dark:'#47202B'}:tint===ORANGE?{light:'#FEF2DC',dark:'#40301E'}:theme500.tile)}>{risk}</Text>
         <Text frame={{...stretch,alignment:'trailing'}} foregroundStyle={tint} styledText={{content:[
           {content:'纯净度 ',font:caption,foregroundColor:'secondaryLabel'},{content:String(ip?.score??'—'),font:narrow?12:14,fontWeight:'bold'}]}}/>
       </HStack>
       <Capsule frame={{height:.5}} fill={theme500.line}/>
       {keys}
     </VStack>
     {image&&ipURL?<Link url={ipURL}>{image}</Link>:image}
   </HStack>
   {statistics558(p,w528,tight?4:short?6:roomy?8:small?7:10,compact||short?3:5)}
   {portrait?<VStack font={sz} foregroundStyle={T1} frame={{...stretch,maxHeight:'infinity'}} spacing={dense?1:h528<540?2:h528<580?3:4} padding={inset} background={plate814()}>
    <HStack frame={hasRows?undefined:leftFrame} spacing={5}>
      {symbol('chart.bar.fill',11,BLUE)}<Text font={12} fontWeight="bold">节点流量</Text>
      {tapControl('range',()=><Button buttonStyle="plain" intent={Range532Intent({family:family471,slot})}>{range()}</Button>,range)}
      {hasRows?<Text foregroundStyle={BLUE} frame={{...stretch,alignment:'trailing'}} styledText={{content:[
        {content:subtotal?'小计  ':'',font:9,foregroundColor:'secondaryLabel'},{content:total,font:14.5,fontWeight:'bold'}]}}/>:null}
    </HStack>
    {hasRows?<Text frame={leftFrame} foregroundStyle={warning?ORANGE:T2} styledText={{content:[
      {content:clock(board?.at),font:9,foregroundColor:warning?'secondaryLabel':undefined},
      {content:captionNote?'  ·  '+captionNote:'',font:9}]}}/>:
      <Text frame={{...center,...grow}} font={11} foregroundStyle={T2}>{ranges[flowScope()]+'暂无可用排行'}</Text>}
    {hasRows&&bands.length?<RoundedRectangle cornerRadius={3} frame={{height:5}} fill={bar}/>:null}
    {hasRows?<HStack spacing={0} font={9} foregroundStyle={T2} fontWeight="semibold">
     <Text frame={leftFrame}>节点</Text>
     <Text frame={{width:col*6,alignment:'trailing'}}>占比</Text>
     <Text frame={{width:col*9,alignment:'trailing'}} foregroundStyle={theme500.down}>↓ 下载</Text>
     <Text frame={{width:col*9,alignment:'trailing'}} foregroundStyle={theme500.up}>↑ 上传</Text>
    </HStack>:null}
    {shown.flatMap((r,i)=>[r.kind&&i>0&&!shown[i-1].kind?<Capsule key={'rule'+i} frame={{height:.5}} fill={theme500.line}/>:null,<HStack key={String(i)} spacing={2} frame={{maxHeight:h528<540?18:h528<580?20:h528<640?23:27}}>
      <Text frame={leftFrame} styledText={{content:[
        {content:'● ',font:8,foregroundColor:colors[i]},{content:r.name.replace(/[\r\n]/g,' '),font:sz+.5,fontWeight:r.kind?'medium':'semibold',foregroundColor:r.kind?'secondaryLabel':undefined}]}}/>
      {num(pct[i],flowBytes(r.down),flowBytes(r.up))}
    </HStack>])}
   </VStack>:null}
   <HStack frame={portrait?stretch:grow} spacing={gap} foregroundStyle={T2} lineSpacing={1} multilineTextAlignment="leading">{panel(0)}{panel(6)}</HStack>
 </VStack>
 chartInfo={b1823:map?2:1,map815:region?(old?'历史区域PNG':'区域PNG'):image?'世界底图':'无',icons815:'文字',tile813:!!region,warm813:!!region,
    route630:'原生',render814:2,sections814:portrait?5:4,rows:shown.length,segments:bands.length/2,ms:Date.now()-t,scope:board?.scope}
 return tree
}

async function main() {
  resetControls531()
  if(!supported){
    await Widget.present(surface640(<Text font={14}>Loon Radar · 请选择小号、中号、大号或竖屏超大号</Text>),{policy:'never'})
    return
  }
  const small = Widget.family === 'systemSmall'
  const tight=dimension528((Widget as any).displaySize?.width,155)<155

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
    // A route hint is not a live platform probe or an exit location.
    if(node.startsWith('REJECT'))return '拒绝'
    const region=regionCode(node)
    return region?'线路 '+region:'代理'
  }
  let aligned:any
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
    if(large&&original&&!original.outage812&&(original.report?.bound780||!original.report&&get('ip'))){
      const updated=alignIP780(original)
      if(updated!==original)applyBase(updated,false)
    }
    firstDeadline=fastFirst&&old&&!original?.when?run.begin+60000:initialDeadline
    b1823=releaseMode()
    if(!chart550)board=undefined
    const headerState=header551(original,stamp,mode)
    saved812=!small&&!localTest&&original&&!original.complete&&!original.stats&&hasKey()?history812(original):undefined
    if(saved812){
      headerState.mode='历史统计'
      headerState.counterAt680=saved812.at510
      if(original.outage812)board=undefined
    }
    mode=headerState.mode
    submittedBasic533=ok?stamp:0
    part558=ok?0:stamp
    partialClocks551=ok?{}:{state551:original?.times?.st||0,stat551:original?.times?.stats||0}
    const alignedBase=(early=false)=>{
      if(!sameLayout660()){aligned=original;return false}
      if(!original||pass===nativePass660)return true
      if((early||pass)&&!newerBase660(original)){
        if(large&&original.report?.bound780){
          const updated=alignIP780(original)
          if(updated!==original){aligned=updated;return false}
        }
        return true
      }
      aligned=latest502(run,original,true)
      return original===aligned
    }

    const exit=groupLabel(rows)
    const needsGroup=exit==='请选组'
    const session=stats||saved812?null:original?.st
    const splitBytes=session?.downloadBytes!=null&&session?.uploadBytes!=null
    const aggregate=!splitBytes&&session?.totalBytes!=null
    const connected=session?.connections!=null
    const totals=()=>({
      aggregate,connected:connected&&!saved812,active,memRatio,memory:fmtBytes(memUsed),count:saved812?.count??pick(stats,'count')??session?.connections,
      download:fmtBytes(saved812?.downloadBytes??pick(stats,'downloadBytes')??(aggregate?session.totalBytes:splitBytes?session.downloadBytes:undefined)),
      upload:fmtBytes(saved812?.uploadBytes??pick(stats,'uploadBytes')??(splitBytes?session.uploadBytes:undefined))
    })
    const active = saved812?.active ?? pick(stats?.statuses,'active') ?? (stats?.statuses ? 0 : undefined)
    const result=measurement(rows),downTest=speedReading(rows)
    latencyAt492=result.at
    if(!small)sync491={rev:downTest.revision,reason:downTest.reason,sampleAt710:'sampleAt710' in downTest?downTest.sampleAt710:undefined}
    // A previous same-route success can still look valid until Keychain changes propagate.
    lightRetry551=!!run.lightRev551&&!(downTest.revision>=run.lightRev551)
    if(lightRetry551)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
    const delay=needsGroup?'—':result.value==='点刷新'?'待测速':result.value
    const delayTint=latencyTint(delay,result.age)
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
    if(large){
      let trace816
      if(chart550&&hasKey()){
        scope=flowScope();filter541=scope+3*Number(!!includeDirectV53())
        const {board:chosen,...info}=selectBoard816(scope,{...original,stats},board,savedBoard)
        trace816=info
        board=chosen
        if(stats&&board&&!board.partial&&!board.independent570&&board.scope===0&&board.at===stats.at510){
          stats={...stats,downloadBytes:board.rawDown??board.down,uploadBytes:board.rawUp??board.up}
        }
      }else if(!stats)board=undefined
      if(chart550&&fastFirst&&!board)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
      if(portrait&&(fastFirst||run.staleTap))firstDeadline=Math.min(firstDeadline,Date.now()+120000)
      mode555=portrait?'竖屏':'大号'
      if(!original?.outage812&&(!report?.bound780&&!report?.ip&&!!original&&!report?.routeUnverified&&!!get('manual451.ipRoutes558'))){
        const matched=mediumIP558(original)
        if(matched)report={...report,...matched,cached:matched.cached||report?.ipWhen===matched.ipWhen&&report.cached}
        else if(report&&!report.routeUnverified&&!original?.complete)report={...report,routeUnverified:true}
      }
      ipHistory580=report?.ip&&report.cached&&report.matched570&&!report.routeUnverified?report.ipWhen:0
      ipSample560=report?.ip&&!report.cached&&!report.routeUnverified&&!report.ipError&&
        report.ipWhen>0&&report.ipWhen<=Date.now()?report.ipWhen:0
      assemblingV53(mode555)
      boardAt=board?.at||0
      pending534=!!(board?.partial||board?.retryMissing)
      // Keep the historical fallback out of boardAt, deadlines and maintenance receipts.
      const oldBoard=portrait&&chart550&&!board&&!original?.stats&&original&&!localTest&&hasKey()?historicalBoard8311(scope,original,saved812?.reference):undefined
      const props={...headerState,oldBoard:!!oldBoard,display550:view550(),startedAt,uptime,rows,delay,stamp,report,result,downTest,...totals()}
      const sample=stats?.at510||stamp

      const prior=(run as any).priorView760
      // A rapid duplicate must still present a complete interactive view.
      // Rebuild it natively instead of allocating the same passive layers.
      // A second delivery in the same slot still needs its own receipt.
      // Keep new batches, changed samples and direct interactions independent.
      const batch805=run.source==='维护同步'&&run.id&&run.id===run.handoff546?.id&&
        !run.handoff546?.partAt&&prior?.batch805===run.id&&prior.deadline805>run.begin
      const regular805=!run.id&&!run.handoff546&&run.source==='常规'&&prior?.latest803&&run.targetAt>run.begin
      const priorEnd813=prior?.end||prior?.attempt810
      const echo803=!pass&&
        !run.tapAt&&!run.cold&&!run.interrupted&&(regular805||batch805)&&
        original?.complete&&original.reused&&prior.basic===original.when&&
        prior.stat===sample&&prior.bridge>=prior.at&&priorEnd813>=prior.bridge&&
        priorEnd813<=run.begin&&run.begin-priorEnd813<=2000
      const fallback=()=>lightView823(props,board||oldBoard,original,false)
      let view:any
      try{view=lightView823(props,board||oldBoard,original,b1823===2)}catch{view=fallback()}
      if(chartInfo){
        const p=original?.sample816
        const sample816=p&&{at:p.at,chain:p.chain,outcome:p.outcome,ms:p.ms,budget:p.budget,streak:p.streak,recover:p.recover,busy818:p.busy818}
        Object.assign(chartInfo,{board816:trace816&&{...trace816,rank817:(run as any).rank817},sample816,reuse816:!!original?.reused})
      }
      if(chartInfo&&original?.stats?.at510&&typeof props.count==='number'&&Number.isSafeInteger(props.count))chartInfo.count810=props.count
      if(await present(view,true,original,()=>{
        if(!alignedBase()){board=undefined;return false}

        if(chart550&&filter541!=null){
          if(changedFilter541()||!hasKey()){
            if(pass===nativePass660)throw Error('数据范围已变化')
            board=undefined;return false
          }
          if(oldBoard&&historicalBoard8311(scope,original,saved812?.reference)?.at!==oldBoard.at)return false
          if(!pass||board?.independent570||oldBoard){
            const next=selectBoard816(scope,original,board,savedBoard).board
            if(next?.at!==board?.at||next?.independent570!==board?.independent570||
               next?.partial!==board?.partial||next?.retryMissing!==board?.retryMissing||next?.drift!==board?.drift){
              if(pass===nativePass660)throw Error('数据范围已变化')
              board=next;return false
            }
          }
        }
        return true
      },b1823===2&&chartInfo?.tile813?fallback:undefined,true,echo803))return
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
      const speed=downloadDisplay(downTest,hint)
      const ipSample=original?.outage812?null:mediumIP558(original)
      ipHistory580=ipSample?.ip&&ipSample.cached&&ipSample.matched570?ipSample.ipWhen:0
      ipSample560=ipSample?.ip&&!ipSample.cached?Number(ipSample.ipWhen)||0:0
      if(ipSample?.ipChecked){
        coverage[12]=ipSample.ipChecked
      }
      const purity=mediumPurity558(ipSample)
      const speedCell=()=><Cell icon="arrow.down.circle.fill" label={speed.label||'下载轻测 ›'} value={speed.value}
        color={speed.color} valueColor={speed.color}/>
      const ipCell=()=><Cell icon="shield.lefthalf.filled" label="IP 纯净度 ›" value={purity.value} color={theme500.purple} valueColor={purity.color}/>
      const statsRow=statistics558(totals(),w528,compact558.strip,3)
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
      <Cell platform={index===0||index===3?'ai':'media'} icon={symbol} label={group} color={color} file={file} value={selected(index)}/>
    )
    const ai = service(0,'ChatGPT','sparkles',BLUE,'6448311069.jpg')
    const yt = service(1,'YouTube','play.fill',RED,'544007664.jpg')
    const iconRow = !small&&<HStack spacing={compact558.narrow?4:ui542.gap}>{ai}{yt}{service(2,'Disney+','play.fill',BLUE,'1446075923.jpg')}{service(3,'DeepSeek','globe',GREEN,'6737597349.jpg')}</HStack>
    const view = small ? (
      <VStack spacing={tight?3:compact558.inset>=7?8:6} padding={{horizontal:tight?6:9,vertical:tight?5:8}} widgetURL={setupURL} frame={{maxWidth:'infinity', maxHeight:'infinity'}}>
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
// A single opaque colour per category keeps rich-text dots and bar stops
// identical under either appearance without adding a shape per row.
type Mark39 = `#${string}`
const brand:Mark39[]=['#D85566','#5882CA','#36916B','#2B8DA0','#D45960','#4187BB',
  '#2B9287','#BB7050','#5B84C8','#637FDA','#7B8397','#279193']
const tones542:Mark39[]=['#388FA2','#6A7FBD','#8973B9','#C46783','#319789','#5382B7','#B67A44']
const direct542='#2486E3',others542='#75869D',unknown542='#887F9D',otherKind39='#AC7A31'
void main().catch(async(error)=>{

  if(!supported||testing)return
  const changed=error?.message==='数据范围已变化'
  try{markWidget(run,'执行异常',changed?{note:'数据范围已变化，等待刷新',basic:0,mcp:'部分成功'}:{note:'渲染异常，已尝试简化界面'})}catch{}
  try{
    const date=Date.now()+(changed?60000:300000)
    try{markWidget(run,'已提交',{preparedOnly:true,date,fallback:true})}catch{}
    await Widget.present(surface640(<VStack padding={12} spacing={6}><Text font={13} fontWeight="bold">{'Radar '+radarLabel}</Text><Text font={12} foregroundStyle={RED}>{changed?'数据范围已变化 · 等待刷新':'界面提交异常 · 简化视图'}</Text><Text font={10}>请打开 Loon Radar Share 504 查看刷新记录</Text></VStack>),{policy:'after',date:new Date(date)})
    try{receipt532(run)}catch{}
  }catch{try{markWidget(run,'简化提交失败',{note:'未确认提交'})}catch{}}
}).finally(() => {if(!terminalSent810)releaseReads740?.();Script.exit()})

function nodePalette(rows:ReturnType<typeof flowLayout>['shown']){
 const names=new Map<string,Mark39>(),used=new Set<number>()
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
   names.set(name,tones542[free++]||otherKind39)
 }
 return rows.map(r=>r.kind==='group'?others542:r.kind==='residual'?unknown542:r.kind?otherKind39:r.name==='DIRECT'?direct542:names.get(r.name)!)
}

