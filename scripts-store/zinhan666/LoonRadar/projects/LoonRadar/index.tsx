import {submitModes810,selectSubmit810,renderModes814,selectRender814,presentation813,iconModes813,selectIcons813,motionModes813,selectMotion813,clockMode813,clockModes813,selectClock813,atlasMode813,atlasModes813,selectAtlas813,radarBuild,radarLabel,view550,saveView550,versioned,memo} from './storage'
import { prepareDelivery546 } from './delivery'
import { portraitBrief814, health551, noteUpgrade792, audit525, autoCoverage, automaticCount, batchesV53, beforeOpen546, binding470, compareIntervals, confirmV53, cooperation526, delivery532, deliveryStatus546, diagnostics, instanceReportV53, intervalSummary, maintenanceState523, optionsV53, recover518, reshow531, seenOptionsV53, sourceCounts523, tapInfo } from './diagnostics'
import { deep, diagnose, environment520, sampleDetails, serviceDetails, speedIP, summary520, type DeepMode } from './inspection'
import { reloadV53 } from './journal'
import { restorePair812, chooseData620, dataMode620, askCard610, noteForeground562, noteTap, probeText, request527 } from './lifecycle'
import { choosePeriod523, maintain518, maintenanceResult, toggleLatencyAuto, toggleMaintenance } from './maintenance'
import { refreshIP, refreshZone } from './platforms'
import { fastNext, force470, manualBase, refreshBoard } from './snapshots'
import { label525 } from './statistics'
import { begin527, choose525, choose531, code530, controls531, enabled527, end527, full525, helpers526, latencyAuto, lightDelivery546, maintenanceOn, modes527, openTap, period523, portraitMode527, select540, setOpenTap, setPortrait527, toggle530, toggleHelpers526, toggleLight546, trial540, trials540, watch527 } from './storage'
import { boardStamp, chooseScope, classic561, distribution529, flowBytes, flowScope, includeDirectV53, previousBase, ranges, savedBoard, setClassic561, setDirectV53, setDistribution529, trafficPercent } from './traffic'
import * as Runtime520 from 'scripting'
import { measureSelected,display500, toggle500, relative491, setRelative491, measureDownload, budget, setBudget, history, type SpeedReport } from './client'
import { HStack, Spacer, Navigation, NavigationStack, ScrollView, Script, Widget, VStack, Text, SecureField, Button, useState, RoundedRectangle } from 'scripting'
import { hasKey, read, saveToken, policies, currentGroup, chooseGroup } from './client'



