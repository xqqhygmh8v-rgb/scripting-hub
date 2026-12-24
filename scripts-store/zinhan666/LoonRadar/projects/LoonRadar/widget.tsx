import { read, regionCode, groupLabel, measurement, speedReading, hasKey } from './client'
import { RangeIntent, BaseIntent, RefreshIntent } from './app_intents'
import { theme500, TunnelClock, Fresh491, Radar, PanelHeader } from './radar'
import { simulated } from './exit'
import { targets } from './probes'
import { requestPeers,peerResult,boardStamp,trafficPercent,ranges, flowScope, flowBytes, nodeBoard, savedBoard, latest502, local481, boot481, nextRefresh, healthLevel, cardLabel, startWidget, markWidget, frame, within } from './checks'
import { VStack, HStack, ZStack, Text, Image, Spacer, Capsule, RoundedRectangle, Button, Path, Script, Widget } from 'scripting'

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
function Cell(p: { icon: string; label: string; value: string; sub?: string; color?: any; fontSize?: number }) {
  return (
    <VStack alignment="leading" spacing={3} padding={{ horizontal: 6, vertical: 5 }}
      frame={{ maxWidth: 'infinity', alignment: 'leading' }}
      background={<RoundedRectangle cornerRadius={12} style="continuous" fill={CARD} />}>
      <HStack spacing={3} frame={{height:15}}>
        <Image systemName={p.icon} font={11} foregroundStyle={p.color ?? BLUE} frame={{ width: 14, alignment: 'center' }} />
        <Text font={10} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.65}>{p.label}</Text>
      </HStack>
      <Text font={p.fontSize ?? 13} fontWeight="semibold" monospacedDigit foregroundStyle={p.icon==='bolt.fill'?p.color:T1} lineLimit={1} minScaleFactor={0.55}>{p.value}</Text>
      {p.sub ? <Text font={9} foregroundStyle={T2} lineLimit={1}>{p.sub}</Text> : null}
    </VStack>
  )
}
function Traffic(p: { icon: string; label: string; value: string; color: any }) {
  return (
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <HStack spacing={5} frame={{height:13}}>
        <Image systemName={p.icon} font={12} foregroundStyle={p.color} />
        <Text font={10} foregroundStyle={T2} lineLimit={1}>{p.label}</Text>
      </HStack>
      <Text frame={{height:17}} font={14} fontWeight="bold" monospacedDigit foregroundStyle={T1} lineLimit={1} minScaleFactor={0.6}>{p.value}</Text>
      <Capsule fill="clear" frame={{width:4,height:4}}/>
    </VStack>
  )
}
function Memory(p: { used?: number; ratio?: number }) {
  const pct = p.ratio === undefined ? undefined : Math.max(0, Math.min(1, p.ratio))
  const width=Math.max(62,Math.min(100,Math.floor((Number((Widget as any).displaySize?.width)||329)/3)-21))
  const color = pct === undefined ? BLUE : pct >= 0.8 ? RED : pct >= 0.6 ? ORANGE : BLUE
  return (
    <VStack alignment="leading" spacing={1} frame={{ maxWidth: 'infinity', alignment: 'leading' }}>
      <HStack spacing={5} frame={{height:13}}>
        <Image systemName="memorychip" font={12} foregroundStyle={color} />
        <Text font={10} foregroundStyle={T2} lineLimit={1}>内存{pct === undefined ? '' : ` ${Math.round(pct * 100)}%`}</Text>
      </HStack>
      <Text frame={{height:17}} font={14} fontWeight="bold" monospacedDigit foregroundStyle={T1} lineLimit={1} minScaleFactor={0.6}>{fmtBytes(p.used)}</Text>
      <ZStack alignment="leading">
        <Capsule fill={theme500.line} frame={{ width, height: 4 }} />
        {pct === undefined ? null : <Capsule fill={color} frame={{ width: width * pct, height: 4 }} />}
      </ZStack>
    </VStack>
  )
}

