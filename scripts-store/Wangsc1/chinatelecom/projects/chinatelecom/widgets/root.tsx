// widgets/root.tsx — 小组件统一渲染分发（含桌面小/中/大号与锁屏小组件）

import { AccessoryWidgetBackground, HStack, Image, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import type { UiSettings } from "../settings"
import { buildUsageStat, formatFlowMB, type CarrierData } from "../telecomApi"
import { FG, ORANGE, SUB, TelecomLogo, WIDGET_BG } from "../theme"
import { LargeLayout, MediumLayout } from "./medium"
import { SmallLayout } from "./small"

export function WidgetStatusCard(props: {
  title: string
  message: string
  isError?: boolean
}) {
  const family = String(Widget.family ?? "")
  if (family.startsWith("accessory")) {
    return (
      <Text font={11} lineLimit={2} multilineTextAlignment="center">
        {props.title}
      </Text>
    )
  }
  return (
    <VStack
      alignment="center"
      spacing={6}
      padding={{ horizontal: 16, vertical: 14 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      widgetBackground={WIDGET_BG}
    >
      <Spacer />
      <HStack alignment="center" spacing={6}>
        {props.isError ? (
          <Image systemName="exclamationmark.triangle.fill" font={16} foregroundStyle={ORANGE} />
        ) : (
          <TelecomLogo size={20} />
        )}
        <Text font={13.5} fontWeight="bold" foregroundStyle={FG} lineLimit={1}>
          {props.title}
        </Text>
      </HStack>
      <Text
        font={11.5}
        foregroundStyle={SUB}
        lineLimit={3}
        multilineTextAlignment="center"
        minScaleFactor={0.8}
      >
        {props.message}
      </Text>
      <Spacer />
    </VStack>
  )
}

export function WidgetRoot(props: { data: CarrierData; ui: UiSettings }) {
  const { data, ui } = props
  const {
    showRemainRatio,
    mediumUseThreeCard,
    includeDirectionalInTotal,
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

  const family = String(Widget.family ?? "")

  // 锁屏：圆形
  if (family === "accessoryCircular") {
    return (
      <ZStack alignment="center">
        <AccessoryWidgetBackground />
        <VStack alignment="center" spacing={1}>
          <Text font={8} foregroundStyle={SUB} lineLimit={1}>
            电信
          </Text>
          <Text font={13} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} widgetAccentable>
            {`¥${data.fee.balance}`}
          </Text>
          <Text font={8.5} monospacedDigit foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.65}>
            {totalFlowValueText}
          </Text>
        </VStack>
      </ZStack>
    )
  }

  // 锁屏：单行
  if (family === "accessoryInline") {
    return (
      <Text lineLimit={1}>
        {`电信 ¥${data.fee.balance} · ${totalFlowValueText} · ${voiceValueText}`}
      </Text>
    )
  }

  // 锁屏：矩形
  if (family === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" as any }}>
        <HStack alignment="center" spacing={4} frame={{ maxWidth: "infinity" }}>
          <Text font={12} fontWeight="semibold" monospacedDigit lineLimit={1}>
            {data.mobileMasked || "余额"}
          </Text>
          <Spacer />
          <Text font={12} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.7} widgetAccentable>
            {`¥${data.fee.balance}`}
          </Text>
        </HStack>
        <Text font={11} monospacedDigit lineLimit={1}>
          {`${totalFlowTitle} ${totalFlowValueText}`}
        </Text>
        <Text font={11} monospacedDigit foregroundStyle={SUB} lineLimit={1}>
          {`${voiceTitle} ${voiceValueText} · ${data.updateTime}`}
        </Text>
      </VStack>
    )
  }

  // 桌面小号
  if (family === "systemSmall") {
    return (
      <SmallLayout
        accountId={data.accountId}
        feeTitle={data.fee.title}
        feeBalance={data.fee.balance}
        isArrear={data.fee.isArrear}
        updateTime={data.updateTime}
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
    accountId: data.accountId,
    showRemainRatio,
    mobileMasked: data.mobileMasked,
    feeTitle: data.fee.title,
    feeBalance: data.fee.balance,
    feeUnit: data.fee.unit,
    isArrear: data.fee.isArrear,
    updateTime: data.updateTime,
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

  if (family === "systemLarge" || family === "systemExtraLarge") {
    return <LargeLayout {...sharedProps} />
  }

  return <MediumLayout {...sharedProps} />
}
