import { HStack, Image, RoundedRectangle, Spacer, Text, VStack } from "scripting"
import { RefreshPanelIntent, SwitchModeIntent, TestNodeIntent } from "../app_intents"
import { LoonData, measurable, MODE_META } from "../loon"
import { fmtBytes, fmtTime } from "../settings"
import { dialAbove, dialBeside, DIAL_HEIGHT, LatencyDial, Meter, PlanMeter, planAmount, planAmountLabel } from "../kit"
import { Canvas, clusterHeight, currentRoute, FILL, isLive, nodeName, NotConnected, Readout, Route, routeCaption, statusLine, statusPaint, Tap, WidgetCtx } from "./frame"
import { GroupGrid, MemberPicker } from "./policies"

export const NO_ROUTE: Route = { group: "", node: "没有策略组", isDirect: false }

/** Tapping the dial tests the node again. */
export function RouteDial({ ctx, route, size }: { ctx: WidgetCtx; route: Route; size: number }) {
  const canTest = isLive(ctx) && ctx.loon!.canTest && measurable(route.node)
  return (
    <Tap ctx={ctx} intent={canTest ? TestNodeIntent({ node: route.node }) : RefreshPanelIntent(undefined)}>
      <VStack frame={{ width: size, height: size * DIAL_HEIGHT, alignment: "top" }} contentShape="rect" accessibilityLabel="重新测速">
        <LatencyDial result={route.result} isDirect={route.isDirect} hint={canTest ? "轻点测速" : undefined} size={size} palette={ctx.palette} />
      </VStack>
    </Tap>
  )
}

function RouteName({ ctx, route, loon, alignment }: { ctx: WidgetCtx; route: Route; loon: LoonData; alignment: "center" | "leading" }) {
  return (
    <VStack alignment={alignment} spacing={1} frame={{ maxWidth: "infinity", alignment }}>
      <Text font={alignment === "center" ? "subheadline" : "title3"} fontWeight="semibold" foregroundStyle={ctx.palette.primary} lineLimit={1} minScaleFactor={0.75}>
        {nodeName(route.node)}
      </Text>
      <Text font="caption" foregroundStyle={statusPaint(ctx)} lineLimit={1} minScaleFactor={0.8}>
        {statusLine(ctx, routeCaption(route, loon))}
      </Text>
    </VStack>
  )
}

export function RouteSmall({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const route = currentRoute(ctx) ?? NO_ROUTE
  return (
    <Canvas ctx={ctx} page="home">
      <RouteDial ctx={ctx} route={route} size={dialAbove(ctx.innerHeight)} />
      <Spacer minLength={0} />
      <RouteName ctx={ctx} route={route} loon={loon} alignment="center" />
    </Canvas>
  )
}

function readouts({ loon, prefs }: WidgetCtx): { label: string; value: string }[] {
  if (!loon) return []
  const items: [string, string | undefined][] = [
    ["下载", loon.download === undefined ? undefined : fmtBytes(loon.download)],
    ["上传", loon.upload === undefined ? undefined : fmtBytes(loon.upload)],
    ["连接", loon.activeConns === undefined ? undefined : String(loon.activeConns)],
    prefs.monitor && loon.policy?.bytes !== undefined ? [prefs.monitor, fmtBytes(loon.policy.bytes)] : ["内存", loon.usedMemory === undefined ? undefined : fmtBytes(loon.usedMemory)],
    ["策略组", String(loon.groups.length)],
    ["更新", fmtTime(loon.t)],
  ]
  return items.flatMap(([label, value]) => (value === undefined ? [] : [{ label, value }])).slice(0, 4)
}

/** The dial with the numbers beside it. */
function Cluster({ ctx, route, loon }: { ctx: WidgetCtx; route: Route; loon: LoonData }) {
  const items = readouts(ctx)
  const height = clusterHeight(ctx)
  return (
    <HStack spacing={20} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }}>
      <RouteDial ctx={ctx} route={route} size={dialBeside(height)} />
      <VStack alignment="leading" spacing={0} frame={{ ...FILL, alignment: "leading" }}>
        <RouteName ctx={ctx} route={route} loon={loon} alignment="leading" />
        <Spacer minLength={0} />
        <VStack spacing={6}>
          {[items.slice(0, 2), items.slice(2, 4)].map((row, index) => (
            <HStack key={index} spacing={8}>
              {row.map((item) => (
                <Readout key={item.label} ctx={ctx} label={item.label} value={item.value} />
              ))}
            </HStack>
          ))}
        </VStack>
      </VStack>
    </HStack>
  )
}

export function RouteMedium({ ctx }: { ctx: WidgetCtx }) {
  if (!ctx.loon) return <NotConnected ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="home">
      <Cluster ctx={ctx} route={currentRoute(ctx) ?? NO_ROUTE} loon={ctx.loon} />
    </Canvas>
  )
}

