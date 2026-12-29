import { AccessoryWidgetBackground, Gauge, HStack, Spacer, Text, VStack, ZStack } from "scripting"
import { modeLabel } from "../loon"
import { expiryLabel } from "../plans"
import { fmtBytes } from "../settings"
import { latencyText, planAmount, planAmountLabel } from "../kit"
import { currentRoute, FILL, linkTo, nodeName, Page, routeCaption, WidgetCtx } from "./frame"

// The system colors the Lock Screen, so these only use its own text styles. Previews stand on a dark wallpaper.
function Accessory({ ctx, page, children }: { ctx: WidgetCtx; page: Page; children?: any }) {
  if (!ctx.inApp) return <VStack frame={FILL} widgetURL={linkTo(page)}>{children}</VStack>
  return (
    <VStack
      padding={ctx.family === "accessoryCircular" ? 0 : { horizontal: 12, vertical: 8 }}
      frame={FILL}
      background="#1C1C1E"
      clipShape={ctx.family === "accessoryRectangular" ? { type: "rect", cornerRadius: 16, style: "continuous" } : "capsule"}
      foregroundStyle="#FFFFFF"
    >
      {children}
    </VStack>
  )
}

function CircularValue({ ctx, value, unit }: { ctx: WidgetCtx; value: string; unit: string }) {
  return (
    <ZStack>
      {ctx.inApp ? null : <AccessoryWidgetBackground />}
      <VStack spacing={0} padding={6}>
        <Text font="title3" fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.5} widgetAccentable>
          {value}
        </Text>
        <Text font="caption2" lineLimit={1} minScaleFactor={0.8}>
          {unit}
        </Text>
      </VStack>
    </ZStack>
  )
}

function CircularGauge({ ratio, value, label }: { ratio: number; value: string; label: string }) {
  return (
    <Gauge
      value={Math.max(0, Math.min(1, ratio))}
      label={<Text>{label}</Text>}
      currentValueLabel={
        <Text monospacedDigit>
          {value}
        </Text>
      }
      gaugeStyle="accessoryCircularCapacity"
      accessibilityLabel={label}
    />
  )
}

function Lines({ title, value, detail, children }: { title: string; value: string; detail?: string; children?: any }) {
  return (
    <VStack alignment="leading" spacing={1} frame={{ ...FILL, alignment: "leading" }}>
      <Text font="headline" lineLimit={1} minScaleFactor={0.8} widgetAccentable>
        {title}
      </Text>
      <HStack font="subheadline">
        <Text monospacedDigit lineLimit={1}>
          {value}
        </Text>
        <Spacer minLength={0} />
      </HStack>
      {children ?? (
        <Text font="caption" monospacedDigit lineLimit={1} opacity={0.7}>
          {detail ?? ""}
        </Text>
      )}
    </VStack>
  )
}

const connectionTitle = ({ loon }: WidgetCtx) => (loon ? "没有策略组" : "未连接 Loon")

export function RouteLock({ ctx }: { ctx: WidgetCtx }) {
  const route = currentRoute(ctx)
  const page: Page = ctx.loon ? "home" : "connection"
  const result = route?.result
  const latency = route?.isDirect ? "不经代理" : latencyText(result)
  if (ctx.family === "accessoryCircular") {
    return (
      <Accessory ctx={ctx} page={page}>
        <CircularValue ctx={ctx} value={route?.isDirect ? "直连" : result ? (result.ok ? String(result.ms) : "超时") : "--"} unit={result?.ok ? "ms" : "Loon"} />
      </Accessory>
    )
  }
  return (
    <Accessory ctx={ctx} page={page}>
      {ctx.family === "accessoryRectangular" ? (
        <Lines title={route ? nodeName(route.node) : connectionTitle(ctx)} value={route ? latency : "轻点以检查"} detail={route && ctx.loon ? routeCaption(route, ctx.loon) : undefined} />
      ) : (
        <Text>{route ? `${nodeName(route.node)} ${result ? latency : ""}`.trim() : connectionTitle(ctx)}</Text>
      )}
    </Accessory>
  )
}

export function UsageLock({ ctx }: { ctx: WidgetCtx }) {
  const plan = ctx.plans[0]
  if (!plan) return <RouteLock ctx={ctx} />
  const left = 1 - plan.ratio
  if (ctx.family === "accessoryCircular") {
    const [value, unit] = planAmount(plan).split(" ")
    return (
      <Accessory ctx={ctx} page="usage">
        {plan.total > 0 ? <CircularGauge ratio={left} value={String(Math.round(left * 100))} label={`剩余 ${Math.round(left * 100)}%`} /> : <CircularValue ctx={ctx} value={value} unit={unit ?? "流量"} />}
      </Accessory>
    )
  }
  const text = `${planAmountLabel(plan)} ${planAmount(plan)}`
  return (
    <Accessory ctx={ctx} page="usage">
      {ctx.family === "accessoryRectangular" ? (
        <Lines title={plan.name} value={text} detail={expiryLabel(plan)}>
          {plan.total > 0 ? <Gauge value={left} label={<Text>剩余</Text>} labelsHidden gaugeStyle="accessoryLinearCapacity" /> : undefined}
        </Lines>
      ) : (
        <Text>{`${plan.name} ${text}`}</Text>
      )}
    </Accessory>
  )
}

export function TrafficLock({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <RouteLock ctx={ctx} />
  const down = loon.download === undefined ? "--" : fmtBytes(loon.download)
  const up = loon.upload === undefined ? "--" : fmtBytes(loon.upload)
  if (ctx.family === "accessoryCircular") {
    const [value, unit] = down.split(" ")
    return (
      <Accessory ctx={ctx} page="home">
        <CircularValue ctx={ctx} value={value} unit={unit ?? "下载"} />
      </Accessory>
    )
  }
  return (
    <Accessory ctx={ctx} page="home">
      {ctx.family === "accessoryRectangular" ? (
        <Lines title={`↓ ${down}`} value={`↑ ${up}`} detail={[modeLabel(loon.mode), loon.activeConns === undefined ? "" : `${loon.activeConns} 个连接`].filter(Boolean).join(" · ")} />
      ) : (
        <Text>{`↓ ${down}  ↑ ${up}`}</Text>
      )}
    </Accessory>
  )
}