const family471=String(Widget.family)
const portrait=family471==='systemExtraLargePortrait'
const compact484=String((Widget as any).parameter||'').trim().toLowerCase()==='safe'
const run=startWidget(compact484?'safe':family471)
let firstDeadline=Infinity
let latencyAt492=0
let sync491:{rev:number,reason:string}|undefined
async function present(view:any,policy:any,card=''){ 
  const earliest=Date.now()+1000
  const date=Math.max(earliest,Math.min(nextRefresh(run),firstDeadline))
  markWidget(run,'调用界面提交',{calling:Date.now(),fallback:['大','竖屏','超大'].includes(run.size)&&!card})
  await Widget.present(view,{...policy,date:new Date(date)})
  if(hasKey()&&card)boot481(run)
  const trigger=date===Math.max(earliest,firstDeadline)?'首屏复查':undefined
  markWidget(run,'已提交',{card,date,trigger,speed:sync491,latencyAt:latencyAt492})
  if(card&&requestPeers(run)){try{await Widget.reloadAll();peerResult(run,true)}catch{peerResult(run,false)}}
}
async function main() {
  const large = portrait||family471==='systemLarge'||family471==='systemExtraLarge'
  const small = Widget.family === 'systemSmall'
  const tight=Number((Widget as any).displaySize?.width||155)<155
  const safe=compact484
  if(safe){
    const key=hasKey()
    let snap=key?local481():null
    if(key){
      const r=await within(Promise.all([read('loon_request_stats',{},undefined,Date.now()+1200),read('loon_memory',{},undefined,Date.now()+1200)]).catch(()=>null),Date.now()+1300)
      if(r&&Number.isFinite(r[0]?.count))snap={stats:r[0],mm:r[1],when:Date.now()}
    }
    const stamp=snap?.when?new Date(snap.when).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):''
    const time=new Date(Date.now()).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
    const date=Date.now()+900000
    markWidget(run,'精简模式',{note:'仅读取基础信息'})
    await Widget.present(<VStack padding={10} spacing={6}>
      <Text font={small?13:18} fontWeight="bold">Loon Radar</Text>
      <Text font={11} foregroundStyle="#347BDC">{'v5.2.3 · 精简模式'}</Text>
      <Text font={11}>{'渲染 '+time}</Text>
      {stamp?<Text font={11}>{'快照 '+stamp+' · '+fmtBytes(snap.stats?.downloadBytes)}</Text>:null}
      {stamp&&!small?<Text font={12}>{'请求 '+(snap.stats?.count??'—')+' · 内存 '+fmtBytes(snap.mm?.usedBytes)}</Text>:null}
      <Text font={10}>{!key?'请运行脚本设置 Key':'仅更新基础信息'}</Text>
    </VStack>,{policy:'after',date:new Date(date)})
    markWidget(run,'已提交',{date,card:'精简模式',mcp:'本地'})
    return
  }
  const setupURL = Script.createRunURLScheme((Script as any).name || (Script as any).metadata?.name || 'Loon Radar Share 504')
  const big=portrait||family471==='systemExtraLarge'
  let uptime:number|undefined
  let trafficJob:ReturnType<typeof nodeBoard>|undefined
  let scope=flowScope()
  const loadTraffic=(s:any)=>nodeBoard(s,Math.min(run.begin+4600,Date.now()+1400),scope).catch(()=>undefined)
  const fastFirst=run.cold||run.interrupted
  if(fastFirst)firstDeadline=run.begin+300000
  let mode = '连接失败', ok = false
  let stats: any, mm: any, rows: any[] | null = null
  let flow = '', profile = ''
  let report:any=null
  let routes:string[]=[]
  let stamp=0,old=false,original:any=null
  try {
    if(!hasKey())throw Error('先运行设置')
    const base=await frame(run,large,big?(s,reserve)=>{trafficJob=reserve?nodeBoard(s,Math.min(run.begin+2800,Date.now()+850),scope).catch(()=>undefined):loadTraffic(s)}:undefined)
    uptime=base.st?.uptimeSeconds;original=base;rows=base.rows;stats=base.stats;mm=base.mm;report=base.report
    stamp=base.when;old=!base.complete
    if(fastFirst&&old&&!stamp)firstDeadline=Math.min(firstDeadline,run.begin+60000)
    flow=base.st?.flowMode||'';profile=base.st?.activeProfile||''
    ok=base.complete
    mode=old?(stamp?'缓存':'部分数据'):({rule:'自动分流',global:'全局代理',direct:'全局直连'} as Record<string,string>)[flow]??'已连接'
    if(!large&&base.quick&&base.paths)routes=(small?[6,4]:[6,4,1,9]).map(i=>base.paths?.[i]||'')
    if(!large&&rows&&flow==='rule'&&!base.quick&&Date.now()<run.begin+3000)routes=await within(simulated((small?[6,4]:[6,4,1,9]).map(i=>targets[i]),rows,flow),run.begin+3400)||[]
  } catch(e) {
    if (e instanceof Error && ['先运行设置','检查授权','检查权限','检查端口'].includes(e.message)) mode = e.message
  }
  if(!flow)markWidget(run,'基础异常',{mcp:mode,note:'无可用状态'})
  if (mode === '先运行设置' || mode === '检查授权') {
    await present(<VStack spacing={9} padding={12} widgetURL={setupURL} frame={{maxWidth:'infinity',maxHeight:'infinity'}}>
      <Text font={12} fontWeight="bold">Loon Radar v5.2.3</Text>
      <Image systemName="key.fill" font={20} foregroundStyle={ORANGE}/>
      <Text font={15} fontWeight="semibold" foregroundStyle={T1}>{mode === '检查授权' ? 'Key 授权失败' : 'Loon 5.2.3 未配置'}</Text>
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

  let board=trafficJob?await within(trafficJob,run.begin+4600):undefined
  if(original){
    const finalBase=latest502(run,original)
    if(finalBase!==original){
      if(finalBase.changed502&&!large)routes=(small?[6,4]:[6,4,1,9]).map(i=>finalBase.paths?.[i]||'');uptime=finalBase.st?.uptimeSeconds;ok=finalBase.complete;old=!ok;rows=finalBase.rows;stats=finalBase.stats;mm=finalBase.mm;report=finalBase.report
      stamp=finalBase.when;flow=finalBase.st?.flowMode||'';profile=finalBase.st?.activeProfile||''
      mode=old?'待刷新':({rule:'自动分流',global:'全局代理',direct:'全局直连'} as Record<string,string>)[flow]??'已连接'
    }
  }
  const exit=groupLabel(rows)
  let down = pick(stats,'downloadBytes'), up = pick(stats,'uploadBytes')
  const active = pick(stats?.statuses,'active') ?? (stats?.statuses ? 0 : undefined)
  const result=measurement(rows),downTest=speedReading(rows)
  latencyAt492=result.at
  if(large)sync491={rev:downTest.revision,reason:downTest.reason}
  const delay=result.value==='点刷新'?'待测速':result.value
  const delayTint=!/ms$/.test(delay)||result.age>=6?T2:parseInt(delay)<=100?GREEN:parseInt(delay)<=200?BLUE:parseInt(delay)<=400?ORANGE:RED
  const memUsed = pick(mm,'usedBytes'), avail = pick(mm,'availableBytes')
  const memRatio = memUsed !== undefined && avail !== undefined && memUsed + avail > 0 ? memUsed / (memUsed + avail) : undefined
  const time = stamp?new Date(stamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }):'—'
  if(large){
    markWidget(run,'渲染 Radar')
    const wide=family471==='systemExtraLarge'
    if(big&&hasKey()){
      const switched=scope!==flowScope()
      if(switched){scope=flowScope();board=undefined}
      if(!fastFirst&&(switched||board&&board.at!==stats?.at510)&&!old&&stats?.at510&&Date.now()-stats.at510<15000&&Date.now()<run.begin+4000)board=await loadTraffic(stats)
      scope=flowScope()
      if(board&&(!stats||board.id!==stats.neId||board.scope!==scope||board.at>stats.at510))board=undefined
      const cached=savedBoard(scope)
      if(stats&&cached&&cached.id===stats.neId&&cached.at<=stats.at510&&Date.now()-cached.at<7200000&&(scope!==0||cached.at>=stats.at510||cached.down<=stats.downloadBytes&&cached.up<=stats.uploadBytes)&&(!board||cached.at>=board.at))board=cached
      if(board&&(!stats||board.id!==stats.neId||board.scope!==flowScope()||board.at>stats.at510))board=undefined
      if(board&&!board.partial&&board.scope===0&&board.at===stats.at510){stats={...stats,downloadBytes:board.down,uploadBytes:board.up}}
    }
    down=pick(stats,"downloadBytes");up=pick(stats,"uploadBytes")
    const chart=big?<NodePanel board={board} wide={wide} stamp={stats?.at510||stamp}/>:null
    await present(<Radar {...{uptime,portrait,wide,chart,mode,flow,profile,rows,delay,setupURL,time,stamp,health:healthLevel(stamp,old),active,memRatio,report,result,downTest}}
      download={fmtBytes(down)} upload={fmtBytes(up)} memory={fmtBytes(memUsed)}
      count={pick(stats,'count')}/>, {policy:'after',date:new Date(Date.now()+900000)},cardLabel(result,downTest))
    return
  }
  const header = <PanelHeader uptime={uptime} small={small} mode={mode} setupURL={setupURL} health={healthLevel(stamp,old)} stamp={stamp}/>
  const trafficRow = (
    <HStack spacing={8} padding={{ horizontal: 4 }}>
      <Traffic icon="arrow.down.circle.fill" label="累计下载" value={fmtBytes(down)} color={GREEN} />
      <Traffic icon="arrow.up.circle.fill" label="累计上传" value={fmtBytes(up)} color={ORANGE} />
      <Memory used={memUsed} ratio={memRatio} />
    </HStack>
  )
  const cards = (
    <HStack spacing={6}>
      <Cell icon="globe" label="测速组" value={exit} fontSize={11} color={GREEN} />
      <Cell icon="network" label="请求总数" value={stats?.count==null?'—':Number(stats.count).toLocaleString('en-US')} fontSize={11} />
      <Cell icon="link" label="活跃请求" value={String(active ?? '—')} fontSize={11} />
      <Button buttonStyle="plain" frame={{maxWidth:'infinity'}} intent={RefreshIntent(undefined)}><Cell icon="bolt.fill" label="节点延迟" value={delay} fontSize={11} color={delayTint} /></Button>
    </HStack>
  )
  const service = (index:number, group: string, symbol: string, color: any, file?: string) => (
    <VStack alignment="leading" spacing={3} padding={{horizontal:6,vertical:5}}
      frame={{maxWidth:'infinity', alignment:'leading'}}
      background={<RoundedRectangle cornerRadius={13} style="continuous" fill={CARD}/>}>
      <HStack spacing={3}>
        {file ? <Image filePath={Path.join((Script as any).directoryPath ?? (Script as any).directory,'assets',file)} resizable frame={{width:15,height:15}} clipShape={{type:'rect',cornerRadius:3}}/> :
          <ZStack frame={{width:15,height:15}}><RoundedRectangle cornerRadius={4} fill={theme500.tile}/><Image systemName={symbol} font={11} foregroundStyle={color}/></ZStack>}
        <Text font={9} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.65}>{group}</Text>
      </HStack>
      <Text font={11} fontWeight="semibold" foregroundStyle={T1} lineLimit={1} minScaleFactor={0.7}>{selected(index)}</Text>
    </VStack>
  )
  const ai = service(0,'ChatGPT','sparkles',BLUE,'6448311069.jpg')
  const yt = service(1,'YouTube','play.fill',RED,'544007664.jpg')
  const iconRow = <HStack spacing={6}>{ai}{yt}{service(2,'Disney+','play.fill',BLUE,'1446075923.jpg')}{service(3,'DeepSeek','globe',GREEN,'6737597349.jpg')}</HStack>
  const view = small ? (
    <VStack spacing={tight?3:5} padding={{horizontal:tight?6:9,vertical:tight?5:8}} widgetURL={setupURL} frame={{maxWidth:'infinity', maxHeight:'infinity'}}>
      {header}
      <HStack spacing={3}><Text font={9} foregroundStyle={T2} lineLimit={1} minScaleFactor={0.7}>{mode}</Text><Spacer minLength={0}/><TunnelClock compact seconds={uptime} stamp={stamp} health={healthLevel(stamp,old)}/><Spacer minLength={0}/><Fresh491 small stamp={stamp} health={healthLevel(stamp,old)}/></HStack>
      <HStack spacing={5}>
        <Cell icon="globe" label="测速组" value={exit} fontSize={11} color={GREEN}/>
        <Button buttonStyle="plain" frame={{maxWidth:'infinity'}} intent={RefreshIntent(undefined)}><Cell icon="bolt.fill" label="节点延迟" value={delay} fontSize={11} color={delayTint}/></Button>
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
  markWidget(run,'执行异常',{note:'渲染异常，已尝试简化界面'})
  try{
    const date=Date.now()+300000
    await Widget.present(<VStack padding={12} spacing={6}><Text font={13} fontWeight="bold">Radar v5.2.3</Text><Text font={12} foregroundStyle="#CE5238">界面提交异常 · 简化视图</Text><Text font={10}>请打开 Loon Radar Share 504 查看刷新记录</Text></VStack>,{policy:'after',date:new Date(date)})
    markWidget(run,'已提交',{date,fallback:true})
  }catch{markWidget(run,'简化提交失败',{note:'未确认提交'})}
}).finally(() => Script.exit())

