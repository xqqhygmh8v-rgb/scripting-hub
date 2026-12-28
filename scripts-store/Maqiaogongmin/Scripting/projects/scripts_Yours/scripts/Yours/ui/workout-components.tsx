// Strict 1:1 port of Flutter Yours Workout Mode UI primitives:
// - YoursGlassBackdrop (localized 540x540 radial state glow + 480pt condensed numeral)
// - YoursWorkoutCardSurface (155deg state-tinted glass fill + top specular + chromatic _RimPainter)
// - YoursGlassRestPill (compact 30pt top-bar rest countdown capsule)
// - YoursWorkoutScrubber (full-width draggable scrubber with lens thumb, tracking tooltip, & left-to-right rest fill)
// - YoursWorkoutRestFrostLayer (real Gaussian-blurred card duplicate masked by 60fps sine-wave waterline)
// - YoursWorkoutRestControlBar (34pt condensed countdown + -15/+15/Skip glass bar)
// - YoursWorkoutSheenOverlay (1s diagonal specular light sweep)
// - YoursWorkoutStepperField (horizontal single-row with generous flexible number field — zero clipping)
// - YoursWorkoutNoteStrip (compact clickable note strip)
// - YoursWorkoutPrimaryButton (58pt button with 3D tactile bottom lip)

import {
  Button,
  Canvas,
  Circle,
  DragGesture,
  HStack,
  Image,
  Rectangle,
  RoundedRectangle,
  Spacer,
  Text,
  TextField,
  TimelineCanvas,
  VStack,
  ZStack,
  useEffect,
  useRef,
  useState,
  type CanvasProps,
  type Color,
  type VirtualNode,
} from "scripting"
import { t, type AppLocale } from "../l10n/index"
import type { GymSetStatus } from "../workout/deck"
import { SHEEN_MS, REST_STEP_SECONDS, formatRestCountdown, type RestTimerState } from "../workout/rest-timer"
import { computeScrubberGeometry, type ScrubberGeometry } from "../workout/scrubber-geometry"
import { type YoursPalette } from "./theme"

export { computeScrubberGeometry }

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "")
  const r = parseInt(clean.slice(0, 2), 16) || 0
  const g = parseInt(clean.slice(2, 4), 16) || 0
  const b = parseInt(clean.slice(4, 6), 16) || 0
  return [r, g, b]
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function statusHexFor(status: GymSetStatus, palette: YoursPalette): string {
  if (status === "done") return palette.success
  if (status === "expected") return palette.accent
  return palette.subtle
}

function drawRoundedRectPath(
  ctx: Parameters<CanvasProps["draw"]>[0],
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

export function YoursGlassBackdrop({
  setNumber,
  status,
  statusColor,
  cardCenterY,
  parallaxDx,
  palette,
}: {
  setNumber: number
  status: GymSetStatus
  statusColor: Color
  cardCenterY: number
  parallaxDx: number
  palette: YoursPalette
}) {
  const light = palette.brightness === "light"
  const numberAlpha = light ? 0.5 : 0.62
  const numeralTop = Math.max(88, cardCenterY - 220)

  return (
    <ZStack
      alignment="topLeading"
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}
      allowsHitTesting={false}
      clipped={true}
    >
      {/* Localized 540x540 radial ambient status glow centered behind the card */}
      <Canvas
        opaque={false}
        allowsHitTesting={false}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        draw={(ctx, size) => {
          const cx = size.width / 2
          const cy = cardCenterY
          const radius = 270
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius)
          if (light) {
            if (status === "pending") {
              g.addColorStop(0, rgba(statusColor, 0.22))
              g.addColorStop(0.55, rgba(statusColor, 0.09))
              g.addColorStop(1, rgba(statusColor, 0))
            } else {
              g.addColorStop(0, rgba(statusColor, 0.36))
              g.addColorStop(0.55, rgba(statusColor, 0.15))
              g.addColorStop(1, rgba(statusColor, 0))
            }
          } else {
            g.addColorStop(0, rgba(statusColor, 0.54))
            g.addColorStop(0.52, rgba(statusColor, 0.26))
            g.addColorStop(1, rgba(statusColor, 0))
          }
          ctx.fillStyle = g
          ctx.fillRect(0, 0, size.width, size.height)
        }}
      />

      {/* Giant 480pt condensed translucent set numeral on the trailing side */}
      <HStack
        frame={{ maxWidth: "infinity" }}
        padding={{ top: numeralTop, trailing: setNumber === 1 ? 8 : -16 }}
      >
        <Spacer />
        <Text
          font={480}
          fontWeight="heavy"
          fontWidth="condensed"
          kerning={setNumber >= 10 ? -24 : 0}
          fixedSize={true}
          lineLimit={1}
          foregroundStyle={statusColor}
          opacity={numberAlpha}
          offset={{ x: parallaxDx, y: 0 }}
        >
          {String(setNumber)}
        </Text>
      </HStack>
    </ZStack>
  )
}

