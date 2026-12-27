import { GeometryReader, HStack, Image, Map, Marker, Picker, Spacer, Text, VStack, Widget, ZStack,
  type Color, type WidgetFamily, useColorScheme, useObservable, useRef, useState } from "scripting"
import { HOLIDAY_IDS, holidayLabel, isHolidayId } from "./holiday-themes"
import { setLabLayout } from "./lab-settings"
import { hasHolidaySet } from "./lab-remote"
import { currentThemePreview, DashboardPreview, type PreviewData } from "./appearance-preview"
import { LabBoard, LabReadings, LabMapBlend, labScene, labPreviewScene, sceneImages } from "./lab-board"
import { isLoginRequired } from "./refresh"
import { useLook } from "./lab-visual"
import { LockPreview } from "./lab-lock-preview"
import { widgetImageQuality } from "./storage"
import { loadWidgetCar, loadWidgetLogo } from "./widget-images"

type Theme=ReturnType<typeof currentThemePreview>
type Format="small"|"wide"|"large"|"lock"

// 只在选中大号时挂载地图。隐私模式、位置缺失和无效坐标均不创建地图。
function PreviewMap({data,scene}:{data:PreviewData;scene:ReturnType<typeof labScene>}) {
  const p=data.snapshot.location
  const hidden=data.settings.privacyMode
  if(hidden||data.snapshot.source==="unavailable"||!p||!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)
      ||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180){
    return <VStack spacing={6} frame={{maxWidth:Infinity,maxHeight:Infinity}}>
      <Image systemName={hidden?"eye.slash":"map"} font={19}/>
      <Text font="caption">{hidden?"地图已隐藏":"位置不可用"}</Text>
    </VStack>
  }
  const pin=<PinnedMap key={p.latitude+"-"+p.longitude} latitude={p.latitude} longitude={p.longitude}/>
  return scene?<LabMapBlend resolved={scene} mapView={pin}/>:pin
}
function PinnedMap({latitude,longitude}:{latitude:number;longitude:number}) {
  const center={latitude,longitude}
  const camera=useObservable(MapCameraPosition.region({center,span:{latitudeDelta:0.002,longitudeDelta:0.002}}))
  return <Map cameraPosition={camera} annotationTitles="hidden" allowsHitTesting={false}
    mapStyle={{style:"standard",showsTraffic:false}} frame={{maxWidth:Infinity,maxHeight:Infinity}}>
    <Marker title="车辆" coordinate={center} systemImage="car.fill" tint="#1366EA"/>
  </Map>
}

function DesktopPreview({data,theme,format,scheme,availableWidth}:{scheme:"light"|"dark";data:PreviewData;theme:Theme;format:Format;availableWidth:number}) {
  const small=format==="small", large=format==="large"
  const quality=widgetImageQuality()
  const scene=theme?labPreviewScene({...theme,small,large,quality},scheme):null
  if(theme&&!scene)return <Text font="footnote">主题资源暂不可用，请重新下载。</Text>
  const {snapshot,settings}=data
  const need=scene?sceneImages(scene):null
  const source=scene?{snapshot,settings,failed:isLoginRequired(),car:need?.car?loadWidgetCar(snapshot.vin,undefined,quality):null,
    logo:need?.logo?loadWidgetLogo(snapshot.vin,undefined,quality):null}:null
  const ratio=small?1:large?338/354:338/158
  const base=small?158:338
  const baseHeight=base/ratio
  // 列表纵向提案可能只有 10pt。先用普通容器占高，再读取行宽等比绘制。
  const limit=Math.min(small?164:380,availableWidth)
  const height=Math.ceil(limit/ratio)
  return <VStack spacing={0} frame={{height}}>
    <GeometryReader>
    {({size})=>{
      if(!Number.isFinite(size.width)||size.width<=0)return <HStack/>
      const width=Math.min(size.width,limit)
      return <ZStack frame={{width:size.width,height}} clipped allowsHitTesting={false}>
        <VStack spacing={0} frame={{width:base,height:baseHeight,alignment:"top"}}
          background={scene?scene.scene.paper as Color:"secondarySystemBackground"}
          foregroundStyle={scene?scene.scene.ink as Color:"secondaryLabel"}
          clipShape={{type:"rect",cornerRadius:22,style:"continuous"}} scaleEffect={width/base}>
          {source&&scene?<LabBoard resolved={scene} source={source} width={base} height={158}/>:
            <DashboardPreview data={data} variant={small?"small":"wide"} width={base} squareEdges={large}/>}
          {large&&source&&scene?<LabReadings resolved={scene} source={source}/>:null}
          {large?<PreviewMap data={data} scene={scene}/>:null}
        </VStack>
      </ZStack>
    }}
    </GeometryReader>
  </VStack>
}

