import {lightDelivery546} from './checks'
import {receipt532,code530,distribution529} from './checks'
import {links528,openTap} from './checks'
import {slot527,portraitMode527,wants527,trace527} from './checks'
import {Base532Intent,Range532Intent,Board532Intent,BaseIntent,BoardIntent,RangeIntent,MediaIntent,AIIntent,DownloadIntent,IPRefreshIntent,RefreshIntent,DirectIntent} from './app_intents'
import {probeText} from './checks'
import { read, regionCode, groupLabel, measurement, speedReading, hasKey } from './client'
import { resetControls531,controlMode,tapControl, theme500, TunnelClock, Fresh491, Radar, PanelHeader } from './radar'
import { simulated } from './exit'
import { targets } from './probes'
import { stats525,hidden521,resultTimes,requestPeers,peerResult,boardStamp,flowLayout,ranges, flowScope, flowBytes, widgetBoard526, savedBoard, latest502, local481, boot481, nextRefresh, healthLevel, cardLabel, startWidget, markWidget, frame, within } from './checks'
import { Link, VStack, HStack, ZStack, Text, Image, Spacer, Capsule, RoundedRectangle, Button, Path, Script, Widget } from 'scripting'

const {green:GREEN,amber:ORANGE,blue:BLUE,ink:T1,muted:T2,card:CARD}=theme500
const RED={light:'#B42A3D',dark:'#FF898E'}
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
function Cell(p: { icon: string; label: string; value: string; color?: any; fontSize?: number; platform?: boolean; file?: string }) {
  return (
    <VStack alignment="center" spacing={3} padding={{ horizontal: 5, vertical: 5 }}
      frame={compactColumn} background={<RoundedRectangle cornerRadius={12} style="continuous" fill={CARD}/>}>
      <HStack spacing={3} frame={{height:15}}>
        {p.file ? <Image filePath={Path.join((Script as any).directoryPath ?? (Script as any).directory,'assets',p.file)} resizable frame={{width:15,height:15}} clipShape={{type:'rect',cornerRadius:3}}/> :
          p.platform ? <ZStack frame={{width:15,height:15}}><RoundedRectangle cornerRadius={4} fill={theme500.tile}/><Image systemName={p.icon} font={11} foregroundStyle={p.color}/></ZStack> :
          <Image systemName={p.icon} font={11} foregroundStyle={p.color ?? BLUE} frame={{width:14,alignment:'center'}}/>}
        <Text font={p.platform?9:10} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.65}>{p.label}</Text>
      </HStack>
      <Text frame={{height:14}} font={p.fontSize ?? 11} fontWeight="semibold" monospacedDigit
        foregroundStyle={p.icon==='bolt.fill'?p.color:T1} lineLimit={1} minScaleFactor={p.platform?0.7:0.55}>{p.value}</Text>
    </VStack>
  )
}
function Traffic(p: { icon: string; label: string; value: string; color: any; meter?: { width: number; pct?: number } }) {
  const m=p.meter
  return (
    <VStack alignment="center" spacing={1} frame={compactColumn}>
      <HStack spacing={4} frame={{height:13}}>
        <Image systemName={p.icon} font={12} foregroundStyle={p.color}/>
        <Text font={10} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.75}>{p.label}</Text>
      </HStack>
      <Text frame={{height:17}} font={14} fontWeight="bold" monospacedDigit foregroundStyle={T1} lineLimit={1} minScaleFactor={0.6}>{p.value}</Text>
      {m ? <ZStack alignment="leading" frame={{width:m.width,height:4}}>
        <Capsule fill={theme500.line} frame={{width:m.width,height:4}}/>
        {m.pct===undefined ? null : <Capsule fill={p.color} frame={{width:m.width*m.pct,height:4}}/>}
      </ZStack> : <Capsule fill="clear" frame={{width:4,height:4}}/>}
    </VStack>
  )
}
function Memory(p: { used?: number; ratio?: number }) {
  const pct = p.ratio === undefined ? undefined : Math.max(0, Math.min(1, p.ratio))
  // Outer margins 24, row insets 8 and two 8-point gaps.
  const col=((Number((Widget as any).displaySize?.width)||329)-48)/3
  const width=Math.max(38,Math.min(76,Math.round(col*0.68)))
  const color = pct === undefined ? BLUE : pct >= 0.75 ? RED : pct >= 0.6 ? ORANGE : BLUE
  const label=pct===undefined?'内存':'内存 '+Math.round(pct*100)+'%'
  return <Traffic icon="memorychip" label={label} value={fmtBytes(p.used)} color={color} meter={{width,pct}}/>
}