/**
 * State-tinted glass card surface matching Flutter YoursGlassSurface + _SpecularPainter + _RimPainter.
 */
export function YoursWorkoutCardSurface({
  width,
  height,
  radius = 30,
  status,
  dimAlpha = 0,
  palette,
  children,
}: {
  width: number
  height: number
  radius?: number
  status: GymSetStatus
  dimAlpha?: number
  palette: YoursPalette
  children?: VirtualNode
}) {
  const light = palette.brightness === "light"
  const statusColor = statusHexFor(status, palette)

  return (
    <ZStack
      frame={{ width, height }}
      clipShape={{ type: "rect", cornerRadius: radius, style: "continuous" }}
      shadow={{
        color: light ? "rgba(30, 30, 36, 0.14)" : "rgba(0, 0, 0, 0.50)",
        radius: 28,
        y: 14,
      }}
    >
      {/* Background: 155deg state-tinted translucent fill + top specular sheen */}
      <Canvas
        opaque={false}
        allowsHitTesting={false}
        frame={{ width, height }}
        draw={(ctx, size) => {
          const w = size.width
          const h = size.height
          const g = ctx.createLinearGradient(0, 0, w * 0.55, h)
          if (light) {
            if (status === "expected") {
              g.addColorStop(0, "rgba(255, 255, 255, 0.90)")
              g.addColorStop(0.52, "rgba(255, 248, 242, 0.78)")
              g.addColorStop(1, "rgba(255, 244, 234, 0.86)")
            } else if (status === "done") {
              g.addColorStop(0, "rgba(255, 255, 255, 0.90)")
              g.addColorStop(0.52, "rgba(243, 252, 246, 0.78)")
              g.addColorStop(1, "rgba(235, 249, 240, 0.86)")
            } else {
              g.addColorStop(0, "rgba(255, 255, 255, 0.92)")
              g.addColorStop(0.52, "rgba(248, 248, 251, 0.80)")
              g.addColorStop(1, "rgba(244, 244, 248, 0.88)")
            }
          } else {
            g.addColorStop(0, "rgba(44, 44, 58, 0.78)")
            g.addColorStop(0.52, "rgba(32, 32, 44, 0.68)")
            g.addColorStop(1, "rgba(38, 38, 52, 0.74)")
          }
          ctx.fillStyle = g
          ctx.fillRect(0, 0, w, h)

          if (!light) {
            const tint = ctx.createRadialGradient(w * 0.82, h * 0.86, 0, w * 0.82, h * 0.86, w * 0.85)
            tint.addColorStop(0, rgba(statusColor, status === "pending" ? 0.08 : 0.16))
            tint.addColorStop(1, rgba(statusColor, 0))
            ctx.fillStyle = tint
            ctx.fillRect(0, 0, w, h)
          }

          // Top specular sheen
          const spec = ctx.createRadialGradient(w * 0.30, -h * 0.06, 0, w * 0.30, -h * 0.06, w * 0.75)
          spec.addColorStop(0, light ? "rgba(255, 255, 255, 0.30)" : "rgba(255, 255, 255, 0.12)")
          spec.addColorStop(0.65, "rgba(255, 255, 255, 0)")
          ctx.fillStyle = spec
          ctx.fillRect(0, 0, w, h)
        }}
      />

      {children ?? null}

      {/* Foreground: chromatic side edge glows + diagonal state-tinted _RimPainter stroke */}
      <Canvas
        opaque={false}
        allowsHitTesting={false}
        frame={{ width, height }}
        draw={(ctx, size) => {
          const w = size.width
          const h = size.height

          // Left 5pt chromatic tint
          const leftHex = status === "done" ? palette.success : palette.accent
          const lg = ctx.createLinearGradient(0, 0, 6, 0)
          lg.addColorStop(0, rgba(leftHex, light ? 0.18 : 0.22))
          lg.addColorStop(1, rgba(leftHex, 0))
          ctx.fillStyle = lg
          ctx.fillRect(0, 0, 6, h)

          // Right 5pt chromatic cool / done tint
          const rightHex = status === "done" ? palette.success : "#5A96FF"
          const rg = ctx.createLinearGradient(w, 0, w - 6, 0)
          rg.addColorStop(0, rgba(rightHex, light ? 0.15 : 0.20))
          rg.addColorStop(1, rgba(rightHex, 0))
          ctx.fillStyle = rg
          ctx.fillRect(w - 6, 0, 6, h)

          // Crisp 1.5pt diagonal border stroke tinted by card status
          const sg = ctx.createLinearGradient(0, 0, w * 0.75, h)
          sg.addColorStop(0, light ? "rgba(255, 255, 255, 0.95)" : "rgba(255, 255, 255, 0.38)")
          sg.addColorStop(0.35, light ? "rgba(0, 0, 0, 0.06)" : "rgba(255, 255, 255, 0.12)")
          sg.addColorStop(0.60, "rgba(255, 255, 255, 0.02)")
          sg.addColorStop(
            1,
            status === "pending"
              ? light
                ? "rgba(0, 0, 0, 0.12)"
                : "rgba(255, 255, 255, 0.16)"
              : rgba(statusColor, 0.82),
          )
          ctx.strokeStyle = sg
          ctx.lineWidth = 1.5
          drawRoundedRectPath(ctx, 0.75, 0.75, w - 1.5, h - 1.5, radius - 0.75)
          ctx.stroke()

          // Depth dimming veil for rear stacked cards
          if (dimAlpha > 0.005) {
            ctx.fillStyle = rgba(palette.bg, Math.min(0.45, dimAlpha))
            drawRoundedRectPath(ctx, 0, 0, w, h, radius)
            ctx.fill()
          }
        }}
      />
    </ZStack>
  )
}

