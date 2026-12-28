// Strict 1:1 port of Flutter yours_mood_picker.dart:
// - Pill bar: palette.surface, cornerRadius 999, 1pt palette.border, padding 10/6
// - 5 buttons (44x44): clean circular selected highlight (Circle overlay, zero white box!),
//   scale 1.15 when selected, opacity 0.48 when dimmed
// - Root-level transparent 60fps <TimelineCanvas opaque={false} allowsHitTesting={false} />
//   renders upward-thrown 5-emoji bursts driven by mood-burst-engine.ts so particles never
//   get clipped by card boundaries or drift away from the tapped button.

import {
  Button,
  Circle,
  HStack,
  Image,
  RoundedRectangle,
  Spacer,
  Text,
  TimelineCanvas,
  ZStack,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "scripting"
import { WORKOUT_MOODS, type WorkoutMood } from "../data/models"
import { moodLabel, type AppLocale } from "../l10n/index"
import {
  evaluateThrowParticle,
  MOOD_BURST_SIZE,
  pruneFinishedThrowParticles,
  spawnThrowBurst,
  type ThrowParticle,
} from "./mood-burst-engine"
import type { YoursPalette } from "./theme"
import { getMoodImage } from "./weather-scene"

export interface MoodBurstController {
  particlesRef: { current: ThrowParticle[] }
  active: boolean
  trigger: (mood: WorkoutMood, originX: number, originY: number) => void
  markIdle: () => void
  clear: () => void
}

export function useMoodBurstController(reduceMotion = false): MoodBurstController {
  const particlesRef = useRef<ThrowParticle[]>([])
  const seedRef = useRef(0)
  const [active, setActive] = useState(false)

  const trigger = useCallback(
    (mood: WorkoutMood, originX: number, originY: number) => {
      if (reduceMotion) return
      spawnThrowBurst(
        particlesRef.current,
        mood,
        originX,
        originY,
        Date.now(),
        () => ++seedRef.current,
      )
      setActive(true)
    },
    [reduceMotion],
  )

  const markIdle = useCallback(() => {
    setActive(false)
  }, [])

  const clear = useCallback(() => {
    particlesRef.current.length = 0
    setActive(false)
  }, [])

  useEffect(() => {
    return () => {
      particlesRef.current.length = 0
    }
  }, [])

  return { particlesRef, active, trigger, markIdle, clear }
}

/**
 * Full-screen transparent 60fps overlay canvas for upward-thrown mood burst particles.
 * Mount at the root ZStack of the page (never inside a clipped card).
 */
export function MoodBurstOverlay({ controller }: { controller: MoodBurstController }) {
  const idleScheduledRef = useRef(false)

  useEffect(() => {
    if (!controller.active) {
      idleScheduledRef.current = false
    }
  }, [controller.active])

  if (!controller.active) return null

  return (
    <TimelineCanvas
      opaque={false}
      allowsHitTesting={false}
      paused={!controller.active}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      draw={(ctx) => {
        const list = controller.particlesRef.current
        const nowMs = Date.now()
        const half = MOOD_BURST_SIZE / 2

        for (let i = 0; i < list.length; i++) {
          const p = list[i]
          const ev = evaluateThrowParticle(p, nowMs)
          if (!ev) continue
          const img = getMoodImage(p.mood)
          if (!img) continue
          ctx.save()
          ctx.globalAlpha = ev.opacity
          ctx.translate(ev.x, ev.y)
          ctx.rotate(ev.rotRad)
          ctx.scale(ev.scale, ev.scale)
          ctx.drawImage({ image: img }, -half, -half, MOOD_BURST_SIZE, MOOD_BURST_SIZE)
          ctx.restore()
        }

        const remaining = pruneFinishedThrowParticles(list, nowMs)
        if (remaining === 0 && !idleScheduledRef.current) {
          idleScheduledRef.current = true
          setTimeout(() => {
            if (controller.particlesRef.current.length === 0) {
              controller.markIdle()
            } else {
              idleScheduledRef.current = false
            }
          }, 0)
        }
      }}
    />
  )
}

export function YoursMoodPicker({
  value,
  onChanged,
  onBurst,
  barWidth = 340,
  horizontalOffset = 0,
  palette,
  locale,
  reduceMotion = false,
}: {
  value: WorkoutMood | null
  onChanged: (next: WorkoutMood | null) => void
  onBurst?: (mood: WorkoutMood, buttonCenterX: number) => void
  barWidth?: number
  horizontalOffset?: number
  palette: YoursPalette
  locale: AppLocale
  reduceMotion?: boolean
}) {
  const effectiveWidth = Math.max(220, barWidth)
  const span = Math.max(0, effectiveWidth - 20 - 44)
  return (
    <HStack
      padding={{ horizontal: 10, vertical: 6 }}
      frame={{ maxWidth: "infinity", height: 56 }}
      background={palette.surface}
      clipShape={{ type: "rect", cornerRadius: 999, style: "continuous" }}
      overlay={
        <RoundedRectangle
          cornerRadius={999}
          style="continuous"
          fill="clear"
          stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1 } }}
          allowsHitTesting={false}
        />
      }
    >
      {WORKOUT_MOODS.map((m, idx) => {
        const selected = value === m
        const dimmed = value != null && !selected
        const img = getMoodImage(m)
        const buttonCenterX = horizontalOffset + 10 + 22 + (idx / 4) * span
        return (
          <HStack key={m} frame={{ maxWidth: "infinity" }}>
            {idx > 0 ? <Spacer /> : null}
            <Button
              action={() => {
                HapticFeedback.selection()
                const nextMood: WorkoutMood | null = selected ? null : m
                onChanged(nextMood)
                if (nextMood && !reduceMotion && onBurst) {
                  onBurst(nextMood, buttonCenterX)
                }
              }}
              buttonStyle="plain"
            >
              <ZStack
                frame={{ width: 44, height: 44 }}
                scaleEffect={selected ? 1.15 : 1.0}
                opacity={dimmed ? 0.48 : 1.0}
                animation={
                  reduceMotion
                    ? undefined
                    : { animation: Animation.smooth({ duration: 0.18 }), value: selected }
                }
              >
                {selected ? (
                  <Circle
                    fill={palette.panel}
                    stroke={{ shapeStyle: palette.border, strokeStyle: { lineWidth: 1.5 } }}
                    frame={{ width: 44, height: 44 }}
                    allowsHitTesting={false}
                  />
                ) : null}
                {img ? (
                  <Image
                    image={img}
                    resizable={true}
                    scaleToFit={true}
                    frame={{ width: 32, height: 32 }}
                  />
                ) : (
                  <Text font={13} foregroundStyle={selected ? palette.fg : palette.muted}>
                    {moodLabel(m, locale)}
                  </Text>
                )}
              </ZStack>
            </Button>
            {idx < WORKOUT_MOODS.length - 1 ? <Spacer /> : null}
          </HStack>
        )
      })}
    </HStack>
  )
}