const family471=String(Widget.family)
const portrait=family471==='systemExtraLargePortrait'
const slot=portrait?slot527(String((Widget as any).parameter||'').trim().toLowerCase()):'默认'
const preset=portrait?portraitMode527():0
const compact484=preset===2||String((Widget as any).parameter||'').trim().toLowerCase()==='safe'
const supported=['systemSmall','systemMedium','systemLarge','systemExtraLargePortrait'].includes(family471)
const testing=String((Widget as any).parameter||'').trim().toLowerCase()==='tap'
const run=supported&&!testing?startWidget(compact484?'safe':family471,slot):null!
const recovery=portrait&&!testing&&!compact484&&wants527(slot)
if(recovery)(run as any).repair527=true
function trace(phase:string,extra:any={}){
 if(portrait&&!testing)trace527(slot,run.begin,phase,extra)
}
// A missing request counter must not freeze a separately verified tunnel.
function header551(base:any,stamp:number,mode:string){
 const st=base?.st,at=Number(base?.complete?base.started||stamp:base?.times?.st||0)
 const confirmed=!!st?.flowMode&&at>0&&at<=Date.now()&&Date.now()-at<900000&&
   (base.complete||!!base.stats&&at===base.started&&!!st.startedAt&&st.startedAt<=at)
 const label=({rule:'自动分流',global:'全局代理',direct:'全局直连'} as Record<string,string>)[st?.flowMode]
 // An independently confirmed status can still supply a timer when all
 // request counters are unavailable. Keep the partial-data label in that case.
 const statusOnly=!!st?.flowMode&&!!st.startedAt&&st.startedAt<=at&&at===base?.started&&
   at>0&&at<=Date.now()&&Date.now()-at<900000
 return {mode:confirmed&&label?label:mode,tunnelStamp:at||stamp,tunnelHealth:confirmed||statusOnly?0:2}
}
function dimension528(value:any,fallback:number){
 const n=Number(value)
 return Number.isFinite(n)&&n>=120&&n<=1600?Math.floor(n):fallback
}
const w528=dimension528((Widget as any).displaySize?.width,340)
const h528=dimension528((Widget as any).displaySize?.height,540)
const tagged=portrait&&!compact484&&!testing&&(slot!=='默认'||code530())
const code528=tagged?String(Math.floor(Math.random()*10000)).padStart(4,'0'):''
let assembly528=0
let pending534=false,boardAt=0,submittedBasic533=0
let coverage:number[]=[]
let firstDeadline=Infinity,lightRetry551=false
let latencyAt492=0
let sync491:{rev:number,reason:string}|undefined
async function present(view:any,policy:any,card=''){ 
  const earliest=Date.now()+1000
  markWidget(run,'调用界面提交',{calling:Date.now(),fallback:['大','竖屏'].includes(run.size)&&!card})
  const date=Math.max(earliest,Math.min(nextRefresh(run),firstDeadline))
  const trigger=date===Math.max(earliest,firstDeadline)?(lightRetry551?'轻测缓存复查':'首屏复查'):undefined
  // Scripting may tear down this context at present(). Persist the attempt first.
  try{trace('发起提交',{preparedOnly:true,normal:!recovery&&run.source==='常规',target:date,preview:!card,code:card?code528:'',buildMs:assembly528?Date.now()-assembly528:undefined})}catch{}
  try{if(hasKey()&&card)boot481(run)}catch{}
  try{markWidget(run,'已提交',{preparedOnly:true,card,date,tapBasic:submittedBasic533,boardAt,boardPending:pending534,coverage,coverageAt:Math.max(0,...coverage),trigger,speed:sync491,latencyAt:latencyAt492})}catch{}
  const presenting=Date.now()
  // Finish presentation handoff before triggering any peer reloadAll() so heavy views are not preempted mid-commit.
  await Widget.present(view,{...policy,date:new Date(date)})
  try{receipt532(run);trace('提交返回',{preparedOnly:false,submitMs:Date.now()-presenting})}catch{}
  if(card&&!run.handoff546)try{
    if(requestPeers(run)){
      try{await within(Promise.resolve(Widget.reloadAll()).then(()=>peerResult(run,true),()=>peerResult(run,false)),Date.now()+250)}
      catch{peerResult(run,false)}
    }
  }catch{}
}
async function main() {
  resetControls531()
  if(testing){
    await Widget.present(<VStack padding={8} spacing={7}>
      <Text font={13} fontWeight="bold">Loon Radar · 自检</Text>
      <Text font={11} lineLimit={1} minScaleFactor={0.7}>{probeText()}</Text>
      <Button buttonStyle="plain" intent={DirectIntent({action:'probe'})}>
        <Text font={14} foregroundStyle="#FFFFFF" padding={{horizontal:12,vertical:8}} background={<Capsule fill="#1869C9"/>}>点击自检</Text>
      </Button>
      <Text font={10}>清空参数恢复面板</Text>
    </VStack>,{policy:'never'})
    return
  }
  if(!supported){
    await Widget.present(<Text font={14}>Loon Radar · 请选择小号、中号、大号或竖屏超大号</Text>,{policy:'never'})
    return
  }
  const large = portrait||family471==='systemLarge'
  const small = Widget.family === 'systemSmall'
  const tight=dimension528((Widget as any).displaySize?.width,155)<155
  trace('开始读取',{dim:w528+' × '+h528,code:code528,interrupted:run.interrupted,interaction:compact484?'无按钮':['经典原生','精简原生','全链接','只读'][controlMode()],source:recovery?'恢复':run.source,mode:compact484?'诊断':preset===1?'稳定':'标准'})
  const safe=compact484
  if(safe){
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
    trace('正在提交',{mode:'诊断',basic:snap?.when})
    markWidget(run,'已提交',{preparedOnly:true,date,card:'精简模式',mcp:'本地'})
    await Widget.present(<VStack padding={10} spacing={6}>
      <Text font={small?13:18} fontWeight="bold">Loon Radar</Text>
      <Text font={11} foregroundStyle="#347BDC">{'v5.2.53 · 精简模式'}</Text>
      <Text font={11}>{'渲染 '+time}</Text>
      {stamp?<Text font={11}>{'快照 '+stamp+' · '+fmtBytes(snap.stats?.downloadBytes)}</Text>:null}
      {stamp&&!small?<Text font={12}>{'请求 '+(snap.stats?.count??'—')+' · 内存 '+fmtBytes(snap.mm?.usedBytes)}</Text>:null}
      <Text font={10}>{!key?'请运行脚本设置 Key':'仅更新基础信息'}</Text>
    </VStack>,{policy:'after',date:new Date(date)})
    trace('提交返回',{mode:'诊断',code:'',basic:snap?.when})
    try{receipt532(run)}catch{}
    return
  }
  const setupURL = Script.createRunURLScheme((Script as any).name || (Script as any).metadata?.name || 'Loon Radar Share 504')
  const big=portrait
  let uptime:number|undefined,startedAt:number|undefined
  let trafficAt=0
  let trafficJob:ReturnType<typeof widgetBoard526>|undefined
  let scope=flowScope()
  const loadTraffic=(s:any)=>widgetBoard526(s,Math.min(run.begin+3900,Date.now()+(run.tapAt?2400:1650)),scope,run.size).catch(()=>undefined)
  const fastFirst=!run.tapAt&&(run.cold||run.interrupted||recovery)
  if(fastFirst)firstDeadline=run.begin+300000
  let mode = '连接失败', ok = false
  let stats: any, mm: any, rows: any[] | null = null
  let flow = '', profile = ''
  let report:any=null
  let routes:string[]=[]
  let stamp=0,old=false,original:any=null
  try {
    if(!hasKey())throw Error('先运行设置')
    const base=await frame(run,large,big?(s,reserve)=>{trafficAt=s.at510;trafficJob=reserve?widgetBoard526(s,Math.min(run.begin+2800,Date.now()+850),scope,run.size).catch(()=>undefined):loadTraffic(s)}:undefined)
    startedAt=base.st?.startedAt;uptime=base.st?.uptimeSeconds;original=base;rows=base.rows;stats=base.stats;mm=base.mm;report=base.report
    stamp=base.when||base.partAt||0;old=!base.complete
    if(fastFirst&&old&&!base.when)firstDeadline=Math.min(firstDeadline,run.begin+60000)
    flow=base.st?.flowMode||'';profile=base.st?.activeProfile||''
    ok=base.complete
    mode=old?(base.when?'缓存':base.times?.stats&&base.times.stats<base.started?'统计缓存':'部分数据'):({rule:'自动分流',global:'全局代理',direct:'全局直连'} as Record<string,string>)[flow]??'已连接'
    if(!large&&report)coverage=resultTimes(report)
    if(!large&&!report?.routeUnverified&&(base.quick||report)&&base.paths)routes=(small?[6,4]:[6,4,1,9]).map(i=>base.paths?.[i]||'')
    if(!large&&!routes.length&&rows&&flow==='rule'&&!base.quick&&Date.now()<run.begin+3000)routes=await within(simulated((small?[6,4]:[6,4,1,9]).map(i=>targets[i]),rows,flow),run.begin+3400)||[]
  } catch(e) {
    if (e instanceof Error && ['先运行设置','检查授权','检查权限','检查端口'].includes(e.message)) mode = e.message
  }
  if(!flow)markWidget(run,'基础异常',{mcp:mode,note:'无可用状态'})
  if (mode === '先运行设置' || mode === '检查授权') {
    firstDeadline=Infinity
    await present(<VStack spacing={9} padding={12} widgetURL={setupURL} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
      <Text font={12} fontWeight="bold">Loon Radar v5.2.53</Text>
      <Image systemName="key.fill" font={20} foregroundStyle={ORANGE}/>
      <Text font={15} fontWeight="semibold" foregroundStyle={T1}>{mode === '检查授权' ? 'Key 授权失败' : 'Loon Radar 未配置'}</Text>
      <Text font={13} fontWeight="semibold" foregroundStyle="#FFFFFF" padding={{horizontal:12,vertical:8}} background={<Capsule fill={BLUE}/>}>设置 MCP Key</Text>
    </VStack>, {policy:'after',date:new Date(Date.now()+900000)})
    return
  }
  const selected = (index:number) => {
    const node=routes[index]
    if(flow==='direct'||node==='DIRECT')return '直连'
    if(flow==='global')return '全局'
    if(!node)return '—'
    return node.startsWith('REJECT')?'拒绝':regionCode(node)||'代理'
  }

  // A warm ranking must not hold the snapshot until the network budget runs out.
  trace('基础返回',{readMs:Date.now()-run.begin,basic:stamp,owner:original?.owner||'未确认'})
  const haveBoard=big&&hasKey()&&savedBoard(scope)
  const boardTap=run.tapAt&&['节点流量','切换统计范围'].includes(run.source)
  const warm=haveBoard&&stats&&haveBoard.id===stats.neId&&haveBoard.kind525===stats.kind525&&haveBoard.at<=stats.at510&&Date.now()-haveBoard.at<600000
  const boardEnd=Math.min(run.begin+4000,Date.now()+(boardTap?2700:warm?160:950))
  let board=trafficJob&&boardEnd>Date.now()?await within(trafficJob,boardEnd):undefined
  if(original){
    let finalBase=latest502(run,original)
    if(big&&hasKey()){
      const switched=scope!==flowScope()
      if(switched){scope=flowScope();board=undefined}
      const current=finalBase.stats
      if(!fastFirst&&run.source!=='下载轻测'&&(switched||trafficJob&&trafficAt!==current?.at510)&&finalBase.complete&&current?.at510&&Date.now()-current.at510<15000&&Date.now()<run.begin+3350){
        board=await within(loadTraffic(current),Math.min(run.begin+3500,Date.now()+420))
        finalBase=latest502(run,finalBase)
      }
    }
    if(finalBase!==original){
      original=finalBase
      if(finalBase.changed502&&!large)routes=(small?[6,4]:[6,4,1,9]).map(i=>finalBase.paths?.[i]||'');startedAt=finalBase.st?.startedAt;uptime=finalBase.st?.uptimeSeconds;ok=finalBase.complete;old=!ok;rows=finalBase.rows;stats=finalBase.stats;mm=finalBase.mm;report=finalBase.report
      stamp=finalBase.when||finalBase.partAt||0;flow=finalBase.st?.flowMode||'';profile=finalBase.st?.activeProfile||''
      mode=old?(finalBase.times?.stats&&finalBase.times.stats<finalBase.started?'统计缓存':stamp?'部分数据':'待刷新'):({rule:'自动分流',global:'全局代理',direct:'全局直连'} as Record<string,string>)[flow]??'已连接'
    }
  }
  const headerState=header551(original,stamp,mode)
  mode=headerState.mode
  submittedBasic533=ok?stamp:0
  const exit=groupLabel(rows)
  const needsGroup=exit==='请选组'
  let down = pick(stats,'downloadBytes'), up = pick(stats,'uploadBytes')
  const session=stats?null:original?.st
  const splitBytes=session?.downloadBytes!=null&&session?.uploadBytes!=null
  const aggregate=!splitBytes&&session?.totalBytes!=null
  const connected=session?.connections!=null
  const bytesDown=()=>fmtBytes(down??(aggregate?session.totalBytes:splitBytes?session.downloadBytes:undefined))
  const bytesUp=()=>fmtBytes(up??(splitBytes?session.uploadBytes:undefined))
  const active = pick(stats?.statuses,'active') ?? (stats?.statuses ? 0 : undefined)
  const result=measurement(rows),downTest=speedReading(rows)
  latencyAt492=result.at
  if(large)sync491={rev:downTest.revision,reason:downTest.reason}
  // A previous same-route success can still look valid until Keychain changes propagate.
  lightRetry551=!!run.lightRev551&&!(downTest.revision>=run.lightRev551)
  if(lightRetry551)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
  const delay=needsGroup?'—':result.value==='点刷新'?'待测速':result.value
  const delayTint=!/ms$/.test(delay)||result.age>=1?T2:parseInt(delay)<=100?GREEN:parseInt(delay)<=200?BLUE:parseInt(delay)<=400?ORANGE:RED
  const memUsed = pick(mm,'usedBytes'), avail = pick(mm,'availableBytes')
  const memRatio = memUsed !== undefined && avail !== undefined && memUsed + avail > 0 ? memUsed / (memUsed + avail) : undefined
  const time = stamp?new Date(stamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }):'—'
  if(large){
    markWidget(run,'渲染 Radar')
    if(big&&hasKey()){
      scope=flowScope()
      if(board&&(!stats||board.kind525!==stats.kind525||board.id!==stats.neId||board.scope!==scope||board.at>stats.at510))board=undefined
      const cached=savedBoard(scope)
      if(stats&&cached&&cached.kind525===stats.kind525&&cached.id===stats.neId&&cached.at<=stats.at510&&Date.now()-cached.at<7200000&&(scope!==0||cached.at>=stats.at510||cached.down<=stats.downloadBytes&&cached.up<=stats.uploadBytes)&&(!board||cached.at>=board.at))board=cached
      if(board&&(!stats||board.kind525!==stats.kind525||board.id!==stats.neId||board.scope!==flowScope()||board.at>stats.at510))board=undefined
      if(board&&!board.partial&&board.scope===0&&board.at===stats.at510){stats={...stats,downloadBytes:board.down,uploadBytes:board.up}}
    }
    down=pick(stats,"downloadBytes");up=pick(stats,"uploadBytes")
    if(portrait&&fastFirst&&!board)firstDeadline=Math.min(firstDeadline,Date.now()+60000)
    const slow=Date.now()-run.begin>3500
    const syncLight=!!run.handoff546&&run.source!=='下载轻测'&&lightDelivery546()
    const light=syncLight||big&&(preset===1||run.staleTap||slow||!run.tapAt&&(run.interrupted||run.cold&&!recovery))
    const stable=big&&(preset===1||light)
    const reason=syncLight?'维护轻量':run.staleTap?'点击来自较旧画面':run.tapAt?'桌面点击':preset===1?'手选稳定':run.interrupted?'上次执行中断':slow?'耗时保护':recovery?'按需恢复':run.cold?'升级首屏':preset===1?'手选稳定':'正常'
    if(big&&(fastFirst||run.staleTap)&&preset===0)firstDeadline=Math.min(firstDeadline,Date.now()+120000)
    assembly528=Date.now()
    trace('组装竖屏',{icons:light?0:6,mode:preset===1?'稳定':light?'轻量':'标准',reason,basic:stamp,owner:(original?.owner||'未确认')+(original?.reused||original?.started<run.begin?' · 复用':old?' · 回退':' · 新采集'),board:board?.at,boardScope:board?.scope,ip:report?.ipChecked||report?.ipWhen,platform:Math.max(0,...resultTimes(report).slice(0,12))})
    if(light&&preset!==1)markWidget(run,'轻量渲染',{note:'保留流量及平台数据，简化图标'})
    boardAt=board?.at||0
    pending534=!!(board?.partial||board?.retryMissing)
    coverage=resultTimes(report)
    const props={...headerState,frame532:run.begin,manual:!!run.tapAt,light,stable,slot,uptime,startedAt,portrait,flow,profile,rows,delay,setupURL,time,stamp,health:healthLevel(stamp,old),active,memRatio,report,result,downTest,
      aggregate,connected,download:bytesDown(),upload:bytesUp(),memory:fmtBytes(memUsed),count:pick(stats,'count')??session?.connections}
    const label=cardLabel(result,downTest)
    if(portrait){
      const totals=scope===0&&down!=null&&up!=null?'↓ '+fmtBytes(down)+'   ↑ '+fmtBytes(up):''
      await submitPortrait528(props,board,stats?.at510||stamp,totals,label)
    }else await present(<Radar {...props}/>,{policy:'after'},label)
    return
  }
  const header = <PanelHeader {...headerState} frame532={run.begin} manual={!!run.tapAt} startedAt={startedAt} uptime={uptime} small={small} setupURL={setupURL} health={healthLevel(stamp,old)} stamp={stamp}/>
  const trafficRow = (
    <HStack spacing={8} padding={{ horizontal: 4 }}>
      <Traffic icon="arrow.down.circle.fill" label={aggregate?"会话流量":"累计下载"} value={bytesDown()} color={GREEN} />
      <Traffic icon="arrow.up.circle.fill" label="累计上传" value={bytesUp()} color={ORANGE} />
      <Memory used={memUsed} ratio={memRatio} />
    </HStack>
  )
  const cards = (
    <HStack spacing={6}>
      {needsGroup?<Link url={setupURL} frame={compactColumn}><Cell icon="gearshape" label="测速组" value={rows?'选择 ›':'待连接'} fontSize={11} color={BLUE}/></Link>:<Cell icon="globe" label="测速组" value={exit} fontSize={11} color={GREEN} />}
      <Cell icon="network" label={connected?"连接总数":"请求总数"} value={connected?Number(session.connections).toLocaleString("en-US"):stats?.count==null?'—':Number(stats.count).toLocaleString('en-US')} fontSize={11} />
      <Cell icon="link" label="活跃请求" value={active==null?'—':Number(active).toLocaleString('en-US')} fontSize={11} />
      {needsGroup?<Cell icon="bolt.fill" label="节点延迟" value="—" fontSize={11} color={T2}/>:tapControl('latency',()=>(<Button buttonStyle="plain" frame={compactColumn} intent={RefreshIntent(undefined)}><Cell icon="bolt.fill" label="测延迟 ›" value={delay} fontSize={11} color={delayTint} /></Button>),()=>(<Cell icon="bolt.fill" label="测延迟 ›" value={delay} fontSize={11} color={delayTint} />))}
    </HStack>
  )
  const service = (index:number, group: string, symbol: string, color: any, file?: string) => (
    <Cell platform icon={symbol} label={group} color={color} file={file} value={selected(index)}/>
  )
  const ai = service(0,'ChatGPT','sparkles',BLUE,'6448311069.jpg')
  const yt = service(1,'YouTube','play.fill',RED,'544007664.jpg')
  const iconRow = <HStack spacing={6}>{ai}{yt}{service(2,'Disney+','play.fill',BLUE,'1446075923.jpg')}{service(3,'DeepSeek','globe',GREEN,'6737597349.jpg')}</HStack>
  const view = small ? (
    <VStack spacing={tight?3:5} padding={{horizontal:tight?6:9,vertical:tight?5:8}} widgetURL={setupURL} frame={{maxWidth:'infinity', maxHeight:'infinity'}}>
      {header}
      <HStack spacing={3}><Text font={9} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.7}>{mode}</Text><Spacer minLength={0}/><TunnelClock startedAt={startedAt} compact seconds={uptime} stamp={headerState.tunnelStamp} health={headerState.tunnelHealth}/><Spacer minLength={0}/><Fresh491 small stamp={stamp} health={healthLevel(stamp,old)}/></HStack>
      <HStack spacing={5}>
        {needsGroup?<Link url={setupURL} frame={compactColumn}><Cell icon="gearshape" label="测速组" value={rows?'选择 ›':'待连接'} fontSize={11} color={BLUE}/></Link>:<Cell icon="globe" label="测速组" value={exit} fontSize={11} color={GREEN}/>}
        {needsGroup?<Cell icon="bolt.fill" label="节点延迟" value="—" fontSize={11} color={T2}/>:tapControl('latency',()=>(<Button buttonStyle="plain" frame={compactColumn} intent={RefreshIntent(undefined)}><Cell icon="bolt.fill" label="测延迟 ›" value={delay} fontSize={11} color={delayTint}/></Button>),()=>(<Cell icon="bolt.fill" label="测延迟 ›" value={delay} fontSize={11} color={delayTint}/>))}
      </HStack>
      <HStack spacing={5}>{ai}{yt}</HStack>
    </VStack>
  ) : (
    <VStack spacing={4} padding={{vertical:5,horizontal:12}}
      frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
      {header}{trafficRow}{cards}{iconRow}
    </VStack>
  )
  await present(view, { policy: 'after', date: new Date(Date.now() + 15 * 60_000) },small?'小号正式布局':'中号正式布局')
}
void main().catch(async()=>{
  if(!supported||testing)return
  trace('提交异常，尝试简化')
  markWidget(run,'执行异常',{note:'渲染异常，已尝试简化界面'})
  try{
    const date=Date.now()+300000
    markWidget(run,'已提交',{preparedOnly:true,date,fallback:true})
    await Widget.present(<VStack padding={12} spacing={6}><Text font={13} fontWeight="bold">Radar v5.2.53</Text><Text font={12} foregroundStyle="#CE5246">界面提交异常 · 简化视图</Text><Text font={10}>请打开 Loon Radar Share 504 查看刷新记录</Text></VStack>,{policy:'after',date:new Date(date)})
    trace('简化视图提交返回')
    try{receipt532(run)}catch{}
  }catch{trace('简化提交失败');markWidget(run,'简化提交失败',{note:'未确认提交'})}
}).finally(() => Script.exit())