function useCountdown(deadlineMs: number) {
  const [, tick] = useState(0)
  const ms = Math.max(0, deadlineMs - Date.now())
  const seconds = Math.ceil(ms / 1000)
  useEffect(() => {
    if (!seconds) return
    const id = setTimeout(() => tick(n => n + 1), ms - (seconds - 1) * 1000)
    return () => clearTimeout(id)
  }, [deadlineMs, seconds, ms])
  return formatRestCountdown(seconds)
}

export function YoursGlassRestPill({
  deadlineMs,
  palette,
  onTap,
}: {
  deadlineMs: number
  palette: YoursPalette
  onTap: () => void
}) {
  const light = palette.brightness === "light"
  return (
    <Button action={onTap} buttonStyle="plain">
      <HStack
        spacing={4}
        padding={{ horizontal: 11 }}
        frame={{ height: 30 }}
        background={light ? "rgba(216, 111, 50, 0.14)" : "rgba(232, 121, 58, 0.18)"}
        clipShape={{ type: "capsule", style: "continuous" }}
      >
        <Image systemName="timer" font={13} fontWeight="semibold" foregroundStyle={palette.accent} />
        <Text
          font={14}
          fontWeight="heavy"
          foregroundStyle={palette.accent}
          monospacedDigit={true}
          lineLimit={1}
        >
          {useCountdown(deadlineMs)}
        </Text>
      </HStack>
    </Button>
  )
}

export interface ScrubberItem {
  flatIndex: number
  exerciseIndex: number
  setIndex: number
  exerciseName: string
  status: GymSetStatus
  isRestingHere: boolean
}

function drawScrubberTrack(
  ctx: Parameters<CanvasProps["draw"]>[0],
  geom: ScrubberGeometry,
  items: readonly ScrubberItem[],
  palette: YoursPalette,
  restElapsedFraction: number,
  pulseAlpha: number,
) {
  const light = palette.brightness === "light"
  const n = geom.segs.length
  for (let i = 0; i < n; i++) {
    const seg = geom.segs[i]
    const item = items[i]
    if (!item) continue
    const rad = Math.min(4, seg.height / 2)

    if (item.status === "done") {
      ctx.fillStyle = palette.success
      drawRoundedRectPath(ctx, seg.x, seg.y, seg.width, seg.height, rad)
      ctx.fill()
    } else if (item.isRestingHere) {
      // Soft orange base + left-to-right solid orange elapsed fill
      ctx.fillStyle = light ? "rgba(216, 111, 50, 0.24)" : "rgba(232, 121, 58, 0.26)"
      drawRoundedRectPath(ctx, seg.x, seg.y, seg.width, seg.height, rad)
      ctx.fill()
      const filledW = Math.max(2, seg.width * Math.max(0, Math.min(1, restElapsedFraction)))
      ctx.fillStyle = palette.accent
      drawRoundedRectPath(ctx, seg.x, seg.y, filledW, seg.height, rad)
      ctx.fill()
    } else if (item.status === "expected") {
      ctx.fillStyle = rgba(palette.accent, pulseAlpha)
      drawRoundedRectPath(ctx, seg.x, seg.y, seg.width, seg.height, rad)
      ctx.fill()
    } else {
      ctx.fillStyle = light ? "rgba(0, 0, 0, 0.09)" : "rgba(255, 255, 255, 0.12)"
      drawRoundedRectPath(ctx, seg.x, seg.y, seg.width, seg.height, rad)
      ctx.fill()
    }
  }
}

// Local redraw only: clocks must never invalidate the deck or root tabs.
export function useClock(running: boolean, intervalMs = 1000) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!running) return
    const id = setInterval(() => tick(n => n + 1), intervalMs)
    return () => clearInterval(id)
  }, [running, intervalMs])
}

