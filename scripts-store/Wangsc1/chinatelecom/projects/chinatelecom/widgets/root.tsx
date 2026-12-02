// widgets/root.tsx — 小组件统一渲染分发与状态卡片

import { HStack, Image, Spacer, Text, VStack, Widget } from "scripting"
import type { UiSettings } from "../settings"
import { buildUsageStat, formatFlowMB, type CarrierData } from "../telecomApi"
import { FG, FrostedCard, ORANGE, SUB, TelecomLogo, WIDGET_BG } from "../theme"
import { LargeLayout, MediumLayout } from "./medium"
import { SmallLayout } from "./small"

export function WidgetStatusCard(props: {
  title: string
  message: string
  isError?: boolean
}) {
  return (
    <VStack
      alignment="center"
      spacing={0}
      padding={{ horizontal: 14, vertical: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={WIDGET_BG}
    >
      <Spacer />
      <FrostedCard cornerRadius={13} padding={{ horizontal: 12, vertical: 12 }} spacing={6} alignment="center">
        <HStack alignment="center" spacing={6}>
          {props.isError ? (
            <Image systemName="exclamationmark.triangle.fill" font={15} foregroundStyle={ORANGE} />
          ) : (
            <TelecomLogo size={20} />
          )}
          <Text font={13} fontWeight="bold" foregroundStyle={FG} lineLimit={1}>
            {props.title}
          </Text>
        </HStack>
        <Text
          font={11}
          foregroundStyle={SUB}
          lineLimit={3}
          multilineTextAlignment="center"
          minScaleFactor={0.8}
        >
          {props.message}
        </Text>
      </FrostedCard>
      <Spacer />
    </VStack>
  )
}

export function WidgetRoot(props: { data: CarrierData; ui: UiSettings }) {
  const { data, ui } = props
  const {
    showRemainRatio,
    mediumStyle,
    mediumUseThreeCard,
    includeDirectionalInTotal,
    smallCardStyle,
    smallMiniBarUseTotalFlow,
  } = ui

  // 语音统计
  const voiceStat = buildUsageStat(data.voice.total, data.voice.used, showRemainRatio)
  const voiceUnit = data.voice.unit || "分钟"
  const voiceTitle = showRemainRatio ? "剩余语音" : "已用语音"
  const voiceValueText = `${voiceStat.display.toFixed(0)}${voiceUnit}`
  const voiceTotalText = voiceStat.total > 0 ? `/ ${voiceStat.total.toFixed(0)}${voiceUnit}` : ""

  // 通用流量统计
  const flowStat = buildUsageStat(data.flow.total, data.flow.used, showRemainRatio)
  const flowFmt = formatFlowMB(flowStat.display)
  const flowTotalFmt = formatFlowMB(flowStat.total)
  const flowTitle = showRemainRatio ? "通用流量" : "已用通用"
  const flowValueText = `${flowFmt.balance}${flowFmt.unit}`
  const flowTotalText = flowStat.total > 0 ? `/ ${flowTotalFmt.balance}${flowTotalFmt.unit}` : ""

  // 定向流量统计
  const hasOtherFlow = !!(data.otherFlow && data.otherFlow.total > 0)
  const otherStat = buildUsageStat(data.otherFlow?.total ?? 0, data.otherFlow?.used ?? 0, showRemainRatio)
  const otherFmt = formatFlowMB(otherStat.display)
  const otherTotalFmt = formatFlowMB(otherStat.total)
  const otherTitle = showRemainRatio ? "定向流量" : "已用定向"
  const otherValueText = `${otherFmt.balance}${otherFmt.unit}`
  const otherTotalText = otherStat.total > 0 ? `/ ${otherTotalFmt.balance}${otherTotalFmt.unit}` : ""

  // 总流量统计（通用 + 可选定向）
  const totalUsed = flowStat.used + (includeDirectionalInTotal ? otherStat.used : 0)
  const totalAll = flowStat.total + (includeDirectionalInTotal ? otherStat.total : 0)
  const totalStat = buildUsageStat(totalAll, totalUsed, showRemainRatio)
  const totalFmt = formatFlowMB(totalStat.display)
  const totalAllFmt = formatFlowMB(totalStat.total)
  const totalFlowTitle = includeDirectionalInTotal
    ? showRemainRatio
      ? "总流量"
      : "已用总流量"
    : flowTitle
  const totalFlowValueText = `${totalFmt.balance}${totalFmt.unit}`
  const totalFlowTotalText = totalStat.total > 0 ? `/ ${totalAllFmt.balance}${totalAllFmt.unit}` : ""

  if (Widget.family === "systemSmall") {
    return (
      <SmallLayout
        style={smallCardStyle}
        feeTitle={data.fee.title}
        feeBalance={data.fee.balance}
        feeUnit={data.fee.unit}
        isArrear={data.fee.isArrear}
        updateTime={data.updateTime}
        sourceTag={data.sourceTag}
        totalFlowLabel={includeDirectionalInTotal ? "总流量" : "通用流量"}
        totalFlowValue={includeDirectionalInTotal ? totalFmt.balance : flowFmt.balance}
        totalFlowUnit={includeDirectionalInTotal ? totalFmt.unit : flowFmt.unit}
        totalFlowRatio={includeDirectionalInTotal ? totalStat.ratio : flowStat.ratio}
        flowLabel="通用流量"
        flowValue={flowFmt.balance}
        flowUnit={flowFmt.unit}
        flowRatio={flowStat.ratio}
        otherFlowLabel={hasOtherFlow ? "定向流量" : undefined}
        otherFlowValue={hasOtherFlow ? otherFmt.balance : undefined}
        otherFlowUnit={hasOtherFlow ? otherFmt.unit : undefined}
        otherFlowRatio={hasOtherFlow ? otherStat.ratio : undefined}
        voiceLabel={voiceTitle}
        voiceValue={voiceStat.display.toFixed(0)}
        voiceUnit={voiceUnit}
        voiceRatio={voiceStat.ratio}
        smallMiniBarUseTotalFlow={smallMiniBarUseTotalFlow}
      />
    )
  }

  const useTotalFlow = !!mediumUseThreeCard || !hasOtherFlow
  const sharedProps = {
    layout: mediumStyle,
    showRemainRatio,
    mobileMasked: data.mobileMasked,
    feeTitle: data.fee.title,
    feeBalance: data.fee.balance,
    feeUnit: data.fee.unit,
    isArrear: data.fee.isArrear,
    updateTime: data.updateTime,
    sourceTag: data.sourceTag,
    flowTitle: useTotalFlow ? totalFlowTitle : flowTitle,
    flowValueText: useTotalFlow ? totalFlowValueText : flowValueText,
    flowTotalText: useTotalFlow ? totalFlowTotalText : flowTotalText,
    flowRatio: useTotalFlow ? totalStat.ratio : flowStat.ratio,
    otherTitle: useTotalFlow ? undefined : otherTitle,
    otherValueText: useTotalFlow ? undefined : otherValueText,
    otherTotalText: useTotalFlow ? undefined : otherTotalText,
    otherRatio: useTotalFlow ? undefined : otherStat.ratio,
    voiceTitle,
    voiceValueText,
    voiceTotalText,
    voiceRatio: voiceStat.ratio,
  }

  if (Widget.family === "systemLarge" || Widget.family === "systemExtraLarge") {
    return <LargeLayout {...sharedProps} />
  }

  return <MediumLayout {...sharedProps} />
}
