// NetECG · Canvas 绘制（双导联流量心电图）
//
// 说明：Scripting 的 Canvas 不支持 filter / letterSpacing，全部用基础路径 API。
// 所有绘制只依赖传入的 ctx / 调色板 / 波形节拍 → 同一输入画出同一画面。

import type { Palette } from "./theme"
import type { Pt, TrafficBeat } from "./ecg"

export interface Ctx2D {
  fillStyle: any
  strokeStyle: any
  lineWidth: number
  globalAlpha?: number
  lineCap?: string
  lineJoin?: string
  shadowColor?: string
  shadowBlur?: number
  save(): void
  restore(): void
  beginPath(): void
  closePath(): void
  moveTo(x: number, y: number): void
  lineTo(x: number, y: number): void
  arcTo?(x1: number, y1: number, x2: number, y2: number, r: number): void
  arc?(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void
  stroke(): void
  fill(): void
  fillRect(x: number, y: number, w: number, h: number): void
  setLineDash?(d: number[]): void
  fillText?(text: string, x: number, y: number): void
  measureText?(text: string): { width: number }
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/** 圆角矩形路径（无 arcTo 时回退成方角） */
export function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2))
  ctx.beginPath()
  if (typeof ctx.arcTo === "function" && rr > 0) {
    ctx.moveTo(x + rr, y)
    ctx.lineTo(x + w - rr, y)
    ctx.arcTo(x + w, y, x + w, y + rr, rr)
    ctx.lineTo(x + w, y + h - rr)
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr)
    ctx.lineTo(x + rr, y + h)
    ctx.arcTo(x, y + h, x, y + h - rr, rr)
    ctx.lineTo(x, y + rr)
    ctx.arcTo(x, y, x + rr, y, rr)
    ctx.closePath()
    return
  }
  ctx.moveTo(x, y)
  ctx.lineTo(x + w, y)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x, y + h)
  ctx.closePath()
}

/** 屏幕底：底色 + 方格网（小格 9pt，每 5 格一条主网格） */
export function drawGrid(ctx: Ctx2D, w: number, h: number, pal: Palette): void {
  if (!(w > 0) || !(h > 0)) return
  ctx.save()
  ctx.fillStyle = pal.bg
  ctx.fillRect(0, 0, w, h)
  const cell = 9
  ctx.lineWidth = 0.6
  ctx.beginPath()
  for (let x = cell; x < w; x += cell) {
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, h)
  }
  for (let y = cell; y < h; y += cell) {
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(w, y + 0.5)
  }
  ctx.strokeStyle = pal.grid
  ctx.stroke()
  ctx.beginPath()
  for (let x = cell * 5; x < w; x += cell * 5) {
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, h)
  }
  for (let y = cell * 5; y < h; y += cell * 5) {
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(w, y + 0.5)
  }
  ctx.strokeStyle = pal.gridMajor
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.restore()
}

/** 画一段折线（像素点数组） */
function strokePts(ctx: Ctx2D, pts: Array<[number, number]>, color: string, width: number): void {
  if (pts.length < 2) return
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
  ctx.stroke()
  ctx.restore()
}

export interface DualWaveOpts {
  /** 振幅占半高的比例（默认 0.44） */
  ampFrac?: number
  /** 主线宽（默认 1.5） */
  lineWidth?: number
  /** 最新一拍是否加荧光（默认 true） */
  glow?: boolean
  /** 画中线基线（默认 true） */
  baseline?: boolean
}

/**
 * 双导联波形：下载（向上，绿/青） + 上传（向下，琥珀）
 * 每个节拍均匀占一个槽位，slotW = rect.w / beats.length。
 */
export function drawDualWave(ctx: Ctx2D, beats: TrafficBeat[], rect: Rect, pal: Palette, opts: DualWaveOpts = {}): void {
  if (!rect || rect.w <= 0 || rect.h <= 0) return
  const baseY = rect.y + rect.h / 2
  const half = rect.h * (opts.ampFrac ?? 0.44)
  const lw = opts.lineWidth ?? 1.5
  const glow = opts.glow !== false

  if (opts.baseline !== false) {
    ctx.save()
    ctx.strokeStyle = pal.baseline
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(rect.x, baseY + 0.5)
    ctx.lineTo(rect.x + rect.w, baseY + 0.5)
    ctx.stroke()
    ctx.restore()
  }
  if (!beats || beats.length === 0) return

  const slotW = rect.w / beats.length
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i]
    const x0 = rect.x + i * slotW
    const isLast = i === beats.length - 1
    const ld: Array<[number, number]> = []
    const lu: Array<[number, number]> = []
    for (const p of b.down) ld.push([x0 + clamp(p.x, 0, 1) * slotW, baseY - clamp(p.y, 0, 1) * half])
    for (const p of b.up) lu.push([x0 + clamp(p.x, 0, 1) * slotW, baseY - clamp(p.y, -1, 0) * half])
    if (glow && isLast) {
      strokePts(ctx, ld, pal.downGlow, lw * 3.6)
      strokePts(ctx, lu, pal.upGlow, lw * 3.6)
    }
    strokePts(ctx, ld, pal.down, lw)
    strokePts(ctx, lu, pal.up, lw)
  }

  // 右缘扫描头：一根淡淡的竖线 + 两个小光点
  const xEnd = rect.x + rect.w - 1
  ctx.save()
  ctx.strokeStyle = pal.faint
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(xEnd, rect.y + rect.h * 0.12)
  ctx.lineTo(xEnd, rect.y + rect.h * 0.88)
  ctx.stroke()
  if (typeof ctx.arc === "function") {
    try {
      ctx.fillStyle = pal.down
      ctx.beginPath()
      ctx.arc(xEnd, baseY - 2.2, 1.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = pal.up
      ctx.beginPath()
      ctx.arc(xEnd, baseY + 2.2, 1.5, 0, Math.PI * 2)
      ctx.fill()
    } catch {}
  }
  ctx.restore()
}

/** 没有数据时的平线（虚线感） */
export function drawFlatLine(ctx: Ctx2D, rect: Rect, pal: Palette): void {
  if (!rect || rect.w <= 0 || rect.h <= 0) return
  const y = rect.y + rect.h / 2
  ctx.save()
  ctx.strokeStyle = pal.faint
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(rect.x, y + 0.5)
  ctx.lineTo(rect.x + rect.w, y + 0.5)
  ctx.stroke()
  ctx.restore()
}

/** 完整屏幕：网格 + 波形（widget / 主页面都用它） */
export function drawTrafficScreen(
  ctx: Ctx2D,
  w: number,
  h: number,
  pal: Palette,
  beats: TrafficBeat[],
  opts: DualWaveOpts = {}
): void {
  drawGrid(ctx, w, h, pal)
  const padX = 4
  const padY = 8
  const rect: Rect = { x: padX, y: padY, w: Math.max(0, w - padX * 2), h: Math.max(0, h - padY * 2) }
  if (beats && beats.length > 0) drawDualWave(ctx, beats, rect, pal, opts)
  else drawFlatLine(ctx, rect, pal)
}

/** 把节拍映射成像素折线（测试 / 调试用） */
export function beatToPixels(beat: TrafficBeat, slotX: number, slotW: number, baseY: number, half: number): { down: Array<[number, number]>; up: Array<[number, number]> } {
  const map = (src: Pt[], sign: 1 | -1): Array<[number, number]> =>
    src.map((p) => [slotX + clamp(p.x, 0, 1) * slotW, baseY - clamp(p.y * sign, 0, 1) * half])
  return { down: map(beat.down, 1), up: map(beat.up, 1) }
}