const MASK_UPDATE_MS = 100

function remainingLevel({ deadlineMs, plannedSeconds }: RestTimerState) {
  return Math.max(0, Math.min(1, (deadlineMs - Date.now()) / (plannedSeconds * 1000)))
}

export function YoursWorkoutScrubber({
  items,
  setsPerExercise,
  exerciseLabels,
  activeExerciseIndex,
  viewedFlatIndex,
  restTimer,
  trackWidth,
  locale,
  palette,
  reduceMotion,
  onScrubPreview,
  onScrubEnd,
}: {
  items: readonly ScrubberItem[]
  setsPerExercise: readonly number[]
  exerciseLabels: readonly string[]
  activeExerciseIndex: number
  viewedFlatIndex: number
  restTimer: RestTimerState | null
  trackWidth: number
  locale: AppLocale
  palette: YoursPalette
  reduceMotion: boolean
  onScrubPreview: (pos: number) => void
  onScrubEnd?: (targetFlat: number) => void
}) {
  const [dragging, setDragging] = useState(false)
  const [dragPos, setDragPos] = useState(viewedFlatIndex)
  const lastNearestRef = useRef(viewedFlatIndex)

  useClock(!!restTimer && reduceMotion, MASK_UPDATE_MS)
  const total = items.length
  if (total === 0) return null

  if (!dragging) {
    lastNearestRef.current = viewedFlatIndex
  }

  const effectiveWidth = Math.max(120, trackWidth)
  const geom = computeScrubberGeometry(effectiveWidth, setsPerExercise)
  const pos = dragging ? dragPos : Math.max(0, Math.min(total - 1, viewedFlatIndex))
  const nearest = Math.max(0, Math.min(total - 1, Math.round(pos)))
  const thumbX = geom.xFor(pos)
  const thumbW = dragging ? 76 : 34
  const thumbH = dragging ? 44 : 22
  const nearestItem = items[nearest]
  const dotColor =
    nearestItem?.status === "done"
      ? palette.success
      : nearestItem?.status === "expected" || nearestItem?.isRestingHere
        ? palette.accent
        : palette.subtle
  const light = palette.brightness === "light"

  const tooltipW = 168
  const tooltipCenterX = Math.max(tooltipW / 2, Math.min(effectiveWidth - tooltipW / 2, thumbX))

  return (
    <VStack
      spacing={0}
      padding={{ horizontal: 18, top: 4 }}
      frame={{ maxWidth: "infinity" }}
    >
      {/* Row 1: Exercise labels */}
      <HStack
        spacing={4}
        padding={{ horizontal: 6, bottom: 4 }}
        frame={{ maxWidth: "infinity", height: 18 }}
        opacity={dragging ? 0.15 : 1}
      >
        {setsPerExercise.length > 3 ? (
          <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
            <Text
              font={11}
              fontWeight="bold"
              foregroundStyle={palette.fg}
              lineLimit={1}
            >
              {exerciseLabels[activeExerciseIndex] ?? ""}
            </Text>
            <Spacer />
            <Text
              font={11}
              fontWeight="bold"
              foregroundStyle={palette.subtle}
              monospacedDigit={true}
            >
              {`${activeExerciseIndex + 1} / ${setsPerExercise.length}`}
            </Text>
          </HStack>
        ) : (
          setsPerExercise.map((_, eIdx) => (
            <Text
              key={`lbl-${eIdx}`}
              font={10}
              fontWeight="bold"
              foregroundStyle={eIdx === activeExerciseIndex ? palette.fg : palette.subtle}
              lineLimit={1}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
            >
              {exerciseLabels[eIdx] ?? ""}
            </Text>
          ))
        )}
      </HStack>

      {/* Row 2: 26pt segmented track + hit-testable continuous drag gesture + lens thumb + tracking tooltip */}
      <ZStack
        alignment="topLeading"
        frame={{ width: effectiveWidth, height: 48, alignment: "topLeading" }}
        background="rgba(0, 0, 0, 0.001)"
        contentShape={{ type: "rect", cornerRadius: 16 }}
        highPriorityGesture={DragGesture({ minDistance: 0, coordinateSpace: "local" })
          .onChanged((val) => {
            const x = geom.clampX(val.location.x)
            const nextPos = geom.posFor(x)
            const nextNearest = Math.max(0, Math.min(total - 1, Math.round(nextPos)))
            if (!dragging) setDragging(true)
            setDragPos(nextPos)
            onScrubPreview(nextPos)
            if (nextNearest !== lastNearestRef.current) {
              lastNearestRef.current = nextNearest
              HapticFeedback.selection()
            }
          })
          .onEnded((val) => {
            const x = geom.clampX(val.location.x)
            const target = Math.max(0, Math.min(total - 1, Math.round(geom.posFor(x))))
            setDragging(false)
            setDragPos(target)
            lastNearestRef.current = target
            onScrubEnd?.(target)
          })}
      >
        {/* 26pt Rounded Track */}
        <ZStack
          frame={{ width: effectiveWidth, height: 26 }}
          background={palette.controlOverlay}
          clipShape={{ type: "rect", cornerRadius: 13, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={13}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          }
          offset={{ x: 0, y: 10 }}
          allowsHitTesting={false}
        >
          {restTimer && !reduceMotion ? (
            <TimelineCanvas
              opaque={false}
              allowsHitTesting={false}
              frame={{ width: effectiveWidth, height: 26 }}
              draw={(ctx, _size, time) => {
                const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 4.188))
                drawScrubberTrack(ctx, geom, items, palette, 1 - remainingLevel(restTimer), pulse)
              }}
            />
          ) : (
            <Canvas
              opaque={false}
              allowsHitTesting={false}
              frame={{ width: effectiveWidth, height: 26 }}
              draw={(ctx) => {
                drawScrubberTrack(ctx, geom, items, palette, restTimer ? 1 - remainingLevel(restTimer) : 0, 1.0)
              }}
            />
          )}
        </ZStack>

        {/* Floating Pill / Magnifying Lens Thumb */}
        <ZStack
          frame={{ width: thumbW, height: thumbH }}
          background={
            dragging
              ? light
                ? "rgba(255, 255, 255, 0.56)"
                : "rgba(43, 43, 57, 0.56)"
              : light
                ? "rgba(255, 255, 255, 0.96)"
                : "rgba(43, 43, 57, 0.92)"
          }
          clipShape={{ type: "capsule", style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={999}
              fill="clear"
              stroke={{
                shapeStyle: dragging
                  ? light
                    ? "rgba(255, 255, 255, 0.92)"
                    : "rgba(255, 255, 255, 0.36)"
                  : light
                    ? "rgba(0, 0, 0, 0.10)"
                    : "rgba(255, 255, 255, 0.24)",
                strokeStyle: { lineWidth: dragging ? 1.5 : 1 },
              }}
              allowsHitTesting={false}
            />
          }
          shadow={{
            color: "rgba(0, 0, 0, 0.18)",
            radius: dragging ? 12 : 6,
            y: dragging ? 6 : 2,
          }}
          offset={{ x: thumbX - thumbW / 2, y: 10 + 13 - thumbH / 2 }}
          allowsHitTesting={false}
        >
          <Circle
            fill={dotColor}
            frame={{ width: dragging ? 8 : 6, height: dragging ? 8 : 6 }}
            opacity={dragging ? 0.55 : 1}
          />
        </ZStack>

        {/* Floating Tooltip tracking directly above thumbX */}
        {dragging && nearestItem ? (
          <HStack
            frame={{ width: tooltipW }}
            offset={{ x: tooltipCenterX - tooltipW / 2, y: -22 }}
            allowsHitTesting={false}
          >
            <Spacer />
            <Text
              font={12}
              fontWeight="heavy"
              foregroundStyle={palette.bg}
              padding={{ horizontal: 10, vertical: 5 }}
              background={palette.fg}
              clipShape={{ type: "rect", cornerRadius: 10, style: "continuous" }}
              shadow={{ color: "rgba(0, 0, 0, 0.20)", radius: 10, y: 4 }}
              lineLimit={1}
              fixedSize={true}
            >
              {t(locale, "workoutScrubberTip", {
                exercise: nearestItem.exerciseName,
                set: nearestItem.setIndex,
              })}
            </Text>
            <Spacer />
          </HStack>
        ) : null}
      </ZStack>
    </VStack>
  )
}

