// BMW MINI Linker · 车况详情与停车位置
import {
  Button, EnvironmentValuesReader, GeometryReader, HStack, Image, Map, Marker, Navigation, NavigationLink, ProgressView, ScrollView, Spacer,
  SVG, Text, VStack, useEffect, useObservable, useRef, useState,
  type Color, type DynamicShapeStyle, type VirtualNode,
} from "scripting"
import type { KnownState, VehicleSnapshot } from "./domain"
import { chargingLabel, displayAddress, doorWindowDetails, lockInfo } from "./formatters"
import { dashboardData, homeStyle, type DashboardData } from "./lab-dashboard"
import { useLook, shape as card, good as green, warning as attention, muted, rule as divider } from "./lab-visual"
import { accessMarkup, chassisMarkup, positions, wheelStatus, tireNotice } from "./lab-silhouette"
import { describeRefreshFailure } from "./lab-sync-error"
import { refreshMapSnapshot } from "./map-snapshot"
import { refreshConnectedSnapshot } from "./refresh"
import { loadRuntimeMode, loadSettings, loadSnapshot, refreshDemoSnapshot } from "./storage"
import { prepareWidgetImages } from "./widget-images"
import { reloadAfterSync, traceFailure } from "./widget-sync"

const wide = { maxWidth:Infinity, alignment:"leading" } as const
type Tint = Color | DynamicShapeStyle
type Position = NonNullable<VehicleSnapshot["location"]>
type PageProps = {showClose?:boolean}

function Line() {
  return <HStack frame={{height:0.5}} background={divider}><Spacer/></HStack>
}

// 首页、详情与深链采用相同数据来源。演示模式下不会调用车主账号接口。
function useDetails() {
  const [snapshot,setSnapshot] = useState(()=>loadSnapshot())
  const [failure,setFailure] = useState<ReturnType<typeof describeRefreshFailure>|null>(null)
  const busy = useRef(false)
  const settings = loadSettings()
  const data = dashboardData(snapshot,settings,!!failure)
  const style = homeStyle()
  const ui = useLook(style)
  const refresh = async () => {
    if (busy.current) return
    busy.current=true
    const demo=loadRuntimeMode()==="demo"
    try {
      const next=demo ? refreshDemoSnapshot() : await refreshConnectedSnapshot()
      if (!demo) prepareWidgetImages(next.vin)
      await reloadAfterSync(next,demo?"demo":"status")
      setSnapshot(loadSnapshot())
      setFailure(null)
    } catch(error) {
      traceFailure(demo?"demo":"status",error)
      setFailure(describeRefreshFailure(error))
    } finally {
      busy.current=false
    }
  }
  const stamp = [
    snapshot.source==="fixture"?"演示数据":snapshot.source==="legacy"?"历史记录":"",
    data.sync,
  ].filter(Boolean).join("  ·  ")
  return {snapshot,settings,data,refresh,failure,stamp,...ui}
}
type Detail = ReturnType<typeof useDetails>

type Layout = { width:number; viewportHeight:number; split:boolean; largeType:boolean }
function Page({detail,title,close,trailing,limit=508,columns=false,content}:{
  detail:Detail;title:string;close?:boolean;trailing?:VirtualNode;limit?:number;columns?:boolean
  content:(layout:Layout)=>VirtualNode
}) {
  const dismiss = Navigation.useDismiss()
  const {accent,refresh,failure} = detail
  // 只在滚动区域之外读取窗口宽度。具体行由文字和图片的实际高度撑开，
  // 不让垂直滚动容器中 GeometryReader 的默认 10 点高度参与排版。
  return <VStack spacing={0} navigationTitle={title} navigationBarTitleDisplayMode="inline" {...detail.page}
    toolbar={{
      topBarLeading:close?[<Button title="关闭" systemImage="xmark.circle.fill" action={dismiss}
        foregroundStyle={accent} accessibilityLabel="关闭 BMW Companion"/>]:undefined,
      topBarTrailing:trailing?[trailing]:undefined,
    }}>
    <GeometryReader>
    {({size})=><EnvironmentValuesReader keys={["dynamicTypeSize"]}>
      {({dynamicTypeSize})=>{
        const largeType=String(dynamicTypeSize).startsWith("accessibility")
        const split=columns&&size.width>=640
        const margin=size.width<340?12:16
        const width=Math.max(1,Math.min(split?960:limit,size.width-2*margin))
        return <ScrollView refreshable={refresh}>
          <VStack spacing={0} frame={{maxWidth:Infinity}} padding={{top:12,bottom:28}}>
            <VStack spacing={13} alignment="leading" frame={{width,alignment:"leading"}}>
              {failure?<HStack spacing={9} alignment="top" padding={14} frame={wide}
                background={{light:"#FFF0DC",dark:"#432C1C"}} clipShape={card} foregroundStyle={attention}>
                <Image systemName="exclamationmark.triangle.fill" font="body"/>
                <VStack alignment="leading" spacing={5}>
                  <Text font="subheadline">{failure.text}</Text>
                  {failure.needsLogin?<Text font="footnote">请在「设置 → 车辆与账号」中重新登录。</Text>:null}
                </VStack>
              </HStack>:null}
              {content({width,viewportHeight:size.height,split,largeType})}
            </VStack>
          </VStack>
        </ScrollView>
      }}
    </EnvironmentValuesReader>}
    </GeometryReader>
  </VStack>
}

