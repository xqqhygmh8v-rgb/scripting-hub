/**
 * Canvas 绘制基础：颜色、文字行、底纹。
 *
 * 每块屏 = 一个 <Canvas>，在同一个 draw 里先画底纹再画文字。
 *
 * 真机校准（2026-12-19）：
 *  - ctx.font 只能传数字（system 字体：SF Pro + PingFang SC，数字与中文一家亲，比例自然）；
 *    之前逐字 + 等宽网格（monoRatio/kern）把 "06:08" 排成了 "06: 08"，且列宽算错导致车次压到时间上 ——
 *    现在整段一次 fillText，用 ctx.measureText 取真实宽度来对齐（右对齐/居中精确），不再猜字宽；
 *  - 没有字重参数：加粗用「同一位置再偏 0.4pt 画一遍」模拟（bold 标记），只用在标题/时间/余票上；
 *  - 光晕用 shadowBlur（深色 LED 版），画完立刻清零；
 *  - 整个 draw 用 try/catch 包住，异常时画背景色并 console.error，不让组件空白。
 */

import { palette, type Scheme } from "./theme"

export type DrawFn = (ctx: any, size: { width: number; height: number }) => void

/** 颜色 → rgba(r,g,b,a)，用于叠 alpha */
export function withAlpha(color: string, a: number): string {
  const c = (color ?? "").trim()
  if (c.startsWith("#")) {
    let hex = c.slice(1)
    if (hex.length === 3) hex = hex.split("").map(x => x + x).join("")
    const r = parseInt(hex.slice(0, 2), 16) || 0
    const g = parseInt(hex.slice(2, 4), 16) || 0
    const b = parseInt(hex.slice(4, 6), 16) || 0
    return `rgba(${r},${g},${b},${a})`
  }
  const m = /rgba?\(([^)]+)\)/.exec(c)
  if (m) {
    const parts = m[1].split(",").map(s => s.trim())
    return `rgba(${parts[0]},${parts[1]},${parts[2]},${a})`
  }
  return c
}

export interface TextSeg {
  text: string
  color: string
  size: number
  /** 模拟加粗（同位置偏 0.4pt 再画一遍） */
  bold?: boolean
  /** 深色下加光晕 */
  glow?: boolean
}

export interface LineSpec {
  segs: TextSeg[]
  /** 左起点 / 中心 / 右边界，取决于 align */
  x: number
  /** 垂直中心（textBaseline = middle） */
  y: number
  align: "left" | "center" | "right"
}

/** 兜底估宽：measureText 不可用时用（也供测试替身 / 预览使用同一套系数） */
export function estCharWidth(ch: string, size: number): number {
  if (ch === " ") return size * 0.3
  const c = ch.charCodeAt(0)
  if (c > 0x2e80) return size
  if (c > 0x2000) return size * 0.92          // → ↻ ● ▶ · 等符号
  if (ch === ":" || ch === "." || ch === "," || ch === ";" || ch === "'" || ch === "|") return size * 0.28
  if (c >= 48 && c <= 57) return size * 0.6   // 数字
  if (c >= 65 && c <= 90) return size * 0.68  // 大写
  if (c >= 97 && c <= 122) return size * 0.55 // 小写
  if (ch === "+" || ch === "-" || ch === "/" || ch === "*") return size * 0.44
  return size * 0.55
}

export function estWidth(text: string, size: number, bold = false): number {
  let w = 0
  for (const ch of text) w += estCharWidth(ch, size)
  return w + (bold ? 0.4 : 0)
}

