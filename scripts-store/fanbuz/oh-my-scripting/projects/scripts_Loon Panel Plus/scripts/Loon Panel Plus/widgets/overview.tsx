import { Capsule, HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { RefreshPanelIntent, SwitchModeIntent, TestNodeIntent } from "../app_intents"
import { loonIcon } from "../icon"
import { LoonData, measurable, MODE_META } from "../loon"
import { fmtBytes, fmtTime } from "../settings"
import { Paint, SkyState, SLOW_MS } from "../theme"
import { onScale, planAmount, planAmountLabel, PlanMeter } from "../kit"
import { Canvas, currentRoute, FILL, groupsInUse, isLive, MARGIN, nodeName, NotConnected, Route, Tap, WidgetCtx } from "./frame"
import { GroupGrid, MemberPicker } from "./policies"
import { NO_ROUTE } from "./route"

// Loon's icon is a hot-air balloon, so here it flies: the lower the latency, the higher it is.

function Logo({ ctx, size }: { ctx: WidgetCtx; size: number }) {
  const path = loonIcon()
  if (!path) return <Image systemName="balloon.fill" font={size * 0.8} foregroundStyle={ctx.palette.brand} frame={{ width: size, height: size }} widgetAccentable accessibilityHidden />
  return (
    <Image
      filePath={path}
      resizable
      scaleToFit
      widgetAccentedRenderingMode="fullColor"
      frame={{ width: size, height: size }}
      clipShape={{ type: "rect", cornerRadius: size * 0.225, style: "continuous" }}
      accessibilityHidden
    />
  )
}

const RUNGS = 15

/** The balloon beside a scale of its height. */
function Altitude({ ctx, route, height }: { ctx: WidgetCtx; route: Route; height: number }) {
  const { palette } = ctx
  const size = 28
  const { result } = route
  const altitude = route.isDirect ? 1 : result?.ok ? 1 - onScale(result.ms) : 0
  const top = Math.round((height - size) * (1 - altitude))
  const level = Math.round(((height - top - size / 2) / height) * RUNGS)
  return (
    <HStack alignment="top" spacing={5} frame={{ height }} accessibilityHidden>
      <VStack spacing={0} padding={{ top }}>
        <Logo ctx={ctx} size={size} />
      </VStack>
      <VStack alignment="trailing" spacing={0} frame={{ width: 10, height }}>
        {Array.from({ length: RUNGS }, (_, index) => {
          const rung = RUNGS - index
          return (
            <VStack key={index} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "trailing" }}>
              <Capsule fill={palette.skyInk} opacity={rung <= level ? 1 : 0.35} frame={{ width: index % 7 ? 6 : 10, height: 1.5 }} />
            </VStack>
          )
        })}
      </VStack>
    </HStack>
  )
}

const skyState = (route: Route, loon: LoonData): SkyState =>
  loon.stale ? "idle" : route.isDirect ? "clear" : !route.result ? "idle" : !route.result.ok ? "failed" : route.result.ms >= SLOW_MS ? "slow" : "clear"