function Summary({detail,icon,title,color,showReport=false}:{
  detail:Detail;icon:string;title:string;color:Tint;showReport?:boolean
}) {
  return <HStack alignment="center" spacing={10} frame={wide} padding={{horizontal:16,top:17,bottom:10}}>
    <Image systemName={icon} font={23} foregroundStyle={color} frame={{width:25}} accessibilityHidden/>
    <VStack alignment="leading" spacing={4}>
      <Text font="title3" fontWeight="semibold" foregroundStyle="label">{title}</Text>
      {detail.stamp?<Text font="caption" foregroundStyle={muted}>{detail.stamp}</Text>:null}
      {showReport&&detail.data.report?<Text font="caption" foregroundStyle={muted}>{"车辆上报 "+detail.data.report}</Text>:null}
    </VStack>
  </HStack>
}

function Empty({detail,icon,title}: {detail:Detail;icon:string;title:string}) {
  return <VStack spacing={12} frame={{maxWidth:Infinity,minHeight:190}}
    background={detail.panel} clipShape={card}>
    <Image systemName={icon} font={34} foregroundStyle={muted} accessibilityHidden/>
    <Text font="headline">{title}</Text>
  </VStack>
}

type Entry = {label:string;value:string;icon:string;color?:Tint}
const stateText = (s:KnownState) => s==="open"?"未关闭":s==="closed"?"已关闭":"未知"
const stateColor = (s:KnownState,current:boolean) => s==="open"?attention:s==="closed"&&current?green:muted

// 分项只展示车辆实际提供的一组或两组信号，单组缺失时在底部保留汇总。
function AccessFigure({detail,width,largeType}:{detail:Detail;width:number;largeType:boolean}) {
  const {snapshot,data}=detail
  const {doors,windows}=doorWindowDetails(snapshot)
  const sides=doors.showRear||windows.showRear?["左前","右前","左后","右后"]:["左侧","右侧"]
  if(!doors.parts&&!windows.parts)return null
  const margin=width<298?10:18
  const stacked=largeType&&width<432
  const maxHeight=sides.length===2?176:220
  const w=stacked?88:Math.min(maxHeight*126/240,Math.max(50,width-2*margin-150))
  const h=w*240/126
  const column=(right:boolean)=>{
    const alignment=right?"trailing":"leading"
    return <VStack spacing={largeType?12:0} alignment={alignment} frame={{maxWidth:Infinity,alignment}}>
      {(right?[1,3]:[0,2]).slice(0,sides.length/2).map(i=>{
        const key=positions[i]
        const values=[{label:"车门",state:doors.parts?.[key],present:!!doors.parts},
          {label:"车窗",state:windows.parts?.[key],present:!!windows.parts}].filter(v=>v.present)
        const warning=values.some(v=>v.state==="open")
        const closed=values.every(v=>v.state==="closed")
        return <VStack key={key} alignment={alignment} spacing={4}
          accessibilityLabel={sides[i]+values.map(v=>v.label+stateText(v.state??"unknown")).join("，")}
          frame={{maxWidth:Infinity,minHeight:stacked?0:Math.max(76,h/2-4),alignment}}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle={warning?attention:"label"}>{sides[i]}</Text>
          {closed?<Text font="footnote" fontWeight="medium" foregroundStyle={data.current?green:muted}
            multilineTextAlignment={alignment}>{values.length===2?"门窗已关":values[0].label+"已关"}</Text>:
          values.map(v=><Text key={v.label} font="footnote" fontWeight={v.state==="open"?"semibold":"regular"}
              foregroundStyle={stateColor(v.state??"unknown",data.current)} multilineTextAlignment={alignment}>
            {v.label+(v.state==="closed"?"已关":v.state==="open"?"未关":"未知")}
          </Text>)}
        </VStack>
      })}
    </VStack>
  }
  const drawing=<SVG code={accessMarkup(snapshot)} resizable scaleToFit renderingMode="original" accessibilityHidden
    frame={{width:w,height:h}}/>
  // 辅助字号下让读数独占车图下方两列，左右与前后方位保持一致。
  return <VStack spacing={12} frame={{maxWidth:Infinity}} padding={{horizontal:margin,vertical:5}}>
    {stacked?drawing:null}
    <HStack spacing={stacked?12:3} alignment={stacked?"top":"center"} frame={{maxWidth:Infinity}}>
      {column(false)}
      {!stacked?drawing:null}
      {column(true)}
    </HStack>
  </VStack>
}

