import {Base532Intent,MediaIntent,AIIntent,DownloadIntent,IPRefreshIntent,RefreshIntent} from './app_intents'
import { lightHint549 } from './lifecycle'
import { sites } from './platforms'
import { controls531, maintenanceOn, openTap, period523, tunnelBadge } from './storage'
import * as Runtime from 'scripting'
import { PathShape,HStack,VStack,ZStack,Text,Spacer,Image,Button,Link,Capsule,RoundedRectangle,Path,Script } from 'scripting'
import { currentGroup, groupLabel, display500, relative491, measurement, speedReading } from './client'
import { success } from './probes'
export const theme500={
 blue:{light:'#166CC0',dark:'#78B8FF'},purple:{light:'#6854B9',dark:'#B8A5FF'},green:{light:'#087F5B',dark:'#60DFAB'},
 amber:{light:'#96520A',dark:'#FFC579'},ink:{light:'#19283C',dark:'#F2F5FA'},muted:{light:'#5F7086',dark:'#B0BFD4'},
 card:{light:'#EFF4FB',dark:'#292F3B'},tile:{light:'#FFFFFF',dark:'#353C49'},line:{light:'#D5DFED',dark:'#485261'}}
const {blue,purple,green,amber,ink,muted}=theme500
const flex={maxWidth:'infinity' as const,alignment:'leading' as const}
const column={minWidth:0,maxWidth:'infinity' as const,alignment:'center' as const}
function divider(height:number) {
  return <Capsule frame={{width:0.5,height}} fill={theme500.line}/>
}
const red={light:'#B42A3D',dark:'#FF898E'}
function severity(state:string){
  if(['验证','部分','待登录','跳转'].includes(state))return 1
  if(['受限','不可用','拒绝','超时','连接失败','异常','限流','失败','分流差异'].includes(state))return 2
  return 0
}
function sectionStatus(results:string[],old:boolean[],start:number,wide=false){
  const active=results.slice(start,start+6).filter((v,i)=>v&&v!=='未测'&&!old[start+i])
  const done=active.length,missing=6-done
  const failed=active.filter(v=>severity(v)===2).length
  const review=active.filter(v=>severity(v)===1||v==='未知').length
  const notes=[failed?failed+'异常':'',missing?missing+'待补':'',review?review+'待核':''].filter(Boolean)
  return [done+'/6',...notes.slice(0,wide?3:1)].join(' · ')
}
function cityLabel(city:string) {
  if(!/^[A-Z]{2}( |$)/.test(city))return city
  const code=city.slice(0,2)
  const flag=Array.from(code).map(c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')
  const names:Record<string,string>={HK:'香港',SG:'新加坡',TW:'台湾',JP:'日本',US:'美国',KR:'韩国',GB:'英国',DE:'德国',CN:'中国',CA:'加拿大',AU:'澳大利亚',FR:'法国',MO:'澳门'}
  const location=city.slice(3).trim().replace(/^Tokyo$/i,'东京').replace(/^Osaka$/i,'大阪').replace(/^Taipei$/i,'台北').replace(/^Los Angeles$/i,'洛杉矶')
  const label=names[code]||code
  return flag+' '+label+(location&&location!==label&&!/^(Hong Kong|Singapore|Macao)$/i.test(location)?' · '+location:'')
}
function shortISP(ip:any) {
  const full=ip?.isp
  if(!full || full==='未知') return ip?.asn||'—'
  if(full.length<=11) return full
  if(ip.asn) return ip.asn
  const words=full.replace(/\b(Limited|Ltd|Inc|LLC|Corporation|Company|Co)\b[.,]?/gi,'').trim().split(/\s+/)
  return words.length>1 ? words.map((w:string)=>w[0]).join('').slice(0,8).toUpperCase() : full
}
const tileGap=5
const diagnostic={...flex,height:52}
function panel() {
  return <RoundedRectangle cornerRadius={13} style="continuous" fill={theme500.card}/>
}
function title(symbol:string,name:string,color:typeof blue,extra:string) {
  return <HStack spacing={4} frame={{height:15}}>
    <Image systemName={symbol} foregroundStyle={color} font={10}/>
    <Text font={10.5} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.78}>{name}</Text>
    {controlMode()!==3&&(symbol==='sparkles'||symbol==='play.rectangle.fill')?<Text font={8.5} fontWeight="semibold" foregroundStyle={color} lineLimit={1} minScaleFactor={0.78} padding={{horizontal:4,vertical:2}} background={<Capsule fill={symbol==='sparkles'?{light:"#E6E2FF",dark:"#40375C"}:{light:"#DBEBFF",dark:"#1D4167"}}/>}>↻ 检测</Text>:null}
    <Spacer minLength={0}/>
    {extra.includes(' · ')||/点此检测|已测|待核|可用|可达|异常/.test(extra)?<HStack spacing={3}>{extra.split(' · ').map((t,i)=><Text key={i} font={8} fontWeight="semibold" foregroundStyle={/异常|超时|受限/.test(t)?red:/待核|部分|验证|待补/.test(t)?amber:t.includes('可用')?green:t.includes('可达')?blue:/已测|点此检测/.test(t)?color:muted} lineLimit={1} minScaleFactor={0.72}>{i?'· '+t:t}</Text>)}</HStack>:<Text font={9.5} fontWeight="semibold" foregroundStyle={color} lineLimit={1} minScaleFactor={0.65}>{extra}</Text>}
  </HStack>
}
function bar(ratio:number,tint:any,width:number,height=2){
  const v=Math.max(0,Math.min(1,ratio))
  return <ZStack alignment="leading" frame={{width,height}}>
   <Capsule fill={theme500.line} frame={{width,height}}/>
   {v>0?<Capsule fill={tint} frame={{width:width*v,height}}/>:null}
  </ZStack>
}
function metric(icon:string,name:string,color:typeof blue,value:string,ratio?:number) {
  const m=/^([0-9.,]+)\s+([A-Za-z]+)$/.exec(String(value))
  return <VStack alignment="center" spacing={3} frame={column}>
    <HStack spacing={2} frame={{height:13}}>
      <Image systemName={icon} font={10} foregroundStyle={color} frame={{width:12,height:12}}/>
      <Text font={9} fontWeight="medium" foregroundStyle={muted} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
    </HStack>
    <VStack spacing={1} frame={{height:17}}>
      <HStack spacing={2} frame={{height:13}}>
       <Text font={11} fontWeight="bold" monospacedDigit foregroundStyle={ink} lineLimit={1} minScaleFactor={0.67}>{m?m[1]:value}</Text>
       {m?<Text font={9} fontWeight="medium" foregroundStyle={muted} lineLimit={1} minScaleFactor={0.7}>{m[2]}</Text>:null}
      </HStack>
      {ratio!=null?bar(ratio,color,Math.max(28,Math.min(48,(((Number((Runtime as any).Widget?.displaySize?.width)||340)-50)/5)*.68)),3):<Capsule fill="clear" frame={{width:4,height:3}}/>}
    </VStack>
  </VStack>
}
// Identical columns for medium and both dashboards. Only the vertical inset varies.
export function statistics558(p:{aggregate:boolean,connected:boolean,download:string,upload:string,count?:number,active?:number,memory:string,memRatio?:number},vertical=7){
  const pct = Math.round(Math.min(1,Math.max(0,p.memRatio ?? 0))*100)
  return <HStack spacing={3} padding={{horizontal:6,vertical}} background={panel()}>
      {metric('arrow.down.circle.fill',p.aggregate?'会话流量':'累计下载',green,p.download)}
      {divider(24)}
      {metric('arrow.up.circle.fill','累计上传',amber,p.upload)}
      {divider(24)}
      {metric('network',p.connected?'连接总数':'请求总数',blue,p.count==null?'—':Number(p.count).toLocaleString('en-US'))}
      {divider(24)}
      {metric('link','活跃请求',purple,p.active==null?'—':Number(p.active).toLocaleString('en-US'))}
      {divider(24)}
      {metric('memorychip',p.memRatio==null?'内存':'内存 '+pct+'%',pct>=75?red:pct>=60?amber:blue,p.memory,p.memRatio)}
    </HStack>
}
export function purityTint558(score:number|null|undefined,old:boolean){
  return old||score==null?muted:score<50?red:score<70?amber:score<90?{light:'#107383',dark:'#63CFDC'}:green
}
function gauge(score:number|null|undefined,old=false,light=false) {
  if(typeof score!=='number'||!Number.isFinite(score)||score<0||score>100)score=null
  const tint=purityTint558(score,old)
  const arc=(part:number,color:any)=><PathShape frame={{width:59,height:38}} fill="clear" stroke={{shapeStyle:color,strokeStyle:{lineWidth:4.5,lineCap:'round'}}} draw={(path:any)=>{
    for(let i=0;i<=24;i++){
      const t=Math.PI*part*i/24,pt={x:29.5-25*Math.cos(t),y:29.5-25*Math.sin(t)}
      if(i)path.addLine(pt);else path.move(pt)
    }
  }}/>
  return <ZStack frame={{width:59,height:38}}>
    {light||score===100?null:arc(1,{light:'#CED8E6',dark:'#566078'})}
    {!light&&score!=null&&score>0?arc(Math.min(1,score/100),tint):null}
    <VStack spacing={0} offset={{x:0,y:4}}>
      <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={tint}>{String(score??'—')}</Text>
      <Text font={7} foregroundStyle={muted}>纯净度估算</Text>
    </VStack>
  </ZStack>
}
function property(name:string,value:string,tint=ink) {
  return <VStack alignment="center" spacing={3} frame={column}>
    <Text font={8} fontWeight="medium" frame={{height:10}} foregroundStyle={muted} lineLimit={1}>{name}</Text>
    <Text font={10} frame={{height:12}} fontWeight="semibold" foregroundStyle={tint} lineLimit={1} minScaleFactor={0.7}>{value}</Text>
  </VStack>
}
// Keep snapshot freshness separate from the independently confirmed tunnel clock.
function snapshotStyle556(stamp:number,health:number){
  const age=Date.now()-stamp
  const valid=Number.isFinite(stamp)&&stamp>0&&age>=0
  const extOn=typeof maintenanceOn==='function'&&maintenanceOn()
  const overdue=valid&&extOn&&age>=period523()*120000
  const stale=!valid||health>=2||age>=3600000||overdue
  const delayed=health===1||age>=1200000
  const color=stale?red:delayed?amber:blue
  const fill=stale?{light:'#FDE8EB',dark:'#48262E'}:delayed?{light:'#FFF1E1',dark:'#483226'}:{light:'#E7F2FF',dark:'#203956'}
  return {valid,color,fill,warning:stale?(extOn?'待触发':'待刷新'):''}
}
function modeTint556(mode:string){
  if(mode==='全局代理')return purple
  if(mode==='全局直连')return green
  if(/失败|授权|检查权限|检查端口/.test(mode))return red
  if(/缓存|部分|待刷新/.test(mode))return amber
  return mode==='自动分流'||mode==='已连接'?blue:muted
}

