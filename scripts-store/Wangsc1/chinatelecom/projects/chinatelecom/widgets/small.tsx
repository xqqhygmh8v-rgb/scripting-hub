// 小号：为三项套餐和右下角刷新时间保留空间。
import { HStack, Image, RoundedRectangle, Spacer, Text, VStack, Widget } from "scripting"
import { TelecomLogo, WidgetBar } from "../theme"
import type { LayoutProps } from "./medium"

export function SmallLayout({ data, rows, remaining, colors, accountLabel }: LayoutProps) {
  const compact = rows.length === 3 && (Widget.displaySize?.height ?? 155) < 155
  return (
    <VStack alignment="leading" spacing={compact ? 2 : 3} padding={{ horizontal: 13, vertical: compact ? 8 : 10 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack spacing={4}>
        <TelecomLogo size={compact ? 14 : 16} />
        <Text font={11} fontWeight="semibold" foregroundStyle={colors.text} lineLimit={1} minScaleFactor={0.7}>
          {accountLabel || "电信"}
        </Text>
        <Spacer minLength={1} />
        <Text font={compact ? 9 : 10} fontWeight="medium" lineLimit={1} minScaleFactor={0.75}
          padding={{ horizontal: 5, vertical: 1 }} foregroundStyle={colors.badge}
          background={<RoundedRectangle cornerRadius={6} fill={colors.badgeFill} />}>
          {remaining ? "套餐剩余" : "套餐已用"}
        </Text>
      </HStack>
      <Text font={compact ? 20 : 23} fontWeight="bold" monospacedDigit foregroundStyle={data.fee.isArrear ? colors.arrears : colors.text}
        lineLimit={1} minScaleFactor={0.5} widgetAccentable>{`¥${data.fee.balance}`}</Text>
      {rows.map((row) => (
        <VStack key={row.title} spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <HStack spacing={4}>
            <Image systemName={row.icon} font={10} foregroundStyle={row.tint} frame={{ width: 12 }} widgetAccentable />
            <Text font={10} foregroundStyle={colors.detail} lineLimit={1} minScaleFactor={0.7}>
              {`${remaining ? "" : "已用"}${row.title.slice(0, 2)}`}
            </Text>
            <Spacer minLength={1} />
            <Text font={compact ? 11 : 12} fontWeight="semibold" foregroundStyle={colors.text} monospacedDigit lineLimit={1} minScaleFactor={0.55}>
              {row.value}
            </Text>
          </HStack>
          <WidgetBar row={row} height={3} />
        </VStack>
      ))}
    </VStack>
  )
}