function AccessFooter({detail,width,largeType}:{detail:Detail;width:number;largeType:boolean}) {
  const {snapshot,data}=detail
  const {doors,windows}=doorWindowDetails(snapshot)
  const a=snapshot.access
  const cells:Entry[]=[]
  const add=(label:string,icon:string,state:KnownState)=>{
    cells.push({label,icon,value:stateText(state),color:stateColor(state,data.current)})
  }
  if (!snapshot.driving && (a.lock!=="unknown"||doors.parts||windows.parts||doors.state!=="unknown"||windows.state!=="unknown")) {
    const lock=lockInfo(snapshot)
    cells.push({label:"车锁",icon:lock.unknown?"lock.slash":lock.locked?"lock":"lock.open",
      value:lock.unknown?"未知":data.current?lock.text:"上次"+lock.text,
      color:lock.unknown?muted:lock.locked?(data.current?green:muted):attention})
  }
  if (!doors.parts&&(doors.state!=="unknown"||windows.state!=="unknown"))add("车门","car.top.door.front.left.open",doors.state)
  if (!windows.parts&&(windows.state!=="unknown"||doors.state!=="unknown"))add("车窗","car.window.left",windows.state)
  if(a.roof==="open"||a.roof==="closed")add("天窗","rectangle.split.3x1",a.roof)
  if(a.hood==="open"||a.hood==="closed")add("引擎盖","car.side.front.open",a.hood)
  if(a.trunk==="open"||a.trunk==="closed")add("后备箱","car.side.rear.open",a.trunk)
  const partial=[doors.summaryOnlyOpen&&doors.parts?"车门":"",windows.summaryOnlyOpen&&windows.parts?"车窗":""].filter(Boolean)
  if(!cells.length&&!partial.length)return null
  const columns=largeType?2:cells.length>(width<286?3:4)?Math.ceil(cells.length/2):Math.max(cells.length,1)
  const rows:Entry[][]=[]
  for(let i=0;i<cells.length;i+=columns)rows.push(cells.slice(i,i+columns))
  return <VStack spacing={12} padding={{top:4,bottom:16,horizontal:12}}>
    {partial.length?<Text font="footnote" foregroundStyle={attention}>{"有"+partial.join("、")+"未关闭，车辆未指明位置。"}</Text>:null}
    {rows.map((row,i)=><VStack key={i} spacing={12}>
      <Line/>
      <HStack spacing={3} frame={{maxWidth:Infinity}}>
        {row.map(e=><VStack key={e.label} spacing={4} frame={{maxWidth:Infinity}} accessibilityLabel={e.label+"，"+e.value}>
          <Text font="caption" foregroundStyle={muted} multilineTextAlignment="center">{e.label}</Text>
          <Text font="footnote" fontWeight="medium" foregroundStyle={e.color}
            multilineTextAlignment="center">{e.value}</Text>
        </VStack>)}
      </HStack>
    </VStack>)}
  </VStack>
}

