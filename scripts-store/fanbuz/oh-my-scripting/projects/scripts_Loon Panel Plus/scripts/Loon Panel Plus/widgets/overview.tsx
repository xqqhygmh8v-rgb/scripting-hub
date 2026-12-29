import { HStack, Image, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import { RefreshPanelIntent, SwitchModeIntent, TestNodeIntent } from "../app_intents"
import { loonIcon } from "../icon"
import { LoonData, measurable, MODE_META } from "../loon"
import { fmtBytes, fmtTime } from "../settings"
import { Paint, SkyState, SLOW_MS } from "../theme"
import { planAmount, planAmountLabel, PlanMeter } from "../kit"
import { Canvas, currentRoute, FILL, groupsInUse, isLive, MARGIN, nodeName, NotConnected, Route, Tap, WidgetCtx } from "./frame"
import { GroupGrid, MemberPicker } from "./policies"
import { NO_ROUTE } from "./route"

function Logo({ ctx, size }: { ctx: WidgetCtx; size: number }) {
  const path = loonIcon()
  if (!path) return <Image systemName="balloon.fill" font={size * 0.8} foregroundStyle={ctx.palette.skyInk} frame={{ width: size, height: size }} widgetAccentable accessibilityHidden />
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

const skyState = (route: Route, loon: LoonData): SkyState =>
  loon.stale ? "idle" : route.isDirect ? "clear" : !route.result ? "idle" : !route.result.ok ? "failed" : route.result.ms >= SLOW_MS ? "slow" : "clear"

const LOGO = 38

/** Loon and its mode. Tapping them moves on to the next mode. */
function Header({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  const { palette } = ctx
  const mode = MODE_META.find((item) => item.id === loon.mode)
  return (
    <Tap ctx={ctx} intent={mode && isLive(ctx) && loon.canMode ? SwitchModeIntent({ mode: (mode.id + 1) % MODE_META.length }) : undefined}>
      <HStack spacing={9} frame={{ height: LOGO }} contentShape="rect" accessibilityElement="combine">
        <Logo ctx={ctx} size={LOGO} />
        <VStack alignment="leading" spacing={1}>
          <Text font="headline" fontWeight="bold" foregroundStyle={palette.skyInk} lineLimit={1}>
            Loon
          </Text>
          {mode ? (
            <HStack spacing={3}>
              <Image systemName={mode.icon} font="caption2" fontWeight="semibold" foregroundStyle={palette.skyInkSecondary} accessibilityHidden />
              <Text font="caption" fontWeight="semibold" foregroundStyle={palette.skyInkSecondary} lineLimit={1}>
                {mode.short}
              </Text>
            </HStack>
          ) : null}
        </VStack>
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
  const paint = palette.sky[skyState(route, loon)]
  const background = inApp ? { background: paint } : { widgetBackground: paint }
  return (
    <ZStack alignment="topLeading" padding={MARGIN} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }} {...background}>
      <Tap ctx={ctx} intent={canTest ? TestNodeIntent({ node: route.node }) : RefreshPanelIntent(undefined)}>
        <VStack spacing={0} frame={FILL} contentShape="rect" accessibilityElement="combine">
          <Spacer minLength={LOGO} />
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
      <Header ctx={ctx} loon={loon} />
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

const isMonitored = ({ prefs }: WidgetCtx, loon: LoonData) => Boolean(prefs.monitor) && loon.policy?.bytes !== undefined

function details(ctx: WidgetCtx, loon: LoonData): string[] {
  return [
    loon.activeConns === undefined ? "" : `${loon.activeConns} 个连接`,
    isMonitored(ctx, loon) ? `${ctx.prefs.monitor} ${amount(loon.policy!.bytes)}` : loon.usedMemory === undefined ? "" : `内存 ${amount(loon.usedMemory)}`,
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

const shortCount = (count: number) => (count < 1000 ? String(count) : `${(count / 1000).toFixed(count < 9950 ? 1 : 0)}k`)

/** Connections and memory by their symbols, as the narrow panel has no room for words. A policy being watched takes their place. */
function Vitals({ ctx, loon }: { ctx: WidgetCtx; loon: LoonData }) {
  if (isMonitored(ctx, loon)) return <SkyNote ctx={ctx} text={`${ctx.prefs.monitor} ${fmtBytes(loon.policy!.bytes, true)}`} />
  const items = [
    { icon: "link", label: "连接", value: loon.activeConns === undefined ? "" : shortCount(loon.activeConns) },
    { icon: "memorychip", label: "内存", value: loon.usedMemory === undefined ? "" : fmtBytes(loon.usedMemory, true) },
  ].filter((item) => item.value)
  return (
    <HStack font="caption" fontWeight="medium" spacing={8} foregroundStyle={ctx.palette.skyInkSecondary} padding={{ top: 2 }} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {items.map(({ icon, label, value }) => (
        <HStack key={icon} spacing={3} accessibilityElement="ignore" accessibilityLabel={`${label} ${value}`}>
          <Image systemName={icon} font="caption2" fontWeight="semibold" />
          <Text monospacedDigit lineLimit={1} fixedSize>
            {value}
          </Text>
        </HStack>
      ))}
    </HStack>
  )
}

/** A line under the node's name. */
function SkyNote({ ctx, text }: { ctx: WidgetCtx; text: string }) {
  return (
    <HStack padding={{ top: 2 }}>
      <Text font="caption" fontWeight="medium" monospacedDigit foregroundStyle={ctx.palette.skyInkSecondary} lineLimit={1} minScaleFactor={0.85}>
        {text}
      </Text>
      <Spacer minLength={0} />
    </HStack>
  )
}

export function OverviewSmall({ ctx }: { ctx: WidgetCtx }) {
  const { loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  return (
    <Canvas ctx={ctx} page="home" isBleed>
      <Sky ctx={ctx} loon={loon} height={ctx.innerHeight + MARGIN * 2}>
        <SkyNote ctx={ctx} text={`↓${fmtBytes(loon.download, true)}  ↑${fmtBytes(loon.upload, true)}`} />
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
          <Sky ctx={ctx} loon={loon} height={innerHeight + MARGIN * 2}>
            {/* The smallest phones have no room for it. */}
            {groups.length && innerHeight >= 122 ? <Vitals ctx={ctx} loon={loon} /> : null}
          </Sky>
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
