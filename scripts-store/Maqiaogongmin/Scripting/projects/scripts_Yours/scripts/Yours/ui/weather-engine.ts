// Pure TypeScript 5-mood weather physics & palette engine ported 1:1 from Flutter Yours:
// - weather_palette.dart, mote_scene.dart, leaf_scene.dart, fog_scene.dart, rain_scene.dart, snow_scene.dart
// Zero Scripting runtime dependencies so Node unit tests exercise the exact production engine.

import type { WorkoutMood } from "../data/models"

export interface WeatherLedge {
  left: number
  right: number
  top: number
  radius: number
}

export interface WeatherColorSpec {
  skyGreat: string
  skyGood: string
  skyMeh: string
  skyTired: string
  skySore: string
  skyFloorMeh: number
  skyFloorSore: number
  fog: string
  fogAlpha: number
  fogEdgeAlpha: number
  rain: string
  rainAlpha: number
  pool: string
  dropFill: string
  poolHighlight: string
  snow: string
  snowShadow: string
  mote: string
  glow: string
  glowAlpha: number
  leafColors: readonly [string, string, string, string]
}

export const WEATHER_PALETTE_LIGHT: WeatherColorSpec = {
  skyGreat: "#FAE0C4",
  skyGood: "#EEE0CA",
  skyMeh: "#CED3DB",
  skyTired: "#BEC7D3",
  skySore: "#C1CFE0",
  skyFloorMeh: 0.3,
  skyFloorSore: 0.5,
  fog: "#848E9C",
  fogAlpha: 0.95,
  fogEdgeAlpha: 0.5,
  rain: "#4E5C74",
  rainAlpha: 0.34,
  pool: "rgba(120, 152, 196, 0.30)",
  dropFill: "rgba(120, 152, 196, 0.75)",
  poolHighlight: "rgba(255, 255, 255, 0.90)",
  snow: "#FFFFFF",
  snowShadow: "rgba(60, 72, 92, 0.55)",
  mote: "#D86F32",
  glow: "#D86F32",
  glowAlpha: 0.15,
  leafColors: ["#C9783A", "#B05B2C", "#7F8E4E", "#D49A4E"],
}

export const WEATHER_PALETTE_DARK: WeatherColorSpec = {
  skyGreat: "#2E1F1A",
  skyGood: "#26201C",
  skyMeh: "#262836",
  skyTired: "#161C28",
  skySore: "#1F283A",
  skyFloorMeh: 0.0,
  skyFloorSore: 0.0,
  fog: "#C4CAE2",
  fogAlpha: 0.6,
  fogEdgeAlpha: 0.32,
  rain: "#C8D6EB",
  rainAlpha: 0.42,
  pool: "rgba(170, 200, 240, 0.34)",
  dropFill: "rgba(170, 200, 240, 0.75)",
  poolHighlight: "rgba(190, 214, 246, 0.18)",
  snow: "#FFFFFF",
  snowShadow: "rgba(0, 0, 0, 0.35)",
  mote: "#FFB870",
  glow: "#E8793A",
  glowAlpha: 0.22,
  leafColors: ["#E08A45", "#C9693A", "#A3AE6C", "#E6B35E"],
}

export function getWeatherPalette(light: boolean): WeatherColorSpec {
  return light ? WEATHER_PALETTE_LIGHT : WEATHER_PALETTE_DARK
}

export function skyColorForMood(p: WeatherColorSpec, mood: WorkoutMood): string {
  switch (mood) {
    case "great":
      return p.skyGreat
    case "good":
      return p.skyGood
    case "meh":
      return p.skyMeh
    case "tired":
      return p.skyTired
    case "sore":
      return p.skySore
  }
}

export function skyFloorForMood(p: WeatherColorSpec, mood: WorkoutMood): number {
  if (mood === "great") return p === WEATHER_PALETTE_LIGHT ? 0.22 : 0.28
  if (mood === "meh") return p.skyFloorMeh
  if (mood === "sore") return p.skyFloorSore
  return 0.0
}

