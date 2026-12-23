// 中号左右分栏；大号和超大号共用话费区、环形余量列表。
import { Gauge, HStack, Image, RoundedRectangle, Spacer, Text, VStack, Widget, ZStack } from "scripting"
import { formatPercent, type CarrierData } from "../telecomApi"
import { BLUE, FG, LinearBar, PILL_BG, RED, SUB, TelecomLogo, ThinDivider, Tide, WIDGET_BG, type Quota } from "../theme"
import { HeaderRefreshButton } from "./refreshButton"

export type LayoutProps = { data: CarrierData; rows: Quota[]; remaining: boolean }

function Brand({ data, white }: { data: CarrierData; white?: boolean }) {
  return (
    <HStack spacing={6} frame={{ maxWidth: "infinity" }}>
      <TelecomLogo size={19} white={white} />
      <Text font={13} fontWeight="semibold" monospacedDigit foregroundStyle={white ? "white" : FG} lineLimit={1} minScaleFactor={0.7}>
        {data.mobileMasked || "中国电信"}
      </Text>
      <Spacer minLength={3} />
      <HeaderRefreshButton time={data.updateTime} accountId={data.accountId} white={white} />
    </HStack>
  )
}

export function MediumLayout({ data, rows, remaining }: LayoutProps) {
  const compact = (Widget.displaySize?.width ?? 330) < 320
  return (
    <VStack spacing={6} padding={{ horizontal: compact ? 12 : 16, vertical: 12 }}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetBackground={WIDGET_BG}>
      <Brand data={data} />
      <HStack spacing={compact ? 11 : 16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <VStack alignment="leading" spacing={6} frame={{ width: compact ? 91 : 104, alignment: "leading" }}>
          <Text font={12} foregroundStyle={SUB}>{data.fee.isArrear ? "账户余额" : "剩余话费"}</Text>
          <Text font={27} fontWeight="bold" foregroundStyle={data.fee.isArrear ? RED : FG} widgetAccentable
            lineLimit={1} minScaleFactor={0.48} monospacedDigit>{`¥${data.fee.balance}`}</Text>
          <Text font={11} fontWeight="medium" padding={{ horizontal: 8, vertical: 3 }} foregroundStyle={BLUE}
            background={<RoundedRectangle cornerRadius={7} fill={PILL_BG} />}>{remaining ? "套餐剩余" : "套餐已用"}</Text>
        </VStack>
        <VStack spacing={4} frame={{ minWidth: 0, maxWidth: "infinity", maxHeight: "infinity" }}>
          {rows.map((row) => (
            <VStack key={row.title} spacing={4} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
              <HStack spacing={4}>
                <Image systemName={row.icon} font={11} foregroundStyle={row.tint} frame={{ width: 13 }} widgetAccentable />
                <Text font={11} foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.75}>{row.title}</Text>
                <Spacer minLength={1} />
                <Text font={12.5} fontWeight="semibold" foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6} monospacedDigit>
                  {row.value}
                </Text>
              </HStack>
              {row.ratio != null ? <LinearBar tint={row.progressTint} ratio={row.ratio} /> : null}
            </VStack>
          ))}
        </VStack>
      </HStack>
    </VStack>
  )
}

function FeePanel({ data, wide }: { data: CarrierData; wide: boolean }) {
  const painted = !(Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground)
  return (
    <VStack alignment="leading" spacing={5} padding={{ horizontal: 18, vertical: 14 }}
      frame={wide ? { minWidth: 270, maxWidth: 270, maxHeight: "infinity" } : { maxWidth: "infinity", minHeight: 110, maxHeight: 110 }}
      background={painted ? <Tide /> : undefined}>
      <Brand data={data} white={painted} />
      {wide ? <Spacer /> : null}
      <Text font={12} foregroundStyle={painted ? "white" : SUB}>{data.fee.isArrear ? "账户余额（欠费）" : "剩余话费"}</Text>
      <Text font={wide ? 40 : 32} monospacedDigit fontWeight="bold" foregroundStyle={painted ? "white" : data.fee.isArrear ? RED : FG}
        lineLimit={1} minScaleFactor={0.5} widgetAccentable>{`¥${data.fee.balance}`}</Text>
      {wide ? <Spacer /> : null}
    </VStack>
  )
}

function QuotaList({ rows, remaining, wide }: LayoutProps & { wide: boolean }) {
  return (
    <VStack spacing={3} padding={{ horizontal: 18, vertical: 12 }} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <HStack>
        <Text font={15} fontWeight="semibold" foregroundStyle={FG}>{remaining ? "套餐剩余" : "套餐已用"}</Text>
        <Spacer />
        <Text font={12} foregroundStyle={SUB}>{`共 ${rows.length} 项`}</Text>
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
              <Text font={12} fontWeight="semibold" foregroundStyle={FG} monospacedDigit lineLimit={1} minScaleFactor={0.7}>
                {row.ratio == null ? "—" : `${formatPercent(row.ratio)}%`}
              </Text>
            </ZStack>
            <VStack alignment="leading" spacing={2}>
              <Text font={12} foregroundStyle={SUB}>{row.title}</Text>
              <Text font={wide ? 21 : 18} fontWeight="bold" monospacedDigit foregroundStyle={FG} lineLimit={1} minScaleFactor={0.6}>
                {row.value}
              </Text>
            </VStack>
            <Spacer minLength={3} />
            {row.total ? <Text font={12} monospacedDigit foregroundStyle={SUB} lineLimit={1} minScaleFactor={0.65}>{`共 ${row.total}`}</Text> : null}
          </HStack>
        </VStack>
      ))}
    </VStack>
  )
}

export function LargeLayout(props: LayoutProps & { wide: boolean }) {
  const fee = <FeePanel data={props.data} wide={props.wide} />
  const list = <QuotaList {...props} />
  return props.wide ? (
    <HStack spacing={0} widgetBackground={WIDGET_BG}>{fee}{list}</HStack>
  ) : (
    <VStack spacing={0} widgetBackground={WIDGET_BG}>{fee}{list}</VStack>
  )
}