let activeSpeed=false,activeDeep=false
function Setup() {
  const [portraitMode,setPortraitMode]=useState(portraitMode527())
  const [showCode,setCode]=useState(code530())
  const [portraitLinks,changeLinks]=useState(controls531())
  const [portraitNote,showPortrait]=useState('')
  const [viaApp,setViaApp]=useState(openTap())
  const [tapResult,setTapResult]=useState('')
  const q=Script.queryParameters
  const [key,setKey]=useState(q?.view==='tap'?String(q.task||''):'')
  const actions:[string,string,()=>Promise<any>][]=[
    ['base','刷新基础数据',manualBase],['latency','测节点延迟',measureSelected],
    ['download','下载轻测（最多 4 MiB）',()=>measureDownload(4)],
    ['ip','复查 IP',()=>refreshIP(()=>{})],
    ['media','检测流媒体',()=>refreshZone('media')],['ai','检测 AI 服务',()=>refreshZone('ai')],
    ['board','刷新节点排行',()=>runBoard(false)],['range','切换统计范围并刷新',()=>runBoard(true)]
  ]
  const picked=actions.find(a=>a[0]===key)
  async function runBoard(next:boolean){
    const scope=(flowScope()+(next?1:0))%3
    if(next&&!chooseScope(scope))return '切换范围失败'
    setRange(scope)
    const old=savedBoard(scope)?.at
    await refreshBoard(scope)
    const t=savedBoard(scope)?.at
    return ranges[scope]+(t&&t!==old?' · 已更新排行':' · 未取得新排行')
  }
  async function runPicked(){
    if(!picked||busy)return
    const [id,label,work]=picked
    const tag='app'+Date.now()+'-'+Math.random()
    noteTap(tag,label,'收到点击')
    await job(label,async()=>{
      noteTap(tag,label,'执行中')
      const result=await work()
      noteTap(tag,label,'执行结束')
      if(id!=='base')fastNext(id==='board'||id==='range'?'节点流量':id==='latency'?'节点延迟':id==='download'?'下载轻测':label)
      return result||'未取得新结果'
    },msg=>{setTapResult(msg);noteTap(tag,label,msg.includes('重载失败')?'重载失败':msg.includes('已请求桌面刷新')?'已请求桌面刷新':'前台执行',msg)})
  }
  const [reloadError,setReloadError]=useState('')
  async function requestFrame(source:string){
    setReloadError('')
    try{fastNext(source);await Widget.reloadAll()}
    catch{setReloadError('未能请求桌面刷新，请在设置的桌面绑定区重试。')}
  }
  const [range,setRange]=useState(flowScope())
  const [bench,setBench]=useState(latencyAuto())
  const [enabled518,set518]=useState(maintenanceOn())
  const [period,setPeriod]=useState(period523())
  const [cronNote,setCronNote]=useState('')
  const [runNote,setRunNote]=useState('')
  const [lightDelivery,setLightDelivery]=useState(lightDelivery546())
  async function runNow523(){
    if(busy||!maintenanceOn())return
    if(!hasKey()){setRunNote('请先保存本机 Key');return}
    setBusy(true);start('立即执行一次维护');setRunNote('正在维护…')
    try{
      if(await maintain518(true)){
        const id=prepareDelivery546('手动维护')
        if(!id){setRunNote('未登记有效快照，未请求重载');return}
        try{reloadV53(id)}catch{}
        try{await Widget.reloadAll();maintenanceResult(true,'手动维护',id);setRunNote('已请求重载，请核对上方采集结果')}
        catch{maintenanceResult(false,'手动维护',id);setRunNote('重载失败，请在桌面绑定中重试')}
      }else setRunNote('未请求重载。请核对上次结果或 15 秒并发保护窗口。')
    }catch{setRunNote('维护未完成，请检查连接')}
    finally{setBinding(binding470());setBusy(false);start('')}
  }
  const [cadence,showCadence]=useState('')
  const [display550,update550]=useState(view550())
  function configure550(patch:Partial<ReturnType<typeof view550>>){
    const next={...view550(),...patch}
    if(!saveView550(next)){setReloadError('IP 样式未保存');return}
    update550(next)
    requestFrame('IP 样式')
  }
  const [doubleRow,setDoubleRow]=useState(!!classic561())
  const [includeDirect,changeDirect]=useState(includeDirectV53())
  const [showBar,setBar]=useState(distribution529())
  const [ui500,apply500]=useState(display500())
  const [relative,showRelative]=useState(relative491())
  const [binding,setBinding]=useState(binding470())
  const dismiss = Navigation.useDismiss()

  const [items,setItems]=useState<string[]>([])
  const [report,setReport]=useState<string[]>([])
  const [bgp,setBGP]=useState('')
  const [consent,confirm]=useState(false)
  const [section,setSection]=useState('')
  const choices:[DeepMode,string][]=[
    ['health','查看当前线路的接口健康状态'],['ip','IP 多源核对与风险因素'],['regions','出口地区一致性'],['routes','实测代理出口地区（双源）'],
    ['media','流媒体与追加样本'],['ai','AI 服务与 ChatGPT 地区'],['https','HTTPS 稳定性']
  ]
  async function runDeep(mode:DeepMode,title:string){
    if(activeDeep||busy||(mode==='target'||mode==='backup')&&!consent)return
    if(!hasKey())return checkFeedback('请先验证并保存本机 MCP Key。')
    activeDeep=true
    confirm(false)
    setSection(title)
    setBusy(true)
    checkFeedback('');setReport(['正在核对 Loon 分流…'])
    setItems([])
    try{
      const once=mode==='ip'?bgp.trim():''
      setBGP('')
      const result=await deep(mode,t=>setReport([t]),once)
      setReport(result)
      checkFeedback(title+' · 本次诊断结束，结果见下方。')
      if(mode!=='regions'&&mode!=='https'&&mode!=='health')requestFrame('深度诊断')
    }catch{setReport(['诊断未完成，请检查网络及 MCP 读取权限。'])}
    finally{activeDeep=false;setBusy(false)}
  }
  async function inspect(){
    if(busy)return
    setBusy(true);checkFeedback("")
    try{setItems(await serviceDetails());checkFeedback('已按当前分流读取缓存。详情见下方。')}
    catch{setItems([]);checkFeedback('无法核对策略，请检查 MCP 连接。')}
    finally{setBusy(false)}
  }
  const [input, change] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, show] = useState(hasKey() ? '已保存 Key。仅在更换时需要重新输入。' : '请从 Loon 的 MCP 设置中复制访问令牌。')
  const [groups,list]=useState<string[]>([])
  const [chosen,select]=useState(currentGroup())
  async function loadGroups(){
    if(busy)return
    if(!hasKey())return groupFeedback('请先验证并保存自己的 MCP Key。')
    setBusy(true)
    try {
      const names=(await policies()).map(r=>r.name).filter(n=>typeof n==='string'&&n.length>0)
      list(names)
      groupFeedback(names.length?'点击下方组名设为测速目标，不会切换 Loon 策略。':'没有可选的策略组。')
    }catch{groupFeedback('请检查本机 MCP 的策略组读取权限。')}
    finally{setBusy(false)}
  }
  function pickGroup(name:string){
    if(busy||activeSpeed)return
    try{setRecord(null);notify("");chooseGroup(name);select(name);list([]);requestFrame('更换测速组');groupFeedback('测速组已保存。可在下方手动测速。')}
    catch{groupFeedback('无法保存测速组，请检查钥匙串。')}
  }
  const [limit,selectLimit]=useState(budget())
  const [record,setRecord]=useState<SpeedReport|null>(null)
  const [extra,setExtra]=useState('')
  const [speedNote,notify]=useState('')
  const [progress,tick]=useState(-1)
  async function speedAction(n:number){
    if(busy||activeSpeed)return
    if(!hasKey()){notify('请先验证并保存本机 MCP Key。');return}
    activeSpeed=true
    setBusy(true);confirm(false);setExtra('');setRecord(null)
    let pending=true
    const start=Date.now()
    const pulse=()=>{
      if(!pending)return
      const sec=Math.floor((Date.now()-start)/1000)
      tick(sec)
      if(sec<23)(globalThis as any).setTimeout?.(pulse,1000)
    }
    try{
      notify(n===0?'正在核对当前策略…':n===4?'正在轻测…':'正在测速，请保持此页面打开')
      if(n>4)pulse()
      if(n){
        const note=await measureDownload(n)
        notify(note+(note.includes('均速')?' · 已写入卡片缓存':''))
        requestFrame(n===4?'下载轻测':'下载深测')
      }
      pending=false;tick(-1)
      const r=await history()
      setRecord(r)
      if(!n)notify(r?'最近有效深测':'当前节点暂无 24 小时内的深测记录')
      if(r)setExtra(await speedIP(r.node).catch(()=>''))
    }catch{notify('未能核对测速记录，请检查本机 MCP。')}
    finally{pending=false;tick(-1);activeSpeed=false;setBusy(false)}
  }
  const wide={maxWidth:'infinity' as const,alignment:'center' as const}
  const tint={light:'#1664C0',dark:'#77BCFF'} as const
  const [reloadMsg,notice]=useState('')
  const pill=(label:string,selected=false)=><Text font={14} fontWeight="semibold" lineLimit={1} minScaleFactor={0.72} frame={wide} foregroundStyle={selected?'#FFFFFF':tint} padding={{vertical:13}} background={<RoundedRectangle cornerRadius={11} fill={selected?'#1664C0':{light:'#E2EEFF',dark:'#263B59'}}/>}>{label}</Text>
  const surface={light:'#EFF5FE',dark:'#232E41'} as const
  function table(r:SpeedReport,first:number){
    return <HStack spacing={4}>{r.samples.slice(first,first+5).map((v,i)=>
      <VStack key={String(first+i)} spacing={2} frame={wide}>
        <Text font={11} foregroundStyle="#85858C">{first+i+1+'s'}</Text>
        <Text font={14} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.6}>{v==null?'—':v.toFixed(1)}</Text>
      </VStack>)}</HStack>
  }
  function speedPanel(r:SpeedReport){
    return <VStack spacing={10} padding={14} frame={wide} background={<RoundedRectangle cornerRadius={16} fill={surface}/>}>
      <HStack><Text font={13} fontWeight="semibold">最近深测</Text><Spacer/><Text font={12} foregroundStyle={tint}>{r.capped?'达到上限':'计时结束'}</Text></HStack>
      <Text font={30} fontWeight="bold" foregroundStyle={tint} monospacedDigit>{r.mbps.toFixed(1)+' Mbps'}</Text>
      <Text font={12}>{r.area+' · '+r.time}</Text>
      {extra?<Text font={12}>{extra}</Text>:null}
      <HStack spacing={4} alignment="bottom">{r.samples.map((v,i)=>
        <VStack key={String(i)} frame={wide}>
          <RoundedRectangle cornerRadius={4} frame={{width:15,height:v==null?2:Math.max(3,52*v/r.peak)}} fill={v==null?'#8998AC':v===r.peak?'#20B58C':tint}/>
        </VStack>)}</HStack>
      <Text font={11} foregroundStyle={tint}>逐秒估算 · Mbps</Text>
      {table(r,0)}{table(r,5)}
      <Text font={13} fontWeight="semibold">{r.count+' / '+r.limit+' MiB · '+(r.elapsed/1000).toFixed(3)+' 秒'}</Text>
      <Text font={12}>{'估算峰值 '+r.peak.toFixed(1)+' Mbps'+(/ms$/.test(r.delay)?' · 上次延迟 '+r.delay:'')}</Text>
      <Text font={11}>按分块耗时分摊，末秒按实际时长折算。总量仅计有效正文，全程均速含连接及收尾时间。</Text>
    </VStack>
  }
  async function save() {
    if (busy) return
    const token = input.trim().replace(/^Bearer\s+/i,'').trim()
    if (!token) return show('请先粘贴 MCP Key。')
    setBusy(true)
    try {
      const connection = await read('loon_status', {}, token)
      if (!connection?.flowMode) throw Error()
      saveToken(token);edit(false);go(0)
      status('Key 已保存，正在检查本机接口…')
      status('Key 已保存 · '+await manualBase().catch(()=> '请在诊断页重新检查'))
      change('')
      requestFrame('保存授权')
      show('已连接 Loon，Key 已保存到钥匙串。请在测速页选择测速组。')
    } catch (e) {
      show(e instanceof Error && e.message === '检查授权' ? '授权失败，请重新复制 MCP Key。' :
        e instanceof Error && e.message === '钥匙串不可用' ? '无法保存，请检查钥匙串。' :
        '连接失败，请检查 Loon 本机 MCP 是否已开启，端口是否为 9270。')
    } finally { setBusy(false);start("") }
  }
  async function check(ipOnly=false) {
    if (busy) return
    if (!hasKey()) return status('请先验证并保存 Key。')
    setBusy(true)
    start(ipOnly?"复查 IP":"完整联网检测");status("正在检测…")
    setItems([])
    setReport([])
    confirm(false)
    try {
      const summary=await (ipOnly?refreshIP:diagnose)(status)
      requestFrame(ipOnly?'IP 检测':'完整检测')
      if(!ipOnly)setItems(await serviceDetails().catch(()=>[]))
      status(summary)
    }
    catch { status('检测未完成，请检查本机 MCP、策略读取权限和钥匙串。') }
    finally { setBusy(false);start("") }
  }
  const [tab,go]=useState(0)
  const [opened,open]=useState('')
  const [editing,edit]=useState(false)
  const [assist,setAssist]=useState(helpers526())
  const [audit,setAudit]=useState('')
  const [choiceNote,setChoiceNote]=useState('')
  async function checkRequests(){
    if(busy)return
    setBusy(true);start('核对请求来源');setAudit('正在核对…')
    try{setAudit(await audit525())}finally{setBusy(false);start('')}
  }
  async function switchRequests(full:boolean){
    if(busy||full525()===full)return
    setAudit('');flowStatus('');setCopyNote('')
    if(!choose525(full)){setChoiceNote('保存失败，请重试');return}
    await job('切换请求来源',async()=>{
      await refreshBoard()
      return previousBase()?'已采集 · '+label525(previousBase()?.stats):'选项已保存，请检查环境后刷新'
    },setChoiceNote)
  }
  const [flowNote,flowStatus]=useState('')
  const [netNote,status]=useState('')
  const [groupNote,groupFeedback]=useState('')
  const [checkNote,checkFeedback]=useState('')
  const [task,start]=useState('')
  const ready=hasKey()
  const muted={light:'#52657D',dark:'#B1C3DA'} as const
  const base=previousBase()
  const age=base?Math.floor((Date.now()-base.when)/60000):-1
  const time=(at:number)=>new Date(at).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})
  const hint=(s:string)=><Text font={13} foregroundStyle={muted}>{s}</Text>
  const action=(name:string,fn:()=>any,main=false)=><Button buttonStyle="plain" action={()=>{if(!busy)return fn()}}>{pill(busy&&task===name?'处理中…':name,main)}</Button>
  const card=(title:string,body:any,tag='')=><VStack alignment="leading" spacing={11} padding={14} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={18} fill={surface}/>}>
    <HStack><Text font={17} fontWeight="bold">{title}</Text><Spacer/>{tag?<Text font={12} foregroundStyle={tint} fontWeight="semibold">{tag}</Text>:null}</HStack>
    {body}
  </VStack>
  const line=(name:string,value:string,fn:()=>any)=><Button buttonStyle="plain" action={()=>{if(!busy)return fn()}}>
    <HStack spacing={8} padding={10} frame={{maxWidth:'infinity'}} background={<RoundedRectangle cornerRadius={11} fill={{light:'#FFFFFF',dark:'#162132'}}/>}>
      <Text font={15} fontWeight="semibold" foregroundStyle={tint}>{name}</Text><Spacer/><Text font={13} foregroundStyle={muted}>{value}</Text>
    </HStack></Button>
  const fold=(label:string,body:()=>any,summary='')=><VStack alignment="leading" spacing={8}>
    {line(label,opened===label?'收起 ⌃':summary+' ﹀',()=>{confirm(false);setBGP("");open(opened===label?'':label)})}
    {opened===label?body():null}
  </VStack>
  const flip=(label:string,on:boolean,fn:()=>any)=>line(label,on?'✓ 已开 · 关闭':'已关 · 开启',fn)
  async function job(title:string,run:()=>Promise<string>,send:(message:string)=>void=status){
    if(busy)return
    if(!hasKey()){send('请先验证并保存 Key');return}
    const owner527=begin527()
    setBusy(true);start(title);send('正在'+title+'…');confirm(false)
    try{
      const note=await run()
      try{await Widget.reloadAll();setReloadError("");send(note+' · 已请求桌面刷新')}
      catch{send(note+' · 桌面重载失败，可单独重试')}
    }catch{send('操作未完成，请检查 Loon 连接后重试')}
    finally{end527(owner527);setBusy(false);start('');setBinding(binding470())}
  }
  function ranking(i:number){
    return job('刷新排行',async()=>{
      if(i!==flowScope()&&!chooseScope(i))throw Error()
      setRange(i)
      const old=savedBoard(i)?.at
      await refreshBoard(i)
      const b=savedBoard(i)
      return b&&b.id===previousBase()?.stats?.neId&&b.at!==old?'已更新'+ranges[i]+'排行':'未取得新排行，请核对采集时间'
    },flowStatus)
  }
  function setup(){
    return card('连接 Loon',<VStack alignment="leading" spacing={10}>
      {ready?line('本机 MCP Key',editing?'取消更换 ⌃':'已保存 · 更换 ›',()=>{edit(!editing);change('')}):hint('第一步　打开 Loon 的本机 MCP，复制 Key 后粘贴到下方。')}
      {!ready||editing?<VStack spacing={9}>
        <SecureField title="MCP Key" prompt="粘贴 Loon MCP Key" value={input} onChanged={change} padding={13} background={<RoundedRectangle cornerRadius={11} fill={{light:'#FFFFFF',dark:'#142133'}}/>}/>
        {action('验证并保存 Key',async()=>{start('验证并保存 Key');await save();start('')},true)}
        {hint('Key 仅发往本机 127.0.0.1:9270。保存后不回显。')}
      </VStack>:null}
      {hint(message)}
    </VStack>,ready?'已配置':'首次使用')
  }
  function groupPanel(){
    return card('测速策略组',<VStack alignment="leading" spacing={9}>
      <Text font={16} fontWeight="semibold">{chosen||'请选择测速组'}</Text>
      {hint('仅用于测速和地区显示，不切换 Loon 策略。')}
      {action(groups.length?'收起列表 ↑':'读取并选择测速组 ›',()=>groups.length?list([]):loadGroups())}
      {groups.map((name,i)=><VStack key={String(i)}>{line(name,chosen===name?'✓ 已选':'选择 ›',()=>pickGroup(name))}</VStack>)}
      {groupNote?hint(groupNote):null}
    </VStack>)
  }
  const warning=binding.includes('旧版提交')
  function bindingView(){
    return <VStack alignment="leading" spacing={8}>
      {hint('长按桌面小组件 → 编辑小组件 → 选择「Loon Radar Share 504」，参数留空。每种尺寸均可填 p1 至 p4 区分实例。留空跟随显示设置。')}
      {binding.split('\n').map((t,i)=><VStack key={String(i)} padding={8} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={10} fill={{light:'#FFFFFF',dark:'#182334'}}/>}><Text font={13} foregroundStyle={/旧版|逾期|未确认/.test(t)?{light:'#945100',dark:'#FFC879'}:muted}>{t}</Text></VStack>)}
      {hint('提交返回仅代表调用完成。竖屏滞留时请打开「诊断 → 竖屏恢复」。若只有某个尺寸长期停在旧版，核对完整名称后可尝试重新添加该组件。')}
      {action('重读提交记录',()=>{setBinding(binding470());notice('已重读本地记录 · '+time(Date.now()))})}
      {action('请求刷新所有尺寸',()=>job('请求刷新所有尺寸',async()=>{fastNext('核对桌面');return '请稍后重读记录'},notice))}
      {action('强制重读基础数据',()=>job('强制重读基础数据',force470,notice))}
      {reloadMsg?hint(reloadMsg):null}
    </VStack>
  }
  function overview(){
    return <VStack alignment="leading" spacing={14}>
      {!chosen?line('选择测速策略组','前往测速 ›',()=>go(1)):null}
      {card('基础快照',<VStack alignment="leading" spacing={10}>
        <Text font={26} fontWeight="bold" monospacedDigit>{base?time(base.when):'暂无近期数据'}</Text>
        {hint('最近完整快照 · '+label525(base?.stats)+(base?.when&&Date.now()-base.when>=1200000?'。快照已满 20 分钟，建议刷新并查看调度记录。':'。分项时间见诊断页。'))}
        {line('Loon 环境检查',environment520()?.tip?'查看提示 ›':'查看详情 ›',()=>go(2))}
        {action('刷新基础数据',()=>job('刷新基础数据',manualBase),true)}
        <HStack spacing={8}>{action('复查 IP',()=>check(true))}{action('完整联网检测',()=>check(false))}</HStack>
        {hint('联网检测会访问 IP 服务及平台公开页面，服务方可见出口 IP，建议使用 Wi-Fi。')}
        {netNote?<Text font={14} foregroundStyle={tint}>{netNote}</Text>:null}
        {items.length?line('查看平台检测依据','详情 ›',()=>{go(2);open('平台检测依据')}):null}
        {warning?hint('有尺寸保留旧版记录。请核对实际使用的组件，提交返回后仍需查看桌面。'):null}
        {fold('桌面绑定与刷新',bindingView,warning?'有旧版':'各尺寸')}
      </VStack>,age<0?'待刷新':age===0?'刚刚采集':age+' 分钟前'+(age>=20?' · 建议刷新':''))}
      {card('节点流量',<VStack alignment="leading" spacing={10}>
        <HStack spacing={5}>{ranges.map((label,i)=><Button key={String(i)} buttonStyle="plain" action={()=>{if(!busy)return ranking(i)}}>{pill((range===i?'✓ ':'')+label,range===i)}</Button>)}</HStack>
        {flip('节点流量计入直连',includeDirect,async()=>{
          if(!setDirectV53(!includeDirect)){flowStatus('直连选项未保存');return}
          changeDirect(!includeDirect);await requestFrame('节点流量显示')
        })}
        {flowView(range,false)}
        {flowNote?hint(flowNote):null}
        {action('刷新排行',()=>ranking(range))}
        {line(opened==='查看节点明细'?'收起节点明细':'查看节点明细',opened==='查看节点明细'?'⌃':'原名与占比 ﹀',()=>open(opened==='查看节点明细'?'':'查看节点明细'))}
        {opened==='查看节点明细'?flowView(range,true,true):null}
        {fold('统计范围怎么算？',()=>hint('默认从节点排行和合计中扣除 DIRECT，顶部累计不变。无法准确扣除时只显示已核对节点小计。选择范围会刷新排行。占比按显示合计计算，节点总量为下载与上传之和。默认分色条按列表顺序显示各节点在本范围的流量占比，圆点与色块一一对应。其余节点为折叠合计，未归属为统计差额。总量待核时，若已核对节点小计与列表上下行分别一致，分色条按小计绘制。无法对平时仅保留数字。双行模式以最大行缩放，蓝色下载、紫色上传。排行与基础快照相差超过一分钟可标为独立采样。仅统计当前隧道保留的请求，按请求开始时间筛选。顶部累计始终为当前隧道。优先核对请求数最多的 12 项，无节点的流量（如部分 DoH）归入统计差额。重启和记录淘汰会影响总量。分享截图前请检查节点名。'))}
      </VStack>,ranges[range])}
    </VStack>
  }
  const [copyNote,setCopyNote]=useState('')
  const [intervalCopy,setIntervalCopy]=useState('')
  async function copy520(text:string,notify:(message:string)=>void=setCopyNote){
    try{
      const p=(Runtime520 as any).Pasteboard??(globalThis as any).Pasteboard
      const fn=p?.setString??p?.setText
      if(!fn)throw Error()
      const ok=await fn.call(p,text)
      notify(ok===false?'复制失败，请手动记录':'已复制脱敏摘要')
    }catch{notify('当前环境无法复制，请手动记录')}
  }
  const [traceKey,selectTrace]=useState('')
  const [traceBatch,selectBatch]=useState('')
  const [traceMsg,traceNotify]=useState('')
  const requestLayout812=()=>Widget.reloadAll()
  const [atlasChoice813,showAtlas813]=useState<number>(atlasMode813())
  const current813=presentation813()
  const [clockChoice813,showClock813]=useState<number>(current813.clock)
  const [motionChoice813,showMotion813]=useState<number>(current813.motion)
  const [iconChoice813,showIcon813]=useState<number>(current813.icons)
  const [renderChoice814,showRender814]=useState<number>(current813.render814)
  const [submit810,showSubmit810]=useState<number>(current813.submit810)
  async function changeSubmit810(i:number){
    if(busy||i===presentation813().submit810)return
    if(!selectSubmit810(i)){showPortrait('提交方式未能保存');return}
    showSubmit810(i)
    try{await requestLayout812();showPortrait('已选择'+submitModes810[i]+'，请核对桌面统计')}
    catch{showPortrait('提交方式已保存，等待下次组件启动')}
  }
  async function changeRender814(i:number){
    const old=presentation813().render814
    if(busy||i===old){showRender814(old);return}
    if(!selectRender814(i)){showPortrait('标准页渲染方式未能保存');return}
    showRender814(i)
    try{await requestLayout812();showPortrait('已选择'+renderModes814[i]+'，请核对桌面统计')}
    catch{showPortrait('渲染方式已保存，等待下次组件启动')}
  }
  async function changeIcons813(i:number){
    const old=presentation813().icons
    if(busy||i===old){showIcon813(old);return}
    if(!selectIcons813(i)){showPortrait('图标选择未能保存');return}
    showIcon813(i)
    try{await requestLayout812();showPortrait('已选择'+iconModes813[i]+'，请核对桌面统计')}
    catch{showPortrait('图标选择已保存，等待下次组件启动')}
  }
  async function changeMotion813(i:number){
    const old=presentation813().motion
    if(busy||i===old){showMotion813(old);return}
    if(!selectMotion813(i)){showPortrait('内容过渡选择未能保存');return}
    showMotion813(i)
    try{await requestLayout812();showPortrait('已选择'+motionModes813[i]+'，请核对桌面统计')}
    catch{showPortrait('内容过渡选择已保存，等待下次组件启动')}
  }
  async function changeClock813(i:number){
    if(busy||i===clockMode813()){showClock813(clockMode813());return}
    if(!selectClock813(i)){showPortrait('计时选择未能保存');return}
    showClock813(i)
    try{await requestLayout812();showPortrait('已选择'+clockModes813[i]+'，底图与布局保持不变')}
    catch{showPortrait('计时选择已保存，等待下次组件启动')}
  }
  async function changeAtlas813(i:number){
    if(busy||i===atlasMode813()){showAtlas813(atlasMode813());return}
    if(!selectAtlas813(i)){showPortrait('底图选择未能保存');return}
    showAtlas813(i)
    try{await requestLayout812();showPortrait('已选择'+atlasModes813[i]+'，请在桌面核对统计时间和请求总数')}
    catch{showPortrait('底图已保存，等待下次组件启动')}
  }
  function dataChoice620(slot:string,notify:(text:string)=>void){
    const active=dataMode620(slot)
    return action('竖屏.'+slot+(active?' · 轻量数据已开，切回标准布局':' · 直接启用轻量数据'),
      async()=>notify(await chooseData620(slot,!active,requestLayout812,active?.id)))
  }
  const [trial,setTrial]=useState(trial540())
  function compare540(){
    const names=['原协同 · 允许提交后按需请求重载','默认 · 完整界面，提交后不追加重载','简图 · 简化服务图标与仪表','只读 · 保留数据，关闭组件交互','本地 · 完整界面，仅取共享数据','文字 · 仅显示本地时间、计数和画面码']
    return <VStack alignment="leading" spacing={8}>
      {hint('A 和 B 对比提交后的协同重载。C、D、E 均以 B 为基础，F 与 E 对比。默认 B。')}
      {trials540.map((id,i)=><Button key={id} buttonStyle="plain" action={async()=>{
        if(busy||trial===id)return
        if(!select540(id)){traceNotify('保存对照设置失败');return}
        setTrial(id)
        try{await Widget.reloadAll();traceNotify('已申请重载，请核对桌面画面码')}catch{traceNotify('已保存，等待系统唤醒')}
      }}><Text font={13} fontWeight={id===trial?'bold':'medium'} foregroundStyle={id===trial?'#12825F':'#2478CE'}>{(id===trial?'✓ ':'')+id+'  '+names[i]}</Text></Button>)}
      {hint('切换时申请一次全局重载。C 至 F 的界面对照只作用于大号与竖屏，建议参数 p1 和 p2 summary。精简诊断模式优先。E、F 不自行采集，可能显示旧数据，原维护和按钮仍可更新共享数据。切换后先核对实例记录中的模式和画面码，完成后选 B。')}
      {traceMsg?hint(traceMsg):null}
    </VStack>
  }
  function tracePageV53(){
    const keys=optionsV53(),batches=batchesV53()
    const summary=instanceReportV53(traceKey,traceBatch)
    return <VStack alignment="leading" spacing={7}>
      {hint('每个尺寸单独编号，同尺寸多个组件请分别填 p1 至 p4。竖屏可组合 p1 classic、p2 summary。留空按尺寸归入默认记录。指定标记后用画面上的四位码核对桌面。')}
      {action('复制竖屏对照',()=>copy520(portraitBrief814(),traceNotify))}
      {action('重读实例记录',()=>traceNotify('已重读 '+new Date().toLocaleTimeString()))}
      {line('全部实例',traceKey||'已选',()=>{selectTrace('');traceNotify('')})}
      {keys.map(k=><VStack key={k}>{line(k,k===traceKey?'✓ 已选':'查看',()=>{selectTrace(k);traceNotify('')})}</VStack>)}
      {line('近期记录',traceBatch?'取消批次筛选':'已选',()=>{selectBatch('');traceNotify('')})}
      {batches.slice(0,12).map(b=><VStack key={b.id}>{line(b.title,traceBatch===b.id?'✓':'追踪',()=>{selectBatch(b.id);traceNotify('')})}</VStack>)}
      {action('复制实例记录',()=>copy520(summary,traceNotify))}
      {!traceBatch&&/^(大|竖屏)\./.test(traceKey)?<VStack alignment="leading" spacing={5}>
        {hint('若桌面仍是旧画面，可用五分钟内的完整共享快照再次申请显示。Scripting 会请求重载全部组件，所选实例本次显示四位码。五分钟内限一次。')}
        {traceKey.startsWith('竖屏.')?dataChoice620(traceKey.slice(3),traceNotify):null}
        {traceKey.startsWith('竖屏.')&&!dataMode620(traceKey.slice(3))?action('此竖屏仍旧，发送恢复卡',async()=>traceNotify(await askCard610(traceKey.slice(3),()=>Widget.reloadAll()))):null}
        {action('桌面仍旧，重提当前快照',async()=>traceNotify(hasKey()?await reshow531(traceKey,()=>Widget.reloadAll()):'请先设置本机授权'))}
      </VStack>:null}
      {traceMsg?hint(traceMsg):null}
      {hint('按本机记录核对。未见启动也可能是记录过期或存储不可用。提交返回不能确认桌面已换图。下方仅在实际看到同一实例的画面码后确认。')}
      {traceKey&&!traceBatch?seenOptionsV53(traceKey).map(x=><VStack key={x.id}>
        {x.seen?hint('人工已核实 '+x.code):action('确认看到 '+traceKey+' · '+x.code+' · '+x.time,()=>traceNotify(confirmV53(traceKey,x.id,x.code)))}
      </VStack>):null}
      <Text font={12}>{summary}</Text>
    </VStack>
  }
  function diagnosticsPage(){
    return <VStack alignment="leading" spacing={13}>
      {card('Loon 环境检查',<VStack alignment="leading" spacing={9}>
        <Text font={13}>{summary520()}</Text>
        {hint('仅检查本机接口。请求留存关闭时，按需在 Loon 开启并产生新请求。连接数和请求数口径不同。')}
        {action('重新检查环境',async()=>{setCopyNote('');await job('检查环境',manualBase)},true)}
        {environment520()?action('复制脱敏摘要',()=>copy520(summary520())):null}
        {copyNote?hint(copyNote):null}
      </VStack>)}
      {card('请求来源核对',<VStack alignment="leading" spacing={9}>
        {hint('按相同截止时间筛选请求。仍在传输的连接会继续更新字节数和活跃状态。会话编号仅供对照，不计入总数。')}
        {action('核对请求来源',checkRequests)}
        {audit?<Text font={13} monospacedDigit>{audit}</Text>:null}
      </VStack>,label525(base?.stats))}
      {card('竖屏恢复',<VStack alignment="leading" spacing={9}>
        {hint('标准模式持续提交完整布局，不再自动覆盖成恢复卡。稳定模式使用简化图表与文字。诊断只显示基础信息。切换后等待系统重新加载。')}
        <HStack spacing={5}>{modes527.map((name,i)=><Button key={name} buttonStyle="plain" action={async()=>{
          if(busy)return
          if(!setPortrait527(i)){showPortrait('模式保存失败');return}
          setPortraitMode(i)
          await job('切换竖屏模式',async()=>request527(),showPortrait)
        }}>{pill(name,portraitMode===i)}</Button>)}</HStack>
        {action('恢复默认竖屏标准页（标准 · B）',async()=>{
          if(!setPortrait527(0)||!select540('B')){showPortrait('模式保存失败');return}
          setPortraitMode(0);setTrial('B')
          showPortrait(await chooseData620('默认',false,()=>Widget.reloadAll()))
        },true)}
        {action('申请恢复竖屏超大号',()=>job('申请恢复竖屏超大号',async()=>{
          let result='基础重读失败，保留已有记录'
          try{result=await manualBase()}catch{}
          return result+' · '+request527()
        },showPortrait))}
        {action('恢复对照 · 默认标准、p1 轻量',async()=>showPortrait(await restorePair812(requestLayout812)))}
        {hint('竖屏标准地图 · 分区标准与轻量页共用单列布局。切换渲染保留地图、排行、服务和操作，轻量页不变。压平标准使用原生文字和图形。')}
        <HStack spacing={5}>{renderModes814.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeRender814(i)}>{pill(name,renderChoice814===i)}</Button>)}</HStack>
        {hint('常规完整统计提交 · 跟随布局时，压平标准只登记调用前状态。维护、按钮与恢复保留回执。')}
        <HStack spacing={5}>{submitModes810.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeSubmit810(i)}>{pill(name,submit810===i)}</Button>)}</HStack>
        {hint('竖屏标准地图 · 仅切换底图绘制方式。轻量数据、采样、按钮和刷新间隔保持不变。')}
        <HStack spacing={5}>{atlasModes813.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeAtlas813(i)}>{pill(name,atlasChoice813===i)}</Button>)}</HStack>
        {hint('竖屏标准地图 · 实时与区间均由系统计时。定格显示组装时的时长。30 分钟后，下次启动时恢复此前的动态计时。')}
        <HStack spacing={5}>{clockModes813.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeClock813(i)}>{pill(name,clockChoice813===i)}</Button>)}</HStack>
        {hint('竖屏标准地图 · 仅切换数据内容过渡。保留计时、交互、底图和采样间隔。')}
        <HStack spacing={5}>{motionModes813.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeMotion813(i)}>{pill(name,motionChoice813===i)}</Button>)}</HStack>
        {hint('竖屏标准地图 · 服务图标可直接引用文件，或在组装时预读同一批本地图标。余量不足时沿用文件。')}
        <HStack spacing={5}>{iconModes813.map((name,i)=><Button key={name} buttonStyle="plain"
          action={()=>changeIcons813(i)}>{pill(name,iconChoice813===i)}</Button>)}</HStack>
        {dataChoice620('默认',showPortrait)}
        {dataChoice620('p1',showPortrait)}
        {!dataMode620('默认')?action('向默认竖屏发送恢复卡',async()=>showPortrait(await askCard610('默认',()=>Widget.reloadAll()))):null}
        {hint('标准模式、对照 B 下可按实例选择轻量数据。p1 是实例编号，对照时仅为 p1 启用轻量数据。独立 IP 页沿用专页。恢复卡仅用于诊断。其他编号请在按实例追踪刷新中选择。')}
        {portraitNote?hint(portraitNote):null}
        {hint('恢复标准页会将竖屏模式设为标准、全局对照设为 B，并关闭默认实例的轻量数据。申请恢复会另行重读基础数据。重载由系统调度。')}
        {hint('竖屏交互 · 默认经典原生。精简原生保留两个桌面刷新按钮，其余操作进入脚本。全链接会打开脚本，只读关闭交互。')}
        {[0,2].map(k=><HStack key={String(k)} spacing={5}>{[k,k+1].map(i=>{
          const label=['经典原生','精简原生','全链接','只读'][i]
          return <Button key={label} buttonStyle="plain" action={async()=>{
            if(busy||portraitLinks===i)return
            if(!choose531(i)){showPortrait('交互设置未保存');return}
            changeLinks(i)
            await requestFrame('竖屏交互')
            showPortrait('已选择'+label+'，等待系统重载')
          }}>{pill(label,portraitLinks===i)}</Button>
        })}</HStack>)}
        {hint('若旧画面滞留，可额外添加竖屏并填 p1，对照节点标题中的四位码。独立地图请看顶栏。')}
        {flip('大号与竖屏显示核对码',showCode,async()=>{
          if(!toggle530(!showCode)){showPortrait('核对码设置未保存');return}
          setCode(!showCode)
          await requestFrame('组件核对码')
        })}
        {hint('开启后可在标准竖屏的节点标题查看四位码。到「刷新诊断 → 按实例追踪刷新」核对同一实例和统计时间。保留默认卡，其他同尺寸卡分别使用 p1 至 p4。')}
        {fold('参与自动恢复的尺寸',()=><VStack spacing={8}>
          {['小','中','大','竖屏'].map(k=><VStack key={k}>{flip(k+' · 自动恢复',enabled527(k),()=>{
            const on=!enabled527(k)
            if(watch527(k,on)){setBinding(binding470());showPortrait(k+(on?' · 已允许自动恢复':' · 已暂停自动恢复'))}else showPortrait('未保存，请重试')
          })}</VStack>)}
          {hint('诊断模式会暂时暂停竖屏自动恢复。关闭仅忽略其他尺寸对它的恢复请求，保留它自己的正常刷新和历史记录。')}
        </VStack>)}
      </VStack>,modes527[portraitMode])}

      {card('刷新诊断',<VStack alignment="leading" spacing={8}>
        {hint('展开只读取本地记录。收起后再次展开可重读。')}
        {hint(sourceCounts523())}
        {fold('渲染对照',compare540,trial)}
        {fold('按实例追踪刷新',tracePageV53)}
        {fold('维护后各尺寸提交',()=><VStack alignment="leading" spacing={5}><Text font={13}>{deliveryStatus546()}</Text>{hint('按维护批次匹配，交接与样本均在五分钟内有效。后续独立快照单列。分项返回表示统计未取齐。')}</VStack>)}
        {fold('四尺寸协同记录',()=><Text font={13}>{cooperation526()}</Text>)}
        {fold('平台自动补测',()=><Text font={13}>{autoCoverage()}</Text>,'组件 '+automaticCount())}
        {fold('后台刷新健康状态',()=><VStack alignment="leading" spacing={6}><Text font={13}>{health551()}</Text>{hint('状态、统计、排行和检测独立计时。统计超时保留旧数值和原采样时刻。接口返回仅代表调用结束。桌面仍旧时点一次顶部刷新，记录会保留点击前的快照时间。')}</VStack>)}
        {fold('刷新按钮与后台调度',()=><VStack spacing={6}><Text font={13}>{tapInfo()}</Text><Text font={13}>{delivery532()}</Text>{hint('标题栏优先显示请求统计采样时间，统计缺失或页面无统计栏时显示基础快照时间。IP、测速和排行独立计时，灰色速度是历史值。耗时只计脚本执行。目标到期仍未启动时，请核对四尺寸协同记录。')}</VStack>)}
        {fold('桌面点击自检',()=><VStack spacing={6}><Text font={13}>{probeText()}</Text>{hint('将一个组件的参数改为 tap，点一次自检后收起再展开这里。清空参数恢复面板。')}</VStack>)}
        {fold('检测与缓存核对',()=><Text font={13}>{diagnostics()}</Text>)}
        {fold('刷新间隔与版本对比',()=><VStack alignment="leading" spacing={9}>
          {action('近三版对比',()=>{setIntervalCopy('');showCadence(compareIntervals())})}
          {action('升级前三版对比',()=>{setIntervalCopy('');showCadence(compareIntervals(true))})}
          {action('本版启动与提交统计',()=>{setIntervalCopy('');showCadence(intervalSummary())})}
          {hint('近三版含当前版本，升级前三版从上一版本往前计算。近 24 小时，每个尺寸最多保留 120 次常规和 12 次快速启动。全部为已保留记录，交互含疑似按钮联动。间隔只统计常规完整快照。返回不代表已换图。可复制下方统计，未完成间隔不计入中位数。间隔以分钟计，桌面重绘由系统调度。')}
          {cadence?action('复制当前间隔统计',()=>copy520(cadence,setIntervalCopy)):null}
          {intervalCopy?hint(intervalCopy):null}
          {cadence?<Text font={13}>{cadence}</Text>:null}
        </VStack>)}
        {hint('提交后仍显示旧画面时，先核对实例与画面码。超过 30 秒未见返回的提交记为未确认。')}
      </VStack>,'本地记录')}
      {card('网络诊断',<VStack alignment="leading" spacing={9}>
        {fold('平台检测依据',()=><VStack alignment="leading" spacing={9}>
          {action('核对当前策略与缓存',inspect)}
          {items.map((t,i)=><Text key={String(i)} font={13}>{t}</Text>)}
        </VStack>)}
        {fold('深度诊断',()=><VStack alignment="leading" spacing={10}>
              <Text font={12} foregroundStyle="#85858C">按需执行 · 参考 MaYIHEI 的 Paperclip。地区一致性读取当前有效缓存。双源实测需 MCP 脚本执行权限，每个不同代理节点访问 IPScope 和 Cloudflare 各一次，服务方可见代理出口。直连跳过。结果保留 1 小时，策略变化失效。流媒体加测两部 Netflix 影片和 YouTube Premium 页面。AI 加测 ChatGPT 边缘地区。稳定性只测试 Google 与 Cloudflare 的公开 HTTPS 端点。</Text>
    <Text font={12}>IPScope 的住宅宽带标记只支持“疑似住宅”。如需额外核对，可输入 IPBGP 专用 Key，仅下次点击“IP 多源核对与风险因素”时向官方 /v1/me 自查，可能消耗配额。请勿输入 Loon Key。不会保存此项。</Text>
    <SecureField padding={12} background={<RoundedRectangle cornerRadius={10} fill={{light:"#FFFFFF",dark:"#162132"}}/>} title="IPBGP 专用 Key（可选）" prompt="留空跳过 IPBGP" value={bgp} onChanged={setBGP}/>
    {choices.map(([id,title])=><VStack key={id}>{line(title,'运行 ›',()=>runDeep(id,title))}</VStack>)}
    <Text font={15} fontWeight="semibold">指定出口 IP 核对与 BGP</Text>
    <Text font={12}>同线路核对默认关闭。仅本次将当前出口 IP 作为查询参数发送给 ipapi.is、ipwho.is 和 RIPEstat，服务方可能记录。仅限与主样本匹配的代理线路，直连或未知时跳过。脚本不保存完整 IP。</Text>
    <Text font={12}>备用核对仅在本次授权后，使用本机 MCP 脚本执行权限，经 YouTube 最终节点向 ipapi.is 和 ipwho.is 各提交一次当前 IPQuery 出口地址。跳过 BGP，不切换策略，不自动重试。Loon 和服务方可能记录查询地址。</Text>
    {consent?<VStack spacing={8}>
      {action("同意本次同线路查询及 BGP 核对",()=>runDeep("target","指定 IP 与 BGP"))}
      {action("仅本次经 YouTube 备用核对",()=>runDeep("backup","备用线路核对"))}
      {action("取消",()=>confirm(false))}
    </VStack>:action('查看单次查询授权选项 ›',()=>confirm(true))}

        </VStack>,'按需运行')}
        {busy?hint('正在处理，请稍候…'):checkNote?hint(checkNote):null}
            {report.length?<VStack alignment="leading" spacing={6} padding={12} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={12} fill={{light:'#EEF4FC',dark:'#202B40'}}/>}>
      <Text font={15} fontWeight="bold">{section}</Text>
      {report.map((line,i)=><Text key={String(i)} font={13}>{line}</Text>)}
      {action('收起报告',()=>setReport([]))}
    </VStack>:null}

        {fold('检测频率与数据说明',()=><VStack alignment="leading" spacing={9}>{hint(sampleDetails()||'暂无检测样本')}
              <Text font={13}>基础信息常规请求目标为 10 分钟。DNS 和出口轻查约 30 分钟，完整 IP 约 1 小时。可达、部分或受限约 3 小时，可用及待登录约 6 小时，失败按原因退避。组件待补测超过 8 项时每轮最多检测 4 项，否则最多 3 项。定时维护每轮最多 4 项。慢统计与到期检测可以并行，短窗口两区优先各补 1 项。分区交替，持续无进展时退避至 10 或 15 分钟。点击流媒体或 AI 标题单独限时重测该区，受限流和线路复核影响可能只完成部分项目，刷新时按需解析域名，最终节点变化只重查相关项。未匹配的服务暂缓自动检测。下载仅手动，定时延迟需单独开启。实际时间由 iOS 调度。</Text>
    <Text font={12}>优先使用 IPQuery 与 IPScope，按线路健康状态选用 ipapi.is、ipwho.is 和 IPinfo。DNS 查询 example.net。服务方可见来源 IP。仅在地址相同且地区、ASN 无冲突时补全缺失属性，评分只取主来源。地址用途未知时，向 PeeringDB 查询公开 ASN，使用网络级分类并标为「ASN 类型」。机构类型和 ASN 类型均不能证明是住宅 IP。</Text>
    <Text font={12}>ipapi.is 按风险标记估算纯净度。IPQuery 以 100 减去其风险分，两者口径不同。ipwho.is 仅在响应含安全字段时参与对应标记核对。网络归属、住宅用途和风险分分别判断。底部时间为 IP 样本时间。点击组件底部 IP 检测可直接重查 IP。</Text>
    <Text font={12}>“解锁”仅指样本片名或播放器，“可用”指样本曲目或地区支持。仅“可达”不计入成功。标题统计已测数量，优先提示异常、待核、待补中的前两项。验证、待登录、跳转、部分和未知计入待核，旧记录不计入已测。登录入口可达不代表已登录。匿名检测不验证账号、订阅或实际播放。检测会加载公开页面，建议在 Wi-Fi 下首次运行。≈ 表示同策略取样、同节点样本或节点推断。内容市场单列于详情，不作为出口。IP 检测独立执行，手动测速 6 小时后标为历史，24 小时后显示待测速。</Text>
    <Text font={11}>标题栏颜色在组件绘制时确定。蓝色表示数据完整且未满 20 分钟，琥珀色表示读取不全或已满 20 分钟，红色表示时间无效。已满 1 小时或开启维护后已满两个周期时，版本号下方提示待刷新或待触发。内存占比为隧道已用量除以已用量与可用量之和。默认显示采样距今时长，也可切换到采样时刻。相对时间随系统显示，图标仅代表渲染时的状态。小号和中号地区取自策略选择，平台卡片中的 ≈ 表示推断。「深测值」表示上次结果来自深测。中号、大号及竖屏的原生下载按钮始终执行轻测，最多下载 4 MiB，可能使用蜂窝流量。若显示「旧值」，请核对最近轻测。点「IP 纯净度」复查出口。结果独立计时，见「诊断 → 刷新按钮与后台调度」。历史值沿用旧样本，IP 分数仅作估算。</Text>
    <Text font={11}>核对状态只统计同一出口的独立来源。地址不同的结果分开处理，地区、ASN 或可比标记冲突显示有分歧。双源不保证住宅属性。</Text>
        </VStack>)}
      </VStack>)}
    </VStack>
  }
  return <NavigationStack><ScrollView><VStack alignment="leading" spacing={14} padding={16}>
    <HStack><Text font={21} fontWeight="bold">Loon Radar</Text><Text font={12} foregroundStyle={tint}>{radarLabel+' · 分享版 · Build '+radarBuild}</Text><Spacer/><Button title="关闭" action={()=>{if(!busy)dismiss()}}/></HStack>
    {ready&&picked?card('桌面操作',<VStack spacing={8} alignment="leading">
      {hint(key==='base'||key==='board'||key==='range'?'核对本机 Loon 数据并请求桌面刷新。':'会联网检测，可能使用蜂窝和代理流量。')}
      {action(picked[1],runPicked,true)}
      {tapResult?hint(tapResult):null}
      {action('收起操作',()=>{setKey('');setTapResult('')})}
    </VStack>):null}
    {ready?<HStack spacing={5}>{['概览','测速','诊断','设置'].map((label,i)=><Button key={label} buttonStyle="plain" action={()=>{if(!busy){go(i);open('');confirm(false);setBGP('');edit(false);change('')}}}>{pill(label,i===tab)}</Button>)}</HStack>:null}
    {busy?hint('处理中，请稍候…'):null}
    {reloadError?hint(reloadError):null}
    {!ready?setup():tab===0?overview():tab===1?<VStack alignment="leading" spacing={12}>
      {groupPanel()}
      {card('网络测速',<VStack alignment="leading" spacing={10}>
        {action('测节点延迟',()=>job('测节点延迟',async()=>{const result=await measureSelected();fastNext('节点延迟');return result||'已完成延迟检测'},notify))}
            <Text font={13}>Cloudflare · 参考 BiaoerD 的 NetSpeed 10s。经当前测速组下载，需 MCP 脚本执行权限。可能消耗蜂窝及代理流量，另有协议开销。</Text>
    <HStack spacing={7}>{[32,64,128].map(n=>
      <Button key={String(n)} buttonStyle="plain" action={()=>{
        if(busy||activeSpeed)return
        if(setBudget(n)){selectLimit(n);notify('已选择 '+n+' MiB')}else notify('无法保存档位')
      }}><Text font={14} fontWeight="semibold" foregroundStyle={limit===n?'#FFFFFF':tint} frame={wide} padding={{vertical:10}} background={<RoundedRectangle cornerRadius={10} fill={limit===n?'#176BD1':surface}/>}>{(limit===n?'✓ ':'')+n+' MiB'}</Text></Button>)}</HStack>
    <Button buttonStyle="plain" action={()=>speedAction(limit)}>
      <Text font={16} fontWeight="bold" foregroundStyle="#FFFFFF" frame={wide} padding={13} background={<RoundedRectangle cornerRadius={12} fill="#176BD1"/>}>{progress>=0?'已等待 '+progress+' 秒 · 正在检测':'开始 10 秒深测 · 最多 '+limit+' MiB'}</Text>
    </Button>
    <HStack spacing={7}>{action('轻测 · 4 MiB',()=>speedAction(4))}{action('上次深测',()=>speedAction(0))}</HStack>
    {speedNote?<Text font={13} foregroundStyle={tint}>{speedNote}</Text>:null}
    {record?speedPanel(record):null}
    <Text font={12}>深测到达预算即结束，最后一个请求可能略超 10 秒。小组件左侧点测延迟，右侧始终轻测。两种下载互斥，最近成功值同步到卡片，失败保留历史，24 小时后隐藏。轻测后冷却 3 秒，深测后 10 秒。若轻测后画面没变，可在「诊断 → 最近桌面操作」核对点击、测速响应和对应尺寸的提交记录。</Text>

      </VStack>)}
    </VStack>:tab===2?diagnosticsPage():<VStack alignment="leading" spacing={14}>
      {setup()}
      {card('请求统计来源',<VStack alignment="leading" spacing={9}>
        <HStack spacing={6}>{[true,false].map(v=><Button key={String(v)} buttonStyle="plain" action={()=>switchRequests(v)}>{pill((full525()===v?'✓ ':'')+(v?'全部请求':'常规请求'),full525()===v)}</Button>)}</HStack>
        {hint('全部含普通、脚本和 DoH。常规不含 DoH。切换后重新采集基础数据和当前排行。')}
        {hint('最近完整快照 · '+label525(base?.stats))}
        {choiceNote?hint(choiceNote):null}
      </VStack>)}
      {card('出口 IP 与地图',<VStack alignment="leading" spacing={9}>
        <HStack spacing={5}>{['map','info','ip'].map((s,i)=><Button key={s} buttonStyle="plain" action={()=>configure550({style:s})}>{pill((display550.style===s?'✓ ':'')+['地图增强','综合信息','独立地图'][i],display550.style===s)}</Button>)}</HStack>
        {hint('默认应用于大号和竖屏。长按桌面组件编辑参数，可单独填写 p1 map、p2 ip 或 p3 info。留空跟随设置。竖屏可组合 p1 map classic 或 p2 info summary。底部默认显示 AI 服务，参数加 media 可换成流媒体，如 p2 map media。中号填 ip 可查看精简地图。')}
        {hint('大号和竖屏地图增强可点地区行采样 IP，点地图查看该画面的出口、线路和 DNS 详情。综合信息保留仪表。独立地图隐藏流量和服务区。绿点为新样本或近期复核一致，橙点为同线路历史，灰点为查询失败后待复查。超过两小时、线路待核或缺图时隐藏点位。')}
        <HStack spacing={5}>{['auto','light','dark'].map((s,i)=><Button key={s} buttonStyle="plain" action={()=>configure550({skin:s})}>{pill((display550.skin===s?'✓ ':'')+['地图随系统','浅色','深色'][i],display550.skin===s)}</Button>)}</HStack>
        {flip('只显示地区示意图',display550.region,()=>configure550({region:!display550.region}))}
        {flip('独立地图显示脱敏 IP',display550.masked,()=>configure550({masked:!display550.masked}))}
        {hint('默认隐藏。开启后下次 IP 采样只在本地快照附加遮蔽文字。关闭后停止显示和新增，已有记录随缓存过期。地图不访问外部服务。底图来自 Natural Earth，地形与海深色带由 NOAA ETOPO1 离线概化，标记仅表示出口城市或地区的大致位置。')}
      </VStack>)}
      {card('小组件显示',<VStack spacing={9}>
        {(['version','clock','dot'] as const).map((key,i)=><VStack key={key}>{flip(['版本号','标题栏时间','刷新图标'][i],ui500[key],()=>{apply500(toggle500(key));requestFrame('标题显示')})}</VStack>)}
        {flip('竖屏节点双行兼容模式',doubleRow,async()=>{
          if(!setClassic561(!doubleRow)){setReloadError('节点布局未保存');return}
          setDoubleRow(!doubleRow);await requestFrame('节点布局')
        })}
        {hint(doubleRow?'双行显示相对流量，顶部可另加分布条。':'总条与节点圆点颜色对应。标准单行排行默认无底色，组件参数加 tint 可显示各行占比底色，如 p1 summary tint。总量待核时按已核对节点小计绘制，无法对平时保留数字。')}
        {hint('仅改一个竖屏组件可将参数填为 classic（双行）或 summary（分色）。留空跟随设置。手选稳定模式优先使用简化文字。')}
        {doubleRow?flip('竖屏顶部流量分布条',showBar,async()=>{
          if(!setDistribution529(!showBar)){setReloadError('流量显示设置未保存');return}
          setBar(!showBar);await requestFrame('流量显示')
        }):null}
        {line('切换快照格式',relative?'已过去时长 ⇄':'采集时刻 ⇄',()=>{showRelative(setRelative491(!relative));requestFrame('时间显示')})}
        {hint('点标题栏的刷新按钮更新基础数据。小号在第二行显示快照时间。其余尺寸的刷新按钮优先显示请求统计采样时间，无统计数据或无统计栏时显示快照时间。橙色表示延迟、缓存或数据不完整，红色表示缺少有效时间。绿色时钟显示隧道运行时长。内存、IP、测速和排行分别采样。')}
      </VStack>)}
      {card('桌面交互',<VStack alignment="leading" spacing={9}>
        {flip('小中大号辅助操作打开脚本',viaApp,async()=>{
          if(!setOpenTap(!viaApp)){setReloadError('设置未保存');return}
          setViaApp(!viaApp);await requestFrame('更换交互方式')
        })}
        {hint('顶部刷新保持原生。竖屏单独设置，请进入诊断 → 竖屏恢复。')}
      </VStack>)}
      {card('组件自维护',<VStack alignment="leading" spacing={9}>
        {flip('跨尺寸协助补测与排行',assist,()=>setAssist(toggleHelpers526()))}
        {hint('默认开启，无需快捷指令。系统唤醒时，小号和中号可补测一个平台并复查 IP、DNS。近一天用过竖屏时，其他尺寸可协助刷新排行。可能使用蜂窝流量，不自动下载测速。')}
        {hint('关闭后保留原有大号与竖屏检测。实际执行时间由系统决定。')}
      </VStack>)}
      {card('定时维护',<VStack alignment="leading" spacing={9}>
        {flip('维护后轻量绘制',lightDelivery,()=>setLightDelivery(toggleLight546()))}
        {hint('默认关闭。大号或竖屏已提交但桌面仍旧时可开启，仅在维护同步时简化平台图标与仪表绘制，保留操作和节点明细。')}
        {flip('允许后台维护',enabled518,()=>{set518(toggleMaintenance());setRunNote('')})}
        {hint('默认关闭。四尺寸错峰申请，系统决定启动时间。独立维护需另配快捷指令自动化或能调用本脚本的定时工具。')}
        {enabled518?<VStack alignment="leading" spacing={9}>
          <Text font={14} fontWeight="semibold">{maintenanceState523()}</Text>
          {action('立即执行一次维护',runNow523,true)}
          {action('重读维护记录',()=>{setBinding(binding470());setRunNote('记录已重读 · '+new Date().toLocaleTimeString())})}
          {runNote?hint(runNote):null}
          {flip('维护时轻测延迟',bench,()=>setBench(toggleLatencyAuto()))}
          {hint('维护可能使用蜂窝流量。同版 5 分钟内去重，统计恢复后若大号或竖屏漏接，可由下一次外部触发补发一次，轻测延迟至少间隔 30 分钟，不自动下载测速。')}
          <Text font={14} fontWeight="semibold">建议触发周期</Text>
          <HStack spacing={5}>{[10,15,30].map(n=><Button key={String(n)} buttonStyle="plain" action={()=>{if(!busy){setPeriod(choosePeriod523(n));setCronNote('')}}}>{pill((period===n?'✓ ':'')+n+' 分钟',period===n)}</Button>)}</HStack>
          {hint('周期用于生成表达式及判断触发逾期。修改后请同步修改外部定时工具。')}
          {action('复制 Cron 表达式',()=>copy520('*/'+period+' * * * *',v=>setCronNote(v.startsWith('已复制')?'已复制表达式':v)))}
          {hint('*/'+period+' * * * * '+cronNote)}
          {fold('配置快捷指令',()=>hint('在快捷指令中新建 Run Script 后台操作，选择「Loon Radar Share 504」，输入留空。运行一次后点重读维护记录，确认外部调用时间。再配置个人自动化或支持 Cron 的本机工具。请勿填写 Key，也不要选择 Run Script in App。'))}
        </VStack>:null}
      </VStack>)}

      {card('桌面绑定',bindingView())}
    </VStack>}
  </VStack></ScrollView></NavigationStack>
}

