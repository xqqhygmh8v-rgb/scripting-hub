// widgets/small.tsx — 小号小组件（极简克制苹果原生风格，9 种样式）

import { Button, Gauge, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { RefreshTelecomIntent } from "../app_intents"
import type { SmallCardStyle } from "../settings"
import { clamp01, formatPercent } from "../telecomApi"
import {
  BLUE,
  FG,
  FrostedCard,
  MetricDot,
  SUB,
  SegBar,
  TelecomLogo,
  WIDGET_BG,
  metricThemes,
  type MetricTheme,
} from "../theme"

export type SmallCardProps = {
  feeTitle: string
  feeBalance: string
  feeUnit: string
  isArrear?: boolean
  updateTime: string
  sourceTag?: string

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

function RefreshStamp(props: { time: string }) {
  return (
    <Button intent={RefreshTelecomIntent(undefined)} buttonStyle="plain">
      <HStack alignment="center" spacing={2.5} fixedSize={{ horizontal: true, vertical: true }}>
        <Image systemName="arrow.triangle.2.circlepath" font={8} foregroundStyle={SUB} />
        <Text font={8.5} monospacedDigit foregroundStyle={SUB} lineLimit={1}>
          {props.time}
        </Text>
      </HStack>
    </Button>
  )
}

function SmallFrame(props: { children: any; time: string; showFooter?: boolean }) {
  const showFooter = props.showFooter !== false
  return (
    <ZStack
      padding={{ horizontal: 12, vertical: 10 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={WIDGET_BG}
    >
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ bottom: showFooter ? 12 : 0 }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" as any }}
      >
        {props.children}
      </VStack>
      {showFooter ? (
        <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <Spacer />
          <HStack offset={{ x: 2, y: 4 }}>
            <Spacer />
            <RefreshStamp time={props.time} />
          </HStack>
        </VStack>
      ) : null}
    </ZStack>
  )
}

function FeeHeroHeader(props: {
  feeTitle: string
  feeBalance: string
  isArrear?: boolean
  compact?: boolean
}) {
  const accent = props.isArrear ? metricThemes.danger.tint : BLUE
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" as any }}>
      <HStack alignment="center" spacing={5}>
        <TelecomLogo size={props.compact ? 15 : 17} />
        <Text font={10.5} fontWeight="semibold" foregroundStyle={SUB} lineLimit={1}>
          {props.feeTitle || "剩余话费"}
        </Text>
        <Spacer />
      </HStack>
      <HStack alignment="lastTextBaseline" spacing={1.5}>
        <Text font={props.compact ? 11 : 12.5} fontWeight="bold" foregroundStyle={accent} lineLimit={1}>
          ¥
        </Text>
        <Text
          font={props.compact ? 20 : 23}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={props.isArrear ? accent : FG}
          lineLimit={1}
          minScaleFactor={0.6}
        >
          {props.feeBalance}
        </Text>
      </HStack>
    </VStack>
  )
}

// ==================== 1. ProgressList（进度清单 · 默认） ====================

function ProgressListSmall(props: SmallCardProps) {
  const useTotal = !!props.smallMiniBarUseTotalFlow
  const hasOther = !!(props.otherFlowLabel && props.otherFlowValue != null)
  const showOther = !useTotal && hasOther

  const flowLabel = useTotal ? props.totalFlowLabel : props.flowLabel
  const flowValue = `${useTotal ? props.totalFlowValue : props.flowValue}${useTotal ? props.totalFlowUnit : props.flowUnit}`
  const flowRatio = useTotal ? props.totalFlowRatio : props.flowRatio
  const otherValue = `${props.otherFlowValue ?? "0"}${props.otherFlowUnit ?? "GB"}`
  const voiceValue = `${props.voiceValue}${props.voiceUnit}`

  const Row = (p: { label: string; value: string; ratio: number; theme: MetricTheme; dense: boolean }) => (
    <VStack alignment="leading" spacing={p.dense ? 2 : 3} frame={{ maxWidth: "infinity", alignment: "leading" as any }}>
      <HStack alignment="center" spacing={4}>
        <MetricDot color={p.theme.tint} size={4.5} />
        <Text font={p.dense ? 9 : 9.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.label}
        </Text>
        <Spacer />
        <Text font={p.dense ? 10.5 : 11.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>
          {p.value}
        </Text>
      </HStack>
      <SegBar ratio={p.ratio} accent={p.theme.tint} count={10} height={p.dense ? 3 : 3.5} monochromeBody />
    </VStack>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <FeeHeroHeader
        feeTitle={props.feeTitle}
        feeBalance={props.feeBalance}
        isArrear={props.isArrear}
        compact={showOther}
      />
      <Spacer minLength={5} />
      <FrostedCard
        cornerRadius={11}
        padding={showOther ? { horizontal: 8, vertical: 6 } : { horizontal: 9, vertical: 8 }}
        spacing={showOther ? 5 : 8}
      >
        <Row label={flowLabel} value={flowValue} ratio={flowRatio} theme={metricThemes.flow} dense={showOther} />
        {showOther ? (
          <Row
            label={props.otherFlowLabel || "定向流量"}
            value={otherValue}
            ratio={props.otherFlowRatio ?? 0}
            theme={metricThemes.flowDir}
            dense
          />
        ) : null}
        <Row label={props.voiceLabel} value={voiceValue} ratio={props.voiceRatio} theme={metricThemes.voice} dense={showOther} />
      </FrostedCard>
    </SmallFrame>
  )
}

// ==================== 2. CompactList（紧凑清单） ====================

function CompactListSmall(props: SmallCardProps) {
  const useTotal = !!props.smallMiniBarUseTotalFlow
  const hasOther = !!(props.otherFlowLabel && props.otherFlowValue != null)
  const showOther = !useTotal && hasOther

  const flowLabel = useTotal ? props.totalFlowLabel : props.flowLabel
  const flowValue = `${useTotal ? props.totalFlowValue : props.flowValue}${useTotal ? props.totalFlowUnit : props.flowUnit}`
  const otherValue = `${props.otherFlowValue ?? "0"}${props.otherFlowUnit ?? "GB"}`
  const voiceValue = `${props.voiceValue}${props.voiceUnit}`

  const Line = (p: { label: string; value: string; theme: MetricTheme }) => (
    <HStack alignment="center" spacing={5}>
      <MetricDot color={p.theme.tint} size={5} />
      <Text font={10} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {p.label}
      </Text>
      <Spacer />
      <Text font={11.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>
        {p.value}
      </Text>
    </HStack>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <FeeHeroHeader feeTitle={props.feeTitle} feeBalance={props.feeBalance} isArrear={props.isArrear} />
      <Spacer minLength={6} />
      <FrostedCard cornerRadius={11} padding={{ horizontal: 9, vertical: 8 }} spacing={showOther ? 6 : 9}>
        <Line label={flowLabel} value={flowValue} theme={metricThemes.flow} />
        {showOther ? <Line label={props.otherFlowLabel || "定向流量"} value={otherValue} theme={metricThemes.flowDir} /> : null}
        <Line label={props.voiceLabel} value={voiceValue} theme={metricThemes.voice} />
      </FrostedCard>
    </SmallFrame>
  )
}

// ==================== 3. BalanceFocus（余额主卡） ====================

function BalanceFocusSmall(props: SmallCardProps) {
  const Tile = (p: { theme: MetricTheme; label: string; value: string; unit: string; ratio: number }) => (
    <FrostedCard cornerRadius={11} padding={{ horizontal: 8, vertical: 7 }} spacing={3.5} fillHeight>
      <HStack alignment="center" spacing={3.5}>
        <MetricDot color={p.theme.tint} size={4.5} />
        <Text font={9} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.label}
        </Text>
      </HStack>
      <HStack alignment="lastTextBaseline" spacing={1.5}>
        <Text font={13.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.55}>
          {p.value}
        </Text>
        <Text font={8.5} fontWeight="medium" foregroundStyle={SUB} lineLimit={1}>
          {p.unit}
        </Text>
      </HStack>
      <Spacer minLength={0} />
      <SegBar ratio={p.ratio} accent={p.theme.tint} count={6} height={3} monochromeBody />
    </FrostedCard>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <FrostedCard cornerRadius={11} padding={{ horizontal: 9, vertical: 7 }} spacing={2}>
        <FeeHeroHeader feeTitle={props.feeTitle} feeBalance={props.feeBalance} isArrear={props.isArrear} compact />
      </FrostedCard>
      <Spacer minLength={6} />
      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Tile
          theme={metricThemes.flow}
          label={props.totalFlowLabel}
          value={props.totalFlowValue}
          unit={props.totalFlowUnit}
          ratio={props.totalFlowRatio}
        />
        <Tile
          theme={metricThemes.voice}
          label={props.voiceLabel}
          value={props.voiceValue}
          unit={props.voiceUnit}
          ratio={props.voiceRatio}
        />
      </HStack>
    </SmallFrame>
  )
}

// ==================== 4. DualGauges（双环仪表） ====================

function DualGaugesSmall(props: SmallCardProps) {
  const Empty = <Text font={1}> </Text>
  const RingTile = (p: { theme: MetricTheme; label: string; value: string; unit: string; ratio: number }) => {
    const r = clamp01(p.ratio)
    return (
      <FrostedCard cornerRadius={11} padding={{ horizontal: 6, vertical: 6 }} spacing={3} alignment="center" fillHeight>
        <Spacer minLength={0} />
        <ZStack frame={{ width: 42, height: 42 }}>
          <Gauge
            value={r}
            min={0}
            max={1}
            label={Empty}
            currentValueLabel={Empty}
            gaugeStyle="accessoryCircularCapacity"
            tint={p.theme.tint}
          />
          <Text font={10} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.7}>
            {`${formatPercent(r)}%`}
          </Text>
        </ZStack>
        <Text font={10.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
          {`${p.value}${p.unit}`}
        </Text>
        <Text font={8.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.label}
        </Text>
        <Spacer minLength={0} />
      </FrostedCard>
    )
  }

  return (
    <SmallFrame time={props.updateTime}>
      <HStack alignment="center" spacing={5} frame={{ maxWidth: "infinity" }}>
        <TelecomLogo size={17} />
        <HStack alignment="lastTextBaseline" spacing={1.5}>
          <Text font={11} fontWeight="bold" foregroundStyle={BLUE}>
            ¥
          </Text>
          <Text font={17} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
            {props.feeBalance}
          </Text>
        </HStack>
        <Spacer />
      </HStack>
      <Spacer minLength={6} />
      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <RingTile
          theme={metricThemes.flow}
          label={props.totalFlowLabel}
          value={props.totalFlowValue}
          unit={props.totalFlowUnit}
          ratio={props.totalFlowRatio}
        />
        <RingTile
          theme={metricThemes.voice}
          label={props.voiceLabel}
          value={props.voiceValue}
          unit={props.voiceUnit}
          ratio={props.voiceRatio}
        />
      </HStack>
    </SmallFrame>
  )
}

// ==================== 5. TripleRows（三条信息卡） ====================

function TripleRowsSmall(props: SmallCardProps) {
  const CardRow = (p: { theme: MetricTheme; title: string; value: string; unit: string; logo?: boolean }) => (
    <FrostedCard cornerRadius={10} padding={{ horizontal: 9, vertical: 6 }} spacing={0}>
      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
        <VStack alignment="leading" spacing={0.5}>
          <Text font={8.5} foregroundStyle={SUB} lineLimit={1}>
            {p.title}
          </Text>
          <HStack alignment="lastTextBaseline" spacing={2}>
            <Text font={14.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
              {p.value}
            </Text>
            <Text font={9} fontWeight="medium" foregroundStyle={SUB} lineLimit={1}>
              {p.unit}
            </Text>
          </HStack>
        </VStack>
        <Spacer />
        {p.logo ? (
          <TelecomLogo size={18} />
        ) : (
          <Image systemName={p.theme.icon} font={13} foregroundStyle={p.theme.tint} />
        )}
      </HStack>
    </FrostedCard>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <CardRow theme={metricThemes.fee} title={props.feeTitle} value={props.feeBalance} unit={props.feeUnit} logo />
        <CardRow theme={metricThemes.flow} title={props.totalFlowLabel} value={props.totalFlowValue} unit={props.totalFlowUnit} />
        <CardRow theme={metricThemes.voice} title={props.voiceLabel} value={props.voiceValue} unit={props.voiceUnit} />
      </VStack>
    </SmallFrame>
  )
}

// ==================== 6. IconCells（圆标信息卡） ====================

function IconCellsSmall(props: SmallCardProps) {
  const Cell = (p: { theme: MetricTheme; title: string; value: string; unit: string; logo?: boolean }) => (
    <FrostedCard cornerRadius={10} padding={{ horizontal: 8, vertical: 6 }} spacing={0}>
      <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
        {p.logo ? (
          <TelecomLogo size={20} />
        ) : (
          <Image systemName={p.theme.icon} font={14} foregroundStyle={p.theme.tint} frame={{ width: 20 }} />
        )}
        <VStack alignment="leading" spacing={0.5}>
          <HStack alignment="lastTextBaseline" spacing={2}>
            <Text font={13.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
              {p.value}
            </Text>
            <Text font={8.5} foregroundStyle={SUB} lineLimit={1}>
              {p.unit}
            </Text>
          </HStack>
          <Text font={8.5} foregroundStyle={SUB} lineLimit={1}>
            {p.title}
          </Text>
        </VStack>
        <Spacer />
      </HStack>
    </FrostedCard>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Cell theme={metricThemes.fee} title={props.feeTitle} value={props.feeBalance} unit={props.feeUnit} logo />
        <Cell theme={metricThemes.flow} title={props.totalFlowLabel} value={props.totalFlowValue} unit={props.totalFlowUnit} />
        <Cell theme={metricThemes.voice} title={props.voiceLabel} value={props.voiceValue} unit={props.voiceUnit} />
      </VStack>
    </SmallFrame>
  )
}

// ==================== 7. DualList（上余额下列表） ====================

function DualListSmall(props: SmallCardProps) {
  const showOther = !!(props.otherFlowLabel && props.otherFlowValue != null)
  const Row = (p: { theme: MetricTheme; label: string; value: string }) => (
    <HStack alignment="center" spacing={5}>
      <RoundedRectangle cornerRadius={1} fill={p.theme.tint} frame={{ width: 2.5, height: 11 }} />
      <Text font={9.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {p.label}
      </Text>
      <Spacer />
      <Text font={11} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>
        {p.value}
      </Text>
    </HStack>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <FrostedCard cornerRadius={10} padding={{ horizontal: 9, vertical: 6 }} spacing={2}>
        <FeeHeroHeader feeTitle={props.feeTitle} feeBalance={props.feeBalance} isArrear={props.isArrear} compact />
      </FrostedCard>
      <Spacer minLength={5} />
      <FrostedCard cornerRadius={10} padding={{ horizontal: 9, vertical: 7 }} spacing={showOther ? 4.5 : 7} soft>
        <Row theme={metricThemes.flow} label={props.flowLabel} value={`${props.flowValue}${props.flowUnit}`} />
        {showOther ? (
          <Row
            theme={metricThemes.flowDir}
            label={props.otherFlowLabel || "定向流量"}
            value={`${props.otherFlowValue}${props.otherFlowUnit}`}
          />
        ) : null}
        <Row theme={metricThemes.voice} label={props.voiceLabel} value={`${props.voiceValue}${props.voiceUnit}`} />
      </FrostedCard>
    </SmallFrame>
  )
}

// ==================== 8. TextList（极简清单） ====================

function TextListSmall(props: SmallCardProps) {
  const showOther = !!(props.otherFlowLabel && props.otherFlowValue != null)
  const Line = (p: { theme: MetricTheme; title: string; value: string }) => (
    <HStack alignment="center" spacing={5}>
      <MetricDot color={p.theme.tint} size={5} />
      <Text font={10.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {p.title}
      </Text>
      <Spacer />
      <Text font={11.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>
        {p.value}
      </Text>
    </HStack>
  )

  return (
    <SmallFrame time={props.updateTime}>
      <HStack alignment="center" spacing={5}>
        <TelecomLogo size={16} />
        <Text font={11} fontWeight="semibold" foregroundStyle={FG} lineLimit={1}>
          中国电信
        </Text>
        <Spacer />
      </HStack>
      <Spacer minLength={5} />
      <HStack alignment="lastTextBaseline" spacing={2}>
        <Text font={12} fontWeight="bold" foregroundStyle={BLUE}>
          ¥
        </Text>
        <Text font={23} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
          {props.feeBalance}
        </Text>
      </HStack>
      <Spacer minLength={8} />
      <VStack alignment="leading" spacing={showOther ? 5 : 7}>
        <Line theme={metricThemes.flow} title={props.flowLabel} value={`${props.flowValue}${props.flowUnit}`} />
        {showOther ? (
          <Line
            theme={metricThemes.flowDir}
            title={props.otherFlowLabel || "定向流量"}
            value={`${props.otherFlowValue}${props.otherFlowUnit}`}
          />
        ) : null}
        <Line theme={metricThemes.voice} title={props.voiceLabel} value={`${props.voiceValue}${props.voiceUnit}`} />
      </VStack>
    </SmallFrame>
  )
}

// ==================== 9. summary（话费摘要） ====================

function SummarySmall(props: SmallCardProps) {
  const accent = props.isArrear ? metricThemes.danger.tint : BLUE
  return (
    <SmallFrame time={props.updateTime}>
      <VStack alignment="center" spacing={5} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Spacer />
        <TelecomLogo size={34} />
        <Text font={10.5} fontWeight="medium" foregroundStyle={SUB} lineLimit={1}>
          {props.feeTitle}
        </Text>
        <HStack alignment="lastTextBaseline" spacing={2}>
          <Text font={14} fontWeight="bold" foregroundStyle={accent}>
            ¥
          </Text>
          <Text
            font={27}
            fontWeight="bold"
            monospacedDigit
            foregroundStyle={props.isArrear ? accent : FG}
            lineLimit={1}
            minScaleFactor={0.6}
          >
            {props.feeBalance}
          </Text>
        </HStack>
        <Spacer />
      </VStack>
    </SmallFrame>
  )
}

// ==================== 统一导出 ====================

export function SmallLayout(props: SmallCardProps & { style: SmallCardStyle }) {
  const { style, ...rest } = props
  switch (style) {
    case "CompactList":
      return <CompactListSmall {...rest} />
    case "BalanceFocus":
      return <BalanceFocusSmall {...rest} />
    case "DualGauges":
      return <DualGaugesSmall {...rest} />
    case "TripleRows":
      return <TripleRowsSmall {...rest} />
    case "IconCells":
      return <IconCellsSmall {...rest} />
    case "DualList":
      return <DualListSmall {...rest} />
    case "TextList":
      return <TextListSmall {...rest} />
    case "summary":
      return <SummarySmall {...rest} />
    case "ProgressList":
    default:
      return <ProgressListSmall {...rest} />
  }
}
