// Scripting TimelineCanvas / static Canvas renderer for the 5 Yours mood weather scenes.
// Delegates all physics and palette math to ./weather-engine so frames never trigger React re-renders.

import { Canvas, TimelineCanvas, useMemo, type CanvasProps } from "scripting"
import type { WorkoutMood } from "../data/models"
import { moodPNG } from "../assets/mood"
import {
  createWeatherSim,
  getWeatherPalette,
  KIND_CLUMP,
  KIND_DRIP,
  KIND_MAIN,
  KIND_SPLASH,
  ledgeFlatSpan,
  skyColorForMood,
  skyFloorForMood,
  STATE_FALL,
  STATE_IDLE,
  STATE_REST,
  stepWeatherSim,
  WEATHER_BIN_COUNT,
  weatherBinX,
  type WeatherLedge,
  type WeatherSimState,
} from "./weather-engine"

const FOG_LAYERS = [
  { yFrac: 0.16, velocity: 16, alpha: 0.62, scaleY: 1.05, phase: 0.0 },
  { yFrac: 0.44, velocity: 28, alpha: 0.85, scaleY: 1.0, phase: 0.37 },
  { yFrac: 0.72, velocity: 42, alpha: 1.0, scaleY: 1.25, phase: 0.71 },
] as const

// Exact 5 mood sprite specs from Flutter yours_home_hero.dart:203-209
const HOME_EMO_SPECS = [
  { x0: 14, y0: 34, size: 118, ax: 10, ay: 8, period: 9 },
  { x0: 238, y0: 6, size: 92, ax: 8, ay: 10, period: 11 },
  { x0: 132, y0: 150, size: 150, ax: 14, ay: 9, period: 13 },
  { x0: -16, y0: 174, size: 100, ax: 9, ay: 10, period: 10 },
  { x0: 258, y0: 162, size: 112, ax: 10, ay: 8, period: 12 },
] as const

// Exact 5 mood sprite specs from Flutter yours_workout_share_poster_backdrop.dart:14-20
const POSTER_EMO_SPECS = [
  ...HOME_EMO_SPECS.slice(0, 3),
  { x0: -26, y0: 214, size: 108, ax: 9, ay: 12, period: 10 },
  { x0: 262, y0: 196, size: 128, ax: 12, ay: 8, period: 12 },
] as const

