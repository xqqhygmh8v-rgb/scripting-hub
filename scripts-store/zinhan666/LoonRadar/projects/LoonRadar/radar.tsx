import {Base532Intent,Range532Intent,Board532Intent,BaseIntent,BoardIntent,RangeIntent,MediaIntent,AIIntent,DownloadIntent,IPRefreshIntent,RefreshIntent,DirectIntent} from './app_intents'
import {lightHint549,openTap,controls531} from './checks'

import * as Runtime from 'scripting'
import { PathShape,HStack,VStack,ZStack,Text,Spacer,Image,Button,Link,Capsule,RoundedRectangle,Path,Script } from 'scripting'
import { currentGroup, groupLabel, display500, relative491, measurement, speedReading } from './client'
import { success } from './probes'
import { sites,tunnelBadge,period523,maintenanceOn } from './checks'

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
  return <HStack spacing={4}>
    <Image systemName={symbol} foregroundStyle={color} font={10}/>
    <Text font={11} fontWeight="bold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.72}>{name}</Text>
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
      <Text font={9} foregroundStyle={muted} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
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
function gauge(score:number|null|undefined,old=false,light=false) {
  if(typeof score!=='number'||!Number.isFinite(score)||score<0||score>100)score=null
  const tint=old||score==null?muted:score<50?red:score<70?amber:score<90?{light:'#107383',dark:'#63CFDC'}:green
  const arc=(part:number,color:any)=><PathShape frame={{width:59,height:38}} fill="clear" stroke={{shapeStyle:color,strokeStyle:{lineWidth:4.5,lineCap:'round'}}} draw={(path:any)=>{
    for(let i=0;i<=24;i++){
      const t=Math.PI*part*i/24,pt={x:29.5-25*Math.cos(t),y:29.5-25*Math.sin(t)}
      if(i)path.addLine(pt);else path.move(pt)
    }
  }}/>
  return <ZStack frame={{width:59,height:38}}>
    {light?null:arc(1,{light:'#CED8E6',dark:'#566078'})}
    {!light&&score!=null&&score>0?arc(Math.min(1,score/100),tint):null}
    <VStack spacing={0} offset={{x:0,y:4}}>
      <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={tint}>{String(score??'—')}</Text>
      <Text font={7} foregroundStyle={muted}>纯净度估算</Text>
    </VStack>
  </ZStack>
}
function property(name:string,value:string,tint=ink) {
  return <VStack alignment="center" spacing={3} frame={column}>
    <Text font={8} foregroundStyle={muted} lineLimit={1}>{name}</Text>
    <Text font={10} fontWeight="semibold" foregroundStyle={tint} lineLimit={1} minScaleFactor={0.7}>{value}</Text>
  </VStack>
}
export function TunnelClock(p:{startedAt?:number,seconds?:number,stamp:number,health:number,compact?:boolean,caption?:boolean}){
  const Timer=(Runtime as any).DateLabel
  const start=Number(p.startedAt)
  const valid=start>=1000000000000&&start<=p.stamp&&p.stamp<=Date.now()&&Number.isFinite(start)
  const {tone,label}=tunnelBadge(p.seconds??(valid?Math.floor((p.stamp-start)/1000):undefined),p.stamp,p.health)
  const consistent=p.seconds==null||Math.abs((p.stamp-start)/1000-p.seconds)<60
  const live=Timer&&valid&&consistent&&tone!=='muted'
  const color=tone==='muted'||!live?muted:tone==='new'?blue:{light:'#087F68',dark:'#63DFC0'}
  const bg=tone==='muted'||!live?theme500.line:tone==='new'?{light:'#E3EFFF',dark:'#183753'}:{light:'#E1F5EF',dark:'#183D35'}
  return <HStack spacing={2} padding={{horizontal:p.compact?3:5,vertical:p.compact?1:2}} background={<Capsule fill={bg}/>}>
    <Image systemName={live?"clock.fill":"clock.badge.exclamationmark"} font={p.compact?8:9} foregroundStyle={color}/>
    {p.caption?<Text frame={{width:19}} font={8} foregroundStyle={color} lineLimit={1}>{live?'运行':'上次'}</Text>:null}
    {live?<Timer date={new Date(start)} style="timer" font={p.compact?8.5:9.5} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7} frame={{width:p.compact?43:50}}/>:<Text font={p.compact?8.5:9.5} fontWeight="semibold" monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.8}>{label}</Text>}
  </HStack>
}
export function Fresh491(p:any){
  const opt=display500()
  if(!opt.dot&&!opt.clock)return null
  const age=Date.now()-Number(p.stamp)
  const valid=Number.isFinite(p.stamp)&&p.stamp>0&&age>=0
  const extOn=typeof maintenanceOn==='function'&&maintenanceOn()
  const staleExt=extOn&&valid&&age>=period523()*120000
  const color=!valid||p.health>=2||staleExt?red:p.health===1||age>=1800000?amber:age<600000?muted:age<1200000?blue:{light:'#926307',dark:'#FFE087'}
  const date=new Date(p.stamp)
  const time=valid?[date.getHours(),date.getMinutes()].map(x=>String(x).padStart(2,'0')).join(':'):'无数据'
  const Relative=(Runtime as any).DateLabel
  const prefix=p.small||p.compact?'':staleExt?'旧 ':p.health===1?'缓存 ':''
  const moving=valid&&Relative&&relative491()
  return <HStack spacing={3}>
    {!p.small&&!p.compact&&opt.clock?<Text font={8} foregroundStyle={color}>更新</Text>:null}
    {opt.dot?<Image systemName={staleExt||p.health===1?"clock.badge.exclamationmark":"clock.arrow.circlepath"} font={8} foregroundStyle={color}/>:null}
    {!opt.clock?null:moving?<Relative date={new Date(p.stamp)} style="timer" monospacedDigit font={9} foregroundStyle={color} lineLimit={1} minScaleFactor={0.65} frame={{width:p.small?41:p.tight?32:p.compact?36:45}}/>:
      <Text font={9} monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.7}>{valid?prefix+time:time}</Text>}
    {opt.clock&&moving&&!p.small&&!p.tight?<Text font={8} foregroundStyle={color}>前</Text>:null}
  </HStack>
}
export function PanelHeader(p:any){
  const mode531=controlMode()
  const refresh=()=><HStack spacing={mini?1:3} padding={{horizontal:mini?2:4,vertical:mini?2:3}} background={<Capsule fill={{light:'#E5F1FF',dark:'#203C5B'}}/>}>
    {!mini?<Fresh491 manual={p.manual} compact={narrow} tight={tight} health={health} stamp={p.stamp}/>:null}
    {mode531===3?<Text font={9}>只读</Text>:<Image systemName={mode531===2?'arrow.up.right.circle.fill':'arrow.clockwise.circle.fill'} font={16} foregroundStyle={blue} frame={{width:18,height:18}}/>}
  </HStack>
  const mini=p.small,health=p.health||0
  const raw=Number((Runtime as any).Widget?.displaySize?.width),full=Number.isFinite(raw)&&raw>0?Math.min(1600,raw):340
  const span=full
  const narrow=span<460,tight=span<334,dense=span<350
  const version=p.mark==='A31'||display500().version
  const extOn=typeof maintenanceOn==='function'&&maintenanceOn()
  const staleHeader=health>=2||(extOn&&Number(p.stamp)>0&&Date.now()-Number(p.stamp)>=period523()*120000)
  const brand=<HStack spacing={mini||narrow?2:4} frame={{width:(mini?73:dense?54:narrow?61:93)+(version?(mini?34:dense?33:narrow?37:46):0)}}>
    {mini||!narrow?<Image systemName="waveform.path.ecg" font={mini?11:14} foregroundStyle={blue}/>:null}
    <Text font={mini?10:narrow?10.5:13} fontWeight="bold" foregroundStyle={ink} lineLimit={1} frame={{width:mini?59:dense?54:narrow?61:75}} minScaleFactor={p.mark?0.57:0.76}>{p.mark?'Loon Radar '+p.mark.slice(0,2):'Loon Radar'}</Text>
    {version?<Text frame={{width:mini?26:dense?25:narrow?29:32}} minScaleFactor={0.78} font={mini?6.5:narrow?7:8.5} fontWeight="bold" lineLimit={1} padding={{horizontal:mini||narrow?3:5,vertical:mini?1:2}} foregroundStyle={staleHeader?red:purple} background={<Capsule fill={staleHeader?{light:'#FDE8EA',dark:'#4A222B'}:{light:'#EAE8FC',dark:'#3E395A'}}/>}>{staleHeader?(extOn?'待触发':'待刷新'):'v5.2.53'}</Text>:null}
  </HStack>
  return <HStack spacing={mini?3:narrow?2:4} padding={{horizontal:mini?0:2}}>
    {brand}
    {mini?<Spacer minLength={0}/>:null}
    {tapControl('base',()=><Button intent={Base532Intent({family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0})} buttonStyle="plain">{refresh()}</Button>,refresh)}
    {!mini?<Spacer minLength={0}/>:null}
    {!mini?<TunnelClock caption={p.dashboard&&!narrow} startedAt={p.startedAt} compact={narrow} seconds={p.uptime} stamp={p.tunnelStamp??p.stamp} health={p.tunnelHealth??health}/>:null}
    {!mini&&mode531!==3?<Link url={p.setupURL}><Image systemName="gearshape.fill" font={12} foregroundStyle={blue} frame={{width:20,height:20}} background={<Capsule fill={{light:"#E4F1FF",dark:"#203C5B"}}/>}/></Link>:null}
    {!mini&&mode531!==3?<Link url="loon://"><Text font={10} lineLimit={1} minScaleFactor={0.7} foregroundStyle="#FFFFFF" padding={{horizontal:dense?3:narrow?4:7,vertical:3}} background={<Capsule fill="#1869C9"/>}>{p.mode}</Text></Link>:null}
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
    const iconSize=[18,19,18,18,20,18,19,18,20,20,18,18][i]??18
    const area=last?.regions?.[i]
    const history=last?.old?.[i]&&checks[i]
    const detail=history?'历史':area&&area!=='—'?area:''
    return <HStack spacing={4} padding={{vertical:tall&&height>=590?6:5,horizontal:4}} frame={{...flex,minWidth:0}}
      background={<RoundedRectangle cornerRadius={9} fill={theme500.tile}/>}>
      {p.light?<Text font={10} fontWeight="bold" frame={{width:18,height:18}} foregroundStyle={i<6?blue:purple}>{name.slice(0,2)}</Text>:tall||p.stable?<Image filePath={Path.join(iconDir,'assets',appID+'.jpg')} resizable frame={{width:iconSize,height:iconSize}}/>:<ZStack frame={{width:20,height:20}} clipped><RoundedRectangle cornerRadius={5} fill={{light:'#F2F5FA',dark:'#414755'}} frame={{width:20,height:20}}/><Image filePath={Path.join(iconDir,'assets',appID+'.jpg')}
        resizable frame={{width:iconSize,height:iconSize}} clipShape={{type:'rect',cornerRadius:4}}/></ZStack>}
      <VStack alignment="leading" spacing={2} frame={flex}>
        <Text font={tall&&height>=590?9.5:9} fontWeight="semibold" foregroundStyle={ink} lineLimit={1} minScaleFactor={0.75}>{name}</Text>
        <HStack spacing={2}>{detail?<Text font={8} foregroundStyle={muted} lineLimit={1} minScaleFactor={0.7}>{detail}</Text>:null}<Text font={8.5} foregroundStyle={history?muted:severity(state)===2?red:success(state)?green:state==='可达'?blue:['待测','待更新','待核对','待补测','限时延后','排队中','待重试','待复核','未知'].includes(state)?muted:amber} lineLimit={1} minScaleFactor={0.65}>{!history&&severity(state)===2?'! '+state:state}</Text></HStack>
      </VStack>
    </HStack>
  }
  const progress=(i:number)=>checks.slice(i,i+6).filter((v,j)=>v&&v!=='未测'&&!last?.old?.[i+j]).length
  const coverage=(i:number)=>sectionStatus(checks,last?.old||[],i,tall&&Number((Runtime as any).Widget?.displaySize?.width)>=320)
  const section=(i:number) => <VStack spacing={tileGap} padding={8} frame={flex} background={panel()}>
    {tapControl((i?'ai':'media'),()=>(<Button buttonStyle="plain" intent={i?AIIntent(undefined):MediaIntent(undefined)}>
      <VStack spacing={3}>
      {title(i?'sparkles':'play.rectangle.fill',i?'AI 服务':'流媒体',i?purple:blue,coverage(i))}
      {progress(0)<6||progress(6)<6?bar(progress(i)/6,i?purple:blue,96):null}
      </VStack>
    </Button>),()=>(<VStack spacing={3}>
      {title(i?'sparkles':'play.rectangle.fill',i?'AI 服务':'流媒体',i?purple:blue,coverage(i))}
      {progress(0)<6||progress(6)<6?bar(progress(i)/6,i?purple:blue,96):null}
      </VStack>))}
    <HStack spacing={tileGap}>{tile(i)}{tile(i+1)}</HStack>
    <HStack spacing={tileGap}>{tile(i+2)}{tile(i+3)}</HStack>
    <HStack spacing={tileGap}>{tile(i+4)}{tile(i+5)}</HStack>
  </VStack>
  const portraitAI=tall?<VStack spacing={tileGap} padding={8} frame={flex} background={panel()}>
    {tapControl('ai',()=>(<Button buttonStyle="plain" intent={AIIntent(undefined)}>
      <VStack spacing={3}>
      {title('sparkles','AI 服务',purple,coverage(6))}
      {progress(6)<6?bar(progress(6)/6,purple,160):null}
      </VStack>
    </Button>),()=>(<VStack spacing={3}>
      {title('sparkles','AI 服务',purple,coverage(6))}
      {progress(6)<6?bar(progress(6)/6,purple,160):null}
      </VStack>))}
    <HStack spacing={tileGap}>{tile(6)}{tile(7)}{tile(8)}</HStack>
    <HStack spacing={tileGap}>{tile(9)}{tile(10)}{tile(11)}</HStack>
  </VStack>:null
  const label=(s:string,c=ink)=><Text font={10} foregroundStyle={c} lineLimit={1} minScaleFactor={0.65}>{s}</Text>
  const dns = (d:any)=>d?.ok?'✓':d?.empty?'无记录':d?.timeout?'超时':d?'异常':'—'
  const pct = Math.round(Math.min(1,Math.max(0,p.memRatio ?? 0))*100)
  const speed=p.downTest??speedReading(p.rows)
  const lightTap={family:String((Runtime as any).Widget?.family||'systemLarge'),slot:p.slot||'默认',stamp:Number(p.stamp)||0,frame:Number(p.frame532)||0}
  const lightHint=typeof lightHint549==='function'?lightHint549(lightTap.family,lightTap.slot,speed):''
  const reading=p.result??measurement(p.rows)
  const delay=reading.value==='点刷新'?'待测速':reading.value
  const tested=reading.time
  const ms=/^\d+ ms$/.test(delay)?parseInt(delay,10):null
  const ageLabel=(_age:number,when:string,action:string)=>when?when+' · '+action:action
  const delayInk=reading.age>=3&&tested?muted:reading.age>=1&&tested?{light:'#54758A',dark:'#A0B7C9'}:ms==null?(/超时|失败/.test(delay)?red:muted):ms<=100?green:ms<=200?blue:ms<=400?amber:red
  const speedInk=speed.old||speed.age>=3?muted:speed.age>=1?{light:'#54758A',dark:'#A0B7C9'}:speed.ok?blue:speed.time?red:blue
  const dashboard=<VStack spacing={rowGap} padding={{horizontal:12,vertical:tall?9:11}} frame={{maxWidth:'infinity',maxHeight:'infinity',alignment:'center'}}>
    <PanelHeader tunnelStamp={p.tunnelStamp} tunnelHealth={p.tunnelHealth} frame532={p.frame532} slot={p.slot} manual={p.manual} mark={p.mark} dashboard startedAt={p.startedAt} uptime={p.uptime} mode={p.mode} setupURL={p.setupURL} health={p.health} stamp={p.stamp}/>
    <HStack spacing={3} padding={{horizontal:6,vertical:7}} background={panel()}>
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
    <HStack spacing={rowGap}>
      <HStack spacing={6} padding={8} frame={flex} background={panel()}>
        <VStack alignment="leading" spacing={4} frame={diagnostic}>
          <HStack spacing={3}>
            <Text font={10} fontWeight="semibold" foregroundStyle={blue} lineLimit={1} minScaleFactor={0.7}>{last?.source||'出口 IP'}</Text>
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
            <Text font={10} foregroundStyle={ink} fontWeight="semibold">测速策略</Text>
            <Text font={12} foregroundStyle={blue} fontWeight="bold">{p.rows?'选择测速组 ›':'检查连接 ›'}</Text>
            <Text font={8.5} foregroundStyle={muted}>配置后可测延迟和下载</Text>
          </VStack>
        </Link>:<VStack spacing={4} frame={column}>
        {title('point.3.connected.trianglepath.dotted',currentGroup()||'测速策略',purple,groupLabel(p.rows))}
        <HStack spacing={4}>
          {tapControl('latency',()=>(<Button intent={RefreshIntent(undefined)} buttonStyle="plain" frame={column}>
            <VStack spacing={2} frame={column}>
              <HStack spacing={2} frame={{height:18}}>
                <Image systemName="bolt.fill" font={11} foregroundStyle={delayInk}/>
                <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={delayInk} lineLimit={1} minScaleFactor={0.62}>{ms==null?delay:String(ms)}</Text>
                {ms!=null?<Text font={8} fontWeight="semibold" foregroundStyle={delayInk} lineLimit={1}>ms</Text>:null}
              </HStack>
              <Text font={8.5} foregroundStyle={tested&&reading.age>=0.5?amber:blue} lineLimit={1} minScaleFactor={0.65} padding={{horizontal:4,vertical:1}} background={<Capsule fill={theme500.tile}/>}>{controlMode()===3?tested||'暂无记录':(tested?ageLabel(reading.age,tested,'重测'):'点测延迟')+' ›'}</Text>
            </VStack>
          </Button>),()=>(<VStack spacing={2} frame={column}>
              <HStack spacing={2} frame={{height:18}}>
                <Image systemName="bolt.fill" font={11} foregroundStyle={delayInk}/>
                <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={delayInk} lineLimit={1} minScaleFactor={0.62}>{ms==null?delay:String(ms)}</Text>
                {ms!=null?<Text font={8} fontWeight="semibold" foregroundStyle={delayInk} lineLimit={1}>ms</Text>:null}
              </HStack>
              <Text font={8.5} foregroundStyle={tested&&reading.age>=0.5?amber:blue} lineLimit={1} minScaleFactor={0.65} padding={{horizontal:4,vertical:1}} background={<Capsule fill={theme500.tile}/>}>{controlMode()===3?tested||'暂无记录':(tested?ageLabel(reading.age,tested,'重测'):'点测延迟')+' ›'}</Text>
            </VStack>))}
          {divider(25)}
          {tapControl('download',()=>(<Button intent={DownloadIntent(lightTap)} buttonStyle="plain" frame={column}>
            <VStack spacing={2} frame={column} background={<RoundedRectangle cornerRadius={6} fill={theme500.card}/>}>
              <HStack spacing={2} frame={{height:18}}>
                <Image systemName="arrow.down.circle.fill" font={11} foregroundStyle={speedInk}/>
                <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={speedInk} lineLimit={1} minScaleFactor={0.62}>{speed.ok||speed.time?speed.value:controlMode()===3?'待测速':speed.reason==='线路不符'?'重新测速':'点击测速'}</Text>
                {speed.ok?<Text font={8} fontWeight="semibold" foregroundStyle={speedInk} lineLimit={1}>Mbps</Text>:null}
              </HStack>
              <Text font={8.5} foregroundStyle={speed.time&&(speed.old||speed.age>=0.5)?amber:blue} lineLimit={1} minScaleFactor={0.65} padding={{horizontal:4,vertical:1}} background={<Capsule fill={theme500.tile}/>}>{controlMode()===3?speed.time||'暂无记录':lightHint||((speed.time?ageLabel(speed.old?Math.max(3,speed.age):speed.age,speed.time,'轻测'):'轻测 ≤4 MiB')+' ›')}</Text>
            </VStack>
          </Button>),()=>(<VStack spacing={2} frame={column}>
              <HStack spacing={2} frame={{height:18}}>
                <Image systemName="arrow.down.circle.fill" font={11} foregroundStyle={speedInk}/>
                <Text font={14} fontWeight="bold" monospacedDigit foregroundStyle={speedInk} lineLimit={1} minScaleFactor={0.62}>{speed.ok||speed.time?speed.value:controlMode()===3?'待测速':speed.reason==='线路不符'?'重新测速':'点击测速'}</Text>
                {speed.ok?<Text font={8} fontWeight="semibold" foregroundStyle={speedInk} lineLimit={1}>Mbps</Text>:null}
              </HStack>
              <Text font={8.5} foregroundStyle={speed.time&&(speed.old||speed.age>=0.5)?amber:blue} lineLimit={1} minScaleFactor={0.65} padding={{horizontal:4,vertical:1}} background={<Capsule fill={theme500.tile}/>}>{controlMode()===3?speed.time||'暂无记录':lightHint||((speed.time?ageLabel(speed.old?Math.max(3,speed.age):speed.age,speed.time,'轻测'):'轻测 ≤4 MiB')+' ›')}</Text>
            </VStack>))}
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
        {tapControl('ip',()=>(<Button intent={IPRefreshIntent(undefined)} buttonStyle="plain">
          <VStack spacing={2} frame={column} padding={{vertical:3}} background={<RoundedRectangle cornerRadius={8} fill={{light:'#E8E5FE',dark:'#39354F'}}/>}>
            <HStack spacing={3}>
              {controlMode()===3?null:<Image systemName="arrow.clockwise" font={8} foregroundStyle={purple}/>}
              <Text font={8} foregroundStyle={purple} lineLimit={1}>{controlMode()===3?'IP 采样':last?.cached?'复查 IP':ip?'IP 采样':'测 IP'}</Text>
            </HStack>
            <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={stale?amber:purple} lineLimit={1}>{!ip && last?.ipError?(controlMode()===3?'未获取':'重试'):stamp}</Text>
          </VStack>
        </Button>),()=>(<VStack spacing={2} frame={column} padding={{vertical:3}} background={<RoundedRectangle cornerRadius={8} fill={{light:'#E8E5FE',dark:'#39354F'}}/>}>
            <HStack spacing={3}>
              {controlMode()===3?null:<Image systemName="arrow.clockwise" font={8} foregroundStyle={purple}/>}
              <Text font={8} foregroundStyle={purple} lineLimit={1}>{controlMode()===3?'IP 采样':last?.cached?'复查 IP':ip?'IP 采样':'测 IP'}</Text>
            </HStack>
            <Text font={10} fontWeight="semibold" monospacedDigit foregroundStyle={stale?amber:purple} lineLimit={1}>{!ip && last?.ipError?(controlMode()===3?'未获取':'重试'):stamp}</Text>
          </VStack>))}
      </VStack>
    </HStack>
  </VStack>
  return dashboard
}

let selected531:number|undefined
export function resetControls531(){selected531=undefined}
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