export const WEATHER_BIN_COUNT = 44
export const STATE_IDLE = 0
export const STATE_AIR = 1
export const STATE_REST = 2
export const STATE_SLIDE = 3
export const STATE_FALL = 4

export const KIND_MAIN = 0
export const KIND_SPLASH = 1
export const KIND_DRIP = 2
export const KIND_CLUMP = 3

export interface WeatherParticle {
  state: number
  kind: number
  x: number
  y: number
  vx: number
  vy: number
  r: number
  age: number
  life: number
  twinkle: number
  phase: number
  sink: boolean
  restX: number
  restTimer: number
  rot: number
  vr: number
  flip: number
  vflip: number
  colorIndex: number
  len: number
  opacity: number
  theta: number
  side: number
  cornerX: number
  cornerY: number
  cornerRadius: number
  baseX: number
  amp: number
  freq: number
  edgeX: number
}

function makeParticle(): WeatherParticle {
  return {
    state: STATE_IDLE,
    kind: KIND_MAIN,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: 2,
    age: 0,
    life: 8,
    twinkle: 2,
    phase: 0,
    sink: false,
    restX: 0,
    restTimer: 0,
    rot: 0,
    vr: 0,
    flip: 0,
    vflip: 0,
    colorIndex: 0,
    len: 12,
    opacity: 0.8,
    theta: 0,
    side: 1,
    cornerX: 0,
    cornerY: 0,
    cornerRadius: 28,
    baseX: 0,
    amp: 12,
    freq: 0.6,
    edgeX: 0,
  }
}

export interface WeatherSimState {
  mood: WorkoutMood
  seed: number
  age: number
  lastTime: number | null
  pool: WeatherParticle[]
  bins: Float32Array
  gustTimer: number
  gust: number
  dripTimer: number
  clumpTimer: number
  targetMain: number
  initialized: boolean
}

function nextRand(sim: WeatherSimState): number {
  sim.seed = (sim.seed * 16807) % 2147483647
  return (sim.seed - 1) / 2147483646
}

function randRange(sim: WeatherSimState, min: number, max: number): number {
  return min + nextRand(sim) * (max - min)
}

function acquire(pool: WeatherParticle[]): WeatherParticle | null {
  for (let i = 0; i < pool.length; i++) {
    if (pool[i].state === STATE_IDLE) return pool[i]
  }
  return null
}

export function ledgeFlatSpan(ledge: WeatherLedge): { x0: number; x1: number; valid: boolean } {
  const x0 = ledge.left + ledge.radius
  const x1 = ledge.right - ledge.radius
  return { x0, x1, valid: x1 - x0 > 24 }
}

export function weatherBinOf(ledge: WeatherLedge, x: number): number {
  const { x0, x1 } = ledgeFlatSpan(ledge)
  const frac = Math.max(0, Math.min(0.999, (x - x0) / Math.max(1, x1 - x0)))
  return Math.floor(frac * WEATHER_BIN_COUNT)
}

export function weatherBinX(ledge: WeatherLedge, i: number): number {
  const { x0, x1 } = ledgeFlatSpan(ledge)
  return x0 + ((i + 0.5) / WEATHER_BIN_COUNT) * (x1 - x0)
}

export function createWeatherSim(mood: WorkoutMood, densityScale = 1): WeatherSimState {
  const poolSize =
    mood === "tired" ? 132 : mood === "sore" ? 104 : mood === "great" ? 32 : mood === "good" ? 16 : 0
  const targetMain =
    mood === "tired"
      ? Math.max(1, Math.round(80 * densityScale))
      : mood === "sore"
        ? Math.max(1, Math.round(80 * densityScale))
        : mood === "great"
          ? Math.max(1, Math.round(26 * densityScale))
          : mood === "good"
            ? Math.max(1, Math.round(9 * densityScale))
            : 0

  return {
    mood,
    seed: mood.charCodeAt(0) * 997 + mood.charCodeAt(1) * 131 + 17,
    age: 0,
    lastTime: null,
    pool: Array.from({ length: poolSize }, makeParticle),
    bins: new Float32Array(WEATHER_BIN_COUNT),
    gustTimer: 6,
    gust: 0,
    dripTimer: 3,
    clumpTimer: 3,
    targetMain,
    initialized: false,
  }
}