function drawWaveCapAndCrest(
  ctx: Parameters<CanvasProps["draw"]>[0],
  size: { width: number; height: number },
  level: number,
  time: number,
  light: boolean,
  flat: boolean,
) {
  const { width: w, height: h } = size
  if (w <= 0 || h <= 0) return
  const lvl = Math.max(0, Math.min(1, level))
  if (lvl <= 0.001 || lvl >= 0.999) return

  const amp = 4.5
  const top = h * (1 - lvl) - 2 * amp
  const phase = ((time / 2.6) % 1) * 2 * Math.PI
  const y = (x: number) => flat ? top : top + amp * Math.sin(x * (2 * Math.PI / 90) + phase)

  // Stroke the open crest, then close the same path into the frost mask.
  ctx.beginPath()
  ctx.moveTo(0, y(0))
  if (!flat) {
    for (let x = 3; x < w; x += 3) ctx.lineTo(x, y(x))
  }
  ctx.lineTo(w, y(w))
  ctx.strokeStyle = light ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.45)"
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.lineTo(w, top + 4 * amp)
  ctx.lineTo(0, top + 4 * amp)
  ctx.closePath()
  ctx.fillStyle = light ? "rgba(255, 250, 242, 0.72)" : "rgba(36, 36, 49, 0.68)"
  ctx.fill()
}