// 实时预览只有这一处。点击内容可查看系统原生预览，尺寸和配色只作预览，布局按当前主题保存。
export function WidgetPreview({data,active,availableWidth=338,onLayoutSaved}:{data:PreviewData;active:Theme;availableWidth?:number;onLayoutSaved?:()=>void}) {
  const ui=useLook()
  const [format,setFormat]=useState<Format>("wide")
  const [selection,setSelection]=useState("auto")
  const [tone,setTone]=useState("auto")
  const [error,setError]=useState("")
  const presenting=useRef(false)
  const holidays=hasHolidaySet()?HOLIDAY_IDS:[]
  const lock=format==="lock"
  const names:Record<string,string>={auto:"当前外观"}
  if(holidays.length||(!lock&&active))names.normal="普通外观"
  for(const id of holidays)names[id]=holidayLabel(id)
  const selected=names[selection]?selection:"auto"
  const current=selected==="auto"?active:currentThemePreview(data.settings,selected)
  const forced=!lock&&(tone==="light"||tone==="dark")?tone:undefined
  const system=useColorScheme()
  const scheme=forced??(data.settings.alwaysDarkBackground?"dark":current&&current.mode!=="auto"?current.mode:system)
  const theme:Theme=current && (forced||data.settings.alwaysDarkBackground)?{...current,mode:scheme}:current
  const previewData=forced?{...data,settings:{...data.settings,alwaysDarkBackground:forced==="dark"}}:data
  const present=async(family:WidgetFamily)=>{
    if(presenting.current)return
    const options:Record<string,string>={}
    for(const id of Object.keys(names))options[names[id]]=JSON.stringify({holidayPreview:id,appearancePreview:forced})
    presenting.current=true
    setError("")
    try {await Widget.preview({family,parameters:{options,default:names[selected]}})}
    catch {setError("系统预览打开失败，请轻点预览图重试。")}
    finally {presenting.current=false}
  }
  const enlarge=()=>void present(format==="small"?"systemSmall":format==="large"?"systemLarge":"systemMedium")
  return <VStack spacing={10} frame={{maxWidth:Infinity}}>
    <Picker title="预览尺寸" labelsHidden pickerStyle="segmented" value={format} onChanged={(v:string)=>{
      if(v==="small"||v==="wide"||v==="large"||v==="lock"){setFormat(v);setError("")}
    }}>
      <Text tag="small">小号</Text><Text tag="wide">中号</Text><Text tag="large">大号</Text><Text tag="lock">锁屏</Text>
    </Picker>
    {lock?<LockPreview data={data} loginRequired={isLoginRequired()} holiday={current&&isHolidayId(current.id)?current.id:null} present={present}/>:
      <VStack frame={{maxWidth:Infinity}} contentShape="rect" onTapGesture={enlarge}
        accessibilityLabel="查看系统组件预览" accessibilityAction={enlarge} environments={{colorScheme:scheme}}>
        <DesktopPreview scheme={scheme} availableWidth={availableWidth} data={previewData} theme={theme} format={format}/>
      </VStack>}
    {current&&!lock&&onLayoutSaved?<Picker title="主题布局" pickerStyle="segmented" labelsHidden
      accessibilityLabel={isHolidayId(current.id)?"整套节日布局":"当前主题布局"}
      value={current.layout} onChanged={(v:string)=>{
        // 连点时同一回调可能仍持有第一帧的布局，不能据此忽略最后一次切回。
        if(v!=="classic"&&v!=="signature"&&v!=="tires")return
        try{setLabLayout(current.id,v,onLayoutSaved);setError("")}
        catch{setError("布局未保存，请重试。")}
      }}>
      <Text tag="classic">经典布局</Text><Text tag="signature">个性布局</Text><Text tag="tires">胎压布局</Text>
    </Picker>:null}
    {names.normal||!lock?<HStack spacing={4} frame={{maxWidth:Infinity}} tint={ui.muted}>
      {names.normal?<Picker title="预览外观" pickerStyle="menu" labelsHidden value={selected}
        onChanged={setSelection} font="footnote">
        {Object.keys(names).map(id=><Text key={id} tag={id}>{names[id]}</Text>)}
      </Picker>:null}
      {names.normal&&!lock?<Spacer minLength={2}/>:null}
      {!lock?<Picker title="桌面配色" pickerStyle="menu" labelsHidden value={tone} onChanged={setTone} font="footnote">
        <Text tag="auto">当前配色</Text><Text tag="light">浅色</Text><Text tag="dark">深色</Text>
      </Picker>:null}
    </HStack>:null}
    {current&&isHolidayId(current.id)&&!lock&&onLayoutSaved?<Text font="footnote" foregroundStyle={ui.muted}>{active && isHolidayId(active.id) ? "布局应用于整套节日主题" : "当前仅预览节日主题。启用节日主题后，桌面才会使用这套布局。"}</Text>:null}
    {error?<Text font="footnote" foregroundStyle={ui.warning}>{error}</Text>:null}
  </VStack>
}