function energyCard(detail:Detail) {
  const {snapshot,data}=detail
  const {energy:e,charging}=snapshot
  const power=e.type==="unknown"?"":e.type==="electric"?"纯电车":e.type==="hybrid"?"混动车":e.mildHybrid?"燃油车（48V 轻混）":"燃油车"
  const figures:{label:string;value:string}[]=[]
  const extra:{label:string;value:string}[]=[]
  if(data.amount)figures.push({label:data.electric?"电量":"油量",value:data.amount})
  if(data.secondaryOil)figures.push({label:"油量",value:data.secondaryOil})
  if(data.range!=null)figures.push({label:"剩余续航",value:data.range+" km"})
  for(const r of data.metrics)extra.push({label:r.label,value:[r.value,r.unit].filter(Boolean).join(" ")})
  if(charging&&charging.state!=="unknown")extra.push({label:"充电状态",value:chargingLabel(charging.state)})
  const target=charging?.targetPercent
  if(target!=null&&target>=0&&target<=100)extra.push({label:"充电目标",value:target+"%"})
  if(!figures.length&&!extra.length&&!power)return null
  return <VStack alignment="leading" spacing={12} padding={16} frame={wide} background={detail.panel} clipShape={card}>
    <HStack spacing={8} frame={wide}>
      <Text font="headline">能源与里程</Text>
      <Spacer minLength={1}/>
      {power?<Text font="footnote" foregroundStyle={muted}>{power}</Text>:null}
    </HStack>
    {figures.length?<HStack spacing={6} frame={wide}>
      {figures.map((item,i)=><VStack key={item.label} spacing={4} alignment={i?"trailing":"leading"}
        frame={{maxWidth:Infinity,alignment:i?"trailing":"leading"}}>
        <Text font="caption" foregroundStyle={muted}>{item.label}</Text>
        <Text font={figures.length>2?20:25} fontWeight="semibold" lineLimit={1} minScaleFactor={0.63}
          foregroundStyle={!i&&data.amount?detail.accent:"label"} monospacedDigit>{item.value}</Text>
      </VStack>)}
    </HStack>:null}
    {data.level!=null?<ProgressView value={data.level} total={100} progressViewStyle="linear"
      tint={detail.accent} frame={{maxWidth:Infinity}} accessibilityHidden/>:extra.length?<Line/>:null}
    {extra.length?<VStack spacing={9}>
      {extra.map(e=><HStack key={e.label} spacing={8} frame={wide}>
        <Text font="footnote" foregroundStyle={muted}>{e.label}</Text>
        <Spacer minLength={1}/>
        <Text font="subheadline" fontWeight="medium" multilineTextAlignment="trailing" monospacedDigit>{e.value}</Text>
      </HStack>)}
    </VStack>:null}
  </VStack>
}


function Notices({detail,tires=false}:{detail:Detail;tires?:boolean}) {
  const checks=detail.data.checks.filter(c=>!tires||tireNotice(c))
  if (!checks.length) return null
  return <VStack alignment="leading" spacing={10} padding={15} frame={wide} background={detail.panel} clipShape={card}>
    {checks.map((c,i)=><HStack key={c.id+i} alignment="top" spacing={9}>
      <Image systemName={c.severity==="info"?"info.circle":"exclamationmark.triangle.fill"}
        foregroundStyle={c.severity==="info"?detail.accent:attention} font="body"/>
      <VStack alignment="leading" spacing={3}>
        <Text font="subheadline" fontWeight="semibold">{c.title||"车辆提示"}</Text>
        {c.detail&&c.title!==c.detail?<Text font="footnote" foregroundStyle={muted}>{c.detail}</Text>:null}
      </VStack>
    </HStack>)}
  </VStack>
}

