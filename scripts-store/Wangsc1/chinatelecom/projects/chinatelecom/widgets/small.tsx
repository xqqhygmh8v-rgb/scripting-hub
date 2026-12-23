// 小号：尾号与时间置顶，三个数值各占一行。
import { HStack, Image, Spacer, Text, VStack } from "scripting"
import { FG, RED, SUB, TelecomLogo, WIDGET_BG } from "../theme"
import type { LayoutProps } from "./medium"
import { HeaderRefreshButton } from "./refreshButton"

export function SmallLayout({ data, rows, remaining }: LayoutProps) {
  return (
    <VStack alignment="leading" spacing={3} padding={{ horizontal: 13, vertical: 11 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={WIDGET_BG}>
      <HStack spacing={4}>
        <TelecomLogo size={16} />
        <Text font={11} fontWeight="semibold" foregroundStyle={FG} lineLimit={1} minScaleFactor={0.7}>
          {data.mobileMasked?.slice(-4) || "电信"}
        </Text>
        <Spacer minLength={1} />
        <HeaderRefreshButton compact time={data.updateTime} accountId={data.accountId} />
      </HStack>
      <Text font={25} fontWeight="bold" monospacedDigit foregroundStyle={data.fee.isArrear ? RED : FG}
        lineLimit={1} minScaleFactor={0.5} widgetAccentable>{`¥${data.fee.balance}`}</Text>
      {rows.map((row) => (
        <HStack key={row.title} spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <Image systemName={row.icon} font={11} foregroundStyle={row.tint} frame={{ width: 13 }} widgetAccentable />
          <Text font={10.5} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.7}>
            {`${remaining ? "" : "已用"}${row.title.slice(0, 2)}`}
          </Text>
          <Spacer minLength={1} />
          <Text font={12} fontWeight="semibold" foregroundStyle={FG} monospacedDigit lineLimit={1} minScaleFactor={0.55}>
            {row.value}
          </Text>
        </HStack>
      ))}
    </VStack>
  )
}