// The four widget families share a 22 pt header. Reserve space for both timers
// so a new digit or a switch to relative time cannot move the settings link.
function headerLayout556(small:boolean){
  const raw=Number((Runtime as any).Widget?.displaySize?.width)
  const w=Number.isFinite(raw)&&raw>0?raw:small?155:340
  const narrow=small||w<350,roomy=!small&&w>=371,wide=!small&&w>=460
  const tiny=small?w<155:w<310,micro=small&&w<139
  return {
    small,tiny,micro,narrow,roomy,wide,tight:small||w<334,
    wave:small?w>=135:w>=316,
    spacing:tiny?2:w<356?3:w<381?4:6,
    title:tiny?52:wide?74:60,
    version:tiny?22:wide?33:26,
    mode:small?micro?29:tiny?32:35:tiny?33:narrow?37:wide?45:roomy?40:39,
    timer:small?micro?37:tiny?39:42:tiny?39:narrow?42:wide?55:roomy?47:45
  }
}
export function TunnelClock(p:{startedAt?:number,seconds?:number,stamp:number,health:number,compact?:boolean,layout?:ReturnType<typeof headerLayout556>}){
  const Timer=(Runtime as any).DateLabel
  const start=Number(p.startedAt)
  const valid=start>=1000000000000&&start<=p.stamp&&p.stamp<=Date.now()&&Number.isFinite(start)
  const {tone,label}=tunnelBadge(p.seconds??(valid?Math.floor((p.stamp-start)/1000):undefined),p.stamp,p.health)
  const consistent=p.seconds==null||Math.abs((p.stamp-start)/1000-p.seconds)<60
  const live=Timer&&valid&&consistent&&tone!=='muted'
  const color=!live?muted:tone==='new'?blue:{light:'#087F68',dark:'#60E0BD'}
  const s=p.layout||headerLayout556(!!p.compact)
  const font=s.tiny?8:s.narrow?8.8:s.wide?11:s.roomy?9.8:9.3
  const icon=s.tiny?8:s.narrow?9:s.roomy?11:10
  return <HStack spacing={s.roomy?3:2}>
    <Image systemName={live?'clock':'clock.badge.exclamationmark'} font={icon} frame={{width:icon,height:12}} foregroundStyle={color}/>
    {live?<Timer date={new Date(start)} style="timer" font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7} frame={{width:s.timer}}/>:
      <Text font={font} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.75} frame={{width:s.timer}}>{label}</Text>}
  </HStack>
}
export function Fresh491(p:any){
  const opt=p.options||display500()
  const s=p.layout||headerLayout556(!!p.small)
  const state=p.state||snapshotStyle556(p.stamp,p.health||0)
  const {valid,color,fill}=state
  const mini=s.small,button=p.action!=null,readOnly=p.action===3
  const showTime=opt.clock&&(!button||!mini)
  if(!button&&!opt.dot&&!showTime)return null
  const moving=showTime&&valid&&(Runtime as any).DateLabel&&relative491()
  const Relative=(Runtime as any).DateLabel
  const date=new Date(p.stamp)
  const time=valid?[date.getHours(),date.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':'):'无数据'
  const font=s.tiny?8:s.narrow?9:s.wide?11:s.roomy?10:9.5
  const icon=mini?12:s.narrow?10:s.roomy?12:11
  const dot=mini&&!button&&showTime
  const glyph=button?(p.action===2?'arrow.up.right':'arrow.clockwise'):dot?'circle.fill':'clock.arrow.circlepath'
  const symbolSize=button?icon:dot?4:8
  const showIcon=!readOnly&&(button?opt.dot||!showTime||p.action===2:opt.dot)
  const pad=s.narrow?4:s.roomy&&!moving?6:5
  const timerWidth=mini?s.tiny?30:33:s.tight?34:s.narrow?36:s.roomy?38:37
  return <HStack spacing={dot?1:s.narrow?2:3} frame={button?(showTime?{height:22}:{width:22,height:22}):undefined} padding={button&&showTime?{horizontal:pad}:undefined} background={button&&!readOnly?<Capsule fill={fill}/>:undefined}>
    {readOnly?<Text font={8} lineLimit={1} foregroundStyle={muted}>只读</Text>:null}
    {showIcon?<Image systemName={glyph} font={symbolSize} foregroundStyle={color} frame={{width:symbolSize,height:button?14:10}}/>:null}
    {!showTime?null:moving?<Relative date={date} style="timer" monospacedDigit font={font} fontWeight="medium" foregroundStyle={color} lineLimit={1} minScaleFactor={0.65} frame={{width:timerWidth}}/>:
      <Text font={font} fontWeight="medium" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.72}>{time}</Text>}
    {moving&&!s.tight?<Text font={8} foregroundStyle={color} lineLimit={1}>前</Text>:null}
  </HStack>
}
export function PanelHeader(p:any){
  const mode531=controlMode(),mini=!!p.small,health=p.health||0
  const s=headerLayout556(mini),options=display500(),state=snapshotStyle556(p.stamp,health)
  const version=options.version
  const nameFont=s.tiny?9.5:s.wide?13:10.5
  const markSize=s.tiny?10:s.narrow?11:s.wide?15:13
  const brand=<HStack spacing={s.narrow?2:3}>
    {s.wave?<Image systemName="waveform.path.ecg" font={markSize-1} frame={{width:markSize,height:16}} foregroundStyle={blue}/>:null}
    <Text font={nameFont} fontWeight="bold" foregroundStyle={ink} lineLimit={1} frame={{width:s.title}} minScaleFactor={p.mark?0.6:0.78}>{p.instanceCode||(p.mark?'Loon Radar '+p.mark.slice(0,2):'Loon Radar')}</Text>
    {version?<Text font={s.tiny?6.5:s.wide?9:7.5} fontWeight="medium" lineLimit={1} minScaleFactor={0.76} frame={{width:s.version}} foregroundStyle={state.warning?red:muted}>{state.warning||'v5.4.1'}</Text>:null}
  </HStack>
  const refresh=()=><Fresh491 action={mode531} layout={s} options={options} state={state} health={health} stamp={p.stamp}/>
  const snapshot=tapControl('base',()=><Button intent={Base532Intent({family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0})} buttonStyle="plain">{refresh()}</Button>,refresh)
  const clock=<TunnelClock layout={s} startedAt={p.startedAt} seconds={p.uptime} stamp={p.tunnelStamp??p.stamp} health={p.tunnelHealth??health}/>
  const modeColor=modeTint556(p.mode)
  const label=<Text font={s.micro?7.2:s.tiny?8:mini?8.6:s.narrow?9:s.wide?11:9.6} fontWeight="medium" foregroundStyle={modeColor} lineLimit={1} minScaleFactor={0.75} frame={{width:s.mode}}>{p.mode}</Text>
  if(mini){
    const show=options.clock||options.dot
    return <VStack spacing={s.tiny?3:5}>
      <HStack spacing={2}>{brand}<Spacer minLength={0}/>{snapshot}</HStack>
      <HStack spacing={s.tiny?1:2}>
        {label}<Spacer minLength={0}/>{clock}
        {show?<Spacer minLength={0}/>:null}
        {show?<Fresh491 layout={s} options={options} state={state} health={health} stamp={p.stamp}/>:null}
      </HStack>
    </VStack>
  }
  return <HStack spacing={s.spacing}>
    {brand}{snapshot}<Spacer minLength={0}/>
    {clock}{divider(12)}
    {mode531===3?label:<Link url="loon://"><HStack spacing={2} frame={{height:22}}>
      {label}<Image systemName="chevron.right" font={s.narrow?7:8} foregroundStyle={modeColor} frame={{width:s.narrow?5:6,height:10}}/>
    </HStack></Link>}
    {mode531!==3?<Link url={p.setupURL}><Image systemName="gearshape" font={s.narrow?12:13} foregroundStyle={{light:'#556982',dark:'#CAD5E6'}} frame={{width:s.roomy?22:20,height:22}}/></Link>:null}
  </HStack>
}
export function Radar(p:any) {
  const last = p.report
  const tall=!!p.portrait
  const height=p.height528||Number((Runtime as any).Widget?.displaySize?.height)||550
  const rowGap=tall?Math.max(3,Math.min(7,Math.floor((height-444)/15))):height<350?5:7
  const ip=last?.ip
  const ipAge=last?.ipWhen?Date.now()-last.ipWhen:0
  const stale=!!last?.cached||ipAge>=3600000
  const verify=!ip?'待检测':ipAge>=7200000?'待重测':stale?'缓存':last?.verification||'待核对'
  const checks:string[] = last?.results ?? []
  const stamp = ip ? new Date(last.ipWhen??last.when).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}) : '待检测'
  const rechecked=ip&&last?.ipWhen&&last?.ipRechecked>last.ipWhen&&last.ipRechecked<=Date.now()&&!last.routeUnverified
  const ipNote=ipAge>=7200000?'待重新检测':stale?'历史采样':rechecked?'复核 '+new Date(last.ipRechecked).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'}):ip&&last?.ipWhen?'采样 '+stamp:''
  const iconDir=(Script as any).directoryPath ?? (Script as any).directory
  const tile = (i:number) => {
    const [name,,appID]=sites[i], state=checks[i] ?? last?.why?.[i] ?? '待核对'
    if(tall&&p.stable)return <VStack alignment="leading" spacing={2} frame={flex}>
      <Text font={10} fontWeight="semibold" lineLimit={1} minScaleFactor={0.7} foregroundStyle={ink}>{name}</Text>
      <Text font={9} lineLimit={1} minScaleFactor={0.65} foregroundStyle={last?.old?.[i]?muted:severity(state)===2?red:success(state)?green:state==='可达'?blue:muted}>{[last?.old?.[i]?'历史':last?.regions?.[i],state].filter(Boolean).join(' ')}</Text>
    </VStack>
    const iconSize=tall||p.stable?18:19
    const area=last?.regions?.[i]
    const history=last?.old?.[i]&&checks[i]
    const detail=history?'历史':area&&area!=='—'?area:''
    return <HStack spacing={4} padding={{vertical:tall&&height>=590?6:5,horizontal:4}} frame={{...flex,minWidth:0}}
      background={<RoundedRectangle cornerRadius={9} fill={theme500.tile}/>}>
      {p.light?<Text font={10} fontWeight="bold" frame={{width:18,height:18}} foregroundStyle={i<6?blue:purple}>{name.slice(0,2)}</Text>:tall||p.stable?<Image filePath={Path.join(iconDir,'assets',appID+'.jpg')} resizable frame={{width:iconSize,height:iconSize}}/>:<ZStack frame={{width:20,height:20}} clipped><RoundedRectangle cornerRadius={5} fill={{light:'#F2F5FA',dark:'#414755'}} frame={{width:20,height:20}}/><Image filePath={Path.join(iconDir,'assets',appID+'.jpg')}
        resizable frame={{width:iconSize,height:iconSize}} clipShape={{type:'rect',cornerRadius:4}}/></ZStack>}
      <VStack alignment="leading" spacing={2} frame={flex}>
        <Text font={9} frame={{height:11}} fontWeight="semibold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
        <HStack spacing={2} frame={{height:10}}>{detail?<Text font={8.5} foregroundStyle={muted} lineLimit={1} minScaleFactor={0.7}>{detail}</Text>:null}<Text font={8.5} foregroundStyle={history?muted:severity(state)===2?red:success(state)?green:state==='可达'?blue:['待测','待更新','待核对','待补测','限时延后','排队中','待重试','待复核','未知'].includes(state)?muted:amber} lineLimit={1} minScaleFactor={0.65}>{!history&&severity(state)===2?'! '+state:state}</Text></HStack>
      </VStack>
    </HStack>
  }
  const progress=(i:number)=>checks.slice(i,i+6).filter((v,j)=>v&&v!=='未测'&&!last?.old?.[i+j]).length
  const coverage=(i:number)=>sectionStatus(checks,last?.old||[],i,tall&&Number((Runtime as any).Widget?.displaySize?.width)>=320)
  const header=(i:number,wide=false)=>{
    const label=()=> <VStack spacing={3}>
      {title(i?'sparkles':'play.rectangle.fill',i?'AI 服务':'流媒体',i?purple:blue,coverage(i))}
      {progress(6)<6||!wide&&progress(0)<6?bar(progress(i)/6,i?purple:blue,wide?160:96):null}
    </VStack>
    return tapControl(i?'ai':'media',()=><Button buttonStyle="plain" intent={i?AIIntent(undefined):MediaIntent(undefined)}>{label()}</Button>,label)
  }
  const section=(i:number) => <VStack spacing={tileGap} padding={8} frame={flex} background={panel()}>
    {header(i)}
    <HStack spacing={tileGap}>{tile(i)}{tile(i+1)}</HStack>
    <HStack spacing={tileGap}>{tile(i+2)}{tile(i+3)}</HStack>
    <HStack spacing={tileGap}>{tile(i+4)}{tile(i+5)}</HStack>
  </VStack>
  const portraitAI=tall?<VStack spacing={tileGap} padding={8} frame={flex} background={panel()}>
    {header(6,true)}
    <HStack spacing={tileGap}>{tile(6)}{tile(7)}{tile(8)}</HStack>
    <HStack spacing={tileGap}>{tile(9)}{tile(10)}{tile(11)}</HStack>
  </VStack>:null
  const label=(s:string,c=ink)=><Text font={10} foregroundStyle={c} lineLimit={1} minScaleFactor={0.65}>{s}</Text>
  const dns = (d:any)=>d?.ok?'✓':d?.empty?'无记录':d?.timeout?'超时':d?'异常':'—'
  const speed=p.downTest??speedReading(p.rows)
  const lightTap={family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0}
  const lightHint=typeof lightHint549==='function'?lightHint549(lightTap.family,lightTap.slot,speed):''
  const reading=p.result??measurement(p.rows)
  const delay=reading.value==='点刷新'?'待测速':reading.value
  const tested=reading.time
  const ms=/^\d+ ms$/.test(delay)?parseInt(delay,10):null
  const delayInk=reading.age>=3&&tested?muted:reading.age>=1&&tested?{light:'#54758A',dark:'#A0B7C9'}:ms==null?(/超时|失败/.test(delay)?red:muted):ms<=100?green:ms<=200?blue:ms<=400?amber:red
  const downStamp559=speed.time&&speed.deep&&speed.ok?speed.time+' · 深测值':speed.time
  const downloadLabel559=controlMode()===3?downStamp559||'暂无记录':lightHint||
    ((speed.time?speed.deep&&speed.ok?downStamp559:speed.time+' · 轻测':'轻测 ≤4 MiB')+' ›')
  const speedInk=speed.old||speed.age>=3?muted:speed.age>=1?{light:'#54758A',dark:'#A0B7C9'}:speed.ok?blue:speed.time?red:blue
  const measurementTile=(download:boolean,native=false)=>{
    const color=download?speedInk:delayInk
    const unit=download?(speed.ok?'Mbps':''):(ms!=null?'ms':'')
    const value=download?(speed.ok||speed.time?speed.value:controlMode()===3?'待测速':speed.reason==='线路不符'?'重新测速':'点击测速'):(ms==null?delay:String(ms))
    const old=download?speed.time&&(speed.old||speed.age>=0.5):tested&&reading.age>=0.5
    const note=download?downloadLabel559:controlMode()===3?tested||'暂无记录':(tested?tested+' · 重测':'点测延迟')+' ›'
    return <VStack spacing={2} frame={column} background={native?<RoundedRectangle cornerRadius={6} fill={theme500.card}/>:undefined}>
      <HStack spacing={2} frame={{height:18}}>
        <Image systemName={download?'arrow.down.circle.fill':'bolt.fill'} font={11} foregroundStyle={color}/>
        <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.62}>{value}</Text>
        {unit?<Text font={8} fontWeight="semibold" foregroundStyle={color} lineLimit={1}>{unit}</Text>:null}
      </HStack>
      <Text font={8.5} foregroundStyle={old?amber:blue} lineLimit={1} minScaleFactor={0.65} padding={{horizontal:4,vertical:1}} background={<Capsule fill={theme500.tile}/>}>{note}</Text>
    </VStack>
  }
  const delayTile=()=>measurementTile(false)
  const downloadTile=(native=false)=>measurementTile(true,native)
  const ipTile=()=><VStack spacing={3} frame={column} padding={{vertical:3}} background={<RoundedRectangle cornerRadius={8} fill={{light:'#E8E5FE',dark:'#39354F'}}/>}>
    <HStack spacing={3} frame={{height:10}}>
      {controlMode()===3?null:<Image systemName="arrow.clockwise" font={8} foregroundStyle={purple}/>}
      <Text font={8} fontWeight="medium" foregroundStyle={purple} lineLimit={1}>{controlMode()===3?'IP 采样':last?.cached?'复查 IP':ip?'IP 采样':'测 IP'}</Text>
    </HStack>
    <Text font={10} frame={{height:12}} fontWeight="semibold" monospacedDigit foregroundStyle={stale?amber:purple} lineLimit={1}>{!ip && last?.ipError?(controlMode()===3?'未获取':'重试'):stamp}</Text>
  </VStack>
  const dashboard=<VStack spacing={rowGap} padding={{horizontal:12,vertical:tall?9:11}} frame={{maxWidth:'infinity',maxHeight:'infinity',alignment:'center'}}>
    <PanelHeader instanceCode={p.instanceCode} tunnelStamp={p.tunnelStamp} tunnelHealth={p.tunnelHealth} frame532={p.frame532} slot={p.slot} manual={p.manual} mark={p.mark} dashboard startedAt={p.startedAt} uptime={p.uptime} mode={p.mode} setupURL={p.setupURL} health={p.health} stamp={p.stamp}/>
    {statistics558(p)}
    <HStack spacing={rowGap}>
      <HStack spacing={6} padding={8} frame={flex} background={panel()}>
        <VStack alignment="leading" spacing={4} frame={diagnostic}>
          <HStack spacing={3} frame={{height:15}}>
            <Text font={10.5} fontWeight="bold" foregroundStyle={blue} lineLimit={1} minScaleFactor={0.7}>{last?.source||'出口 IP'}</Text>
            {ipNote?<Text font={8.5} monospacedDigit foregroundStyle={stale?amber:muted} lineLimit={1} minScaleFactor={0.7}>{ipNote}</Text>:null}
          </HStack>
          <Text font={14} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.65}>{cityLabel(ip?.city ?? last?.ipError ?? (last?.ipWhen?'未获取':'待检测'))}</Text>
          {label(last?.a||last?.aaaa ? (last?.dnsOld?'旧 ':'')+(['缓存','未知'].includes(last?.a?.kind)?'DNS':last?.a?.kind??'DNS')+' · A '+dns(last?.a)+'  AAAA '+dns(last?.aaaa) : 'DNS 未检测',muted)}
        </VStack>
        {gauge(ip?.score,stale||!!last?.routeUnverified||/冲突|分歧|待核对/.test(verify+(ip?.kind||''))||ip?.risk!=='低风险',p.light||p.stable)}
      </HStack>
      <VStack padding={8} frame={flex} background={panel()}>
        <VStack alignment="leading" spacing={4} frame={diagnostic}>
        {groupLabel(p.rows)==='请选组'?controlMode()===3?<Text font={10}>未选测速组</Text>:<Link url={p.setupURL}>
          <VStack alignment="leading" spacing={5} frame={column}>
            <Text font={10.5} foregroundStyle={ink} fontWeight="bold">测速策略</Text>
            <Text font={12} foregroundStyle={blue} fontWeight="bold">{p.rows?'选择测速组 ›':'检查连接 ›'}</Text>
            <Text font={8.5} foregroundStyle={muted}>配置后可测延迟和下载</Text>
          </VStack>
        </Link>:<VStack spacing={4} frame={column}>
        {title('point.3.connected.trianglepath.dotted',currentGroup()||'测速策略',purple,groupLabel(p.rows))}
        <HStack spacing={4}>
          {tapControl('latency',()=>(<Button intent={RefreshIntent(undefined)} buttonStyle="plain" frame={column}>{delayTile()}</Button>),delayTile)}
          {divider(25)}
          {tapControl('download',()=>(<Button intent={DownloadIntent(lightTap)} buttonStyle="plain" frame={column}>{downloadTile(true)}</Button>),downloadTile)}
        </HStack>
        </VStack>}
        </VStack>
      </VStack>
    </HStack>
    {tall?p.chart:null}
    {tall?portraitAI:<HStack spacing={rowGap}>{section(0)}{section(6)}</HStack>}
    <HStack spacing={3} padding={{horizontal:6,vertical:7}} background={panel()}>
      {property(ip?.asn && (ip.isp?.length>11||ip.isp==='未知')?'ASN':'ISP / 机构',shortISP(ip),blue)}
      {divider(19)}
      {property(ip?.kind==='未知'&&ip?.networkKind?'ASN 类型':ip?.kindScope||'IP 属性',ip?.kind==='未知'?(ip.networkKind||'未分类'):ip?.kind??'—')}
      {divider(19)}
      {property('核对状态',verify,verify==='有分歧'?amber:stale?muted:verify.includes('源核对')?green:ink)}
      {divider(19)}
      {property('估算风险',ip?.risk??'—',stale?muted:ip?.risk==='高风险'?{light:'#BC3030',dark:'#FF8383'}:ip?.risk==='中风险'?amber:ip?.risk==='低风险'?green:muted)}
      {divider(19)}
      <VStack frame={column}>
        {tapControl('ip',()=>(<Button intent={IPRefreshIntent(undefined)} buttonStyle="plain">{ipTile()}</Button>),ipTile)}
      </VStack>
    </HStack>
  </VStack>
  return dashboard
}

let selected531:number|undefined
export function resetControls531(mode?:number){selected531=mode}
export function controlMode(){
 if(selected531!==undefined)return selected531
 return selected531=readControls531()
}
function readControls531(){
 const w=(Runtime as any).Widget
 if(w?.family!=='systemExtraLargePortrait')return openTap()?1:0
 return controls531()||0
}
export function tapControl(key:string,native:()=>any,content:()=>any){
 const mode=controlMode()
 if(mode===3)return content()
 if(!mode||mode===1&&(key==='base'||key==='board'))return native()
 const name=(Script as any).name||(Script as any).metadata?.name||'Loon Radar Share 504'
 const url=Script.createRunURLScheme(name,{view:'tap',task:key})
 return <Link url={url}>{content()}</Link>
}