// The portrait branch constructs the node chart separately. Keep the shared metrics
// and platform sections even if one traffic record cannot be displayed.
async function submitPortrait528(props:any,board:any,stamp:number,totals:string,label:string){
 const available=Math.max(100,w528-40)
 const room=Math.max(0,h528-332)
 let chart
 try{
   const layout=flowLayout(board,available,room,!props.stable&&!!distribution529())
   chart=NodePanel({board,stamp,totals,stable:props.stable,available,layout})
   trace('排行已组装',{rows:layout.shown.length,waitMs:Math.max(0,assembly528-run.begin)})
 }catch{
   chart=controlMode()===3?<Text font={10}>排行暂不可用</Text>:<Link url={props.setupURL}><Text font={11}>{tagged?slot+' '+code528+' · ':''}节点流量 · 排行显示异常，查看明细 ›</Text></Link>
   trace('排行降级',{rows:0,boardError:true})
 }
 const view=Radar({...props,chart,height528:h528,mark:tagged?slot+' '+code528:''})
 await present(view,{policy:'after'},label)
}
function NodePanel({board,stamp,totals,stable,available,layout}:{stable:boolean,totals:string,board:any,stamp:number,available:number,layout:ReturnType<typeof flowLayout>}){
 const {card,blue,purple,muted,ink}=theme500
 const {shown,scale,pct,compact,distribution,spacious}=layout
 const gap=compact?2:3,thick=compact?4:5
 const shades=['#145BA1','#2881CC','#59A4DB','#82BFE7','#A5D4EF','#C7E4F7']
 const darkShades=['#A2D9FF','#6AB6F0','#458CCB','#346C9F','#305680','#263F62']
 const sw=available
 const shade=(i:number)=>shown[i]?.kind?muted:{light:shades[Math.min(i,shades.length-1)],dark:darkShades[Math.min(i,darkShades.length-1)]}
 const num=Math.min(compact?43:50,Math.floor(available*.25))
 const share=Math.min(compact?31:35,Math.floor(available*.2))
 const bw=Math.max(4,available-2*num-share-9)
 const firstSummary=shown.findIndex(x=>!!x.kind)
 const groupDown={light:'#567697',dark:'#90A8C1'},groupUp={light:'#9080AD',dark:'#B9AACC'}
 const alert=(x:typeof shown[number])=>x.kind==='review'||x.kind==='residual'&&(x.down+x.up)>=board.total*.05
 const col=(title:string,width:number,color:any)=><Text font={8} foregroundStyle={color} lineLimit={1} minScaleFactor={0.65} frame={{width,alignment:'trailing'}}>{title}</Text>
 const fraction=(n:number)=>Number.isFinite(n)?Math.max(0,Math.min(n,1)):0
 const state=board?boardStamp(board,stamp):''
 const time=board?new Date(board.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:run.tapAt?'2-digit':undefined}):''
 const details=Script.createRunURLScheme((Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504',{view:'traffic',scope:String(board?.scope??flowScope())})
 return <VStack spacing={gap} padding={compact?6:8} frame={{maxWidth:'infinity'}} background={<RoundedRectangle cornerRadius={12} fill={card}/>}>
  <HStack spacing={3}>
   {controlMode()===3?<Text font={10} foregroundStyle={ink}>{tagged?'节点流量 '+slot+' '+code528:'节点流量'}</Text>:<Link url={details}><HStack spacing={2}>
    <Image systemName="chart.bar.fill" foregroundStyle={blue} font={10}/>
    <Text font={10.5} fontWeight="bold" lineLimit={1} minScaleFactor={0.75} foregroundStyle={ink}>{!tagged?'节点流量 ›':'节点流量 '+slot+' '+code528+' ›'}</Text>
   </HStack></Link>}
   {tapControl('range',()=>(<Button buttonStyle="plain" intent={Range532Intent({family:family471,slot})}><HStack spacing={2} padding={{horizontal:5,vertical:4}} background={<Capsule fill={theme500.tile}/>}><Text font={8} lineLimit={1} minScaleFactor={0.75} fontWeight="semibold" foregroundStyle={blue}>{ranges[board?.scope??flowScope()]}</Text>{controlMode()===3?null:<Image systemName="arrow.left.arrow.right" font={8} foregroundStyle={blue}/>}</HStack></Button>),()=>(<HStack spacing={2} padding={{horizontal:5,vertical:4}} background={<Capsule fill={theme500.tile}/>}><Text font={8} lineLimit={1} minScaleFactor={0.75} fontWeight="semibold" foregroundStyle={blue}>{ranges[board?.scope??flowScope()]}</Text>{controlMode()===3?null:<Image systemName="arrow.left.arrow.right" font={8} foregroundStyle={blue}/>}</HStack>))}
   <Spacer minLength={0}/>
   {state?<Text font={8} lineLimit={1} minScaleFactor={0.65} foregroundStyle={state==='独立采样'?blue:state.includes('历史')?RED:state.endsWith('分钟前')?muted:theme500.amber}>{state}</Text>:null}
   <Text font={8} lineLimit={1} minScaleFactor={0.65} foregroundStyle={muted}>{board?time+((compact||tagged||!!run.tapAt)&&state?'':' · '+flowBytes(board.total)):'暂无'}</Text>
   {controlMode()===3?null:tapControl('board',()=><Button buttonStyle="plain" intent={Board532Intent({family:family471,slot,scope:board?.scope??flowScope(),stamp:board?.at||0,frame:run.begin})}><Text font={8.5} fontWeight="semibold" foregroundStyle="#FFFFFF" lineLimit={1} padding={{horizontal:6,vertical:4}} background={<Capsule fill="#1869C9"/>}>↻ 刷新</Text></Button>,()=><Text font={9} foregroundStyle={blue}>↗ 刷新</Text>)}
  </HStack>
  {!stable&&distribution.length?<HStack spacing={0} frame={{width:sw,height:5}}>
    {distribution.map((part,i)=>part>0?<RoundedRectangle key={String(i)} cornerRadius={0} fill={shade(i)} frame={{width:sw*fraction(part),height:5}}/>:null)}
  </HStack>:null}
  {shown.length?<HStack spacing={3}>
   <Text font={8} foregroundStyle={muted} frame={{width:bw,alignment:'leading'}} lineLimit={1} minScaleFactor={0.6}>{stable?'合计':'相对流量'}</Text>
   {col('占比',share,muted)}{col('↓ 下载',num,blue)}{col('↑ 上传',num,purple)}
  </HStack>:null}
  {!shown.length?<Text font={10} padding={6} foregroundStyle={muted}>{board?'暂无流量':totals?'节点明细待统计 · '+totals:'节点明细待统计'}</Text>:null}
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
 </VStack>
}