function spawnParticle(sim: WeatherSimState, init: boolean, w: number, h: number) {
  const p = acquire(sim.pool)
  if (!p) return

  if (sim.mood === "great") {
    const life = randRange(sim, 6, 12)
    const sink = nextRand(sim) < 0.4
    p.state = STATE_AIR
    p.kind = KIND_MAIN
    p.r = randRange(sim, 0.9, 2.4)
    p.x = randRange(sim, 0, w)
    p.y = randRange(sim, 60, Math.max(80, h - 40))
    p.vx = randRange(sim, -8, 8)
    p.vy = sink ? randRange(sim, 10, 20) : randRange(sim, -12, 4)
    p.sink = sink
    p.life = life
    p.age = init ? randRange(sim, 0, life * 0.8) : 0
    p.twinkle = randRange(sim, 1.5, 3.5)
    p.phase = randRange(sim, 0, Math.PI * 2)
  } else if (sim.mood === "good") {
    p.state = STATE_AIR
    p.kind = KIND_MAIN
    p.age = 0
    p.r = randRange(sim, 7, 11.5)
    p.x = init ? randRange(sim, -20, w) : randRange(sim, -60, w * 0.55)
    p.y = init ? randRange(sim, -20, h * 0.9) : randRange(sim, -40, -14)
    p.vy = randRange(sim, 34, 58)
    p.vx = randRange(sim, 12, 30)
    p.rot = randRange(sim, 0, Math.PI * 2)
    p.vr = randRange(sim, -2.2, 2.2)
    p.flip = randRange(sim, 0, Math.PI * 2)
    p.vflip = randRange(sim, 2, 4.2)
    p.colorIndex = Math.floor(nextRand(sim) * 4) % 4
  } else if (sim.mood === "tired") {
    p.state = STATE_AIR
    p.kind = KIND_MAIN
    p.age = 0
    p.vy = randRange(sim, 640, 840)
    p.vx = -p.vy * 0.12
    p.x = randRange(sim, -20, w + 110)
    p.y = init ? randRange(sim, -40, h) : randRange(sim, -80, -20)
    p.len = randRange(sim, 10, 18)
    p.opacity = randRange(sim, 0.45, 1.0)
  } else if (sim.mood === "sore") {
    const r = randRange(sim, 1.2, 3.3)
    const bx = randRange(sim, -14, w + 14)
    p.state = STATE_AIR
    p.kind = KIND_MAIN
    p.age = 0
    p.r = r
    p.vy = 16 + r * 13
    p.baseX = bx
    p.x = bx
    p.y = init ? randRange(sim, -10, h) : randRange(sim, -30, -6)
    p.amp = randRange(sim, 8, 22)
    p.freq = randRange(sim, 0.4, 0.9)
    p.phase = randRange(sim, 0, Math.PI * 2)
    p.opacity = randRange(sim, 0.65, 1.0)
  }
}

function spawnSplash(sim: WeatherSimState, x: number, top: number) {
  const p = acquire(sim.pool)
  if (!p) return
  p.state = STATE_AIR
  p.kind = KIND_SPLASH
  p.age = 0
  p.x = x
  p.y = top - 1
  p.vx = randRange(sim, -70, 70)
  p.vy = -randRange(sim, 70, 150)
}

function spawnDrip(sim: WeatherSimState, ledge: WeatherLedge, side: number) {
  const p = acquire(sim.pool)
  if (!p) return
  p.state = STATE_SLIDE
  p.kind = KIND_DRIP
  p.age = 0
  p.theta = 0
  p.side = side
  p.r = randRange(sim, 1.8, 2.6)
  p.cornerX = side < 0 ? ledge.left + ledge.radius : ledge.right - ledge.radius
  p.cornerY = ledge.top + ledge.radius
  p.cornerRadius = ledge.radius
  p.vy = 0
}

