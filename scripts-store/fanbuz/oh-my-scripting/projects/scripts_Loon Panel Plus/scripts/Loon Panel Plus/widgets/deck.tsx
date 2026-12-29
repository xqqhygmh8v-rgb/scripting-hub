import { HStack, Rectangle, Spacer, Text, VStack } from "scripting"
import { countRules, Hit } from "../activity"
import { LoonData } from "../loon"
import { fmtBytes, fmtTime } from "../settings"
import { latencyPaint } from "../theme"
import { Dial, DIAL_HEIGHT, latencyText, Meter, planAmount, PlanMeter, Reading } from "../kit"
import { Canvas, currentRoute, FILL, nodeName, NotConnected, Notice, Route, statusLine, statusPaint, WidgetCtx } from "./frame"
import { GroupGrid, MemberPicker } from "./policies"
import { ModeButtons, NO_ROUTE, RouteDial } from "./route"
import { GaugeFrame } from "./usage"

// The dense set: more on one panel, for people who like to watch the instruments.

const ruleName = (hit: Hit) => hit.rule || hit.host
const exitName = (hit: Hit) => (hit.result === "blocked" ? "已拦截" : hit.result === "failed" ? "失败" : nodeName(hit.exit))

function HitRow({ ctx, hit, isNarrow }: { ctx: WidgetCtx; hit: Hit; isNarrow?: boolean }) {
  const { palette } = ctx
  const rule = (
    <Text font="footnote" fontWeight="semibold" foregroundStyle={palette.primary} lineLimit={1}>
      {ruleName(hit)}
    </Text>
  )
  const exit = (
    <Text font="caption" foregroundStyle={hit.result === "failed" ? palette.warning : palette.secondary} lineLimit={1}>
      {exitName(hit)}
    </Text>
  )
  if (isNarrow) {
    return (
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }} accessibilityElement="combine">
        {rule}
        {exit}
      </VStack>
    )
  }
  return (
    <VStack spacing={1} accessibilityElement="combine">
      <HStack spacing={8}>
        {rule}
        <Spacer minLength={0} />
        {exit}
      </HStack>
      <HStack spacing={8} font="caption2" foregroundStyle={palette.secondary}>
        <Text fontDesign="monospaced" lineLimit={1}>
          {hit.rule && hit.rule !== hit.host ? hit.host : hit.kind || "未知规则"}
        </Text>
        <Spacer minLength={0} />
        <Text monospacedDigit lineLimit={1} layoutPriority={1}>
          {hit.t ? fmtTime(hit.t) : ""}
        </Text>
      </HStack>
    </VStack>
  )
}

const Line = ({ ctx }: { ctx: WidgetCtx }) => <Rectangle fill={ctx.palette.divider} frame={{ maxWidth: "infinity", minHeight: 0.5, maxHeight: 0.5 }} />

const NoHits = ({ ctx }: { ctx: WidgetCtx }) => (
  <Notice ctx={ctx} page="activity" icon="list.bullet.rectangle" title={ctx.activity?.error ? "没有请求记录" : "还没有请求"} message={ctx.activity?.error || "有新请求后会显示在这里"} />
)

export function Rules({ ctx }: { ctx: WidgetCtx }) {
  const { palette, activity, family } = ctx
  if (!ctx.loon) return <NotConnected ctx={ctx} />
  const hits = activity?.hits ?? []
  if (!hits.length) return <NoHits ctx={ctx} />
  const isSmall = family === "systemSmall"
  const isLarge = family === "systemLarge"
  const counts = countRules(hits)
  const top = isLarge ? counts.slice(0, 4) : []
  // Each request takes 32 points and some air. The counts above them take about 150.
  const rows = isLarge ? Math.max(3, Math.floor((ctx.innerHeight - 150) / 40)) : 3
  // One row for each rule in the small sizes, as the same one often comes several times in a row.
  const latest = isLarge ? hits : hits.filter((hit, index) => hits.findIndex((other) => ruleName(other) === ruleName(hit)) === index)
  return (
    <Canvas ctx={ctx} page="activity">
      {top.length ? (
        <VStack spacing={9} padding={{ bottom: 10 }}>
          {top.map(({ rule, count }) => (
            <VStack key={rule} spacing={4} accessibilityElement="combine">
              <HStack font="footnote">
                <Text fontWeight="semibold" foregroundStyle={palette.primary} lineLimit={1}>
                  {rule}
                </Text>
                <Spacer minLength={0} />
                <Text monospacedDigit foregroundStyle={palette.secondary}>{`${count} 次`}</Text>
              </HStack>
              <Meter ratio={count / top[0].count} color={palette.accent} track={palette.track} height={5} count={48} />
            </VStack>
          ))}
        </VStack>
      ) : null}
      {top.length ? <Line ctx={ctx} /> : null}
      {latest.slice(0, rows).flatMap((hit, index) => [
        index || top.length ? <Spacer key={`space-${index}`} minLength={0} /> : null,
        <HitRow key={hit.id || `${hit.t}${hit.host}`} ctx={ctx} hit={hit} isNarrow={isSmall} />,
      ])}
      {latest.length < rows ? <Spacer /> : null}
    </Canvas>
  )
}