/**
 * Real Gaussian-blurred card duplicate clipped via bottom-aligned Rectangle mask
 * plus a direct 60fps TimelineCanvas wave cap and meniscus highlight.
 */
export function YoursWorkoutRestFrostLayer({
  restTimer,
  cardWidth,
  cardHeight,
  palette,
  reduceMotion,
  blurredCardContent,
}: {
  restTimer: RestTimerState
  cardWidth: number
  cardHeight: number
  palette: YoursPalette
  reduceMotion: boolean
  blurredCardContent: VirtualNode
}) {
  useClock(true, MASK_UPDATE_MS)
  const light = palette.brightness === "light"
  const clampedFrac = remainingLevel(restTimer)

  return (
    <ZStack
      frame={{ width: cardWidth, height: cardHeight }}
      allowsHitTesting={false}
    >
      {/* Gaussian-blurred card duplicate + frost veil clipped by officially supported Rectangle mask */}
      <ZStack
        frame={{ width: cardWidth, height: cardHeight }}
        allowsHitTesting={false}
        mask={{
          alignment: "bottom",
          content: (
            <Rectangle
              frame={{
                width: cardWidth,
                height: Math.max(0, Math.min(cardHeight, cardHeight * clampedFrac)),
              }}
            />
          ),
        }}
      >
        <Rectangle
          fill={light ? "#FFFDF9" : "#242431"}
          frame={{ width: cardWidth, height: cardHeight }}
        />
        <ZStack
          frame={{ width: cardWidth, height: cardHeight }}
          blur={{ radius: 11, opaque: false }}
        >
          {blurredCardContent}
        </ZStack>
        <Rectangle
          fill={light ? "rgba(255, 250, 242, 0.42)" : "rgba(36, 36, 49, 0.42)"}
          frame={{ width: cardWidth, height: cardHeight }}
        />
      </ZStack>

      {/* Direct 60fps wave cap & meniscus shimmer (never inside mask) */}
      {reduceMotion ? (
        <Canvas
          opaque={false}
          allowsHitTesting={false}
          frame={{ width: cardWidth, height: cardHeight }}
          draw={(ctx, size) => drawWaveCapAndCrest(ctx, size, clampedFrac, 0, light, true)}
        />
      ) : (
        <TimelineCanvas
          opaque={false}
          allowsHitTesting={false}
          frame={{ width: cardWidth, height: cardHeight }}
          draw={(ctx, size, time) =>
            drawWaveCapAndCrest(ctx, size, remainingLevel(restTimer), time, light, false)
          }
        />
      )}
    </ZStack>
  )
}

