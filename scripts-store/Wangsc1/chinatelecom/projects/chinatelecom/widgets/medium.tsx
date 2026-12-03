// widgets/medium.tsx — 中号(4×2)与大号(4×4)小组件（一体化无套框布局）

import { Gauge, HStack, Image, Spacer, Text, VStack, ZStack } from "scripting"
import { clamp01, formatPercent } from "../telecomApi"
import {
  BLUE,
  FG,
  LinearBar,
  RED,
  SUB,
  TelecomLogo,
  ThinDivider,
  VerticalDivider,
  WIDGET_BG,
  metricThemes,
  type MetricTheme,
} from "../theme"
import { HeaderRefreshButton } from "./refreshButton"

export type MediumAndLargeProps = {
  accountId?: string
  showRemainRatio: boolean
  mobileMasked?: string

  feeTitle: string
  feeBalance: string
  feeUnit: string
  isArrear?: boolean
  updateTime: string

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

function TopBrandBar(props: { mobileMasked?: string; time: string; accountId?: string }) {
  return (
    <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
      <TelecomLogo size={17} />
      {props.mobileMasked ? (
        <Text font={13} fontWeight="semibold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.8}>
          {props.mobileMasked}
        </Text>
      ) : null}
      <Spacer minLength={4} />
      <HeaderRefreshButton time={props.time} accountId={props.accountId} />
    </HStack>
  )
}

function GaugeCol(props: {
  title: string
  valueText: string
  theme: MetricTheme
  ratio: number
  compact?: boolean
}) {
  const r = clamp01(props.ratio)
  const size = props.compact ? 46 : 52
  return (
    <VStack alignment="center" spacing={0} frame={{ minWidth: 0, maxWidth: "infinity", maxHeight: "infinity" }}>
      <Spacer minLength={0} />
      <ZStack frame={{ width: size, height: size }}>
        <Gauge
          value={r}
          min={0}
          max={1}
          label={EMPTY_LABEL}
          currentValueLabel={EMPTY_LABEL}
          gaugeStyle="accessoryCircularCapacity"
          tint={props.theme.tint}
        />
        <Text
          font={props.compact ? 10.5 : 11.5}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={FG}
          lineLimit={1}
          minScaleFactor={0.7}
          widgetAccentable
        >
          {`${formatPercent(r)}%`}
        </Text>
      </ZStack>
      <Spacer minLength={6} />
      <Text
        font={props.compact ? 13 : 14.5}
        fontWeight="bold"
        monospacedDigit
        foregroundStyle={FG}
        lineLimit={1}
        minScaleFactor={0.55}
        widgetAccentable
      >
        {props.valueText}
      </Text>
      <Spacer minLength={2} />
      <Text font={9.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
        {props.title}
      </Text>
      <Spacer minLength={0} />
    </VStack>
  )
}

// ==================== 中号：一体化左右分栏 ====================

export function MediumLayout(props: MediumAndLargeProps) {
  const showOther = !!(props.otherTitle && props.otherValueText)
  const feeAccent = props.isArrear ? RED : BLUE

  const MetricRow = (p: { theme: MetricTheme; title: string; valueText: string; ratio: number }) => (
    <VStack alignment="leading" spacing={showOther ? 3 : 4.5} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
        <Image systemName={p.theme.icon} font={10} fontWeight="semibold" foregroundStyle={p.theme.tint} frame={{ width: 13 }} widgetAccentable />
        <Text font={11} fontWeight="medium" foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>
          {p.title}
        </Text>
        <Spacer minLength={4} />
        <Text
          font={12.5}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={FG}
          lineLimit={1}
          minScaleFactor={0.65}
          fixedSize={{ horizontal: true, vertical: false }}
          widgetAccentable
        >
          {p.valueText}
        </Text>
        <Text
          font={10}
          fontWeight="semibold"
          monospacedDigit
          foregroundStyle={p.theme.tint}
          lineLimit={1}
          fixedSize={{ horizontal: true, vertical: false }}
        >
          {`${formatPercent(p.ratio)}%`}
        </Text>
      </HStack>
      <LinearBar ratio={p.ratio} tint={p.theme.tint} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={10}
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" as any }}
      widgetBackground={WIDGET_BG}
    >
      <TopBrandBar mobileMasked={props.mobileMasked} time={props.updateTime} accountId={props.accountId} />
      <ThinDivider />

      <HStack alignment="center" spacing={14} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack alignment="leading" spacing={4} frame={{ width: 108, maxHeight: "infinity", alignment: "leading" as any }}>
          <Spacer minLength={0} />
          <Text font={11} fontWeight="medium" foregroundStyle={SUB} lineLimit={1}>
            {props.feeTitle}
          </Text>
          <HStack alignment="lastTextBaseline" spacing={2}>
            <Text font={13.5} fontWeight="bold" foregroundStyle={feeAccent} fixedSize>
              ¥
            </Text>
            <Text
              font={26}
              fontWeight="bold"
              monospacedDigit
              foregroundStyle={props.isArrear ? RED : FG}
              lineLimit={1}
              minScaleFactor={0.5}
              widgetAccentable
            >
              {props.feeBalance}
            </Text>
          </HStack>
          {props.isArrear ? (
            <Text font={10} fontWeight="semibold" foregroundStyle={RED} lineLimit={1}>
              账户已欠费
            </Text>
          ) : null}
          <Spacer minLength={0} />
        </VStack>

        <VerticalDivider />

        <VStack
          alignment="leading"
          spacing={showOther ? 8 : 14}
          frame={{ minWidth: 0, maxWidth: "infinity", maxHeight: "infinity" }}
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
        </VStack>
      </HStack>
    </VStack>
  )
}

// ==================== 大号：一体化全景看板 ====================

export function LargeLayout(props: MediumAndLargeProps) {
  const showOther = !!(props.otherTitle && props.otherValueText)
  const feeAccent = props.isArrear ? RED : BLUE

  const DetailRow = (p: {
    theme: MetricTheme
    title: string
    valueText: string
    totalText: string
    ratio: number
  }) => (
    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity" }}>
        <Image systemName={p.theme.icon} font={11} fontWeight="semibold" foregroundStyle={p.theme.tint} frame={{ width: 14 }} widgetAccentable />
        <Text font={12} fontWeight="semibold" foregroundStyle={FG} lineLimit={1}>
          {p.title}
        </Text>
        {p.totalText ? (
          <Text font={10.5} monospacedDigit foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.8}>
            {p.totalText}
          </Text>
        ) : null}
        <Spacer minLength={4} />
        <Text
          font={13}
          fontWeight="bold"
          monospacedDigit
          foregroundStyle={FG}
          lineLimit={1}
          minScaleFactor={0.7}
          fixedSize={{ horizontal: true, vertical: false }}
          widgetAccentable
        >
          {p.valueText}
        </Text>
        <Text
          font={10.5}
          fontWeight="semibold"
          monospacedDigit
          foregroundStyle={p.theme.tint}
          lineLimit={1}
          fixedSize={{ horizontal: true, vertical: false }}
        >
          {`${formatPercent(p.ratio)}%`}
        </Text>
      </HStack>
      <LinearBar ratio={p.ratio} tint={p.theme.tint} />
    </VStack>
  )

  return (
    <VStack
      alignment="leading"
      spacing={12}
      padding={{ horizontal: 16, vertical: 15 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" as any }}
      widgetBackground={WIDGET_BG}
    >
      <TopBrandBar mobileMasked={props.mobileMasked} time={props.updateTime} accountId={props.accountId} />
      <ThinDivider />

      <HStack alignment="lastTextBaseline" spacing={4} frame={{ maxWidth: "infinity" }}>
        <VStack alignment="leading" spacing={2}>
          <Text font={11} fontWeight="medium" foregroundStyle={SUB}>
            {props.feeTitle}
          </Text>
          <HStack alignment="lastTextBaseline" spacing={2.5}>
            <Text font={16} fontWeight="bold" foregroundStyle={feeAccent} fixedSize>
              ¥
            </Text>
            <Text
              font={32}
              fontWeight="bold"
              monospacedDigit
              foregroundStyle={props.isArrear ? RED : FG}
              lineLimit={1}
              minScaleFactor={0.55}
              widgetAccentable
            >
              {props.feeBalance}
            </Text>
            <Text font={12} foregroundStyle={SUB} padding={{ leading: 2 }} fixedSize>
              {props.feeUnit}
            </Text>
          </HStack>
        </VStack>
        <Spacer />
        <Text font={10.5} foregroundStyle={SUB}>
          {props.showRemainRatio ? "按剩余显示" : "按已用显示"}
        </Text>
      </HStack>

      <ThinDivider />

      <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", height: 100 }}>
        <GaugeCol
          title={props.flowTitle}
          valueText={props.flowValueText}
          theme={metricThemes.flow}
          ratio={props.flowRatio}
          compact={showOther}
        />
        {showOther ? (
          <>
            <VerticalDivider height={76} />
            <GaugeCol
              title={props.otherTitle || "定向流量"}
              valueText={props.otherValueText || "0MB"}
              theme={metricThemes.flowDir}
              ratio={props.otherRatio ?? 0}
              compact
            />
          </>
        ) : null}
        <VerticalDivider height={76} />
        <GaugeCol
          title={props.voiceTitle}
          valueText={props.voiceValueText}
          theme={metricThemes.voice}
          ratio={props.voiceRatio}
          compact={showOther}
        />
      </HStack>

      <ThinDivider />

      <VStack alignment="leading" spacing={showOther ? 9 : 13} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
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
      </VStack>
    </VStack>
  )
}