/** A label and its value on one line. */
function Pair({ ctx, label, value }: { ctx: WidgetCtx; label: string; value: string }) {
  return (
    <HStack spacing={4} accessibilityElement="combine">
      <Text font="caption" foregroundStyle={ctx.palette.secondary} lineLimit={1}>
        {label}
      </Text>
      <Spacer minLength={0} />
      <Text font="caption" fontWeight="semibold" monospacedDigit foregroundStyle={ctx.palette.primary} lineLimit={1} layoutPriority={1}>
        {value}
      </Text>
    </HStack>
  )
}

const bytes = (value?: number) => (value === undefined ? "--" : fmtBytes(value))
const lastRule = ({ activity }: WidgetCtx) => activity?.hits[0]

export function DeckSmall({ ctx }: { ctx: WidgetCtx }) {
  const { palette, loon, plans } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const route = currentRoute(ctx) ?? NO_ROUTE
  const plan = plans[0]
  const hit = lastRule(ctx)
  return (
    <Canvas ctx={ctx} page="home">
      <HStack alignment="firstTextBaseline" spacing={4}>
        <Text font="title2" fontWeight="semibold" monospacedDigit foregroundStyle={latencyPaint(route.result, palette)} lineLimit={1} minScaleFactor={0.7}>
          {route.isDirect ? "直连" : latencyText(route.result)}
        </Text>
        <Spacer minLength={0} />
      </HStack>
      <HStack>
        <Text font="caption" foregroundStyle={statusPaint(ctx)} lineLimit={1}>
          {statusLine(ctx, nodeName(route.node))}
        </Text>
        <Spacer minLength={0} />
      </HStack>
      <Spacer minLength={0} />
      <VStack spacing={3}>
        <Pair ctx={ctx} label="下载" value={bytes(loon.download)} />
        <Pair ctx={ctx} label="上传" value={bytes(loon.upload)} />
        {plan ? <Pair ctx={ctx} label="余量" value={planAmount(plan)} /> : <Pair ctx={ctx} label="连接" value={loon.activeConns === undefined ? "--" : String(loon.activeConns)} />}
        {hit ? <Pair ctx={ctx} label="规则" value={ruleName(hit)} /> : <Pair ctx={ctx} label="内存" value={bytes(loon.usedMemory)} />}
      </VStack>
      {plan && plan.total > 0 ? (
        <VStack padding={{ top: 6 }}>
          <PlanMeter plan={plan} palette={palette} height={5} count={24} />
        </VStack>
      ) : null}
    </Canvas>
  )
}

export function DeckMedium({ ctx }: { ctx: WidgetCtx }) {
  const { palette, loon } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const route = currentRoute(ctx) ?? NO_ROUTE
  const hits = ctx.activity?.hits.slice(0, 3) ?? []
  const size = Math.floor((ctx.innerHeight - 20) / DIAL_HEIGHT)
  return (
    <Canvas ctx={ctx} page={hits.length ? "activity" : "home"}>
      <HStack spacing={16} frame={FILL}>
        <VStack spacing={0} frame={{ width: size, height: ctx.innerHeight }}>
          <RouteDial ctx={ctx} route={route} size={size} />
          <Spacer minLength={0} />
          <DialName ctx={ctx} text={statusLine(ctx, nodeName(route.node))} />
        </VStack>
        <VStack spacing={0} frame={FILL}>
          <HStack font="caption" fontWeight="semibold" monospacedDigit foregroundStyle={palette.primary}>
            <Text lineLimit={1}>{`↓ ${bytes(loon.download)}`}</Text>
            <Spacer minLength={4} />
            <Text lineLimit={1}>{`↑ ${bytes(loon.upload)}`}</Text>
          </HStack>
          <Spacer minLength={0} />
          {hits.length ? (
            <VStack spacing={5}>
              {hits.map((hit) => (
                <HitRow key={hit.id || `${hit.t}${hit.host}`} ctx={ctx} hit={hit} />
              ))}
            </VStack>
          ) : (
            <GroupGrid ctx={ctx} loon={loon} rows={2} columns={1} />
          )}
        </VStack>
      </HStack>
    </Canvas>
  )
}