/** Tapping it moves on to the next mode. */
function Mode({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  const { palette } = ctx
  const mode = MODE_META.find((item) => item.id === loon.mode)
  if (!mode) return null
  return (
    <Tap ctx={ctx} intent={isLive(ctx) && loon.canMode ? SwitchModeIntent({ mode: (mode.id + 1) % MODE_META.length }) : undefined}>
      <HStack spacing={4} frame={{ height: 24 }} contentShape="rect" accessibilityElement="combine">
        <Image systemName={mode.icon} font="caption" fontWeight="semibold" foregroundStyle={palette.skyInk} accessibilityHidden />
        <Text font="footnote" fontWeight="semibold" foregroundStyle={palette.skyInk} lineLimit={1} fixedSize>
          {mode.short}
        </Text>
      </HStack>
    </Tap>
  )
}

/** The panel to see first. Tapping it, other than on the mode, tests the node again. */
function Sky({ ctx, loon, height, children }: { ctx: WidgetCtx; loon: LoonData; height: number; children?: any }) {
  const { palette, family, inApp, note } = ctx
  const route = currentRoute(ctx) ?? NO_ROUTE
  const { result } = route
  const canTest = isLive(ctx) && loon.canTest && measurable(route.node)
  const value = route.isDirect ? "直连" : result ? (result.ok ? String(result.ms) : "超时") : "--"
  const status = note ? note.text : loon.stale ? `${fmtTime(loon.t, Date.now() - loon.t > 12 * 3_600_000)} 的数据` : route.isDirect && !route.group ? "不经过代理" : nodeName(route.node)
  const inner = height - MARGIN * 2
  const paint = palette.sky[skyState(route, loon)]
  const background = inApp ? { background: paint } : { widgetBackground: paint }
  // The number and the name under it take 66 points, and the balloon has the rest.
  const air = inner - 66 - (children ? 18 : 0)
  return (
    <ZStack alignment="topLeading" padding={MARGIN} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }} {...background}>
      <Tap ctx={ctx} intent={canTest ? TestNodeIntent({ node: route.node }) : RefreshPanelIntent(undefined)}>
        <VStack spacing={0} frame={FILL} contentShape="rect" accessibilityElement="combine">
          <HStack spacing={0}>
            <Spacer minLength={0} />
            <Altitude ctx={ctx} route={route} height={air} />
          </HStack>
          <Spacer minLength={0} />
          <HStack alignment="firstTextBaseline" spacing={3}>
            <Text font={/^\d|^-/.test(value) ? 44 : 36} fontWeight="bold" monospacedDigit foregroundStyle={palette.skyInk} lineLimit={1} minScaleFactor={0.6} widgetAccentable>
              {value}
            </Text>
            {result?.ok || value === "--" ? (
              <Text font="footnote" fontWeight="semibold" foregroundStyle={palette.skyInkSecondary} lineLimit={1}>
                {result?.ok ? "ms" : "未测速"}
              </Text>
            ) : null}
            <Spacer minLength={0} />
          </HStack>
          <HStack spacing={0}>
            <Text font="footnote" fontWeight="semibold" foregroundStyle={palette.skyInk} lineLimit={1} minScaleFactor={0.8}>
              {status}
            </Text>
            <Spacer minLength={8} />
            {family === "systemLarge" ? (
              <Text font="footnote" monospacedDigit foregroundStyle={palette.skyInkSecondary} lineLimit={1}>
                {details(ctx, loon).join(" · ")}
              </Text>
            ) : null}
          </HStack>
          {children}
        </VStack>
      </Tap>
      <Mode ctx={ctx} loon={loon} />
    </ZStack>
  )
}

const amount = (bytes?: number) => (bytes === undefined ? "--" : fmtBytes(bytes))

function Amount({ ctx, isUpload, value, size }: { ctx: WidgetCtx; isUpload?: boolean; value: string; size: number }) {
  const { palette } = ctx
  return (
    <HStack alignment="firstTextBaseline" spacing={5} accessibilityElement="combine" accessibilityLabel={`${isUpload ? "上传" : "下载"} ${value}`}>
      <Image systemName={isUpload ? "arrow.up" : "arrow.down"} font={Math.round(size * 0.5)} fontWeight="bold" foregroundStyle={isUpload ? palette.upload : palette.brand} widgetAccentable={!isUpload} accessibilityHidden />
      <Text font={size} fontWeight="bold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1} minScaleFactor={0.6}>
        {value}
      </Text>
    </HStack>
  )
}

type TrackProps = { ctx: WidgetCtx; share: number; color: Paint; count: number; isLower?: boolean }

/** One side of the ruler. Its long ticks point away from the middle. */
function Track({ ctx, share, color, count, isLower }: TrackProps) {
  // Something always shows, however little it was.
  const lit = share > 0 ? Math.max(1, Math.round(share * count)) : 0
  const alignment = isLower ? "top" : "bottom"
  return (
    <HStack alignment={alignment} spacing={3} frame={{ maxWidth: "infinity", minHeight: 6, maxHeight: 6, alignment }}>
      {Array.from({ length: count }, (_, index) => (
        <RoundedRectangle
          key={index}
          cornerRadius={1}
          fill={index < lit ? color : ctx.palette.track}
          frame={{ maxWidth: "infinity", minHeight: 0, maxHeight: index % 6 ? 4 : 6 }}
          widgetAccentable={index < lit}
        />
      ))}
    </HStack>
  )
}

/** A two-track ruler: downloads above, uploads below, each as a share of both together. */
function Ruler({ ctx, loon, count }: { ctx: WidgetCtx; loon: LoonData; count: number }) {
  const { palette } = ctx
  const { download = 0, upload = 0 } = loon
  const total = download + upload || 1
  return (
    <VStack spacing={2} frame={{ maxWidth: "infinity" }} accessibilityHidden>
      <Track ctx={ctx} share={download / total} color={palette.brand} count={count} />
      <Track ctx={ctx} share={upload / total} color={palette.upload} count={count} isLower />
    </VStack>
  )
}