export function YoursWorkoutRestControlBar({
  deadlineMs,
  locale,
  palette,
  onAdjust,
  onSkip,
}: {
  deadlineMs: number
  locale: AppLocale
  palette: YoursPalette
  onAdjust: (deltaSeconds: number) => void
  onSkip: () => void
}) {
  const light = palette.brightness === "light"
  const chipBg = light ? "rgba(255, 255, 255, 0.72)" : "rgba(255, 255, 255, 0.10)"
  const chipBorder = light ? palette.border : "rgba(255, 255, 255, 0.22)"

  return (
    <HStack
      spacing={6}
      padding={{ leading: 16, trailing: 10, top: 10, bottom: 10 }}
      frame={{ maxWidth: "infinity" }}
      glassEffect={{
        glass: UIGlass.regular()
          .tint(light ? "rgba(255, 255, 255, 0.78)" : "rgba(43, 43, 57, 0.78)")
          .interactive(true),
        shape: { type: "rect", cornerRadius: 22, style: "continuous" },
      }}
      overlay={
        <RoundedRectangle
          cornerRadius={22}
          style="continuous"
          fill="clear"
          stroke={{
            shapeStyle: light ? "rgba(255, 255, 255, 0.90)" : "rgba(255, 255, 255, 0.18)",
            strokeStyle: { lineWidth: 1 },
          }}
          allowsHitTesting={false}
        />
      }
      shadow={{ color: "rgba(0, 0, 0, 0.16)", radius: 14, y: 6 }}
    >
      <Text
        font={34}
        fontWeight="heavy"
        fontWidth="condensed"
        foregroundStyle={palette.fg}
        monospacedDigit={true}
        lineLimit={1}
        fixedSize={true}
      >
        {useCountdown(deadlineMs)}
      </Text>
      <Spacer />

      <Button
        action={() => {
          HapticFeedback.selection()
          onAdjust(-REST_STEP_SECONDS)
        }}
        buttonStyle="plain"
      >
        <ZStack
          frame={{ width: 44, height: 38 }}
          background={chipBg}
          clipShape={{ type: "rect", cornerRadius: 13, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={13}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: chipBorder, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          }
        >
          <Text font={13} fontWeight="heavy" foregroundStyle={palette.fg} monospacedDigit={true}>
            −15
          </Text>
        </ZStack>
      </Button>

      <Button
        action={() => {
          HapticFeedback.selection()
          onAdjust(REST_STEP_SECONDS)
        }}
        buttonStyle="plain"
      >
        <ZStack
          frame={{ width: 44, height: 38 }}
          background={chipBg}
          clipShape={{ type: "rect", cornerRadius: 13, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={13}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: chipBorder, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          }
        >
          <Text font={13} fontWeight="heavy" foregroundStyle={palette.fg} monospacedDigit={true}>
            +15
          </Text>
        </ZStack>
      </Button>

      <Button
        action={() => {
          HapticFeedback.lightImpact()
          onSkip()
        }}
        buttonStyle="plain"
      >
        <ZStack
          frame={{ width: 54, height: 38 }}
          background={palette.fg}
          clipShape={{ type: "rect", cornerRadius: 13, style: "continuous" }}
        >
          <Text font={13} fontWeight="heavy" foregroundStyle={palette.bg} lineLimit={1}>
            {t(locale, "workoutRestSkipShort")}
          </Text>
        </ZStack>
      </Button>
    </HStack>
  )
}

export function YoursWorkoutSheenOverlay({ startMs }: { startMs: number }) {
  const [finished, setFinished] = useState<number | null>(null)
  useEffect(() => {
    const id = setTimeout(() => setFinished(startMs), Math.max(0, startMs + SHEEN_MS - Date.now()))
    return () => clearTimeout(id)
  }, [startMs])

  if (finished === startMs) return null

  return (
    <TimelineCanvas
      opaque={false}
      allowsHitTesting={false}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      draw={(ctx, size) => {
        const elapsed = Date.now() - startMs
        const progress = Math.max(0, Math.min(1, elapsed / SHEEN_MS))
        if (progress >= 1) return
        const eased = 1 - Math.pow(1 - progress, 2)
        const sweepX = -size.width * 0.7 + size.width * 2.0 * eased
        const bandW = size.width * 0.45

        ctx.save()
        ctx.translate(sweepX + bandW * 0.5, size.height * 0.5)
        ctx.rotate(Math.atan(0.3249))
        const grad = ctx.createLinearGradient(-bandW * 0.5, 0, bandW * 0.5, 0)
        grad.addColorStop(0, "rgba(255, 255, 255, 0)")
        grad.addColorStop(0.5, "rgba(255, 255, 255, 0.65)")
        grad.addColorStop(1, "rgba(255, 255, 255, 0)")
        ctx.fillStyle = grad
        ctx.fillRect(-bandW * 0.5, -size.height * 0.7, bandW, size.height * 1.4)
        ctx.restore()
      }}
    />
  )
}

export function YoursWorkoutStepperField({
  label,
  unit,
  value,
  editable = true,
  decimal = false,
  palette,
  onChange,
  onStep,
}: {
  label: string
  unit: string
  value: string
  editable?: boolean
  decimal?: boolean
  palette: YoursPalette
  onChange: (next: string) => void
  onStep: (direction: -1 | 1) => void
}) {
  const light = palette.brightness === "light"
  const chipBg = light ? "rgba(255, 255, 255, 0.92)" : "rgba(255, 255, 255, 0.10)"
  const chipBorder = light ? palette.border : "rgba(255, 255, 255, 0.22)"

  return (
    <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
      <Text
        font={12}
        fontWeight="heavy"
        foregroundStyle={palette.muted}
        lineLimit={1}
        frame={{ width: 34, alignment: "leading" }}
      >
        {label}
      </Text>

      <Button
        action={() => {
          if (!editable) return
          HapticFeedback.selection()
          onStep(-1)
        }}
        disabled={!editable}
        buttonStyle="plain"
      >
        <ZStack
          frame={{ width: 46, height: 46 }}
          background={chipBg}
          clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={16}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: chipBorder, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          }
          shadow={{ color: "rgba(0, 0, 0, 0.08)", radius: 6, y: 3 }}
        >
          <Text font={22} fontWeight="bold" foregroundStyle={palette.fg}>
            −
          </Text>
        </ZStack>
      </Button>

      <ZStack frame={{ minWidth: 96, maxWidth: "infinity", height: 48 }}>
        {editable ? (
          <TextField
            title={label}
            prompt="—"
            value={value}
            onChanged={onChange}
            keyboardType={decimal ? "decimalPad" : "numberPad"}
            font={36}
            fontWeight="heavy"
            fontWidth="condensed"
            minScaleFactor={0.65}
            lineLimit={1}
            multilineTextAlignment="center"
            foregroundStyle={palette.fg}
            monospacedDigit={true}
            frame={{ minWidth: 96, maxWidth: "infinity", height: 48 }}
          />
        ) : (
          <Text
            font={36}
            fontWeight="heavy"
            fontWidth="condensed"
            minScaleFactor={0.65}
            lineLimit={1}
            foregroundStyle={value ? palette.fg : palette.subtle}
            monospacedDigit={true}
          >
            {value || "—"}
          </Text>
        )}
      </ZStack>

      <Button
        action={() => {
          if (!editable) return
          HapticFeedback.selection()
          onStep(1)
        }}
        disabled={!editable}
        buttonStyle="plain"
      >
        <ZStack
          frame={{ width: 46, height: 46 }}
          background={chipBg}
          clipShape={{ type: "rect", cornerRadius: 16, style: "continuous" }}
          overlay={
            <RoundedRectangle
              cornerRadius={16}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: chipBorder, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          }
          shadow={{ color: "rgba(0, 0, 0, 0.08)", radius: 6, y: 3 }}
        >
          <Text font={22} fontWeight="bold" foregroundStyle={palette.fg}>
            +
          </Text>
        </ZStack>
      </Button>

      <Text
        font={13}
        fontWeight="semibold"
        foregroundStyle={palette.muted}
        lineLimit={1}
        frame={{ width: 28, alignment: "leading" }}
      >
        {unit}
      </Text>
    </HStack>
  )
}

export function YoursWorkoutNoteStrip({
  noteText,
  emptyLabel,
  palette,
  onTap,
}: {
  noteText: string
  emptyLabel: string
  palette: YoursPalette
  onTap?: () => void
}) {
  const light = palette.brightness === "light"
  const hasNote = noteText.trim().length > 0
  const bg = light
    ? hasNote
      ? "rgba(255, 255, 255, 0.62)"
      : "rgba(255, 255, 255, 0.42)"
    : hasNote
      ? "rgba(255, 255, 255, 0.09)"
      : "rgba(255, 255, 255, 0.05)"
  const border = light ? "rgba(0, 0, 0, 0.06)" : "rgba(255, 255, 255, 0.14)"

  return (
    <HStack
      spacing={7}
      padding={{ horizontal: 11, vertical: 9 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      background={bg}
      clipShape={{ type: "rect", cornerRadius: 14, style: "continuous" }}
      overlay={
        <RoundedRectangle
          cornerRadius={14}
          style="continuous"
          fill="clear"
          stroke={{ shapeStyle: border, strokeStyle: { lineWidth: 1 } }}
          allowsHitTesting={false}
        />
      }
      onTapGesture={onTap}
    >
      <Image
        systemName={hasNote ? "note.text" : "square.and.pencil"}
        font={14}
        foregroundStyle={hasNote ? palette.accent : palette.muted}
      />
      <Text
        font={12.5}
        fontWeight={hasNote ? "semibold" : "medium"}
        lineLimit={1}
        foregroundStyle={hasNote ? palette.fg : palette.muted}
        frame={{ maxWidth: "infinity", alignment: "leading" }}
      >
        {hasNote ? noteText.trim() : emptyLabel}
      </Text>
      <Image systemName="chevron.right" font={12} foregroundStyle={palette.subtle} />
    </HStack>
  )
}

export function YoursWorkoutPrimaryButton({
  label,
  tone,
  enabled,
  palette,
  onPressed,
}: {
  label: string
  tone: "accent" | "edit"
  enabled: boolean
  palette: YoursPalette
  onPressed: () => void
}) {
  const isAccent = tone === "accent"
  const bg = isAccent ? palette.accent : palette.surface
  const fg = isAccent ? "#FFFFFF" : palette.fg
  const lip = isAccent ? palette.accentPressed : palette.border

  return (
    <Button
      action={onPressed}
      disabled={!enabled}
      buttonStyle="plain"
      frame={{ maxWidth: "infinity" }}
    >
      <HStack
        frame={{ maxWidth: "infinity", height: 58 }}
        background={bg}
        clipShape={{ type: "rect", cornerRadius: 18, style: "continuous" }}
        overlay={
          isAccent ? undefined : (
            <RoundedRectangle
              cornerRadius={18}
              style="continuous"
              fill="clear"
              stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
              allowsHitTesting={false}
            />
          )
        }
        shadow={{ color: lip, radius: 0, y: 5 }}
        opacity={enabled ? 1 : 0.65}
      >
        <Spacer />
        <Text font={17} fontWeight="heavy" foregroundStyle={fg} lineLimit={1}>
          {label}
        </Text>
        <Spacer />
      </HStack>
    </Button>
  )
}