export function StatusDetailsPage({showClose=false}:PageProps) {
  const detail=useDetails()
  const {snapshot,data}=detail
  const history=data.pending||data.failed
  const {doors,windows}=doorWindowDetails(snapshot)
  const access=snapshot.access
  const issue=data.issue||data.checks.find(c=>c.severity!=="info")?.title||
    doors.message||windows.message||(data.tireAlert?"轮胎气压异常":
      access.roof==="open"?"天窗未关闭":access.hood==="open"?"引擎盖未关闭":access.trunk==="open"?"后备箱未关闭":
      !snapshot.driving&&access.lock==="unlocked"?"车辆未锁":"")
  const title=issue||(history?"数据待更新":snapshot.driving?"行驶中":data.complete?"已上锁 · 门窗已关":
    data.safe?"门窗已关":data.showStatus?"部分状态未知":"暂无安全状态")
  const healthy=!history&&!issue&&data.safe
  const energy=energyCard(detail)
  return <Page detail={detail} title="车辆状态" close={showClose}
    columns={!data.unavailable&&!!(energy||data.checks.length)}
    content={({width,split,largeType})=>{
      if(data.unavailable)return <Empty detail={detail} icon="car" title="暂无车况数据"/>
      const column=split?(width-16)/2:width
      const vehicle=<VStack alignment="leading" spacing={0} padding={{bottom:data.showStatus?0:7}}
        frame={{width:column,alignment:"leading"}} background={detail.hero} clipShape={card}>
        <Summary detail={detail} showReport title={(history?"上次记录 · ":"")+title}
          icon={issue?"exclamationmark.triangle.fill":healthy?"checkmark.shield.fill":snapshot.driving?"car.fill":"clock"}
          color={issue?attention:healthy?green:detail.accent}/>
        {data.showStatus?<AccessFigure detail={detail} width={column} largeType={largeType}/>:null}
        {data.showStatus?<AccessFooter detail={detail} width={column} largeType={largeType}/>:null}
      </VStack>
      const notices=<Notices detail={detail}/>
      return split?<HStack alignment="top" spacing={16}>
        {vehicle}
        <VStack alignment="leading" spacing={13} frame={{width:column,alignment:"leading"}}>
          {notices}{energy}
        </VStack>
      </HStack>:<VStack alignment="leading" spacing={13}>{vehicle}{notices}{energy}</VStack>
    }}/>
}

const wheelNames=["左前","右前","左后","右后"]
function TireColumn({data,right=false,half}:{data:DashboardData;right?:boolean;half:number}) {
  const alignment=right?"trailing":"leading"
  return <VStack alignment={alignment} spacing={8} frame={{maxWidth:Infinity,alignment}}>
    {(right?[1,3]:[0,2]).map(i=>{
      const status=wheelStatus(data,i)
      const warning=status==="warning"
      const bar=data.pressure[i]
      const target=data.wheels[i]?.targetBar
      const label=warning?"异常":status==="normal"?"正常":data.pending||data.failed?"上次":"未知"
      return <VStack key={wheelNames[i]} spacing={4} alignment={alignment}
        frame={{minHeight:half,maxWidth:Infinity,alignment}}>
        <Text font="footnote" multilineTextAlignment={alignment} fontWeight="medium" foregroundStyle={warning?attention:status==="normal"?green:muted}>
          {wheelNames[i]+" · "+label}
        </Text>
        {bar!=null?<HStack spacing={3} alignment="firstTextBaseline">
          <Text font={half<95?22:27} fontWeight="semibold" monospacedDigit foregroundStyle={warning?attention:"label"}
            lineLimit={1} minScaleFactor={0.65}>{bar}</Text>
          <Text font="caption" foregroundStyle={muted}>bar</Text>
        </HStack>:<Text font="title2" foregroundStyle={muted}>—</Text>}
        {target!=null&&target>0&&Number.isFinite(target)?
          <Text font="caption" foregroundStyle={muted} multilineTextAlignment={alignment}
            monospacedDigit>{"建议 "+target.toFixed(1)+" bar"}</Text>:null}
      </VStack>
    })}
  </VStack>
}

