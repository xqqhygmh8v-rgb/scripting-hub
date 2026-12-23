// widgets/root.tsx — 小组件统一渲染分发（含桌面小/中/大号与锁屏小组件）

import { AccessoryWidgetBackground, HStack, Image, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import type { UiSettings } from "../settings"
import type { CarrierData } from "../telecomApi"
import { FG, ORANGE, SUB, TelecomLogo, WIDGET_BG, quotas } from "../theme"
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
  const { showRemainRatio } = ui

  const rows = quotas(data, showRemainRatio)
  const family = String(Widget.family ?? "")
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
            {data.mobileMasked || "电信"}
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

  const propsForSize = { data, rows, remaining: showRemainRatio }
  if (family === "systemSmall") return <SmallLayout {...propsForSize} />
  if (family === "systemLarge" || family === "systemExtraLarge") {
    return <LargeLayout {...propsForSize} wide={family === "systemExtraLarge"} />
  }
  return <MediumLayout {...propsForSize} />
}