function flowView(scope:number,expanded:boolean,rowsOnly=false){
 const b=savedBoard(scope,true),st=previousBase()?.stats
 if(!b||!b.independent570&&(!st||b.id!==st.neId||b.kind525!==st.kind525))return rowsOnly?null:<Text font={14}>暂无当前隧道的排行，请刷新。</Text>
 return <VStack alignment="leading" spacing={9}>
   {!rowsOnly?<VStack alignment="leading" spacing={6}>
     <Text font={24} fontWeight="bold" monospacedDigit>{(b.independent570?'独立小计 ':b.unverifiedDirect?'已核对小计 ':'')+flowBytes(b.total)}</Text>
     <Text font={14} monospacedDigit>{'↓ '+flowBytes(b.down)+'    ↑ '+flowBytes(b.up)}</Text>
     <Text font={12}>{[ranges[scope],new Date(b.at).toLocaleString(),boardStamp(b,st?.at510||0)].filter(Boolean).join(' · ')}</Text>
   </VStack>:null}
   {expanded&&b.reasons?.length?<Text font={12}>{b.reasons.join('、')}</Text>:null}
   {expanded?b.rows.map((r,i)=><VStack key={String(i)} alignment="leading" spacing={6} padding={11} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={12} fill={{light:'#FFFFFF',dark:'#162132'}}/>}>
     <Text font={15} fontWeight="semibold">{(r.kind?'统计差额 · ':'')+r.name}</Text>
     <HStack spacing={6}><Text font={13} fontWeight="bold">{trafficPercent(r.down+r.up,b.total)}</Text><Spacer/>
       <Text font={13} monospacedDigit foregroundStyle={{light:'#1260AF',dark:'#83C2FF'}}>{'↓ '+flowBytes(r.down)}</Text>
       <Text font={13} monospacedDigit foregroundStyle={{light:'#7041AC',dark:'#C3A5FF'}}>{'↑ '+flowBytes(r.up)}</Text>
     </HStack>
   </VStack>):null}
 </VStack>
}
// A read-only copy of the tapped frame. Never launch the normal foreground maintenance path here.
function ExitDetail690({sample}:{sample:string}){
 const dismiss=Navigation.useDismiss()
 let values:any[]=[]
 try{
   const v=sample.length<=1600?JSON.parse(sample):null
   if(Array.isArray(v)&&v.length===17&&v.slice(0,14).every(x=>typeof x==='string'&&x.length<=72))values=v
 }catch{}
 const [city,asn,kind,source,status,risk,score,group,area,dns,delay,lagAt,down,downAt,ipAt,checked,dnsAt]=values
 const time=(t:number)=>Number.isFinite(t)&&t>0&&t<=Date.now()?new Date(t).toLocaleString('zh-CN'):'—'
 const row=(label:string,value:string)=><HStack spacing={12}>
   <Text font={14} foregroundStyle={{light:'#586C85',dark:'#A3B4CA'}}>{label}</Text><Spacer minLength={4}/>
   <Text font={15} fontWeight="medium">{value}</Text>
 </HStack>
 return <NavigationStack><ScrollView><VStack alignment="leading" spacing={16} padding={18}>
   <HStack><Text font={18} fontWeight="bold">出口详情</Text><Spacer/><Button title="关闭" action={()=>dismiss()}/></HStack>
   {values.length?<VStack alignment="leading" spacing={14}>
     <Text font={24} fontWeight="bold">{city}</Text>
     {row('网络',asn+' · '+kind)}
     {row('核对',status+' · '+source)}
     {row('风险估算',risk+' · 纯净度 '+score)}
     {row('IP 采样',time(ipAt))}
     {checked?row('IP 复核',time(checked)):null}
     {row('解析',dns)}
     {dnsAt?row('DNS 采样',time(dnsAt)):null}
     {row('测速组',group+' › '+area)}
     {row('延迟',delay+' · '+lagAt)}
     {row('下载',down+' · '+downAt)}
     <Text font={12} foregroundStyle={{light:'#586C85',dark:'#A3B4CA'}}>数据来自点按时的组件画面。返回桌面点地区行可重新采样 IP，点延迟或下载可单独测速。</Text>
   </VStack>:<Text>无法读取这次采样，请从组件地图重新打开。</Text>}
 </VStack></ScrollView></NavigationStack>
}
function TrafficDetail({scope}:{scope:number}){
 const dismiss=Navigation.useDismiss()
 return <NavigationStack><ScrollView><VStack alignment="leading" spacing={14} padding={18}>
   <HStack><Text font={18} fontWeight="bold">节点流量详情</Text><Spacer/><Button title="关闭" action={()=>dismiss()}/></HStack>
   {flowView(scope,true)}
   <Text font={12}>常规排行按范围总量计算，最多核对请求数最多的 12 项。独立采样按已返回的节点小计计算，完整统计恢复后再核对总量。请勿公开含私人节点名称的截图。</Text>
 </VStack></ScrollView></NavigationStack>
}
async function main() {
  try {
    const q=Script.queryParameters
    if(q?.view==='exit690'){
      await Navigation.present({element:<ExitDetail690 sample={String(q.sample||'')}/>,modalPresentationStyle:'fullScreen'})
      Script.exit()
      return
    }
    if(q?.view==='traffic'){
      const n=Number(q.scope)
      await Navigation.present({element:<TrafficDetail scope={[0,1,2].includes(n)?n:flowScope()}/>,modalPresentationStyle:'fullScreen'})
      Script.exit()
      return
    }
    try{
      if(q?.view!=='tap'&&hasKey()){
        beforeOpen546()
        let recovered=false,maintained=false
        try{maintained=await maintain518(false,true)}catch{}
        const checkingSince=Date.now()
        try{recovered=await recover518(maintained,true)}catch{}
        // Count an upgrade reload as the foreground opening too. Otherwise
        // immediately reopening Settings would request every timeline again.
        const opening=!maintenanceOn()&&noteForeground562()
        if(recovered||maintained||opening){
          const id=maintained?prepareDelivery546('前台维护'):''
          if(id)try{reloadV53(id)}catch{}
          const recovery=recovered?versioned('upgrade5300'):null
          if(!maintained||id)try{
            await Widget.reloadAll()
            if(maintained)maintenanceResult(true,'前台维护',id)
            try{noteUpgrade792()}catch{}
          }catch{
            if(maintained)maintenanceResult(false,'前台维护',id)
            else if(recovery?.when>=checkingSince&&versioned('upgrade5300')?.when===recovery.when)
              memo('upgrade5300',{...recovery,rejected:true})
          }
        }
      }
    }catch{}
    await Navigation.present({element:<Setup/>,modalPresentationStyle:'fullScreen'})
  } catch {
    await (globalThis as any).Dialog?.alert({title:'Loon Radar Share '+radarLabel,message:'设置页面启动失败。请在 Scripting 内运行此脚本，并检查应用版本。'})
  }
  Script.exit()
}
void main()
