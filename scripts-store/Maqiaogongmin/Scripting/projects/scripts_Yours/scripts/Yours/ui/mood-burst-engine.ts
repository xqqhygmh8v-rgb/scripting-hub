// Exact 1:1 port of Flutter yours_mood_picker.dart physics & trajectories:
// - _kBurstCount = 5, _kRise = 450, _kLaunchSpread = 6, _kClimbSpread = 78
// - Cubic(0.4, 0.3, 0.5, 1.0) throw curve
// - 3-stage _evalScale, _evalTilt (subtle 1..4 deg sway), and _evalOpacity

import type { WorkoutMood } from "../data/models"

export const MOOD_BURST_COUNT = 5
export const MOOD_BURST_MAX_PARTICLES = 60
export const MOOD_BURST_RISE = 450
export const MOOD_BURST_LAUNCH_SPREAD = 6
export const MOOD_BURST_CLIMB_SPREAD = 78
export const MOOD_BURST_SIZE = 34
export const MOOD_HOLD_DELAY_MS = 280
export const MOOD_HOLD_REPEAT_MS = 550

export interface ThrowParticle {
  id: number
  mood: WorkoutMood
  originX: number
  originY: number
  x0: number
  drift: number
  tiltDeg: number
  travel: number
  scale: number
  fadeAt: number
  durationMs: number
  delayMs: number
  startMs: number
}

export interface EvaluatedThrowParticle {
  x: number
  y: number
  scale: number
  rotRad: number
  opacity: number
}

// Newton-Raphson solver for Cubic(0.4, 0.3, 0.5, 1.0) matching Flutter Curves / Cubic.transform
function sampleCubic(a: number, b: number, t: number): number {
  return ((3 * a - 3 * b + 1) * t + (-6 * a + 3 * b)) * t * t + 3 * a * t
}

function sampleCubicDerivative(a: number, b: number, t: number): number {
  return (3 * (3 * a - 3 * b + 1) * t + 2 * (-6 * a + 3 * b)) * t + 3 * a
}

export function evalThrowCurve(uRaw: number): number {
  const u = Math.max(0, Math.min(1, uRaw))
  if (u <= 0) return 0
  if (u >= 1) return 1
  // x1=0.4, y1=0.3, x2=0.5, y2=1.0
  let t = u
  for (let i = 0; i < 6; i++) {
    const err = sampleCubic(0.4, 0.5, t) - u
    if (Math.abs(err) < 1e-5) break
    const deriv = sampleCubicDerivative(0.4, 0.5, t)
    if (Math.abs(deriv) < 1e-6) break
    t = Math.max(0, Math.min(1, t - err / deriv))
  }
  return sampleCubic(0.3, 1.0, t)
}

function easeOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t))
  const inv = 1 - k
  return 1 - inv * inv * inv
}

function easeInOutCubic(t: number): number {
  const k = Math.max(0, Math.min(1, t))
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function evalBurstScale(e: number, target: number): number {
  if (e < 0.1) {
    return lerp(0.6, target * 1.15, easeOutCubic(e / 0.1))
  }
  if (e < 0.22) {
    return lerp(target * 1.15, target, easeOutCubic((e - 0.1) / 0.12))
  }
  return lerp(target, target * 0.75, easeOutCubic((e - 0.22) / 0.78))
}

export function evalBurstTiltDeg(e: number, tilt: number): number {
  if (e < 0.3) {
    return lerp(0, tilt, easeInOutCubic(e / 0.3))
  }
  if (e < 0.65) {
    return lerp(tilt, -tilt * 0.65, easeInOutCubic((e - 0.3) / 0.35))
  }
  return lerp(-tilt * 0.65, tilt * 0.35, easeInOutCubic((e - 0.65) / 0.35))
}

export function evalBurstOpacity(e: number, fadeAt: number): number {
  if (e < 0.03) return Math.max(0, Math.min(1, e / 0.03))
  if (e < fadeAt) return 1
  return Math.max(0, Math.min(1, (1 - e) / Math.max(0.01, 1 - fadeAt)))
}

export function spawnThrowBurst(
  list: ThrowParticle[],
  mood: WorkoutMood,
  originX: number,
  originY: number,
  nowMs: number,
  nextId: () => number,
  rng: () => number = Math.random,
): void {
  const rand = (min: number, max: number) => min + rng() * (max - min)
  for (let i = 0; i < MOOD_BURST_COUNT; i++) {
    const lane = rand(-1, 1)
    const dir = lane < 0 ? -1 : 1
    list.push({
      id: nextId(),
      mood,
      originX,
      originY,
      x0: lane * MOOD_BURST_LAUNCH_SPREAD,
      drift: lane * MOOD_BURST_CLIMB_SPREAD,
      tiltDeg: rand(1, 4) * dir,
      travel: MOOD_BURST_RISE * rand(0.86, 1.0),
      scale: rand(0.78, 1.05),
      fadeAt: rand(0.55, 0.88),
      durationMs: rand(1400, 1800),
      delayMs: i * 250,
      startMs: nowMs,
    })
  }
  if (list.length > MOOD_BURST_MAX_PARTICLES) {
    list.splice(0, list.length - MOOD_BURST_MAX_PARTICLES)
  }
}

export function evaluateThrowParticle(
  p: ThrowParticle,
  nowMs: number,
): EvaluatedThrowParticle | null {
  const localMs = nowMs - p.startMs - p.delayMs
  if (localMs < 0 || localMs >= p.durationMs) return null
  const u = localMs / p.durationMs
  const e = evalThrowCurve(u)
  return {
    x: p.originX + p.x0 + p.drift * e,
    y: p.originY - p.travel * e,
    scale: evalBurstScale(e, p.scale),
    rotRad: (evalBurstTiltDeg(e, p.tiltDeg) * Math.PI) / 180,
    opacity: evalBurstOpacity(e, p.fadeAt),
  }
}

export function pruneFinishedThrowParticles(list: ThrowParticle[], nowMs: number): number {
  let write = 0
  for (let i = 0; i < list.length; i++) {
    const p = list[i]
    if (nowMs - p.startMs < p.delayMs + p.durationMs) {
      list[write++] = p
    }
  }
  list.length = write
  return list.length
}
