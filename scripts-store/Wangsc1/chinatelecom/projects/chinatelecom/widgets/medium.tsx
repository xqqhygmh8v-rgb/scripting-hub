// widgets/medium.tsx — 中号与大号小组件（极简克制苹果原生质感）

import { Button, Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from "scripting"
import { RefreshTelecomIntent } from "../app_intents"
import type { MediumStyleKey } from "../settings"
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

export type MediumAndLargeProps = {
  layout: MediumStyleKey
  showRemainRatio: boolean
  mobileMasked?: string

  feeTitle: string
  feeBalance: string
  feeUnit: string
  isArrear?: boolean
  updateTime: string
  sourceTag?: string

  flowTitle: string
  flowValueText: string
  flowTotalText: string
  flowRatio: number

  otherTitle?: string
  otherValueText?: string
  otherTotalText?: string
  otherRatio?: number

  voiceTitle: string
  voiceValueText: string
  voiceTotalText: string
  voiceRatio: number
}

const EMPTY_LABEL = <Text font={1}> </Text>

function RefreshFooter(props: { time: string; sourceTag?: string }) {
  const label = props.sourceTag && props.sourceTag !== "实时" ? `${props.time} · ${props.sourceTag}` : props.time
  return (
    <Button intent={RefreshTelecomIntent(undefined)} buttonStyle="plain">
      <HStack alignment="center" spacing={3} fixedSize={{ horizontal: true, vertical: true }}>
        <Image systemName="arrow.triangle.2.circlepath" font={8.5} foregroundStyle={SUB} />
        <Text font={9} monospacedDigit foregroundStyle={SUB} lineLimit={1}>
          {label}
        </Text>
      </HStack>
    </Button>
  )
}

function WidgetCanvas(props: { children: any; time: string; sourceTag?: string }) {
  return (
    <ZStack
      padding={{ horizontal: 13, vertical: 11 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={WIDGET_BG}
    >
      <VStack
        alignment="leading"
        spacing={0}
        padding={{ bottom: 13 }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" as any }}
      >
        {props.children}
      </VStack>
      <VStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <Spacer />
        <HStack offset={{ x: 2, y: 5 }}>
          <Spacer />
          <RefreshFooter time={props.time} sourceTag={props.sourceTag} />
        </HStack>
      </VStack>
    </ZStack>
  )
}

// ==================== 环形单卡（中号 & 大号复用） ====================

function FeeRingCard(props: {
  title: string
  balance: string
  isArrear?: boolean
  compact?: boolean
}) {
  const accent = props.isArrear ? metricThemes.danger.tint : BLUE
  return (
    <FrostedCard cornerRadius={12} padding={{ horizontal: 6, vertical: 8 }} spacing={0} alignment="center" fillHeight>
      <Spacer minLength={0} />
      <VStack alignment="center" frame={{ height: props.compact ? 46 : 52 }}>
        <Spacer minLength={0} />
        <TelecomLogo size={props.compact ? 28 : 32} />
        <Spacer minLength={0} />
      </VStack>
      <Spacer minLength={6} />
      <HStack alignment="lastTextBaseline" spacing={1}>
        <Text font={10} fontWeight="bold" foregroundStyle={accent}>
          ¥
        </Text>
        <Text
          font={props.compact ? 14 : 15.5}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={props.isArrear ? accent : FG}
          lineLimit={1}
          minScaleFactor={0.6}
        >
          {props.balance}
        </Text>
      </HStack>
      <Spacer minLength={2} />
      <Text font={9.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {props.title}
      </Text>
      <Spacer minLength={0} />
    </FrostedCard>
  )
}

function GaugeCard(props: {
  title: string
  valueText: string
  theme: MetricTheme
  ratio: number
  dial?: boolean
  compact?: boolean
}) {
  const r = clamp01(props.ratio)
  const size = props.compact ? 46 : 52
  return (
    <FrostedCard cornerRadius={12} padding={{ horizontal: 6, vertical: 8 }} spacing={0} alignment="center" fillHeight>
      <Spacer minLength={0} />
      <ZStack frame={{ width: size, height: size }}>
        <Gauge
          value={r}
          min={0}
          max={1}
          label={EMPTY_LABEL}
          currentValueLabel={EMPTY_LABEL}
          gaugeStyle={props.dial ? "accessoryCircular" : "accessoryCircularCapacity"}
          tint={props.theme.tint}
        />
        <Text font={props.compact ? 10.5 : 11.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.7}>
          {`${formatPercent(r)}%`}
        </Text>
      </ZStack>
      <Spacer minLength={6} />
      <Text
        font={props.compact ? 13.5 : 14.5}
        fontWeight="bold"
        monospacedDigit
        foregroundStyle={FG}
        lineLimit={1}
        minScaleFactor={0.6}
      >
        {props.valueText}
      </Text>
      <Spacer minLength={2} />
      <Text font={9.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {props.title}
      </Text>
      <Spacer minLength={0} />
    </FrostedCard>
  )
}

// ==================== 中号：现代仪表卡（ModernCard · 默认） ====================

function MediumModern(props: MediumAndLargeProps) {
  const showOther = !!(props.otherTitle && props.otherValueText)
  const feeAccent = props.isArrear ? metricThemes.danger.tint : BLUE

  const MetricRow = (p: { theme: MetricTheme; title: string; valueText: string; ratio: number }) => (
    <VStack alignment="leading" spacing={3} frame={{ maxWidth: "infinity", alignment: "leading" as any }}>
      <HStack alignment="bottom" spacing={4}>
        <MetricDot color={p.theme.tint} size={5} />
        <Text font={10} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.title}
        </Text>
        <Spacer />
        <Text font={12} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.65}>
          {p.valueText}
        </Text>
        <Text font={9.5} fontWeight="semibold" monospacedDigit foregroundStyle={p.theme.tint} lineLimit={1}>
          {`${formatPercent(p.ratio)}%`}
        </Text>
      </HStack>
      <SegBar ratio={p.ratio} accent={p.theme.tint} count={14} height={showOther ? 3.5 : 4} monochromeBody />
    </VStack>
  )

  return (
    <WidgetCanvas time={props.updateTime} sourceTag={props.sourceTag}>
      <HStack alignment="center" spacing={7} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {/* 左侧话费主卡 */}
        <VStack frame={{ width: 116, maxHeight: "infinity" }}>
          <FrostedCard cornerRadius={12} padding={{ horizontal: 10, vertical: 9 }} spacing={0} fillHeight>
            <HStack alignment="center" spacing={5}>
              <TelecomLogo size={18} />
              <Text font={11.5} fontWeight="bold" foregroundStyle={FG} lineLimit={1}>
                中国电信
              </Text>
            </HStack>
            {props.mobileMasked ? (
              <Text font={9} monospacedDigit foregroundStyle={SUB} lineLimit={1} padding={{ top: 2 }}>
                {props.mobileMasked}
              </Text>
            ) : null}
            <Spacer />
            <Text font={9.5} foregroundStyle={SUB} lineLimit={1}>
              {props.feeTitle}
            </Text>
            <HStack alignment="lastTextBaseline" spacing={1.5}>
              <Text font={12.5} fontWeight="bold" foregroundStyle={feeAccent}>
                ¥
              </Text>
              <Text
                font={23}
                fontWeight="bold"
                monospacedDigit
                foregroundStyle={props.isArrear ? feeAccent : FG}
                lineLimit={1}
                minScaleFactor={0.55}
              >
                {props.feeBalance}
              </Text>
            </HStack>
          </FrostedCard>
        </VStack>

        {/* 右侧余量面板 */}
        <FrostedCard
          cornerRadius={12}
          padding={{ horizontal: 10, vertical: 9 }}
          spacing={showOther ? 8 : 13}
          fillHeight
        >
          <Spacer minLength={0} />
          <MetricRow theme={metricThemes.flow} title={props.flowTitle} valueText={props.flowValueText} ratio={props.flowRatio} />
          {showOther ? (
            <MetricRow
              theme={metricThemes.flowDir}
              title={props.otherTitle || "定向流量"}
              valueText={props.otherValueText || "0MB"}
              ratio={props.otherRatio ?? 0}
            />
          ) : null}
          <MetricRow theme={metricThemes.voice} title={props.voiceTitle} valueText={props.voiceValueText} ratio={props.voiceRatio} />
          <Spacer minLength={0} />
        </FrostedCard>
      </HStack>
    </WidgetCanvas>
  )
}

// ==================== 中号：全圆环 / 仪表盘 ====================

function MediumRings(props: MediumAndLargeProps) {
  const showOther = !!(props.otherTitle && props.otherValueText)
  const dial = props.layout === "DialRing"

  return (
    <WidgetCanvas time={props.updateTime} sourceTag={props.sourceTag}>
      <HStack alignment="center" spacing={showOther ? 6 : 8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <FeeRingCard
          title={props.feeTitle}
          balance={props.feeBalance}
          isArrear={props.isArrear}
          compact={showOther}
        />
        <GaugeCard
          title={props.flowTitle}
          valueText={props.flowValueText}
          theme={metricThemes.flow}
          ratio={props.flowRatio}
          dial={dial}
          compact={showOther}
        />
        {showOther ? (
          <GaugeCard
            title={props.otherTitle || "定向流量"}
            valueText={props.otherValueText || "0MB"}
            theme={metricThemes.flowDir}
            ratio={props.otherRatio ?? 0}
            dial={dial}
            compact
          />
        ) : null}
        <GaugeCard
          title={props.voiceTitle}
          valueText={props.voiceValueText}
          theme={metricThemes.voice}
          ratio={props.voiceRatio}
          dial={dial}
          compact={showOther}
        />
      </HStack>
    </WidgetCanvas>
  )
}

export function MediumLayout(props: MediumAndLargeProps) {
  if (props.layout === "ModernCard") return <MediumModern {...props} />
  return <MediumRings {...props} />
}

// ==================== 大号：中国电信全景仪表盘 ====================

export function LargeLayout(props: MediumAndLargeProps) {
  const showOther = !!(props.otherTitle && props.otherValueText)
  const dial = props.layout === "DialRing"
  const feeAccent = props.isArrear ? metricThemes.danger.tint : BLUE

  const DetailRow = (p: {
    theme: MetricTheme
    title: string
    valueText: string
    totalText: string
    ratio: number
  }) => (
    <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" as any }}>
      <HStack alignment="bottom" spacing={5}>
        <MetricDot color={p.theme.tint} size={5.5} />
        <Text font={11.5} fontWeight="semibold" foregroundStyle={FG} lineLimit={1}>
          {p.title}
        </Text>
        {p.totalText ? (
          <Text font={10} monospacedDigit foregroundStyle={SUB} lineLimit={1}>
            {p.totalText}
          </Text>
        ) : null}
        <Spacer />
        <Text font={12.5} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1}>
          {p.valueText}
        </Text>
        <Text font={10.5} fontWeight="semibold" monospacedDigit foregroundStyle={p.theme.tint} lineLimit={1}>
          {`${formatPercent(p.ratio)}%`}
        </Text>
      </HStack>
      <SegBar ratio={p.ratio} accent={p.theme.tint} count={20} height={4.5} monochromeBody />
    </VStack>
  )

  return (
    <WidgetCanvas time={props.updateTime} sourceTag={props.sourceTag}>
      <VStack alignment="leading" spacing={8} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {/* 顶部品牌话费卡 */}
        <FrostedCard cornerRadius={14} padding={{ horizontal: 12, vertical: 10 }} spacing={6}>
          <HStack alignment="center" spacing={7}>
            <TelecomLogo size={22} />
            <Text font={14} fontWeight="bold" foregroundStyle={FG}>
              中国电信
            </Text>
            {props.mobileMasked ? (
              <Text font={11} monospacedDigit foregroundStyle={SUB}>
                {props.mobileMasked}
              </Text>
            ) : null}
            <Spacer />
            <Text font={10} foregroundStyle={SUB}>
              {props.showRemainRatio ? "按剩余显示" : "按已用显示"}
            </Text>
          </HStack>
          <HStack alignment="lastTextBaseline" spacing={3}>
            <Text font={15} fontWeight="bold" foregroundStyle={feeAccent}>
              ¥
            </Text>
            <Text
              font={30}
              fontWeight="bold"
              monospacedDigit
              foregroundStyle={props.isArrear ? feeAccent : FG}
              lineLimit={1}
              minScaleFactor={0.6}
            >
              {props.feeBalance}
            </Text>
            <Text font={11} foregroundStyle={SUB} padding={{ leading: 2 }}>
              {props.feeTitle}
            </Text>
          </HStack>
        </FrostedCard>

        {/* 中段环形仪表 */}
        <HStack alignment="center" spacing={7} frame={{ maxWidth: "infinity", height: 102 }}>
          <GaugeCard
            title={props.flowTitle}
            valueText={props.flowValueText}
            theme={metricThemes.flow}
            ratio={props.flowRatio}
            dial={dial}
            compact={showOther}
          />
          {showOther ? (
            <GaugeCard
              title={props.otherTitle || "定向流量"}
              valueText={props.otherValueText || "0MB"}
              theme={metricThemes.flowDir}
              ratio={props.otherRatio ?? 0}
              dial={dial}
              compact
            />
          ) : null}
          <GaugeCard
            title={props.voiceTitle}
            valueText={props.voiceValueText}
            theme={metricThemes.voice}
            ratio={props.voiceRatio}
            dial={dial}
            compact={showOther}
          />
        </HStack>

        {/* 底部详细进度面板 */}
        <FrostedCard
          cornerRadius={14}
          padding={{ horizontal: 12, vertical: 10 }}
          spacing={showOther ? 8 : 12}
          soft
          fillHeight
        >
          <Spacer minLength={0} />
          <DetailRow
            theme={metricThemes.flow}
            title={props.flowTitle}
            valueText={props.flowValueText}
            totalText={props.flowTotalText}
            ratio={props.flowRatio}
          />
          {showOther ? (
            <DetailRow
              theme={metricThemes.flowDir}
              title={props.otherTitle || "定向流量"}
              valueText={props.otherValueText || "0MB"}
              totalText={props.otherTotalText || ""}
              ratio={props.otherRatio ?? 0}
            />
          ) : null}
          <DetailRow
            theme={metricThemes.voice}
            title={props.voiceTitle}
            valueText={props.voiceValueText}
            totalText={props.voiceTotalText}
            ratio={props.voiceRatio}
          />
          <Spacer minLength={0} />
        </FrostedCard>
      </VStack>
    </WidgetCanvas>
  )
}
