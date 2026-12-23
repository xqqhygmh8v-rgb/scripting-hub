// 桌面刷新时间保持右下对齐，点击区域向卡片内部扩展。
import { Button, HStack, Image, Text } from "scripting"
import { RefreshTelecomIntent } from "../app_intents"
import { desktopPalette } from "../theme"

export function RefreshFooter(props: { time: string; accountId?: string; status?: string }) {
  const palette = desktopPalette()
  const color = props.status ? palette.warning : palette.time
  return (
    <Button intent={RefreshTelecomIntent({ accountId: props.accountId ?? "" })} buttonStyle="plain"
      contentShape={{ kind: "interaction", shape: "rect" }}>
      <HStack spacing={3} padding={{ trailing: 11, bottom: 6 }}
        frame={{ width: props.status ? 108 : 76, height: 44, alignment: "bottomTrailing" }}
        contentShape={{ kind: "interaction", shape: "rect" }}>
        <Image systemName="arrow.triangle.2.circlepath" font={9} foregroundStyle={color} frame={{ width: 12, height: 12 }} />
        <Text font={9} monospacedDigit foregroundStyle={color} lineLimit={1} minScaleFactor={0.8}>
          {props.status ? `${props.status} · ${props.time}` : props.time}
        </Text>
      </HStack>
    </Button>
  )
}