function DialName({ ctx, text }: { ctx: WidgetCtx; text: string }) {
  return (
    <Text font="caption" fontWeight="semibold" foregroundStyle={ctx.palette.primary} lineLimit={1} minScaleFactor={0.8}>
      {text}
    </Text>
  )
}

/** Memory takes the place of the fuel gauge until there is a subscription. */
function MemoryDial({ ctx, loon, size }: { ctx: WidgetCtx; loon: LoonData; size: number }) {
  const { palette } = ctx
  const [value, unit] = bytes(loon.usedMemory).split(" ")
  return (
    <VStack frame={{ width: size, height: size * DIAL_HEIGHT, alignment: "top" }}>
      <Dial ratio={loon.memoryRatio} size={size} color={(loon.memoryRatio ?? 0) >= 0.9 ? palette.critical : palette.accent} track={palette.track} redline={0.85} redlineColor={palette.warning}>
        <Reading label="内存" value={value} unit={unit} size={size} palette={palette} />
      </Dial>
    </VStack>
  )
}

function Stat({ ctx, label, value }: { ctx: WidgetCtx; label: string; value: string }) {
  return (
    <VStack spacing={0} frame={{ maxWidth: "infinity" }} accessibilityElement="combine">
      <Text font="caption2" foregroundStyle={ctx.palette.secondary} lineLimit={1}>
        {label}
      </Text>
      <Text font="footnote" fontWeight="semibold" monospacedDigit foregroundStyle={ctx.palette.primary} lineLimit={1} minScaleFactor={0.8}>
        {value}
      </Text>
    </VStack>
  )
}

export function DeckLarge({ ctx }: { ctx: WidgetCtx }) {
  const { loon, plans } = ctx
  if (!loon) return <NotConnected ctx={ctx} />
  const picker = MemberPicker({ ctx })
  if (picker) return picker
  const route: Route = currentRoute(ctx) ?? NO_ROUTE
  const plan = plans[0]
  const hits = ctx.activity?.hits ?? []
  // The panel around the requests has a fixed height, so larger phones show more of them.
  const rows = Math.max(2, Math.min(5, Math.floor((ctx.innerHeight - 178) / 38)))
  const size = 108
  return (
    <Canvas ctx={ctx} page="home">
      <HStack spacing={0} frame={{ maxWidth: "infinity" }}>
        <VStack spacing={3} frame={{ width: size }}>
          <RouteDial ctx={ctx} route={route} size={size} />
          <DialName ctx={ctx} text={nodeName(route.node)} />
        </VStack>
        <VStack spacing={5} frame={{ maxWidth: "infinity" }}>
          <Stat ctx={ctx} label="下载" value={bytes(loon.download)} />
          <Stat ctx={ctx} label="上传" value={bytes(loon.upload)} />
          <Stat ctx={ctx} label="连接" value={loon.activeConns === undefined ? "--" : String(loon.activeConns)} />
        </VStack>
        <VStack spacing={3} frame={{ width: size }}>
          {plan ? <GaugeFrame ctx={ctx} plan={plan} size={size} /> : <MemoryDial ctx={ctx} loon={loon} size={size} />}
          <DialName ctx={ctx} text={plan ? plan.name : loon.version ? `Loon ${loon.version}` : "Loon"} />
        </VStack>
      </HStack>
      <Spacer minLength={0} />
      <HStack spacing={8} frame={{ maxWidth: "infinity", minHeight: 32, maxHeight: 32 }}>
        <ModeButtons ctx={ctx} loon={loon} isCompact />
      </HStack>
      <Spacer minLength={0} />
      {hits.length ? (
        <VStack spacing={6}>
          <HStack font="caption" foregroundStyle={statusPaint(ctx)}>
            <Text lineLimit={1}>{statusLine(ctx, "最近命中")}</Text>
            <Spacer minLength={0} />
          </HStack>
          {hits.slice(0, rows).map((hit) => (
            <HitRow key={hit.id || `${hit.t}${hit.host}`} ctx={ctx} hit={hit} />
          ))}
        </VStack>
      ) : (
        <GroupGrid ctx={ctx} loon={loon} rows={3} />
      )}
    </Canvas>
  )
}