function Flows({ ctx, loon, size }: { ctx: WidgetCtx; loon: LoonData; size: number }) {
  return (
    <VStack spacing={5}>
      <HStack spacing={8}>
        <Amount ctx={ctx} value={amount(loon.download)} size={size} />
        <Spacer minLength={0} />
        <Amount ctx={ctx} isUpload value={amount(loon.upload)} size={size} />
      </HStack>
      <Ruler ctx={ctx} loon={loon} count={size > 20 ? 49 : 31} />
    </VStack>
  )
}

function details({ prefs }: WidgetCtx, loon: LoonData): string[] {
  return [
    loon.activeConns === undefined ? "" : `${loon.activeConns} 个连接`,
    prefs.monitor && loon.policy?.bytes !== undefined ? `${prefs.monitor} ${amount(loon.policy.bytes)}` : loon.usedMemory === undefined ? "" : `内存 ${amount(loon.usedMemory)}`,
  ].filter(Boolean)
}

function Details({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  return (
    <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {details(ctx, loon).map((item) => (
        <Text key={item} font="subheadline" fontWeight="medium" monospacedDigit foregroundStyle={ctx.palette.secondary} lineLimit={1}>
          {item}
        </Text>
      ))}
    </VStack>
  )
}

export function OverviewSmall({ ctx }: { ctx: WidgetCtx }) {
  const { loon, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="home" isBleed>
      <Sky ctx={ctx} loon={loon} height={ctx.innerHeight + MARGIN * 2}>
        <HStack font="caption" fontWeight="medium" monospacedDigit foregroundStyle={palette.skyInkSecondary} padding={{ top: 3 }}>
          <Text lineLimit={1} minScaleFactor={0.8}>{`↓${fmtBytes(loon.download, true)}  ↑${fmtBytes(loon.upload, true)}`}</Text>
          <Spacer minLength={0} />
        </HStack>
      </Sky>
    </Canvas>
  )
}

export function OverviewMedium({ ctx }: { ctx: WidgetCtx }) {
  const { loon, innerHeight } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const groups = groupsInUse(ctx, 4)
  return (
    <Canvas ctx={ctx} page="home" isBleed>
      <HStack spacing={0} frame={FILL}>
        <VStack frame={{ width: 130 }}>
          <Sky ctx={ctx} loon={loon} height={innerHeight + MARGIN * 2} />
        </VStack>
        <VStack spacing={0} padding={MARGIN} frame={FILL}>
          <Flows ctx={ctx} loon={loon} size={19} />
          <Spacer minLength={0} />
          <GroupGrid ctx={ctx} loon={loon} rows={2} groups={groups} spacing={12} />
          {groups.length ? null : <Details ctx={ctx} loon={loon} />}
        </VStack>
      </HStack>
    </Canvas>
  )
}

export function OverviewLarge({ ctx }: { ctx: WidgetCtx }) {
  const { loon, plans, palette } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const plan = plans[0]
  const rows = plan ? 2 : 3
  return (
    <Canvas ctx={ctx} page="home" isBleed>
      <Sky ctx={ctx} loon={loon} height={152} />
      <VStack spacing={0} padding={{ horizontal: MARGIN, top: 14, bottom: MARGIN }} frame={FILL}>
        <Flows ctx={ctx} loon={loon} size={24} />
        <Spacer minLength={0} />
        <GroupGrid ctx={ctx} loon={loon} rows={rows} groups={groupsInUse(ctx, rows * 2)} />
        {plan ? <Spacer minLength={0} /> : null}
        {plan ? (
          <VStack spacing={5}>
            <HStack font="caption">
              <Text foregroundStyle={palette.secondary} lineLimit={1}>
                {plan.name}
              </Text>
              <Spacer minLength={0} />
              <Text fontWeight="semibold" monospacedDigit foregroundStyle={palette.primary} lineLimit={1}>
                {`${planAmountLabel(plan)} ${planAmount(plan)}`}
              </Text>
            </HStack>
            <PlanMeter plan={plan} palette={{ ...palette, accent: palette.brand }} height={7} count={49} />
          </VStack>
        ) : null}
      </VStack>
    </Canvas>
  )
}