function spawnSnowClumps(sim: WeatherSimState, ledge: WeatherLedge, from: number, to: number, dir: number) {
  let mass = 0
  for (let i = from; i < to; i++) {
    mass += sim.bins[i] * 0.75
    sim.bins[i] *= 0.25
  }
  const span = to - from
  if (span <= 0) return
  const n = Math.min(12, Math.round(mass / 3))
  for (let j = 0; j < n; j++) {
    const p = acquire(sim.pool)
    if (!p) return
    const i = from + Math.floor(nextRand(sim) * span)
    p.state = STATE_SLIDE
    p.kind = KIND_CLUMP
    p.age = 0
    p.x = weatherBinX(ledge, i)
    p.y = ledge.top
    p.r = randRange(sim, 2.2, 4.4)
    p.vx = dir * randRange(sim, 50, 95)
    p.vy = 0
    p.edgeX = dir < 0 ? ledge.left + 4 : ledge.right - 4
  }
}

export function stepWeatherSim(
  sim: WeatherSimState,
  dtRaw: number,
  w: number,
  h: number,
  ledge: WeatherLedge | null,
) {
  const dt = Math.max(0.001, Math.min(0.05, dtRaw))
  sim.age += dt

  if (!sim.initialized && sim.targetMain > 0) {
    sim.initialized = true
    for (let i = 0; i < sim.targetMain; i++) {
      spawnParticle(sim, true, w, h)
    }
  }

  const span = ledge ? ledgeFlatSpan(ledge) : null

  if (sim.mood === "great") {
    let restCount = 0
    for (let i = 0; i < sim.pool.length; i++) {
      if (sim.pool[i].state === STATE_REST) restCount++
    }
    const damp = Math.pow(0.995, dt * 60)
    let airborne = 0
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      p.age += dt
      if (p.state === STATE_REST) {
        if (!ledge || !span?.valid) {
          p.state = STATE_IDLE
          continue
        }
        p.x = Math.max(span.x0, Math.min(span.x1, ledge.left + p.restX))
        p.y = ledge.top - p.r - 0.5
        p.restTimer -= dt
        if (p.restTimer < 0) {
          p.state = STATE_AIR
          p.vy = -randRange(sim, 10, 22)
          p.sink = false
        }
        continue
      }
      const py = p.y
      p.vx += randRange(sim, -18, 18) * dt
      p.vx *= damp
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (
        ledge &&
        span?.valid &&
        p.sink &&
        py < ledge.top - p.r - 0.5 &&
        p.y >= ledge.top - p.r - 0.5 &&
        p.x > span.x0 &&
        p.x < span.x1 &&
        restCount < 5
      ) {
        p.state = STATE_REST
        p.restX = p.x - ledge.left
        p.y = ledge.top - p.r - 0.5
        p.restTimer = randRange(sim, 2.5, 5.0)
        restCount++
        continue
      }
      if (p.age > p.life || p.y > h + 10 || p.y < 40) {
        p.state = STATE_IDLE
        continue
      }
      airborne++
    }
    for (; airborne < sim.targetMain; airborne++) {
      spawnParticle(sim, false, w, h)
    }
    return
  }

  if (sim.mood === "good") {
    sim.gustTimer -= dt
    if (sim.gustTimer < 0) {
      sim.gust = 1.5
      sim.gustTimer = randRange(sim, 7, 12)
      for (let i = 0; i < sim.pool.length; i++) {
        const p = sim.pool[i]
        if (p.state === STATE_REST && nextRand(sim) < 0.85) {
          p.state = STATE_AIR
          p.vx = randRange(sim, 150, 230)
          p.vy = -randRange(sim, 40, 90)
          p.vr = randRange(sim, -5, 5)
        }
      }
    }
    sim.gust = Math.max(0, sim.gust - dt)
    const wind = 26 + Math.sin(Math.min(1, sim.gust / 1.5) * Math.PI) * 230
    let restCount = 0
    for (let i = 0; i < sim.pool.length; i++) {
      if (sim.pool[i].state === STATE_REST) restCount++
    }
    let airborne = 0
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      p.age += dt
      if (p.state === STATE_REST) {
        if (!ledge || !span?.valid) {
          p.state = STATE_IDLE
          continue
        }
        p.x = Math.max(span.x0, Math.min(span.x1, ledge.left + p.restX))
        p.y = ledge.top - p.r * 0.28
        continue
      }
      const py = p.y
      p.vx += (wind + 12 * Math.sin(p.age * 1.3 + p.rot) - p.vx) * Math.min(1, dt * 1.6)
      p.x += p.vx * dt
      p.y += (p.vy + 14 * Math.sin(p.age * 2.1 + p.colorIndex)) * dt
      p.rot += p.vr * dt
      p.flip += p.vflip * dt
      if (
        ledge &&
        span?.valid &&
        py < ledge.top - p.r * 0.3 &&
        p.y >= ledge.top - p.r * 0.3 &&
        p.x > span.x0 &&
        p.x < span.x1 &&
        p.vy > 0 &&
        sim.gust <= 0 &&
        nextRand(sim) < 0.6 &&
        restCount < 6
      ) {
        p.state = STATE_REST
        p.restX = p.x - ledge.left
        p.y = ledge.top - p.r * 0.28
        p.rot = (nextRand(sim) < 0.5 ? 0 : Math.PI) + randRange(sim, -0.18, 0.18)
        p.flip = 1.25
        restCount++
        continue
      }
      if (p.y > h + 30 || p.x > w + 40 || p.y < -80) {
        p.state = STATE_IDLE
        continue
      }
      airborne++
    }
    for (; airborne < sim.targetMain; airborne++) {
      spawnParticle(sim, false, w, h)
    }
    return
  }

  if (sim.mood === "tired") {
    let activeMain = 0
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      p.age += dt
      if (p.kind === KIND_SPLASH) {
        p.vy += 900 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        if (p.age > 0.35) p.state = STATE_IDLE
        continue
      }
      if (p.kind === KIND_DRIP) {
        if (p.state === STATE_SLIDE) {
          p.theta += dt * 3.4
          const th = Math.min(Math.PI / 2, p.theta)
          const orbit = p.cornerRadius + 1.5
          p.x = p.cornerX + p.side * orbit * Math.sin(th)
          p.y = p.cornerY - orbit * Math.cos(th)
          if (p.theta >= Math.PI / 2) {
            p.state = STATE_FALL
            p.vy = 40
          }
        } else {
          p.vy += 1300 * dt
          p.y += p.vy * dt
          if (p.y > h + 20) p.state = STATE_IDLE
        }
        continue
      }
      const py = p.y
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (ledge && py < ledge.top && p.y >= ledge.top && p.x > ledge.left + 2 && p.x < ledge.right - 2) {
        p.state = STATE_IDLE
        if (span?.valid && p.x > span.x0 && p.x < span.x1) {
          const b = weatherBinOf(ledge, p.x)
          sim.bins[b] += 0.12
          if (b > 0) sim.bins[b - 1] += 0.05
          if (b < WEATHER_BIN_COUNT - 1) sim.bins[b + 1] += 0.05
        }
        if (nextRand(sim) < 0.55) {
          spawnSplash(sim, p.x, ledge.top)
          spawnSplash(sim, p.x, ledge.top)
        }
        continue
      }
      if (p.y > h + 20) {
        p.state = STATE_IDLE
        continue
      }
      activeMain++
    }
    for (; activeMain < sim.targetMain; activeMain++) {
      spawnParticle(sim, false, w, h)
    }
    if (ledge && span?.valid) {
      const c = Math.min(0.45, dt * 7)
      for (let it = 0; it < 2; it++) {
        for (let i = 0; i < WEATHER_BIN_COUNT; i++) {
          const l = sim.bins[i > 0 ? i - 1 : 0]
          const r = sim.bins[i < WEATHER_BIN_COUNT - 1 ? i + 1 : WEATHER_BIN_COUNT - 1]
          sim.bins[i] += c * (l + r - 2 * sim.bins[i]) * 0.5
        }
      }
      let avg = 0
      for (let i = 0; i < WEATHER_BIN_COUNT; i++) {
        if (sim.bins[i] > 3.4) sim.bins[i] = 3.4
        avg += sim.bins[i]
      }
      avg /= WEATHER_BIN_COUNT
      sim.dripTimer -= dt
      if (avg > 0.8 && sim.dripTimer < 0) {
        const side = nextRand(sim) < 0.5 ? -1 : 1
        spawnDrip(sim, ledge, side)
        for (let j = 0; j < 6; j++) {
          const idx = side < 0 ? j : WEATHER_BIN_COUNT - 1 - j
          sim.bins[idx] = Math.max(0, sim.bins[idx] - 0.45)
        }
        sim.dripTimer = Math.max(0.35, 1.7 - avg * 0.4) * randRange(sim, 0.7, 1.3)
      }
    }
    return
  }

  if (sim.mood === "sore") {
    let activeMain = 0
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      p.age += dt
      if (p.kind === KIND_CLUMP) {
        if (p.state === STATE_SLIDE) {
          p.x += p.vx * dt
          p.y = (ledge ? ledge.top : p.y) - p.r * 0.6
          if (!ledge || (p.vx < 0 ? p.x < p.edgeX : p.x > p.edgeX)) {
            p.state = STATE_FALL
            p.vy = -20
          }
        } else {
          p.vy += 620 * dt
          p.x += p.vx * 0.6 * dt
          p.y += p.vy * dt
          if (p.y > h + 20) p.state = STATE_IDLE
        }
        continue
      }
      const py = p.y
      p.y += p.vy * dt
      p.baseX += -6 * dt
      p.x = p.baseX + p.amp * Math.sin(p.freq * sim.age + p.phase)
      if (ledge && span?.valid && p.x > span.x0 - 4 && p.x < span.x1 + 4) {
        const b = weatherBinOf(ledge, p.x)
        const surfaceY = ledge.top - sim.bins[b]
        if (py < surfaceY && p.y >= surfaceY) {
          p.state = STATE_IDLE
          const amt = p.r * 0.8
          sim.bins[b] += amt
          if (b > 0) sim.bins[b - 1] += amt * 0.5
          if (b < WEATHER_BIN_COUNT - 1) sim.bins[b + 1] += amt * 0.5
          continue
        }
      }
      if (p.y > h + 10) {
        p.state = STATE_IDLE
        continue
      }
      activeMain++
    }
    for (; activeMain < sim.targetMain; activeMain++) {
      spawnParticle(sim, false, w, h)
    }
    if (ledge && span?.valid) {
      const c = Math.min(0.3, dt * 2.4)
      for (let i = 0; i < WEATHER_BIN_COUNT; i++) {
        const l = sim.bins[i > 0 ? i - 1 : 0]
        const r = sim.bins[i < WEATHER_BIN_COUNT - 1 ? i + 1 : WEATHER_BIN_COUNT - 1]
        sim.bins[i] += c * (l + r - 2 * sim.bins[i]) * 0.5
      }
      let maxBin = 0
      for (let i = 0; i < WEATHER_BIN_COUNT; i++) {
        const edgeTaper = Math.min(1, (Math.min(i, WEATHER_BIN_COUNT - 1 - i) + 1) / 5)
        const cap = 9.0 * edgeTaper
        if (sim.bins[i] > cap) sim.bins[i] = cap
        if (sim.bins[i] > maxBin) maxBin = sim.bins[i]
      }
      sim.clumpTimer -= dt
      if ((maxBin > 6.5 || sim.clumpTimer < 0) && maxBin > 2.5) {
        const leftSide = nextRand(sim) < 0.5
        const from = leftSide ? 0 : Math.round(WEATHER_BIN_COUNT * 0.68)
        const to = leftSide ? Math.round(WEATHER_BIN_COUNT * 0.32) : WEATHER_BIN_COUNT
        spawnSnowClumps(sim, ledge, from, to, leftSide ? -1 : 1)
        sim.clumpTimer = randRange(sim, 9, 15)
      }
    }
  }
}