export function TireDetailsPage({showClose=false}:PageProps={}) {
  const detail=useDetails()
  const {data}=detail
  const history=data.pending||data.failed
  const warning=wheelNames.filter((_,i)=>wheelStatus(data,i)==="warning")
  const healthy=wheelNames.every((_,i)=>wheelStatus(data,i)==="normal")
  const notice=data.checks.some(c=>c.severity!=="info"&&tireNotice(c))
  const title=warning.length?warning.join("、")+"胎压异常":notice?"请检查轮胎":history?"胎压待更新":healthy?"四轮胎压正常":"部分胎压未知"
  return <Page detail={detail} title="四轮胎压" close={showClose} limit={480} content={({width,largeType})=>{
    const margin=width<300?10:15
    const stacked=largeType&&width<432
    const w=stacked?88:Math.min(126,Math.max(52,width-2*margin-158))
    const h=w*240/126
    const half=stacked?100:Math.max(78,h/2)
    const drawing=<SVG code={chassisMarkup(data)} resizable renderingMode="original" scaleToFit
      frame={{width:w,height:h}} accessibilityHidden/>
    return <VStack alignment="leading" spacing={13} frame={wide}>
      {data.showTires?<VStack spacing={0} alignment="leading" frame={wide} background={detail.hero} clipShape={card}>
        <Summary detail={detail} icon="tirepressure" color={warning.length||notice?attention:healthy?green:detail.accent}
          title={(history?"上次记录 · ":"")+title}/>
        <VStack spacing={12} frame={{maxWidth:Infinity}} padding={{horizontal:margin,top:5,bottom:14}}>
          {stacked?drawing:null}
          <HStack spacing={stacked?12:4} alignment={stacked?"top":"center"} frame={{maxWidth:Infinity}}>
            <TireColumn data={data} half={half}/>
            {!stacked?drawing:null}
            <TireColumn data={data} half={half} right/>
          </HStack>
        </VStack>
      </VStack>:<Empty detail={detail} icon="tirepressure" title="暂无胎压数据"/>}
      <Notices detail={detail} tires/>
    </VStack>
  }}/>
}

function VehicleMap({snapshot,location,height,preview=false}:{
  snapshot:VehicleSnapshot;location:Position;height:number;preview?:boolean
}) {
  const {latitude,longitude}=location
  const center={latitude,longitude}
  const region=()=>MapCameraPosition.region({center,span:{latitudeDelta:0.002,longitudeDelta:0.002}})
  const camera=useObservable<MapCameraPosition>(region())
  useEffect(()=>{camera.setValue(region())},[latitude,longitude])
  return <Map cameraPosition={camera} allowsHitTesting={!preview} annotationTitles={preview?"hidden":"automatic"}
    mapStyle={{style:"standard",showsTraffic:!preview}} frame={{height}}>
    <Marker title={snapshot.identity.displayName} coordinate={center} systemImage="car.fill"
      tint={homeStyle()==="C"?"#047876":"#1366EA"}/>
  </Map>
}

export function LocationMapCard({snapshot,location,observed,width}:{
  snapshot:VehicleSnapshot;location:Position;observed:string;width:number
}) {
  if (loadSettings().privacyMode||snapshot.source==="unavailable"||
    !Number.isFinite(location.latitude)||Math.abs(location.latitude)>90||
    !Number.isFinite(location.longitude)||Math.abs(location.longitude)>180) return null
  const ui=useLook()
  // 只有脚本使用这组高度。按实际内容栏宽度计算，展开后取右栏而非全屏。
  const height=Math.min(370,Math.max(184,Math.round(width*.72)))
  const caption=[snapshot.driving?"上次车辆位置":"上次停车位置",observed].filter(Boolean).join(" · ")
  const address=location.address?.trim()
  return <VStack alignment="leading" spacing={8} frame={wide}>
    <Text font="headline">车辆位置</Text>
    <NavigationLink destination={<LocationPage/>} buttonStyle="plain"
      accessibilityLabel={[address,caption].filter(Boolean).join("，")} accessibilityHint="查看位置详情">
      <VStack alignment="leading" spacing={0} frame={wide} background={ui.panel} clipShape={card} contentShape="rect">
        <VehicleMap snapshot={snapshot} location={location} height={height} preview/>
        <HStack spacing={10} padding={{horizontal:14,vertical:12}} frame={wide}>
          <Image systemName="mappin.and.ellipse" font="body" foregroundStyle={ui.accent}/>
          <VStack alignment="leading" spacing={4} frame={wide}>
            {address?<Text font="subheadline" fontWeight="semibold" foregroundStyle={ui.ink}
              lineLimit={2} multilineTextAlignment="leading">{address}</Text>:null}
            <Text font={address?"footnote":"subheadline"} foregroundStyle={address?ui.muted:ui.ink}>{caption}</Text>
          </VStack>
          <Image systemName="chevron.right" font="caption" foregroundStyle={muted}/>
        </HStack>
      </VStack>
    </NavigationLink>
  </VStack>
}

