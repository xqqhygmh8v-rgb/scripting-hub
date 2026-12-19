// NetECG · 流量心电图波形引擎
//
// 每次采样（默认 1 秒）= 一个「心跳」：
//   · 下载（下行）→ 向上跳的 ECG 波群（P-QRS-T）
//   · 上传（上行）→ 向下跳的镜像波群
//   · 振幅 / 面积随速度（对数映射到 0..1）变化；没有流量时只有极小的基线心跳
// 全部确定性：同一批采样 + 同一参考峰值 → 同一形状。

import type { Sample } from "./types"

export interface Pt {
  x: number
  y: number
}

export interface TrafficBeat {
  t: number
  /** 局部坐标：x 0..1（该拍宽度），y 0..1（0 = 中线，1 = 顶部） */
  down: Pt[]
  /** 局部坐标：x 0..1，y -1..0（0 = 中线，-1 = 底部） */
  up: Pt[]
  levelD: number
  levelU: number
  idle: boolean
}

export interface BeatOptions {
  refDown: number
  refUp: number
  /** 每拍细分步数（默认 7） */
  steps?: number
  /** 确定性种子 */
  seed?: string
  /** 不够拍数时在左侧补空白拍 */
  padTo?: number
}

const KB = 1024

/** 参考峰值：至少 512 KB/s，且留 12% 余量 */
export function autoRef(peak: number): number {
  return Math.max((Number.isFinite(peak) ? peak : 0) * 1.12, 512 * KB)
}

/** 速度 → 0..1 的波幅等级（1KB/s 以下几乎贴地；对数刻度） */
export function levelFor(speed: number, ref: number): number {
  const v = Number.isFinite(speed) && speed > 0 ? speed : 0
  if (v <= 0) return 0
  if (v < KB) return 0.06 * (v / KB)
  const lo = Math.log10(KB + 1)
  const hi = Math.log10(Math.max(ref, 2 * KB) + 1)
  if (hi <= lo) return 0.5
  const raw = (Math.log10(v + 1) - lo) / (hi - lo)
  return Math.max(0, Math.min(1, raw))
}

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gauss(x: number, c: number, w: number, amp: number): number {
  if (amp === 0) return 0
  const d = (x - c) / w
  return amp * Math.exp(-0.5 * d * d)
}

/** 交通「心跳」模板：P-QRS-T，返回 0..1（基线 0.05） */
export function trafficTemplateY(p: number, amp: number): number {
  const base = 0.05
  let y = 0
  y += gauss(p, 0.17, 0.034, 0.085)      // P
  y += gauss(p, 0.352, 0.011, -0.10)     // Q
  y += gauss(p, 0.420, 0.026, 1.0)       // R
  y += gauss(p, 0.483, 0.040, -0.26)     // S
  y += gauss(p, 0.755, 0.055, 0.20)      // T
  return Math.max(0, Math.min(1, base + y * amp))
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function emitBeat(amp: number, steps: number): Pt[] {
  const sub = Math.max(3, Math.round(steps))
  const pts: Pt[] = []
  for (let j = 0; j <= sub; j++) {
    const f = j / sub
    pts.push({ x: f, y: trafficTemplateY(f, amp) })
    if (j < sub) {
      const fm = (j + 0.5) / sub
      pts.push({ x: fm, y: trafficTemplateY(fm, amp) })
    }
  }
  return pts
}

/** 单拍：给定下行/上行速度（B/s） */
export function buildBeat(t: number, down: number, up: number, opts: BeatOptions, salt = 0): TrafficBeat {
  const steps = opts.steps ?? 7
  const seedBase = `${opts.seed || "netecg"}|${t}|${salt}`
  const rd = mulberry32(hashStr(seedBase + "|d"))
  const ru = mulberry32(hashStr(seedBase + "|u"))
  const levelD = levelFor(down, opts.refDown)
  const levelU = levelFor(up, opts.refUp)
  const idleAmp = 0.06
  // 下载波：上跳
  const ampD = idleAmp + (1 - idleAmp) * Math.pow(levelD, 0.85)
  const ampD2 = levelD <= 0 ? idleAmp : Math.max(idleAmp, ampD * (0.92 + 0.14 * rd()))
  const downPts = emitBeat(ampD2, steps)
  // 上传波：镜像（朝下），振幅略保守，形状稍作偏移避免完全对称
  const ampU = idleAmp + (1 - idleAmp) * Math.pow(levelU, 0.85)
  const ampU2 = levelU <= 0 ? idleAmp : Math.max(idleAmp, ampU * (0.92 + 0.14 * ru()))
  const upPts: Pt[] = []
  const sub = Math.max(3, Math.round(steps))
  for (let j = 0; j <= sub; j++) {
    const f = j / sub
    upPts.push({ x: f, y: -trafficTemplateY(f, ampU2) })
    if (j < sub) {
      const fm = (j + 0.5) / sub
      upPts.push({ x: fm, y: -trafficTemplateY(fm, ampU2) })
    }
  }
  return { t, down: downPts, up: upPts, levelD, levelU, idle: levelD <= 0 && levelU <= 0 }
}

/** 把一串采样转成波形节拍（可左侧补空白拍） */
export function buildTrafficBeats(samples: Sample[], opts: BeatOptions): TrafficBeat[] {
  const list = (samples || []).filter((s) => s && Number.isFinite(s.t))
  const beats: TrafficBeat[] = list.map((s) => buildBeat(s.t, s.d, s.u, opts, 0))
  const padTo = Math.max(0, Math.round(opts.padTo ?? 0))
  if (beats.length < padTo) {
    const need = padTo - beats.length
    const firstT = list.length > 0 ? list[0].t : 0
    const stepMs = 1000
    const pad: TrafficBeat[] = []
    for (let i = need; i >= 1; i--) {
      pad.push(buildBeat(firstT - i * stepMs, 0, 0, { ...opts, seed: `${opts.seed || "netecg"}|pad` }, i))
    }
    return pad.concat(beats)
  }
  return beats
}

/** 取 [now - windowMs, now] 内的采样（按时间升序） */
export function windowSamples(samples: Sample[], now: number, windowMs: number): Sample[] {
  const cut = now - windowMs
  return (samples || []).filter((s) => s && s.t >= cut && s.t <= now + 5000)
}

/** 波形振幅参考：当前窗口最大值与全局峰值取大 */
export function pickWaveRef(values: number[], peak: number): number {
  let m = Number.isFinite(peak) ? peak : 0
  for (const v of values) if (Number.isFinite(v) && v > m) m = v
  return autoRef(m)
}

/** 统计（测试/调试） */
export function waveRange(pts: Pt[]): { minY: number; maxY: number; n: number } {
  let minY = Infinity, maxY = -Infinity
  for (const p of pts) {
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  return { minY: minY === Infinity ? 0 : minY, maxY: maxY === -Infinity ? 0 : maxY, n: pts.length }
}
