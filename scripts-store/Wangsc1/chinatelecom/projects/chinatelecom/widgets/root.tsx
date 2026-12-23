// widgets/root.tsx — 小组件统一渲染分发（含桌面小/中/大号与锁屏小组件）

import { AccessoryWidgetBackground, HStack, Image, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import type { UiSettings } from "../settings"
import type { CarrierData } from "../telecomApi"
import { desktopPalette, TelecomLogo, quotas } from "../theme"
import { LargeLayout, MediumLayout } from "./medium"
import { RefreshFooter } from "./refreshButton"
import { SmallLayout } from "./small"

export function WidgetStatusCard(props: {
  title: string
  message: string
  isError?: boolean
  retryAccountId?: string
}) {
  const family = String(Widget.family ?? "")
  if (family.startsWith("accessory")) {
    return (
      <Text font={11} lineLimit={2} multilineTextAlignment="center">
        {props.title}
      </Text>
    )
  }
  const colors = desktopPalette()
  return (
    <ZStack alignment="bottomTrailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={colors.background}>
      <VStack
        alignment="center"
        spacing={6}
        padding={{ horizontal: 16, vertical: 14 }}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      >
        <Spacer />
        <HStack alignment="center" spacing={6}>
          {props.isError ? (
            <Image systemName="exclamationmark.triangle.fill" font={16} foregroundStyle={colors.warning} />
          ) : (
            <TelecomLogo size={20} />
          )}
          <Text font={13.5} fontWeight="bold" foregroundStyle={colors.text} lineLimit={1}>
            {props.title}
          </Text>
        </HStack>
        <Text
          font={11.5}
          foregroundStyle={colors.detail}
          lineLimit={3}
          multilineTextAlignment="center"
          minScaleFactor={0.8}
        >
          {props.message}
        </Text>
        <Spacer />
      </VStack>
      {props.retryAccountId ? <RefreshFooter time="重试" accountId={props.retryAccountId} /> : null}
    </ZStack>
  )
}

export function WidgetRoot(props: { data: CarrierData; ui: UiSettings; refreshStatus?: string; accountLabel?: string }) {
  const { data, ui } = props
  const { showRemainRatio } = ui

  const rows = quotas(data, showRemainRatio)
  const family = String(Widget.family ?? "")
  const accountLabel = props.accountLabel || (family === "systemSmall" ? data.mobileMasked?.slice(-4) : data.mobileMasked)
  const flow = rows[0].value
  const voice = rows[rows.length - 1].value
  const mode = showRemainRatio ? "剩余" : "已用"

  if (family === "accessoryCircular") {
    return (
      <ZStack alignment="center">
        <AccessoryWidgetBackground />
        <VStack spacing={1}>
          <Text font={8} lineLimit={1}>{showRemainRatio ? "电信" : "电信 · 已用"}</Text>
          <Text font={13} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.55} widgetAccentable>
            {`¥${data.fee.balance}`}
          </Text>
          <Text font={9} monospacedDigit lineLimit={1} minScaleFactor={0.6}>{flow}</Text>
        </VStack>
      </ZStack>
    )
  }
  if (family === "accessoryInline") {
    return <Text lineLimit={1}>{`电信 ¥${data.fee.balance} · ${showRemainRatio ? "" : "已用 "}${flow} · ${voice}`}</Text>
  }
  if (family === "accessoryRectangular") {
    return (
      <VStack alignment="leading" spacing={2}>
        <HStack spacing={3}>
          <Text font={12} fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.65}>
            {accountLabel || "电信"}
          </Text>
          <Spacer minLength={1} />
          <Text font={12} fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} widgetAccentable>
            {`¥${data.fee.balance}`}
          </Text>
        </HStack>
        <Text font={11} monospacedDigit lineLimit={1} minScaleFactor={0.7}>{`${mode}通用　${flow}`}</Text>
        <HStack spacing={3}>
          <Text font={11} monospacedDigit lineLimit={1} minScaleFactor={0.65}>{`${mode}语音　${voice}`}</Text>
          <Spacer minLength={1} />
          <Text font={10} monospacedDigit lineLimit={1}>{data.updateTime}</Text>
        </HStack>
      </VStack>
    )
  }

  const colors = desktopPalette()
  const propsForSize = { data, rows, remaining: showRemainRatio, colors, accountLabel }
  const large = family === "systemLarge" || family === "systemExtraLarge"
  return (
    <ZStack alignment="bottomTrailing" frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={colors.background}>
      <VStack spacing={0} padding={{ bottom: 14 }} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        {family === "systemSmall" ? <SmallLayout {...propsForSize} />
          : large ? <LargeLayout {...propsForSize} wide={family === "systemExtraLarge"} />
          : <MediumLayout {...propsForSize} />}
      </VStack>
      <RefreshFooter time={data.updateTime} status={props.refreshStatus} accountId={data.accountId} />
    </ZStack>
  )
}
