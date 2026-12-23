// 中号左右分栏；大号和超大号共用话费区、环形余量列表。
import { Gauge, HStack, Image, RoundedRectangle, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { formatPercent, type CarrierData } from "../telecomApi"
import { type desktopPalette, FG, WidgetBar, TelecomLogo, ThinDivider, type Quota } from "../theme"

export type LayoutProps = { data: CarrierData; accountLabel?: string; rows: Quota[]; remaining: boolean; colors: ReturnType<typeof desktopPalette> }

function Brand({ accountLabel }: { accountLabel?: string }) {
  return (
    <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
      <TelecomLogo size={19} />
      <Text font={13} fontWeight="semibold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.7}>
        {accountLabel || "中国电信"}
      </Text>
      <Spacer minLength={3} />
    </HStack>
  )
}

export function MediumLayout({ data, accountLabel, rows, remaining, colors }: LayoutProps) {
  const compact = (Widget.displaySize?.width ?? 330) < 320
  return (
    <VStack spacing={compact ? 3 : 5} padding={{ horizontal: compact ? 12 : 16, vertical: compact ? 9 : 11 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <Brand accountLabel={accountLabel} />
      <HStack spacing={compact ? 11 : 16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack alignment="leading" spacing={6} frame={{ width: compact ? 91 : 104, alignment: "leading" }}>
          <Text font={12} foregroundStyle={colors.detail}>{data.fee.isArrear ? "账户余额" : "剩余话费"}</Text>
          <Text font={27} fontWeight="bold" foregroundStyle={data.fee.isArrear ? colors.arrears : colors.text} widgetAccentable
            lineLimit={1} minScaleFactor={0.48} monospacedDigit>{`¥${data.fee.balance}`}</Text>
          <Text font={11} fontWeight="medium" padding={{ horizontal: 8, vertical: 3 }} foregroundStyle={colors.badge}
            background={<RoundedRectangle cornerRadius={7} fill={colors.badgeFill} />}>{remaining ? "套餐剩余" : "套餐已用"}</Text>
        </VStack>
        <VStack spacing={4} frame={{ minWidth: 0, maxWidth: "infinity", maxHeight: "infinity" }}>
          {rows.map((row) => (
            <VStack key={row.title} spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
              <HStack spacing={4}>
                <Image systemName={row.icon} font={11} foregroundStyle={row.tint} frame={{ width: 13 }} widgetAccentable />
                <Text font={11} foregroundStyle={colors.detail} lineLimit={1} minScaleFactor={0.75}>{row.title}</Text>
                <Spacer minLength={1} />
                <Text font={12.5} fontWeight="semibold" foregroundStyle={colors.text} lineLimit={1} minScaleFactor={0.6} monospacedDigit>
                  {row.value}
                </Text>
              </HStack>
              <WidgetBar row={row} />
            </VStack>
          ))}
        </VStack>
      </HStack>
    </VStack>
  )
}

function FeePanel({ data, accountLabel, wide, colors }: LayoutProps & { wide: boolean }) {
  return (
    <VStack alignment="leading" spacing={5} padding={{ horizontal: 18, vertical: 14 }}
      frame={wide ? { minWidth: 270, maxWidth: 270, maxHeight: "infinity" } : { maxWidth: "infinity", minHeight: 110, maxHeight: 110 }}>
      <Brand accountLabel={accountLabel} />
      {wide ? <Spacer /> : null}
      <Text font={12} foregroundStyle={colors.detail}>{data.fee.isArrear ? "账户余额（欠费）" : "剩余话费"}</Text>
      <Text font={wide ? 40 : 32} monospacedDigit fontWeight="bold" foregroundStyle={data.fee.isArrear ? colors.arrears : colors.text}
        lineLimit={1} minScaleFactor={0.5} widgetAccentable>{`¥${data.fee.balance}`}</Text>
      {wide ? <Spacer /> : null}
    </VStack>
  )
}

function QuotaList({ rows, remaining, wide, colors }: LayoutProps & { wide: boolean }) {
  const compact = !wide && rows.length === 3 && (Widget.displaySize?.height ?? 340) < 330
  return (
    <VStack spacing={compact ? 1 : 3} padding={{ horizontal: 18, vertical: compact ? 7 : 12 }} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack>
        <Text font={15} fontWeight="semibold" foregroundStyle={colors.text}>{remaining ? "套餐剩余" : "套餐已用"}</Text>
        <Spacer />
        <Text font={12} foregroundStyle={colors.detail}>{`共 ${rows.length} 项`}</Text>
      </HStack>
      {rows.map((row, i) => (
        <VStack key={row.title} spacing={1} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          {i > 0 ? <ThinDivider /> : null}
          <HStack spacing={13} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
            <ZStack frame={{ width: 46, height: 46 }}>
              {row.ratio != null ? (
                <Gauge value={row.ratio} min={0} max={1} label={<Text font={1}> </Text>} currentValueLabel={<Text font={1}> </Text>}
                  gaugeStyle="accessoryCircularCapacity" tint={row.progressTint} />
              ) : null}
              <Text font={12} fontWeight="semibold" foregroundStyle={colors.text} monospacedDigit lineLimit={1} minScaleFactor={0.7}>
                {row.ratio == null ? "—" : `${formatPercent(row.ratio)}%`}
              </Text>
            </ZStack>
            <VStack alignment="leading" spacing={compact ? 1 : 3} frame={{ maxWidth: "infinity" }}>
              <HStack spacing={4}>
                <Text font={12} foregroundStyle={colors.detail} lineLimit={1}>{row.title}</Text>
                <Spacer minLength={2} />
                {row.total ? <Text font={12} monospacedDigit foregroundStyle={colors.detail} lineLimit={1} minScaleFactor={0.65}>{`共 ${row.total}`}</Text> : null}
              </HStack>
              <Text font={wide ? 21 : 18} fontWeight="bold" monospacedDigit foregroundStyle={colors.text} lineLimit={1} minScaleFactor={0.6}>
                {row.value}
              </Text>
              <WidgetBar row={row} />
            </VStack>
          </HStack>
        </VStack>
      ))}
    </VStack>
  )
}

export function LargeLayout(props: LayoutProps & { wide: boolean }) {
  const fee = <FeePanel {...props} />
  const list = <QuotaList {...props} />
  return props.wide ? (
    <HStack spacing={0}>{fee}{list}</HStack>
  ) : (
    <VStack spacing={0}>{fee}{list}</VStack>
  )
}
