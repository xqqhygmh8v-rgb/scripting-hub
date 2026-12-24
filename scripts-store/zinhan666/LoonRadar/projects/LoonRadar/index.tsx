import { display500, toggle500, relative491, setRelative491, measureDownload, budget, setBudget, history, type SpeedReport } from './client'
import { HStack, Spacer, Navigation, NavigationStack, ScrollView, Script, Widget, VStack, Text, SecureField, Button, useState, RoundedRectangle } from 'scripting'
import { hasKey, read, saveToken, policies, currentGroup, chooseGroup } from './client'
import { maintenanceOn,toggleMaintenance,intervalSummary,flowScope,chooseScope,refreshBoard,ranges,boardDetails, binding470, force470, recover518, fastNext, manualBase, diagnostics, speedIP, deep, type DeepMode, diagnose, refreshIP, sampleDetails, serviceDetails } from './checks'

function requestFrame(source:string){fastNext(source);Widget.reloadAll()}
let activeSpeed=false,activeDeep=false
function Setup() {
  const [range,setRange]=useState(flowScope())
  const [enabled518,set518]=useState(maintenanceOn())
  const [cadence,showCadence]=useState('')
  const [traffic,showTraffic]=useState('')
  const [ui500,apply500]=useState(display500())
  const [relative,showRelative]=useState(relative491())
  const [diag,displayDiag]=useState('')
  const [binding,setBinding]=useState(binding470())
  const dismiss = Navigation.useDismiss()
  const details=sampleDetails()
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
    if(!hasKey())return show('请先验证并保存本机 MCP Key。')
    activeDeep=true
    confirm(false)
    setSection(title)
    setBusy(true)
    setReport(['正在核对 Loon 分流…'])
    setItems([])
    try{
      const once=mode==='ip'?bgp.trim():''
      setBGP('')
      const result=await deep(mode,t=>setReport([t]),once)
      setReport(result)
      show(title+' · 本次诊断结束，结果见下方。')
      if(mode!=='regions'&&mode!=='https'&&mode!=='health')requestFrame('深度诊断')
    }catch{setReport(['诊断未完成，请检查网络及 MCP 读取权限。'])}
    finally{activeDeep=false;setBusy(false)}
  }
  async function inspect(){
    if(busy)return
    setBusy(true)
    try{setItems(await serviceDetails());show('已按当前分流读取缓存。详情见下方。')}
    catch{setItems([]);show('无法核对策略，请检查 MCP 连接。')}
    finally{setBusy(false)}
  }
  const [input, change] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, show] = useState(hasKey() ? '已保存 Key。仅在更换时需要重新输入。' : '请从 Loon 的 MCP 设置中复制访问令牌。')
  const [groups,list]=useState<string[]>([])
  const [chosen,select]=useState(currentGroup())
  async function loadGroups(){
    if(busy)return
    if(!hasKey())return show('请先验证并保存自己的 MCP Key。')
    setBusy(true)
    try {
      const names=(await policies()).map(r=>r.name).filter(n=>typeof n==='string'&&n.length>0)
      list(names)
      show(names.length?'点击下方组名设为测速目标，不会切换 Loon 策略。':'没有可选的策略组。')
    }catch{show('请检查本机 MCP 的策略组读取权限。')}
    finally{setBusy(false)}
  }
  function pickGroup(name:string){
    if(busy||activeSpeed)return
    try{setRecord(null);notify("");chooseGroup(name);select(name);list([]);requestFrame('更换测速组');show('测速组已保存。可在下方手动测速。')}
    catch{show('无法保存测速组，请检查钥匙串。')}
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
  const tint={light:'#1664C0',dark:'#77BCFF'}
  const surface={light:'#EFF5FE',dark:'#232E41'}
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
      const status = await read('loon_status', {}, token)
      if (!status?.flowMode) throw Error()
      saveToken(token)
      change('')
      requestFrame('保存授权')
      show('已连接 Loon，Key 已保存到钥匙串。请先在下方选择测速组。')
    } catch (e) {
      show(e instanceof Error && e.message === '检查授权' ? '授权失败，请重新复制 MCP Key。' :
        e instanceof Error && e.message === '钥匙串不可用' ? '无法保存，请检查钥匙串。' :
        '连接失败，请检查 Loon 本机 MCP 是否已开启，端口是否为 9270。')
    } finally { setBusy(false) }
  }
  async function check(ipOnly=false) {
    if (busy) return
    if (!hasKey()) return show('请先验证并保存 Key。')
    setBusy(true)
    setItems([])
    setReport([])
    confirm(false)
    try {
      const summary=await (ipOnly?refreshIP:diagnose)(show)
      requestFrame(ipOnly?'IP 检测':'完整检测')
      if(!ipOnly)setItems(await serviceDetails().catch(()=>[]))
      show(summary)
    }
    catch { show('检测未完成，请检查本机 MCP、策略读取权限和钥匙串。') }
    finally { setBusy(false) }
  }
  return <NavigationStack><ScrollView><VStack alignment="leading" spacing={12} padding={20}>
    <Text font={14} foregroundStyle="#3688EF">Loon Radar Share · 5.2.3</Text>
    <VStack spacing={6} alignment="leading" padding={12} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={15} fill={{light:'#EEF5FF',dark:'#202E42'}}/>}>
      <Text font={17} fontWeight="bold">Loon Radar Share 504 · 独立实例</Text>
      <Text font={13}>请长按桌面组件，选择「编辑小组件」，将脚本改为「Loon Radar Share 504」，参数留空。已绑定 504 的组件无需改名。每个尺寸只记录最近一轮提交。同尺寸多块组件共用一行，桌面请逐块核对版本和快照时间。提交返回不保证桌面已重绘。</Text>
      <Text font={12}>{binding}</Text>
      <Text font={11}>竖屏和超大号展示节点流量。点选范围可切换当前隧道、今日及近 24 小时。</Text>
      <Button title="核对桌面绑定 · 请求刷新" action={async()=>{
        fastNext('核对桌面')
        try{await Widget.reloadAll();setBinding(binding470())}catch{setBinding('请求重载失败，请检查桌面绑定')}
      }}/>
      <Button title="重读各尺寸提交记录" action={()=>{setBinding(binding470())}}/>
      <Button title="强制重读基础数据并请求刷新" action={async()=>{
        if(busy)return
        if(!hasKey()){show('请先保存 MCP Key');return}
        setBusy(true)
        try{show(await force470());await Widget.reloadAll();setBinding(binding470());displayDiag(diagnostics())}
        catch{show('刷新请求未完成，请查看最新记录')}finally{setBusy(false)}
      }}/>
    </VStack>
    <Text font={26} fontWeight="bold">设置 MCP Key</Text>
    <Text font={15}>{message}</Text>
    <SecureField title="MCP Key" prompt="在这里粘贴 Loon MCP Key" value={input} onChanged={change}
      padding={14} background={<RoundedRectangle cornerRadius={12} fill={{light:'#EAF2FF',dark:'#20344C'}}/>}/>
    <Button action={save} buttonStyle="plain">
      <Text font={17} fontWeight="semibold" foregroundStyle="#FFFFFF" padding={14}
        frame={{maxWidth:'infinity'}} background={<RoundedRectangle cornerRadius={12} fill="#0967D2"/>}>
        {busy ? '处理中…' : '验证并保存 Key'}
      </Text>
    </Button>
    <Text font={13} foregroundStyle="#85858C">Key 仅发送到本机 127.0.0.1:9270，不回显。</Text>
    <Text font={18} fontWeight="semibold">测速策略组</Text>
    <Text font={13}>{chosen||"尚未选择。仅影响手动测速与测速组地区显示。"}</Text>
    <Button title={groups.length?"收起列表":"读取并选择测速组"} action={()=>groups.length?list([]):loadGroups()}/>
    {groups.map((name,i)=><Button key={String(i)} title={(chosen===name?"✓ ":"")+name} action={()=>pickGroup(name)}/>)}
    <Text font={16} fontWeight="semibold">节点流量</Text>
    <HStack spacing={10}>{ranges.map((label,i)=><Button key={String(i)} title={(range===i?'✓ ':'')+label} action={async()=>{
      if(busy||!hasKey()||!chooseScope(i))return
      setBusy(true);setRange(i);showTraffic('正在核对…')
      try{await refreshBoard();showTraffic(boardDetails());await Widget.reloadAll()}catch{showTraffic('暂未完成，请重试')}finally{setRange(flowScope());setBusy(false)}
    }}/>)}</HStack>
    <Text font={11}>点选范围刷新排行。仅统计当前隧道保留的请求，按请求开始时间筛选。顶部累计值始终为当前隧道。条长与占比均按所选范围总量计算。运行时长取自最近快照中的 Loon 隧道。</Text>
    <Button title={traffic?'收起节点流量':'查看节点流量明细 ›'} action={()=>showTraffic(traffic?'':boardDetails())}/>
    {traffic?<VStack alignment="leading" spacing={6}><Text font={12}>{traffic}</Text><Text font={11}>按当前隧道保留请求的最终节点汇总，含直连。优先核对请求数最多的 12 项。拒绝、重名匹配、超时和未核对的流量计入其他。隧道重启或记录淘汰会改变总量。桌面显示节点名，分享截图前请检查。</Text></VStack>:null}
    <Text font={18} fontWeight="semibold">小组件刷新诊断</Text>
    <Text font={12}>本版按尺寸保留近 24 小时最多 120 次启动。30 秒未返回计为未确认，可能仍在运行。同一尺寸连续两次未启动，之后每隔至少一小时可再申请一次。竖屏超大号请看「竖屏」记录。标题旁的 ↻ 更新基础数据，必要时核对线路。常规表示未匹配快速请求，含首次运行。常规间隔排除手动快速提交，下次请求目标由系统安排执行。提交表示调用已返回，无法确认桌面已显示。首次直接显示正式布局，优先使用 15 分钟内的本地快照，过期时限时重读。刷新记录列出各尺寸的快照、提交、下次目标和常规间隔。早晚时间比较本轮启动与上一次请求目标。主线路延迟核对五种尺寸，下载只核对大号和两种超大号。记录只表示脚本提交，无法证明桌面已经更新。快照间隔按去重后的基础快照时间计算，精简模式单独记录。点击“手动刷新基础信息”更新数据。小组件参数填 safe 可使用精简模式，清空恢复完整界面。标题圆点旁是基础快照时间。时钟胶囊显示采集时的隧道运行时长。蓝色表示不足一分钟，灰色表示数据缺失、降级或快照已满 15 分钟。5.2.0 起偏差按近 24 小时内有目标的常规启动计算，旧版按提交计算，正数表示晚于目标。出口核对与底部属性检测分开计时。若仍见旧版标题，核对下方启动和提交版本及桌面绑定。出口变化仅用本机比较标记判断，不保存完整 IP。</Text>
    <Button title="手动刷新基础信息" action={async()=>{
      if(busy)return
      setBusy(true);confirm(false)
      try{show(await manualBase());displayDiag(diagnostics());await Widget.reloadAll()}finally{setBusy(false)}
    }}/>
    {(['version','clock','dot'] as const).map((key,i)=><Button key={key} title={['版本徽标','快照时间显示','新鲜度圆点'][i]+' · '+(ui500[key]?'开':'关')} action={()=>{apply500(toggle500(key));requestFrame('标题显示')}}/>)}
    <Text font={11}>核对状态只统计同一出口的独立来源。地址不同的结果分开处理，地区、ASN 或可比标记冲突显示有分歧。双源不保证住宅属性。</Text>
    <Button title={'快照时间 · '+(relative?'相对时间':'时刻')} action={()=>{showRelative(setRelative491(!relative));requestFrame('时间显示')}}/>
    <Text font={11}>圆点表示渲染时的基础快照状态。绿为 15 分钟内，黄为 15–30 分钟，橙为读取不全或超过 30 分钟，红为超过 1 小时。相对时间随系统显示。小号和中号地区取自策略选择，平台卡片中的 ≈ 表示推断。IP 分数来自查询服务，仅作估算。</Text>
    <Button title={'自动化维护入口 · '+(enabled518?'已允许':'关闭')} action={()=>set518(toggleMaintenance())}/>
    <Text font={11}>默认关闭，不注册 Cron。开启后可由快捷指令调用本脚本的 Intent。仅按需刷新基础数据和诊断，最多每 5 分钟一次，不测速。需另行安排触发，可能使用蜂窝流量。</Text>
    <Button title="各尺寸常规快照间隔与启动成功率 ›" action={()=>showCadence(['5.2.3','5.2.2','5.2.1','5.2.0','5.1.9','5.1.8','5.1.7','5.1.6','5.1.5','5.1.4','5.1.3','5.1.2'].map(v=>'v'+v+'\n'+intervalSummary(v)).join('\n\n'))}/>
    {cadence?<Text font={12}>{'近 24 小时各尺寸按版本保留最多 120 个常规成功快照。旧版只计仍保留的记录。间隔单位为分钟，不代表桌面重绘。Loon 隧道内存仅统计最近 12 条记录中的本版新读数，不含组件自身内存。\n'+cadence}</Text>:null}
    <Button title="查看最新刷新记录" action={()=>{setBinding(binding470());displayDiag(diagnostics())}}/>
    {diag?<Text font={12}>{diag}</Text>:null}
    <Text font={18} fontWeight="semibold">网络诊断</Text>
    {details ? <Text font={13}>{details}</Text> : null}
    <Text font={13}>基础信息约每 15 分钟刷新。DNS 和出口轻查约 30 分钟，完整 IP 约 1 小时。可达、部分或受限约 3 小时，可用及待登录约 6 小时，失败按原因退避。待补测超过 8 项时每轮最多检测 4 项，否则最多 3 项。分区交替，持续无进展时退避至 10 或 15 分钟。点击流媒体或 AI 标题单独限时重测该区，受限流和线路复核影响可能只完成部分项目，刷新时按需解析域名，最终节点变化只重查相关项。未匹配的服务暂缓自动检测。节点延迟与下载测速仅手动执行。实际时间由 iOS 调度。</Text>
    <Text font={12}>优先使用 IPQuery 与 IPScope，按线路健康状态选用 ipapi.is、ipwho.is 和 IPinfo。DNS 查询 example.net。服务方可见来源 IP。仅在地址相同且地区、ASN 无冲突时补全缺失属性，评分只取主来源。地址用途未知时，向 PeeringDB 查询公开 ASN，使用网络级分类并标为「ASN 类型」。机构类型和 ASN 类型均不能证明是住宅 IP。</Text>
    <Text font={18} fontWeight="bold">网络测速</Text>
    <Text font={13}>Cloudflare · 参考 BiaoerD 的 NetSpeed 10s。经当前测速组下载，需 MCP 脚本执行权限。可能消耗蜂窝及代理流量，另有协议开销。</Text>
    <HStack spacing={7}>{[32,64,128].map(n=>
      <Button key={String(n)} buttonStyle="plain" action={()=>{
        if(busy||activeSpeed)return
        if(setBudget(n)){selectLimit(n);notify('已选择 '+n+' MiB')}else notify('无法保存档位')
      }}><Text font={14} fontWeight="semibold" foregroundStyle={limit===n?'#FFFFFF':tint} frame={wide} padding={{vertical:10}} background={<RoundedRectangle cornerRadius={10} fill={limit===n?'#176BD1':surface}/>}>{(limit===n?'✓ ':'')+n+' MiB'}</Text></Button>)}</HStack>
    <Button buttonStyle="plain" action={()=>speedAction(limit)}>
      <Text font={16} fontWeight="bold" foregroundStyle="#FFFFFF" frame={wide} padding={13} background={<RoundedRectangle cornerRadius={12} fill="#176BD1"/>}>{progress>=0?'已等待 '+progress+' 秒 · 正在检测':'开始 10 秒深测 · 最多 '+limit+' MiB'}</Text>
    </Button>
    <HStack><Button title="轻测 · 4 MiB" action={()=>speedAction(4)}/><Spacer/><Button title="查看上次深测" action={()=>speedAction(0)}/></HStack>
    {speedNote?<Text font={13} foregroundStyle={tint}>{speedNote}</Text>:null}
    {record?speedPanel(record):null}
    <Text font={12}>深测到达预算即结束，最后一个请求可能略超 10 秒。小组件左侧点测延迟，右侧始终轻测。两种下载互斥，最近成功值同步到卡片，失败保留历史，24 小时后隐藏。轻测后冷却 3 秒，深测后 10 秒。</Text>
    <Button title="仅重查 IP" action={()=>check(true)}/>
    <Button title="完整联网检测" action={()=>check(false)}/>
    <Text font={12}>ipapi.is 按风险标记估算纯净度。IPQuery 以 100 减去其风险分，两者口径不同。ipwho.is 仅在响应含安全字段时参与对应标记核对。网络归属、住宅用途和风险分分别判断。底部时间为 IP 样本时间。点击组件底部 IP 检测可直接重查 IP。</Text>
    <Text font={12}>“解锁”仅指样本片名或播放器，“可用”指样本曲目或地区支持。仅“可达”不计入成功。标题按可用、可达、受限、待验、部分、异常顺序显示前两类非零项，不含旧记录。可用含样本解锁，待验含验证、待登录和跳转，其余见卡片。登录入口可达不代表已登录。匿名检测不验证账号、订阅或实际播放。检测会加载公开页面，建议在 Wi-Fi 下首次运行。≈ 表示同策略取样、同节点样本或节点推断。内容市场单列于详情，不作为出口。IP 检测独立执行，手动测速 6 小时后标为历史，24 小时后显示待测速。</Text>
    <Text font={20} fontWeight="bold">深度诊断</Text>
    <Text font={12} foregroundStyle="#85858C">按需执行 · 参考 MaYIHEI 的 Paperclip。地区一致性读取当前有效缓存。双源实测需 MCP 脚本执行权限，每个不同代理节点访问 IPScope 和 Cloudflare 各一次，服务方可见代理出口。直连跳过。结果保留 1 小时，策略变化失效。流媒体加测两部 Netflix 影片和 YouTube Premium 页面。AI 加测 ChatGPT 边缘地区。稳定性只测试 Google 与 Cloudflare 的公开 HTTPS 端点。</Text>
    <Text font={12}>IPScope 的住宅宽带标记只支持“疑似住宅”。如需额外核对，可输入 IPBGP 专用 Key，仅下次点击“IP 多源核对与风险因素”时向官方 /v1/me 自查，可能消耗配额。请勿输入 Loon Key。不会保存此项。</Text>
    <SecureField title="IPBGP 专用 Key（可选）" prompt="留空跳过 IPBGP" value={bgp} onChanged={setBGP}/>
    {choices.map(([id,title])=><Button key={id} title={title} action={()=>runDeep(id,title)}/>)}
    <Text font={15} fontWeight="semibold">指定出口 IP 核对与 BGP</Text>
    <Text font={12}>同线路核对默认关闭。仅本次将当前出口 IP 作为查询参数发送给 ipapi.is、ipwho.is 和 RIPEstat，服务方可能记录。仅限与主样本匹配的代理线路，直连或未知时跳过。脚本不保存完整 IP。</Text>
    <Text font={12}>备用核对仅在本次授权后，使用本机 MCP 脚本执行权限，经 YouTube 最终节点向 ipapi.is 和 ipwho.is 各提交一次当前 IPQuery 出口地址。跳过 BGP，不切换策略，不自动重试。Loon 和服务方可能记录查询地址。</Text>
    {consent?<VStack spacing={8}>
      <Button title="同意本次同线路查询及 BGP 核对" action={()=>runDeep('target','指定 IP 与 BGP')}/>
      <Button title="仅本次经 YouTube 备用核对" action={()=>runDeep('backup','备用线路核对')}/>
      <Button title="取消" action={()=>confirm(false)}/>
    </VStack>:<Button title="启用单次指定 IP 查询…" action={()=>{if(!busy&&hasKey())confirm(true);else if(!busy)show('请先保存 Key。')}}/>}
    {report.length?<VStack alignment="leading" spacing={6} padding={12} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={12} fill={{light:'#EEF4FC',dark:'#202B40'}}/>}>
      <Text font={15} fontWeight="bold">{section}</Text>
      {report.map((line,i)=><Text key={String(i)} font={13}>{line}</Text>)}
      <Button title="收起报告" action={()=>{if(!busy)setReport([])}}/>
    </VStack>:null}
    <Text font={18} fontWeight="semibold">平台检测详情</Text>
    <Button title={items.length?'重新核对缓存':'查看 12 个平台的检测依据'} action={inspect}/>
    {items.map((t,i)=><Text key={String(i)} font={13} padding={10} frame={{maxWidth:'infinity',alignment:'leading'}} background={<RoundedRectangle cornerRadius={10} fill={{light:'#EEF3FA',dark:'#222938'}}/>}>{t}</Text>)}
    <Button title="关闭设置" action={() => dismiss()}/>
  </VStack></ScrollView></NavigationStack>
}
async function main() {
  try {
    try{if(hasKey()&&await recover518())await Widget.reloadAll()}catch{}
    await Navigation.present({element:<Setup/>,modalPresentationStyle:'fullScreen'})
  } catch {
    await (globalThis as any).Dialog?.alert({title:'Loon Radar Share 5.2.3',message:'设置页面启动失败。请在 Scripting 内运行此脚本，并检查应用版本。'})
  }
  Script.exit()
}
void main()