/** 在已打开的 ctx 上画一行文字：先测宽，再按对齐方式从左到右逐段绘制 */
export function drawLineNow(ctx: any, spec: LineSpec) {
  const segs = spec.segs.filter(s => s && s.text !== "")
  if (!segs.length) return
  // 1) 量每段真实宽度
  const widths: number[] = []
  for (const s of segs) {
    let w = 0
    try {
      ctx.font = s.size
      const m = ctx.measureText(s.text)
      if (m && typeof m.width === "number" && m.width > 0) w = m.width
    } catch { /* ignore */ }
    if (!(w > 0)) w = estWidth(s.text, s.size)
    widths.push(w + (s.bold ? 0.4 : 0))
  }
  let total = 0
  for (const w of widths) total += w
  // 2) 对齐起点
  let x = spec.align === "left" ? spec.x : spec.align === "center" ? spec.x - total / 2 : spec.x - total
  ctx.textAlign = "left"
  ctx.textBaseline = "middle"
  // 3) 逐段绘制
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i]
    ctx.font = s.size
    if (s.glow) {
      ctx.shadowColor = withAlpha(s.color, 0.45)
      ctx.shadowBlur = 3
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 0
    }
    ctx.fillStyle = s.color
    ctx.fillText(s.text, x, spec.y)
    if (s.glow) {
      ctx.shadowColor = "rgba(0,0,0,0)"
      ctx.shadowBlur = 0
    }
    if (s.bold) {
      // 模拟加粗：再叠一次（错开 0.4pt），不再带光晕
      ctx.fillText(s.text, x + 0.4, spec.y)
    }
    x += widths[i]
  }
}

/** 画一块屏的背景：黑底 + 扫描线 + 点阵 + 内框（深色）/ 纸面（浅色） */
export function paintBackgroundNow(ctx: any, size: { width: number; height: number }, scheme: Scheme, opts?: { dots?: boolean; scan?: boolean }) {
  const p = palette(scheme)
  const W = size.width, H = size.height
  ctx.globalAlpha = 1
  ctx.fillStyle = p.ledBg
  ctx.fillRect(0, 0, W, H)
  if (scheme === "dark") {
    // 深色：极淡的点阵（每 6pt 一个 1pt 点）+ 顶部微亮渐变；不再画横向扫描线（真机上是噪点、看久了累）
    ctx.fillStyle = p.gridDot
    for (let y = 3; y < H; y += 6) {
      for (let x = 3; x < W; x += 6) ctx.fillRect(x, y, 1, 1)
    }
    // 顶部到底部的一点点亮度差，让屏面有「发光」层次
    try {
      const g = ctx.createLinearGradient(0, 0, 0, H)
      g.addColorStop(0, "rgba(255,194,74,0.05)")
      g.addColorStop(0.35, "rgba(255,194,74,0.0)")
      g.addColorStop(1, "rgba(0,0,0,0.12)")
      ctx.fillStyle = g
      ctx.fillRect(0, 0, W, H)
    } catch { /* ignore */ }
  } else {
    // 纸面：很淡的横线
    ctx.fillStyle = "rgba(0,0,0,0.035)"
    for (let y = 6; y < H; y += 8) ctx.fillRect(0, y, W, 0.5)
  }
  // 内框 + 顶部高光线
  ctx.strokeStyle = scheme === "dark" ? "rgba(255,194,74,0.16)" : "rgba(0,0,0,0.16)"
  ctx.lineWidth = 1
  ctx.strokeRect(2.5, 2.5, W - 5, H - 5)
  ctx.fillStyle = scheme === "dark" ? "rgba(255,194,74,0.42)" : "rgba(0,0,0,0.4)"
  ctx.fillRect(2, 2, W - 4, 1)
}

/** 细线 / 虚线（在已打开的 ctx 上画） */
export function drawRuleNow(ctx: any, size: { width: number; height: number }, scheme: Scheme, y: number, opts?: { pad?: number; dash?: boolean; color?: string; thick?: number }) {
  const pad = opts?.pad ?? 12
  ctx.fillStyle = opts?.color ?? (scheme === "dark" ? "rgba(255,178,26,0.18)" : "rgba(0,0,0,0.16)")
  const t = opts?.thick ?? 1
  if (opts?.dash) {
    for (let x = pad; x < size.width - pad; x += 6) ctx.fillRect(x, y, 3, t)
  } else {
    ctx.fillRect(pad, y, size.width - pad * 2, t)
  }
}

/** 实心小块（有票行左侧灯柱） */
export function drawBlockNow(ctx: any, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}