function NodePanel({board,wide,stamp}:{board:any,wide:boolean,stamp:number}){
 const {card,blue,purple,muted,ink}=theme500
 const w=Number((Widget as any).displaySize?.width)||(wide?680:340)
 const panelHeight=Number((Widget as any).displaySize?.height)||(wide?340:540)
 const available=Math.max(166,Math.floor(wide?w/2-55:w-40))
 const compact=available<274||(!wide&&panelHeight<515)
 const room=wide?panelHeight-38:panelHeight-371
 const targetRows=wide?9:panelHeight<512?3:panelHeight<548?4:panelHeight<590?5:panelHeight<630?6:7
 const head=compact?46:54
 const n=Math.max(1,Math.min(targetRows,Math.floor((room-head)/(wide?24:compact?16:19))))
 const rows:any[]=board?.rows||[]
 const shown=rows.slice(0,n)
 if(rows.length>n){
  const rest=rows.slice(n-1)
  shown[n-1]={name:n===1?'全部合计':'其余合计',down:rest.reduce((v,x)=>v+x.down,0),up:rest.reduce((v,x)=>v+x.up,0)}
 }
 const scale=Math.max(1,board?.total||0)
 const merged=rows.length>n
 const num=compact?40:available>=320?51:46
 const share=available>=290&&shown.length>0
 const gap=compact?3:5
 const space=compact?4:6
 const fixed=2*num+(share?32:0)+(share?4:3)*space
 const bw=Math.max(20,Math.min(168,available-fixed-(compact?65:78),Math.floor((available-fixed)*0.47)))
 const rowHeight=Math.max(compact?12:14,Math.min(wide?30:23,Math.floor((room-head)/Math.max(3,shown.length))-gap))
 const fontSize=compact?9:rowHeight>=18?10.5:9.5
 const thick=Math.min(8,Math.max(5,Math.floor(rowHeight*0.4)))
 const pct=(v:number)=>trafficPercent(v,board?.total)
 const state=board?boardStamp(board,stamp):''
 const time=board?new Date(board.at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):''

 return <VStack spacing={gap} padding={compact?6:8} frame={{maxWidth:'infinity'}} background={<RoundedRectangle cornerRadius={12} fill={card}/>}>
  <HStack spacing={4}>
   <Image systemName="chart.bar.fill" foregroundStyle={blue} font={10}/>
   <Text font={11} fontWeight="bold" lineLimit={1} minScaleFactor={0.75} foregroundStyle={ink}>节点流量</Text>
   <Button buttonStyle="plain" intent={RangeIntent(undefined)}><HStack spacing={2} padding={{horizontal:5,vertical:2}} background={<Capsule fill={theme500.tile}/>}><Text font={8} fontWeight="semibold" foregroundStyle={blue}>{ranges[board?.scope??flowScope()]}</Text><Image systemName="arrow.left.arrow.right" font={7} foregroundStyle={blue}/></HStack></Button><Spacer/>
   <Text font={8} lineLimit={1} minScaleFactor={0.6} foregroundStyle={state?theme500.amber:muted}>{board?(state?state+' ':'')+time+(compact&&state?'':' · '+(compact?'':'合计 ')+flowBytes(board.total)):'暂无'}</Text>
   <Button buttonStyle="plain" intent={BaseIntent(undefined)}><Image systemName="arrow.clockwise" font={11} foregroundStyle={blue}/></Button>
  </HStack>
  {shown.length?<HStack spacing={space}>
   <Text font={8} foregroundStyle={muted} lineLimit={1} minScaleFactor={0.76} frame={{maxWidth:'infinity',alignment:'leading'}}>节点名称</Text>
   <Text frame={{width:bw}} font={8.5} lineLimit={1} minScaleFactor={0.65} foregroundStyle={muted}>{bw<45?'分布':'流量分布'}</Text>
   {share?<Text frame={{width:32,alignment:'trailing'}} font={8.5} foregroundStyle={muted}>占比</Text>:null}
   <Text frame={{width:num,alignment:'trailing'}} font={8.5} foregroundStyle={blue}>↓ 下载</Text>
   <Text frame={{width:num,alignment:'trailing'}} font={8.5} foregroundStyle={purple}>↑ 上传</Text>
  </HStack>:<Text font={10} padding={8} foregroundStyle={muted}>{board?'暂无流量':'暂无节点统计 · 点右上角重试'}</Text>}
  {shown.map((x,i)=><HStack key={String(i)} spacing={space} frame={{height:rowHeight}}>
   <Text font={fontSize} lineLimit={1} minScaleFactor={0.82} fontWeight="semibold" foregroundStyle={merged&&i===shown.length-1?muted:ink} frame={{maxWidth:'infinity',alignment:'leading'}}>{x.name==='DIRECT'?'直连':x.name}</Text>
   <ZStack alignment="leading" frame={{width:bw,height:thick}}>
    <Capsule fill={{light:'#DCE6F3',dark:'#414D60'}} frame={{width:bw,height:thick}}/>
    <HStack spacing={0}>
     {x.down>0?<RoundedRectangle cornerRadius={2} fill={blue} frame={{width:bw*x.down/scale,height:thick}}/>:null}
     {x.up>0?<RoundedRectangle cornerRadius={2} fill={purple} frame={{width:bw*x.up/scale,height:thick}}/>:null}
    </HStack>
   </ZStack>
   {share?<Text font={9} monospacedDigit fontWeight="medium" foregroundStyle={i===0&&shown.length>1?ink:muted} frame={{width:32,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.72}>{pct(x.down+x.up)}</Text>:null}
   <Text font={fontSize} fontWeight="semibold" monospacedDigit foregroundStyle={blue} frame={{width:num,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.68}>{flowBytes(x.down)}</Text>
   <Text font={fontSize} fontWeight="semibold" monospacedDigit foregroundStyle={purple} frame={{width:num,alignment:'trailing'}} lineLimit={1} minScaleFactor={0.68}>{flowBytes(x.up)}</Text>
  </HStack>)}
 </VStack>
}
