import { Capsule, HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from "scripting"
import type { NodeResult } from "./loon"
import type { PlanView } from "./plans"
import { fmtBytes } from "./settings"
import { latencyPaint, Paint, Palette, remainPaint, SLOW_MS } from "./theme"

// The instruments, shared by the widgets and the pages in the app.

const TICKS = 41
const SWEEP = 270

type DialProps = {
  /** From 0 to 1. Leave out while there is no reading. */
  ratio?: number
  size: number
  color: Paint
  track: Paint
  /** Where the redline begins, from 0 to 1. */
  redline?: number
  redlineColor?: Paint
  children?: any
}

/** A ring of ticks, open at the bottom. */
export function Dial({ ratio, size, color, track, redline, redlineColor, children }: DialProps) {
  const last = TICKS - 1
  const lit = ratio === undefined ? -1 : Math.round(Math.max(0, Math.min(1, ratio)) * last)
  const limit = redline === undefined ? TICKS : Math.ceil(redline * last)
  const width = Math.max(1.5, size / 62)
  return (
    <ZStack frame={{ width: size, height: size }}>
      {Array.from({ length: TICKS }, (_, index) => {
        const isLit = index <= lit
        const isRed = index >= limit && redlineColor !== undefined
        return (
          // The turn goes around the tick's full-size frame, so it needs a view of its own.
          <ZStack key={index} rotationEffect={(index / last - 0.5) * SWEEP}>
            <VStack frame={{ width: size, height: size, alignment: "top" }}>
              <Capsule
                fill={isLit ? color : isRed ? redlineColor! : track}
                opacity={!isLit && isRed ? 0.5 : 1}
                frame={{ width, height: size * (index % 10 ? 0.065 : 0.1) }}
                widgetAccentable={isLit}
              />
            </VStack>
          </ZStack>
        )
      })}
      {children}
    </ZStack>
  )
}

/** The part of a dial's square that has ticks. The rest, at the bottom, is empty. */
export const DIAL_HEIGHT = 0.87

/** The largest dial with two lines of text below it, and the largest beside text. */
export const dialAbove = (height: number) => Math.floor((height - 36) / DIAL_HEIGHT)
export const dialBeside = (height: number) => Math.min(148, Math.floor(height / DIAL_HEIGHT))

/** Where a latency is on a scale from 10 ms to 1 s. Each doubling is just as far, as differences matter most among fast nodes. */
export const onScale = (ms: number) => Math.log10(Math.max(10, Math.min(1000, ms)) / 10) / 2

type ReadingProps = { label?: string; value: string; unit?: string; size: number; palette: Palette; color?: Paint }

export function Reading({ label, value, unit, size, palette, color }: ReadingProps) {
  const small = Math.max(11, Math.round(size * 0.1))
  return (
    <VStack spacing={0} padding={{ horizontal: size * 0.16 }} accessibilityElement="combine">
      {label ? (
        <Text font={small} fontWeight="medium" foregroundStyle={palette.secondary} lineLimit={1} minScaleFactor={0.8}>
          {label}
        </Text>
      ) : null}
      <Text font={Math.round(size * 0.29)} fontWeight="semibold" monospacedDigit foregroundStyle={color ?? palette.primary} lineLimit={1} minScaleFactor={0.5}>
        {value}
      </Text>
      {unit ? (
        <Text font={small} fontWeight="medium" foregroundStyle={palette.secondary} lineLimit={1} minScaleFactor={0.8}>
          {unit}
        </Text>
      ) : null}
    </VStack>
  )
}

export function LatencyDial({ result, size, palette, hint, isDirect }: { result?: NodeResult; size: number; palette: Palette; hint?: string; isDirect?: boolean }) {
  const color = latencyPaint(result, palette)
  const [value, unit] = isDirect ? ["直连", ""] : !result ? ["--", hint ?? "未测速"] : result.ok ? [String(result.ms), "ms"] : ["超时", hint ?? "未响应"]
  return (
    <Dial ratio={!result || isDirect ? undefined : result.ok ? onScale(result.ms) : 1} size={size} color={color === palette.primary ? palette.accent : color} track={palette.track} redline={onScale(SLOW_MS)} redlineColor={palette.warning}>
      <Reading value={value} unit={unit} size={size} palette={palette} color={color} />
    </Dial>
  )
}

/** Like a fuel gauge: the ticks go out as the data is used up. */
export function PlanDial({ plan, size, palette }: { plan: PlanView; size: number; palette: Palette }) {
  const [value, unit] = planAmount(plan).split(" ")
  return (
    <Dial ratio={plan.total > 0 ? 1 - plan.ratio : undefined} size={size} color={remainPaint(plan, palette)} track={palette.track}>
      <Reading label={planAmountLabel(plan)} value={value} unit={unit} size={size} palette={palette} />
    </Dial>
  )
}

export function latencyText(result?: NodeResult): string {
  if (!result) return "未测速"
  return result.ok ? `${result.ms} ms` : "超时"
}

export const planAmount = (plan: PlanView) => (plan.t <= 0 ? "--" : fmtBytes(plan.total > 0 ? plan.remain : plan.used))
export const planAmountLabel = (plan: PlanView) => (plan.t <= 0 ? "未读取" : plan.total > 0 ? "剩余" : "已用")

/** The dial laid flat. */
export function Meter({ ratio, color, track, height = 8, count = 36 }: { ratio: number; color: Paint; track: Paint; height?: number; count?: number }) {
  const lit = ratio <= 0 ? 0 : Math.max(1, Math.round(Math.min(1, ratio) * count))
  return (
    <HStack spacing={3} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height }} accessibilityHidden>
      {Array.from({ length: count }, (_, index) => (
        <RoundedRectangle key={index} cornerRadius={1} fill={index < lit ? color : track} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetAccentable={index < lit} />
      ))}
    </HStack>
  )
}