export function RouteLarge({ ctx }: { ctx: WidgetCtx }) {
  const { loon, plans, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const plan = plans[0]
  return (
    <Canvas ctx={ctx} page="home">
      <Cluster ctx={ctx} route={currentRoute(ctx) ?? NO_ROUTE} loon={loon} />
      <Spacer minLength={0} />
      <HStack spacing={8} frame={{ maxWidth: "infinity", minHeight: 36, maxHeight: 36 }}>
        <ModeButtons ctx={ctx} loon={loon} isCompact />
      </HStack>
      <Spacer minLength={0} />
      <GroupGrid ctx={ctx} loon={loon} rows={plan ? 2 : 3} />
      {plan ? <Spacer minLength={0} /> : null}
      {plan ? (
        <VStack spacing={6}>
          <HStack font="caption">
            <Text foregroundStyle={palette.secondary} lineLimit={1}>
              {plan.name}
            </Text>
            <Spacer />
            <Text fontWeight="semibold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1}>
              {`${planAmountLabel(plan)} ${planAmount(plan)}`}
            </Text>
          </HStack>
          <PlanMeter plan={plan} palette={palette} />
        </VStack>
      ) : null}
    </Canvas>
  )
}

export function ModeButtons({ ctx, loon, isCompact }: { ctx: WidgetCtx; loon: LoonData; isCompact?: boolean }) {
  const { palette } = ctx
  return (
    <>
      {MODE_META.map((mode) => {
        const isOn = mode.id === loon.mode
        return (
          <Tap key={mode.id} ctx={ctx} intent={isLive(ctx) && loon.canMode && !isOn ? SwitchModeIntent({ mode: mode.id }) : undefined}>
            <HStack
              spacing={isCompact ? 5 : 10}
              padding={{ horizontal: isCompact ? 6 : 12 }}
              frame={{ ...FILL, alignment: isCompact ? "center" : "leading" }}
              background={<RoundedRectangle cornerRadius={isCompact ? 10 : 12} style="continuous" fill={isOn ? palette.accent : palette.control} />}
              accessibilityAddTraits={isOn ? "isSelected" : undefined}
            >
              <Image systemName={mode.icon} font="footnote" fontWeight="semibold" foregroundStyle={isOn ? palette.onAccent : palette.secondary} frame={isCompact ? undefined : { width: 18 }} accessibilityHidden />
              <Text font={isCompact ? "footnote" : "subheadline"} fontWeight="semibold" foregroundStyle={isOn ? palette.onAccent : palette.primary} lineLimit={1} minScaleFactor={0.8}>
                {isCompact ? mode.short : mode.name}
              </Text>
            </HStack>
          </Tap>
        )
      })}
    </>
  )
}

export function ModeSmall({ ctx }: { ctx: WidgetCtx }) {
  if (!ctx.loon) return <NotConnected ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="home">
      <VStack spacing={6} frame={FILL}>
        <ModeButtons ctx={ctx} loon={ctx.loon} />
      </VStack>
    </Canvas>
  )
}

const amount = (bytes?: number) => (bytes === undefined ? "--" : fmtBytes(bytes))

export function TrafficSmall({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="home">
      <VStack alignment="leading" spacing={0} frame={FILL}>
        <Readout ctx={ctx} label="下载" value={amount(loon.download)} font="title" />
        <Spacer minLength={0} />
        <Readout ctx={ctx} label="上传" value={amount(loon.upload)} font="title" />
      </VStack>
    </Canvas>
  )
}

export function TrafficMedium({ ctx }: { ctx: WidgetCtx }) {
  const { loon, prefs, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const { memoryRatio, usedMemory } = loon
  const memoryColor = memoryRatio === undefined || memoryRatio < 0.8 ? palette.accent : memoryRatio < 0.9 ? palette.warning : palette.critical
  return (
    <Canvas ctx={ctx} page="home">
      <HStack spacing={12}>
        <Readout ctx={ctx} label="下载" value={amount(loon.download)} font="title" />
        <Readout ctx={ctx} label="上传" value={amount(loon.upload)} font="title" />
      </HStack>
      <Spacer minLength={0} />
      <HStack font="caption" spacing={12}>
        <Text foregroundStyle={palette.secondary} monospacedDigit lineLimit={1}>
          {usedMemory === undefined ? "" : `内存 ${fmtBytes(usedMemory)}`}
        </Text>
        <Spacer minLength={0} />
        <Text foregroundStyle={palette.secondary} monospacedDigit lineLimit={1}>
          {prefs.monitor && loon.policy?.bytes !== undefined
            ? `${prefs.monitor} ${fmtBytes(loon.policy.bytes)}`
            : loon.activeConns === undefined
              ? statusLine(ctx, fmtTime(loon.t))
              : `${loon.activeConns} 个连接`}
        </Text>
      </HStack>
      {memoryRatio === undefined ? null : (
        <VStack padding={{ top: 8 }}>
          <Meter ratio={memoryRatio} color={memoryColor} track={palette.track} height={14} count={48} />
        </VStack>
      )}
    </Canvas>
  )
}