export function LocationPage({showClose=false}:PageProps) {
  const detail=useDetails()
  const {snapshot,data,settings}=detail
  const {location}=data
  const [updating,setUpdating]=useState(false)
  const updateMap=async()=>{
    if (!location||updating||loadSettings().privacyMode) return
    setUpdating(true)
    let ok=false
    try {
      ok=await refreshMapSnapshot(location.latitude,location.longitude,snapshot.identity.displayName,snapshot.vin)
    } catch { ok=false }
    finally { setUpdating(false) }
    void Dialog.alert({title:ok?"已更新":"更新失败",buttonLabel:"好",
      message:ok?"已请求刷新大号组件，显示时间由系统安排。":"暂时无法加载地图，请检查网络后重试。"})
  }
  const open=()=>{
    if (!location||loadSettings().privacyMode) return
    const ll=location.latitude+","+location.longitude
    void Safari.openURL("maps://?ll="+ll+"&q="+encodeURIComponent(snapshot.identity.displayName)+"&z=16")
  }
  const update=location?<Button title="更新组件地图" systemImage="arrow.triangle.2.circlepath"
    accessibilityLabel="更新组件地图" foregroundStyle={detail.accent} disabled={updating} action={()=>void updateMap()}/>:undefined
  return <Page title={snapshot.driving?"车辆位置":"上次停车位置"} detail={detail} close={showClose} trailing={update} limit={760}
    content={({width,viewportHeight,largeType})=>{
      if(!location)return <Empty detail={detail} icon={settings.privacyMode?"eye.slash":"location.slash"}
        title={settings.privacyMode?"隐私模式已隐藏位置":"位置不可用"}/>
      // 宽而矮的窗口让地址和操作留在地图旁，避免地图占满可滚动区域。
      const beside=width>=600&&viewportHeight<530&&!largeType
      const height=beside?Math.max(230,Math.min(430,Math.round(viewportHeight)-36)):
        Math.max(254,Math.min(628,Math.max(368,Math.round(width*1.18)),Math.round(viewportHeight*.72)))
      const map=<VehicleMap snapshot={snapshot} location={location} height={height}/>
      const address=displayAddress(snapshot,false).trim()||"地址不可用"
      // 窄栏中把末尾的楼层或地标注释放在次行，避免右括号超出卡片。
      const narrow=largeType||(beside?width*.42:width)<332
      const title=narrow?address.replace(/(.)([（(][^()（）]+[）)])$/u,"$1\n$2"):address
      const info=<VStack alignment="leading" spacing={14} frame={{...wide,minHeight:beside?height-24:0}} padding={{top:16,horizontal:16,bottom:8}}>
        <VStack alignment="leading" spacing={6}>
          <Text font="headline" frame={wide} multilineTextAlignment="leading" accessibilityLabel={address}>{title}</Text>
          <Text font="footnote" foregroundStyle={muted}>{[
            snapshot.source==="fixture"?"演示位置":"",
            data.locationTime?"位置上报 "+data.locationTime:"位置上报时间未知",
          ].filter(Boolean).join(" · ")}</Text>
        </VStack>
        <Line/>
        <Button action={open} buttonStyle="plain" accessibilityLabel="在 Apple 地图中打开">
          <HStack spacing={9} frame={{maxWidth:Infinity,minHeight:44}} foregroundStyle={detail.accent} contentShape="rect">
            <Image systemName="map.fill" font="body"/>
            <Text font="body" fontWeight="medium">{largeType||width<320?"打开地图":"在 Apple 地图中打开"}</Text>
            <Spacer minLength={1}/>
            <Image systemName="arrow.up.right" font="footnote"/>
          </HStack>
        </Button>
      </VStack>
      if(beside)return <HStack alignment="top" spacing={0} frame={wide} background={detail.hero} clipShape={card}>
        <VStack spacing={0} frame={{width:Math.floor(width*.58)}}>{map}</VStack>
        {info}
      </HStack>
      return <VStack alignment="leading" spacing={0} frame={wide} background={detail.hero} clipShape={card}>
        {map}
        {info}
      </VStack>
    }}/>
}