export function PlanMeter({ plan, palette, height, count }: { plan: PlanView; palette: Palette; height?: number; count?: number }) {
  if (plan.total <= 0) return null
  return <Meter ratio={1 - plan.ratio} color={remainPaint(plan, palette)} track={palette.track} height={height} count={count} />
}

type BarsProps = {
  /** `null` where nothing was recorded. */
  values: (number | null)[]
  palette: Palette
  height: number
  spacing?: number
  /** Drawn at full strength, the others dimmed. */
  highlight?: number
  axis?: string[]
}

export function Bars({ values, palette, height, spacing = 3, highlight, axis }: BarsProps) {
  const peak = Math.max(1, ...values.map((value) => value ?? 0))
  return (
    <VStack spacing={4} frame={{ maxWidth: "infinity" }}>
      <HStack alignment="bottom" spacing={spacing} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height, alignment: "bottom" }} accessibilityHidden>
        {values.map((value, index) => (
          <RoundedRectangle
            key={index}
            cornerRadius={1.5}
            fill={value ? palette.accent : palette.track}
            opacity={!value || highlight === undefined || index === highlight ? 1 : 0.45}
            frame={{ maxWidth: "infinity", minHeight: 0, maxHeight: value ? Math.max(3, (value / peak) * height) : 2 }}
            widgetAccentable={Boolean(value)}
          />
        ))}
      </HStack>
      {axis ? (
        <HStack spacing={0}>
          {axis.flatMap((label, index) => [
            index ? <Spacer key={`space-${index}`} minLength={0} /> : null,
            <Text key={label} font="caption2" foregroundStyle={palette.secondary} lineLimit={1}>
              {label}
            </Text>,
          ])}
        </HStack>
      ) : null}
    </VStack>
  )
}

/** Recent speed tests. Taller is slower, and a failed one reaches the top. */
export function LatencyHistory({ result, palette, height }: { result: NodeResult; palette: Palette; height: number }) {
  // Room for a fixed number of tests, so that the bars don't change width as they come in.
  const tests: (number | null)[] = [...Array(Math.max(0, 24 - result.h.length)).fill(null), ...result.h.slice(-24)]
  const peak = Math.max(1, ...result.h)
  return (
    <HStack alignment="bottom" spacing={3} frame={{ maxWidth: "infinity", minHeight: height, maxHeight: height, alignment: "bottom" }} accessibilityHidden>
      {tests.map((ms, index) => (
        <RoundedRectangle
          key={index}
          cornerRadius={1.5}
          fill={ms === null ? palette.track : ms < 0 ? palette.critical : ms >= SLOW_MS ? palette.warning : palette.accent}
          opacity={ms === null || ms < 0 || ms >= SLOW_MS || index === tests.length - 1 ? 1 : 0.45}
          frame={{ maxWidth: "infinity", minHeight: 0, maxHeight: ms === null ? 2 : ms < 0 ? height : Math.max(3, (ms / peak) * height) }}
        />
      ))}
    </HStack>
  )
}

export function historyNote(tests: number[]): string {
  const good = tests.filter((ms) => ms > 0)
  if (!good.length) return `最近 ${tests.length} 次测速都没有响应`
  const failed = tests.length - good.length
  return `最近 ${tests.length} 次测速，${Math.min(...good)} 至 ${Math.max(...good)} ms${failed ? `，${failed} 次超时` : ""}`
}

/** A row with a label and its value, for lists in the app. */
export function ValueRow({ title, value, color }: { title: string; value: string; color?: Paint }) {
  return (
    <HStack accessibilityElement="combine">
      <Text>{title}</Text>
      <Spacer />
      <Text foregroundStyle={color ?? "secondaryLabel"} monospacedDigit multilineTextAlignment="trailing">
        {value}
      </Text>
    </HStack>
  )
}