function drawHeroMoodEmojis(
  ctx: Parameters<CanvasProps["draw"]>[0],
  w: number,
  t: number,
  moodImg: UIImage,
  poster: boolean,
) {
  const specs = poster ? POSTER_EMO_SPECS : HOME_EMO_SPECS
  const scale = poster ? 340 / 390 : 1
  for (let k = 0; k < specs.length; k++) {
    const s = specs[k]
    const phase = k * 1.7
    const omega = (2 * Math.PI) / s.period
    const size = s.size * scale
    const dx = s.ax * Math.sin(t * omega + phase)
    const y = s.y0 + s.ay * Math.cos(0.8 * t * omega + phase)
    const cx = (poster ? (s.x0 + dx) * scale : s.x0 * (w / 390) + dx) + size / 2
    const cy = (poster ? y * scale * 1.24 + 14 : y) + size / 2
    const angle = ((6 * Math.PI) / 180) * Math.sin(0.6 * t * omega + phase)
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(angle)
    ctx.drawImage({ image: moodImg }, -size / 2, -size / 2, size, size)
    ctx.restore()
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "")
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`
}

function drawWeatherScene(
  ctx: Parameters<CanvasProps["draw"]>[0],
  size: { width: number; height: number },
  sim: WeatherSimState,
  light: boolean,
  ledge: WeatherLedge | null,
  moodImg: UIImage | null,
  showMoodEmojis: boolean,
  poster: boolean,
) {
  const { width: w, height: h } = size
  if (w <= 0 || h <= 0) return

  const palette = getWeatherPalette(light)
  const sky = skyColorForMood(palette, sim.mood)
  const floor = skyFloorForMood(palette, sim.mood)

  // 0. Solid base page fill so translucent sky gradient fades into pure white (light) or #17171F (dark),
  // never into a dark/black uncomposited canvas buffer!
  ctx.fillStyle = light ? "#FFFFFF" : "#17171F"
  ctx.fillRect(0, 0, w, h)

  // 1. 3-stop sky gradient matching WeatherPainter._paintSky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h)
  skyGrad.addColorStop(0, hexToRgba(sky, 1))
  skyGrad.addColorStop(0.5, hexToRgba(sky, 0.62))
  skyGrad.addColorStop(1, hexToRgba(sky, floor))
  ctx.fillStyle = skyGrad
  ctx.fillRect(0, 0, w, h)

  // 2. Render 5 Lissajous-floating mood emojis behind the glass day card at 60fps
  if (showMoodEmojis && moodImg) {
    ctx.globalAlpha = 1
    drawHeroMoodEmojis(ctx, w, sim.age, moodImg, poster)
  }

  // 3. Scene-specific particles & ledge interaction
  if (sim.mood === "great") {
    const pulse = 1 + 0.04 * Math.sin(sim.age * 0.7)
    const gx = w * 0.84
    const gy = 70
    const gr = 340 * pulse
    const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr)
    rg.addColorStop(0, hexToRgba(palette.glow, palette.glowAlpha * 1.15))
    rg.addColorStop(1, hexToRgba(palette.glow, 0))
    ctx.fillStyle = rg
    ctx.fillRect(0, 0, w, h)

    // Secondary soft warm ambient lift so the lower half stays bright and airy
    const lgx = w * 0.34
    const lgy = h * 0.46
    const lgr = Math.max(360, w * 0.6)
    const lrg = ctx.createRadialGradient(lgx, lgy, 0, lgx, lgy, lgr)
    lrg.addColorStop(0, hexToRgba(palette.glow, palette.glowAlpha * 0.65))
    lrg.addColorStop(0.65, hexToRgba(palette.mote, palette.glowAlpha * 0.25))
    lrg.addColorStop(1, hexToRgba(palette.glow, 0))
    ctx.fillStyle = lrg
    ctx.fillRect(0, 0, w, h)

    ctx.fillStyle = palette.mote
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      const fade = Math.min(1, Math.min(p.age / 1.2, (p.life - p.age) / 1.2))
      const tw = 0.55 + 0.45 * Math.sin(p.age * p.twinkle + p.phase)
      const op = Math.max(0, fade) * (p.state === STATE_REST ? 1 : tw)
      if (op <= 0.01) continue

      ctx.globalAlpha = op * 0.24
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r * 3.1, 0, Math.PI * 2)
      ctx.fill()

      ctx.globalAlpha = op * 0.92
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()

      if (p.state === STATE_REST) {
        const arm = (0.5 + 0.5 * Math.sin(p.age * 5)) * p.r * 4
        ctx.globalAlpha = 0.7
        ctx.strokeStyle = palette.mote
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(p.x - arm, p.y)
        ctx.lineTo(p.x + arm, p.y)
        ctx.moveTo(p.x, p.y - arm)
        ctx.lineTo(p.x, p.y + arm)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    return
  }

  if (sim.mood === "good") {
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      const r = p.r
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.scale(1, Math.max(0.16, Math.abs(Math.cos(p.flip))))
      ctx.fillStyle = palette.leafColors[p.colorIndex % palette.leafColors.length]
      ctx.globalAlpha = 0.92
      ctx.beginPath()
      ctx.moveTo(-r, 0)
      ctx.quadraticCurveTo(0, -r * 0.64, r, 0)
      ctx.quadraticCurveTo(0, r * 0.64, -r, 0)
      ctx.closePath()
      ctx.fill()

      ctx.strokeStyle = "rgba(0, 0, 0, 0.18)"
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(-r * 0.92, 0)
      ctx.lineTo(r * 0.8, 0)
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalAlpha = 1
    return
  }

  if (sim.mood === "meh") {
    const fadeIn = Math.min(1, sim.age / 1.8)
    for (let li = 0; li < FOG_LAYERS.length; li++) {
      const l = FOG_LAYERS[li]
      const bandH = 190 * l.scaleY
      const cy = h * l.yFrac + 10 * Math.sin(sim.age * 0.35 + l.phase * 6)
      const layerA = Math.min(0.72, l.alpha * palette.fogAlpha * fadeIn * 0.52)
      const spanW = w + 360
      for (let k = 0; k < 5; k++) {
        const rawX = sim.age * l.velocity + l.phase * spanW + (k / 5) * spanW
        const cx = ((rawX % spanW) + spanW) % spanW - 180
        const rx = 165 + (k % 2) * 75
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx)
        rg.addColorStop(0, hexToRgba(palette.fog, layerA))
        rg.addColorStop(0.48, hexToRgba(palette.fog, layerA * 0.55))
        rg.addColorStop(1, hexToRgba(palette.fog, 0))
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, (bandH * 0.42) / rx)
        ctx.translate(-cx, -cy)
        ctx.fillStyle = rg
        ctx.beginPath()
        ctx.arc(cx, cy, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    }
    if (ledge && ledge.right - ledge.left > 20) {
      const cx = (ledge.left + ledge.right) * 0.5
      const rx = (ledge.right - ledge.left) * 0.5
      const ry = 20
      const edgeA = palette.fogEdgeAlpha * fadeIn * 0.65
      ctx.save()
      ctx.beginPath()
      ctx.rect(ledge.left - 20, ledge.top - 60, ledge.right - ledge.left + 40, 62)
      ctx.clip()
      ctx.translate(cx, ledge.top)
      ctx.scale(1, ry / rx)
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
      rg.addColorStop(0, hexToRgba(palette.fog, edgeA))
      rg.addColorStop(0.6, hexToRgba(palette.fog, edgeA * 0.45))
      rg.addColorStop(1, hexToRgba(palette.fog, 0))
      ctx.fillStyle = rg
      ctx.beginPath()
      ctx.arc(0, 0, rx, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    return
  }

  if (sim.mood === "tired") {
    ctx.strokeStyle = palette.rain
    ctx.lineWidth = 1.1
    ctx.lineCap = "round"
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      if (p.kind === KIND_MAIN) {
        ctx.globalAlpha = palette.rainAlpha * p.opacity
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022)
        ctx.stroke()
      } else if (p.kind === KIND_SPLASH) {
        ctx.globalAlpha = palette.rainAlpha * 1.4 * Math.max(0, 1 - p.age / 0.35)
        ctx.fillStyle = palette.rain
        ctx.beginPath()
        ctx.arc(p.x, p.y, 1.3, 0, Math.PI * 2)
        ctx.fill()
      } else if (p.kind === KIND_DRIP) {
        const s = p.state === STATE_FALL ? 1.5 : 1.15
        ctx.globalAlpha = 1
        ctx.fillStyle = palette.dropFill
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, p.r, p.r * s, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  } else if (sim.mood === "sore") {
    for (let i = 0; i < sim.pool.length; i++) {
      const p = sim.pool[i]
      if (p.state === STATE_IDLE) continue
      const op = p.kind === KIND_CLUMP ? 0.95 : p.opacity
      ctx.globalAlpha = op
      ctx.fillStyle = palette.snowShadow
      ctx.beginPath()
      ctx.arc(p.x, p.y + 0.8, p.r * 1.12, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = palette.snow
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  if (!ledge) return
  const { x0, x1, valid } = ledgeFlatSpan(ledge)
  const rain = sim.mood === "tired"
  if (!valid || !sim.bins.some(depth => depth > (rain ? 0.15 : 0.2))) return

  const surfaceY = (i: number) => {
    const base = sim.bins[i]
    if (!rain) return ledge.top - base
    if (base <= 0.08) return ledge.top
    const ripple = 0.35 * Math.sin(i * 0.7 + sim.age * 3) * Math.min(1, base / 1.5)
    return ledge.top - Math.max(0.15, base + ripple)
  }
  // The highlight follows the surface only, never the vertical edges.
  const traceSurface = (fill: boolean) => {
    let x = weatherBinX(ledge, 0)
    let y = surfaceY(0)
    if (fill) ctx.lineTo(x, y)
    else ctx.moveTo(x, y)
    for (let i = 1; i < WEATHER_BIN_COUNT; i++) {
      const nextX = weatherBinX(ledge, i)
      const nextY = surfaceY(i)
      ctx.quadraticCurveTo(x, y, (x + nextX) * 0.5, (y + nextY) * 0.5)
      x = nextX
      y = nextY
    }
    ctx.lineTo(x, y)
  }
  const bottom = ledge.top + (rain ? 0 : 1)
  ctx.globalAlpha = rain ? 1 : 0.97
  ctx.fillStyle = rain ? palette.pool : palette.snow
  ctx.beginPath()
  ctx.moveTo(x0 - 3, bottom)
  traceSurface(true)
  ctx.lineTo(x1 + 3, bottom)
  ctx.closePath()
  ctx.fill()
  if (rain) {
    ctx.strokeStyle = palette.poolHighlight
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.75
    ctx.beginPath()
    traceSurface(false)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

const moodImageCache: Partial<Record<WorkoutMood, UIImage | null>> = {}

export function getMoodImage(mood: WorkoutMood): UIImage | null {
  if (mood in moodImageCache) return moodImageCache[mood] ?? null
  try {
    const data = Data.fromBase64String(moodPNG[mood])
    moodImageCache[mood] = data ? UIImage.fromData(data) : null
  } catch {
    moodImageCache[mood] = null
  }
  return moodImageCache[mood] ?? null
}

export function YoursWeatherScene({
  mood,
  light = false,
  paused = false,
  poster = false,
  showMoodEmojis = true,
  ledgeTop = 186,
  ledgeInset = 16,
  ledgeRadius = 28,
}: {
  mood: WorkoutMood
  light?: boolean
  paused?: boolean
  poster?: boolean
  showMoodEmojis?: boolean
  ledgeTop?: number
  ledgeInset?: number
  ledgeRadius?: number
}) {
  const sim = useMemo(() => createWeatherSim(mood, poster ? 0.72 : 1.0), [mood, poster])
  const moodImg = useMemo(() => (showMoodEmojis ? getMoodImage(mood) : null), [mood, showMoodEmojis])

  function resolveLedge(w: number): WeatherLedge | null {
    if (w < 120) return null
    return {
      left: ledgeInset,
      right: w - ledgeInset,
      top: ledgeTop,
      radius: ledgeRadius,
    }
  }

  const warmAccumulation = poster && (mood === "sore" || mood === "tired")
  const warmSteps = warmAccumulation ? 90 : 1
  if (paused) {
    return (
      <Canvas
        allowsHitTesting={false}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        draw={(ctx, size) => {
          const ledge = resolveLedge(size.width)
          if (!sim.initialized) {
            // Pre-warm poster snow/rain so the card ledge already shows accumulation on open/export
            for (let i = 0; i < warmSteps; i++) {
              stepWeatherSim(sim, 0.033, size.width, size.height, ledge)
            }
            if (poster && !warmAccumulation) {
              sim.age = 2.6
            }
          }
          drawWeatherScene(ctx, size, sim, light, ledge, moodImg, showMoodEmojis, poster)
        }}
      />
    )
  }

  return (
    <TimelineCanvas
      allowsHitTesting={false}
      paused={paused}
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      draw={(ctx, size, time) => {
        const dt = sim.lastTime === null ? 0.016 : Math.max(0.001, Math.min(0.05, time - sim.lastTime))
        sim.lastTime = time
        const ledge = resolveLedge(size.width)
        if (!sim.initialized && warmAccumulation) {
          for (let i = 0; i < warmSteps; i++) {
            stepWeatherSim(sim, 0.033, size.width, size.height, ledge)
          }
        }
        stepWeatherSim(sim, dt, size.width, size.height, ledge)
        drawWeatherScene(ctx, size, sim, light, ledge, moodImg, showMoodEmojis, poster)
      }}
    />
  )
}
