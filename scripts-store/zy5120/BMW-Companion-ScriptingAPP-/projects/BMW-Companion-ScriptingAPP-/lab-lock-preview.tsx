import { GeometryReader, HStack, Text, VStack, type WidgetFamily } from "scripting"
import type { PreviewData } from "./appearance-preview"
import type { HolidayId } from "./holiday-calendar"
import { LockScreenWidget } from "./lock-screen"

type Props = {
  data: PreviewData
  holiday?: HolidayId | null
  loginRequired?: boolean
  present: (family: WidgetFamily) => void
}
const names = { accessoryInline: "单行", accessoryCircular: "圆形", accessoryRectangular: "矩形" }
const height = 192

export function LockPreview({ data, holiday, present, loginRequired }: Props) {
  const now = new Date()
  const clock = [now.getHours(), now.getMinutes()].map(v => String(v).padStart(2, "0")).join(":")
  const { settings, snapshot } = data
  // 画面复用锁屏组件。预览中的子视图不接收点击，只有外层热区打开对应尺寸。
  const face = (family: keyof typeof names, width: number, h: number) => {
    const frame = { width, height: h }
    const open = () => present(family)
    return <HStack spacing={0} frame={frame} contentShape="rect" onTapGesture={open}
      accessibilityElement="ignore" accessibilityAddTraits="isButton" accessibilityAction={open}
      accessibilityLabel={"预览" + names[family] + "锁屏组件"}>
      <VStack spacing={0} frame={frame} allowsHitTesting={false}>
        <LockScreenWidget family={family} url="" loginRequired={loginRequired} snapshot={snapshot} holiday={holiday}
          privacy={settings.privacyMode} interval={settings.refreshIntervalMinutes}/>
      </VStack>
    </HStack>
  }

  return <VStack spacing={0} frame={{height}}>
    <GeometryReader>
    {({size}) => {
      const width = Math.min(size.width, 350)
      if (!Number.isFinite(width) || width <= 0) return <HStack/>
      const gap = width < 260 ? 8 : 16
      const scale = Math.min(1.06, Math.max(0, width - gap - 16) / 232)
      const diameter = 72 * scale
      return <HStack spacing={0} frame={{width:size.width,height}}>
        <VStack spacing={0} frame={{width,height}} environments={{colorScheme:"dark"}}
          foregroundStyle="#F3FAFF" tint="#F3FAFF"
          background={{colors:["#172C4C","#315975","#1B344F","#0D1C31"],startPoint:"topLeading",endPoint:"bottomTrailing"}}
          clipShape={{type:"rect",cornerRadius:20,style:"continuous"}}>
          <VStack spacing={0} labelStyle="titleAndIcon" font={14} fontWeight="semibold" lineLimit={1} minScaleFactor={0.72}>
            {face("accessoryInline",Math.max(0,width-20),44)}
          </VStack>
          <Text font={55} fontWeight="semibold" monospacedDigit foregroundStyle="#DFEFFB" lineLimit={1}
            frame={{height:54}} offset={{x:0,y:-6}} accessibilityHidden>{clock}</Text>
          <HStack spacing={gap} frame={{height:84}}>
            {face("accessoryCircular",diameter,diameter)}
            {face("accessoryRectangular",160*scale,diameter)}
          </HStack>
        </VStack>
      </HStack>
    }}
    </GeometryReader>
  </VStack>
}
