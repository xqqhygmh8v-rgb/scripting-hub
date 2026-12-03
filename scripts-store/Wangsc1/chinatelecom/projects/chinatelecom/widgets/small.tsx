// widgets/small.tsx — 小号小组件（2×2，一体化无套框进度清单）

import { HStack, Image, Spacer, Text, VStack } from "scripting"
import {
  BLUE,
  FG,
  LinearBar,
  RED,
  SUB,
  TelecomLogo,
  ThinDivider,
  WIDGET_BG,
  metricThemes,
  type MetricTheme,
} from "../theme"
import { HeaderRefreshButton } from "./refreshButton"

export type SmallCardProps = {
  accountId?: string
  feeTitle: string
  feeBalance: string
  isArrear?: boolean
  updateTime: string

  totalFlowLabel: string
  totalFlowValue: string
  totalFlowUnit: string
  totalFlowRatio: number

  flowLabel: string
  flowValue: string
  flowUnit: string
  flowRatio: number

  otherFlowLabel?: string
  otherFlowValue?: string
  otherFlowUnit?: string
  otherFlowRatio?: number

  voiceLabel: string
  voiceValue: string
  voiceUnit: string
  voiceRatio: number

  smallMiniBarUseTotalFlow?: boolean
}

export function SmallLayout(props: SmallCardProps) {
  const useTotal = !!props.smallMiniBarUseTotalFlow
  const hasOther = !!(props.otherFlowLabel && props.otherFlowValue != null)
  const showOther = !useTotal && hasOther
  const feeAccent = props.isArrear ? RED : BLUE

  const flowLabel = useTotal ? props.totalFlowLabel : props.flowLabel
  const flowVal = `${useTotal ? props.totalFlowValue : props.flowValue}${useTotal ? props.totalFlowUnit : props.flowUnit}`
  const flowRatio = useTotal ? props.totalFlowRatio : props.flowRatio
  const otherVal = `${props.otherFlowValue ?? "0"}${props.otherFlowUnit ?? "GB"}`
  const voiceVal = `${props.voiceValue}${props.voiceUnit}`

  const Row = (p: { label: string; value: string; ratio: number; theme: MetricTheme; dense: boolean }) => (
    <VStack alignment="leading" spacing={p.dense ? 2.5 : 3.5} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <Image systemName={p.theme.icon} font={p.dense ? 8.5 : 9.5} foregroundStyle={p.theme.tint} widgetAccentable />
        <Text font={p.dense ? 9.5 : 10.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.label}
        </Text>
        <Spacer minLength={2} />
        <Text
          font={p.dense ? 11 : 12}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={FG}
          lineLimit={1}
          minScaleFactor={0.65}
          fixedSize={{ horizontal: true, vertical: false }}
          widgetAccentable
        >
          {p.value}
        </Text>
      </HStack>
      <LinearBar ratio={p.ratio} tint={p.theme.tint} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={showOther ? 5 : 7}
      padding={{ horizontal: 14, vertical: 13 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" as any }}
      widgetBackground={WIDGET_BG}
    >
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <TelecomLogo size={16} />
        <Spacer minLength={2} />
        <HeaderRefreshButton time={props.updateTime} accountId={props.accountId} compact />
      </HStack>

      <HStack alignment="lastTextBaseline" spacing={2} frame={{ maxWidth: "infinity" }}>
        <Text font={12.5} fontWeight="bold" foregroundStyle={feeAccent} fixedSize>
          ¥
        </Text>
        <Text
          font={showOther ? 20 : 23}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={props.isArrear ? RED : FG}
          lineLimit={1}
          minScaleFactor={0.55}
          widgetAccentable
        >
          {props.feeBalance}
        </Text>
        <Text font={9.5} foregroundStyle={SUB} padding={{ leading: 2 }} lineLimit={1} fixedSize>
          {props.feeTitle}
        </Text>
        <Spacer minLength={0} />
      </HStack>

      <ThinDivider />

      <VStack alignment="leading" spacing={showOther ? 5 : 8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Spacer minLength={0} />
        <Row label={flowLabel} value={flowVal} ratio={flowRatio} theme={metricThemes.flow} dense={showOther} />
        {showOther ? (
          <Row
            label={props.otherFlowLabel || "定向流量"}
            value={otherVal}
            ratio={props.otherFlowRatio ?? 0}
            theme={metricThemes.flowDir}
            dense
          />
        ) : null}
        <Row label={props.voiceLabel} value={voiceVal} ratio={props.voiceRatio} theme={metricThemes.voice} dense={showOther} />
        <Spacer minLength={0} />
      </VStack>
    </VStack>
  )
}
