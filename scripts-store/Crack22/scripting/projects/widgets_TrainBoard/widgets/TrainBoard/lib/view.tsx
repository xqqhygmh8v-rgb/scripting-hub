/**
 * 三尺寸组件视图：
 *  - 深色：车站 LED 大屏（黑底 + 点阵 + 扫描线 + 琥珀字 + 余票着色）
 *  - 浅色：白底纸质行程单（黑字 + 细线 + 深绿/票章红）
 *
 * 每块屏 = 一个 <Canvas>（一个 draw 里画完底纹、线、文字），视图数 = 1。
 *
 * 排版规则（2026-12-19 按真机截图重做）：
 *  - 整段绘制，不拆字、不加假字距；对齐靠 ctx.measureText 的真实宽度；
 *  - 层级靠字号 + 颜色 + 粗体（标题 17 / 时间 19 / 站名 11 / 次要 8.5–9）；
 *  - 列宽由实测字宽推算，留足空隙：大号 时间列 58、车次列 62、站名列 58+；
 *  - 大号行高自适应容器高度（超高组件自动多排几行，不留大片空白）。
 */

import { Canvas } from "scripting"
import type { BoardModel, BoardRow } from "./board"
import type { SeatCell } from "./seats"
import {
  drawBlockNow, drawLineNow, drawRuleNow, paintBackgroundNow, withAlpha,
  type DrawFn, type LineSpec, type TextSeg,
} from "./canvas"
import { palette, type Scheme } from "./theme"
import { T, type Lang } from "./i18n"

/* ------------------------------------------------------------------ */
/* 版面：三尺寸要画的东西拆成 lines（文字）+ rules（线）+ blocks（灯柱）          */
/* ------------------------------------------------------------------ */

export interface ScreenParts {
  lines: LineSpec[]
  rules: { y: number; pad?: number; dash?: boolean; thick?: number; color?: string }[]
  blocks: { x: number; y: number; w: number; h: number; color: string }[]
}

function toneOf(c: SeatCell | undefined, scheme: Scheme): string {
  const p = palette(scheme)
  if (!c) return p.amberDim
  if (c.tone === "good") return p.green
  if (c.tone === "few") return scheme === "dark" ? p.amber : p.green
  if (c.tone === "bad") return p.red
  return p.amberDim
}

/** 席别 + 余票：小标签 + 大数值，如「二等 13」「一等 有」「二等 候补」 */
function seatSegs(row: BoardRow, scheme: Scheme, size: number, opts?: { max?: number }): TextSeg[] {
  const p = palette(scheme)
  const out: TextSeg[] = []
  const seats = row.seats.slice(0, opts?.max ?? 2)
  seats.forEach((c, i) => {
    if (i > 0) out.push({ text: "   ", color: p.amberDim, size: size * 0.6 })
    out.push({ text: c.label + " ", color: p.amberDim, size: Math.round(size * 0.68) })
    out.push({ text: c.text, color: toneOf(c, scheme), size, bold: true, glow: scheme === "dark" && (c.tone === "good" || c.tone === "few") })
  })
  return out
}

function statusText(row: BoardRow, lang: Lang): string {
  if (row.departed) return T(lang, "w.status.departed")
  if (row.live) return T(lang, "w.status.live")
  if (row.waitlist) return T(lang, "w.status.wait")
  return T(lang, "w.status.none")
}

function shortStation(s: string, n = 5): string {
  return s.length > n ? s.slice(0, n) : s
}

const RULE_MAIN = (scheme: Scheme) => withAlpha(palette(scheme).amber, scheme === "dark" ? 0.26 : 0.26)
const RULE_DASH = (scheme: Scheme) => withAlpha(palette(scheme).amber, scheme === "dark" ? 0.11 : 0.18)

/* ------------------------------------------------------------------ */
/* 小号：一块 LED 牌 —— 下一趟车                                            */
/* ------------------------------------------------------------------ */

export function smallParts(m: BoardModel, scheme: Scheme, size: { width: number; height: number }, lang: Lang = "zh-Hans"): ScreenParts {
  const p = palette(scheme)
  const W = size.width, H = size.height
  const L = 12, R = W - 12
  const led = scheme === "dark"
  const out: ScreenParts = { lines: [], rules: [], blocks: [] }
  const push = (s: LineSpec) => out.lines.push(s)

  // 顶栏两行：出发 → 到达；第二行 日期（左）· 更新（右）
  push({ x: L, y: 15, align: "left", segs: [{ text: m.fromName + " → " + m.toName, color: p.amber, size: 10.5, bold: true }] })
  push({ x: L, y: 28, align: "left", segs: [{ text: m.dateText, color: p.amberDim, size: 8 }] })
  push({ x: R, y: 28, align: "right", segs: [{ text: T(lang, "w.updated") + " " + m.syncedText, color: p.amberDim, size: 8 }] })
  out.rules.push({ y: 36, pad: 10 })

  const barY = H - 15

  if (!m.next) {
    const title = m.status === "empty" ? "NO DATA" : T(lang, "w.lastDeparted")
    push({ x: W / 2, y: H * 0.42, align: "center", segs: [{ text: title, color: p.amber, size: 19, bold: true }] })
    push({ x: W / 2, y: H * 0.42 + 24, align: "center", segs: [{ text: m.status === "empty" ? T(lang, "w.openSync") : T(lang, "w.tomorrow"), color: p.amberDim, size: 9.5 }] })
    push({ x: W / 2, y: barY, align: "center", segs: [{ text: T(lang, "w.updated") + " " + m.syncedText, color: p.amberDim, size: 8 }] })
    return out
  }

  const row = m.next
  const inMin = m.nextInMin ?? 0
  const cdNum = inMin < 60 ? `${inMin}` : `${Math.floor(inMin / 60)}`
  const cdUnit = inMin < 60 ? T(lang, "w.depMins") : T(lang, "w.depHours")
  const cdColor = row.live ? p.green : p.amber

  // 倒计时：大数字 + 小单位（同一行，底部对齐感：单位基线略低）
  const cdY = H * 0.43
  const numSize = 48, unitSize = 11.5
  // 数字宽 ≈ 0.6em/位，单位宽 = 字数 × em；手算总宽使整体居中
  let numW = 0
  for (const ch of cdNum) numW += numSize * 0.6
  let unitW = 0
  for (const ch of cdUnit) unitW += unitSize
  const gap = 4
  const startX = Math.max(L, (W - (numW + gap + unitW)) / 2)
  push({ x: startX, y: cdY, align: "left", segs: [{ text: cdNum, color: cdColor, size: numSize, bold: true, glow: led }] })
  push({ x: startX + numW + gap, y: cdY + 12, align: "left", segs: [{ text: cdUnit, color: p.amberDim, size: unitSize }] })

  // 车次 + 发到时刻（居中一行）
  push({
    x: W / 2, y: cdY + 33, align: "center",
    segs: [
      { text: row.code, color: p.amber, size: 15, bold: true },
      { text: "  " + row.depart + "→" + row.arrive, color: p.amberDim, size: 10.5 },
    ],
  })

  // 席别余票（居中）
  push({ x: W / 2, y: barY - 22, align: "center", segs: seatSegs(row, scheme, 15, { max: 2 }) })

  // 底部状态条
  push({ x: L, y: barY, align: "left", segs: [{ text: statusText(row, lang), color: row.live ? p.green : p.red, size: 8.5, bold: true }] })
  if (row.live && led) out.blocks.push({ x: 6, y: 40, w: 2, h: H - 58, color: p.green })
  return out
}

/* ------------------------------------------------------------------ */
/* 中号：2–3 趟车，每行 = 翻牌行                                          */
/* ------------------------------------------------------------------ */

export function mediumParts(m: BoardModel, scheme: Scheme, size: { width: number; height: number }, lang: Lang = "zh-Hans"): ScreenParts {
  const p = palette(scheme)
  const W = size.width, H = size.height
  const L = 13, R = W - 13
  const led = scheme === "dark"
  const out: ScreenParts = { lines: [], rules: [], blocks: [] }
  const push = (s: LineSpec) => out.lines.push(s)

  // 顶栏：站名（左）· 日期（中）· 更新（右）
  push({ x: L, y: 16, align: "left", segs: [{ text: m.fromName + " → " + m.toName, color: p.amber, size: 11.5, bold: true }] })
  push({ x: W / 2 + 6, y: 16, align: "center", segs: [{ text: m.dateText, color: p.amberDim, size: 9.5 }] })
  push({ x: R, y: 16, align: "right", segs: [{ text: T(lang, "w.updated") + " " + m.syncedText, color: p.amberDim, size: 8 }] })
  out.rules.push({ y: 27, pad: 10 })

  const rows = m.mediumRows.slice(0, 3)
  if (!rows.length) {
    push({ x: W / 2, y: H * 0.56, align: "center", segs: [{ text: m.status === "empty" ? "NO DATA" : T(lang, "w.noMatch"), color: p.amber, size: 16, bold: true }] })
    push({ x: W / 2, y: H * 0.56 + 22, align: "center", segs: [{ text: m.status === "empty" ? T(lang, "w.openSync") : T(lang, "w.tryOther"), color: p.amberDim, size: 9.5 }] })
    return out
  }
  const top = 30
  const rowH = Math.min(46, (H - top - 4) / rows.length)
  // 列：时间（13pt 起）→ 时间宽 ≈ 21*(0.6*4+0.28) ≈ 56 → 车次/站名列从 L+64 起
  const cCode = L + 64
  rows.forEach((row, i) => {
    const yTop = top + i * rowH
    const y = yTop + rowH / 2
    const y1 = y - 7.5, y2 = y + 9.5
    const dim = row.departed
    const ink = dim ? p.amberDim : p.amber
    if (row.live && led) out.blocks.push({ x: 6, y: yTop + 8, w: 2, h: rowH - 16, color: p.green })
    // 左：发车时刻（大）+ 车次（同线右侧）+ 站名/到达（第二行）
    push({ x: L, y: y1, align: "left", segs: [{ text: row.depart, color: ink, size: 21, bold: true }] })
    push({ x: cCode, y: y1, align: "left", segs: [{ text: row.code, color: ink, size: 12, bold: true }] })
    push({ x: cCode, y: y2, align: "left", segs: [{ text: shortStation(row.fromStation) + "→" + shortStation(row.toStation) + " " + row.arrive, color: p.amberDim, size: 8.5 }] })
    // 右：席别余票（上）+ 状态（下）
    push({ x: R, y: y1, align: "right", segs: seatSegs(row, scheme, 13, { max: 2 }) })
    push({ x: R, y: y2, align: "right", segs: [{ text: statusText(row, lang), color: row.live ? p.green : p.red, size: 8.5, bold: true }] })
    if (i < rows.length - 1) out.rules.push({ y: yTop + rowH, pad: 10, dash: true, color: RULE_DASH(scheme) })
  })
  return out
}

/* ------------------------------------------------------------------ */
/* 大号：站台大屏                                                         */
/* ------------------------------------------------------------------ */

/** 列定义（同一套给版面、溢出测试、预览） */
export function largeColumns(W: number) {
  const L = 15, R = W - 15
  return {
    L, R,
    cTime: L,
    cCode: L + 58,        // 时间最宽 "06:08" ≈ 51pt
    cSta: L + 120,
    cSeat: W - 136,
    cNum: R,
  }
}

/** 大号行数 / 行高（随容器高度自适应） */
export function largeLayout(H: number, maxRows: number) {
  const listTop = 80
  const footerTop = H - 30
  const area = footerTop - listTop
  const cap = Math.max(1, Math.floor(area / 40))
  // 超高容器（如 systemExtraLargePortrait）自动多排几行，避免下半截空白
  const boost = H >= 460 ? 4 : 0
  const rows = Math.max(1, Math.min(maxRows + boost, cap))
  const rowH = Math.min(46, area / rows)
  return { listTop, footerTop, area, rows, rowH }
}

export function largeParts(m: BoardModel, scheme: Scheme, size: { width: number; height: number }, maxRows = 6, lang: Lang = "zh-Hans"): ScreenParts {
  const p = palette(scheme)
  const W = size.width, H = size.height
  const { L, R, cTime, cCode, cSta, cSeat, cNum } = largeColumns(W)
  const led = scheme === "dark"
  const out: ScreenParts = { lines: [], rules: [], blocks: [] }
  const push = (s: LineSpec) => out.lines.push(s)

  // ── 标题栏：站名（大字）· 时钟（右）· 日期/更新（小字）
  push({ x: L, y: 25, align: "left", segs: [{ text: m.fromName + " → " + m.toName, color: p.amber, size: 17, bold: true }] })
  push({ x: R, y: 25, align: "right", segs: [{ text: m.clockText, color: p.amber, size: 16, bold: true }] })
  push({ x: L, y: 44, align: "left", segs: [{ text: m.dateText + " · " + T(lang, "w.updatedAt", { t: m.syncedText }), color: p.amberDim, size: 9 }] })
  if (m.notice) push({ x: R, y: 44, align: "right", segs: [{ text: m.notice, color: m.notice.includes("过期") ? p.red : p.amberDim, size: 8.5 }] })
  out.rules.push({ y: 56, pad: 11, color: RULE_MAIN(scheme) })

  // ── 表头
  const headY = 67
  const headSeg: TextSeg = { text: "", color: p.amberDim, size: 8.5 }
  push({ x: cTime, y: headY, align: "left", segs: [{ ...headSeg, text: T(lang, "w.th.dep") }] })
  push({ x: cCode, y: headY, align: "left", segs: [{ ...headSeg, text: T(lang, "w.th.train") }] })
  push({ x: cSta, y: headY, align: "left", segs: [{ ...headSeg, text: T(lang, "w.th.station") }] })
  push({ x: cSeat, y: headY, align: "left", segs: [{ ...headSeg, text: T(lang, "w.th.class") }] })
  push({ x: cNum, y: headY, align: "right", segs: [{ ...headSeg, text: T(lang, "w.th.seats") }] })
  out.rules.push({ y: 76, pad: 11, dash: true, color: RULE_DASH(scheme) })

  // ── 车次列表
  const { listTop, footerTop, rows: cap, rowH } = largeLayout(H, maxRows)
  const rows = m.largeRows.slice(0, cap)
  if (!rows.length) {
    const cy = listTop + (footerTop - listTop) * 0.44
    push({ x: W / 2, y: cy, align: "center", segs: [{ text: m.status === "empty" ? "NO DATA" : T(lang, "w.noMatch"), color: p.amber, size: 17, bold: true }] })
    push({ x: W / 2, y: cy + 22, align: "center", segs: [{ text: m.status === "empty" ? T(lang, "w.openSync") : T(lang, "w.tryOther"), color: p.amberDim, size: 9.5 }] })
  }
  rows.forEach((row, i) => {
    const yTop = listTop + i * rowH
    const y1 = yTop + rowH * 0.34
    const y2 = yTop + rowH * 0.72
    const dim = row.departed
    const ink = dim ? p.amberDim : p.amber
    if (row.live && led) out.blocks.push({ x: L - 8, y: yTop + 6, w: 2, h: rowH - 12, color: p.green })
    // 发车时刻（大）+ 到达（小，第二行）
    push({ x: cTime, y: y1, align: "left", segs: [{ text: row.depart, color: ink, size: 19, bold: true }] })
    push({ x: cTime, y: y2, align: "left", segs: [{ text: T(lang, "w.arrPrefix") + row.arrive, color: p.amberDim, size: 8 }] })
    // 车次
    push({ x: cCode, y: y1, align: "left", segs: [{ text: row.code, color: ink, size: 11.5, bold: true }] })
    // 站名：发站 / → 到站
    push({ x: cSta, y: y1, align: "left", segs: [{ text: row.fromStation, color: ink, size: 11 }] })
    push({ x: cSta, y: y2, align: "left", segs: [{ text: "→" + shortStation(row.toStation, 4), color: p.amberDim, size: 8.5 }] })
    // 席别两列（上 = 第一席别，下 = 第二席别）
    const a = row.seats[0], b = row.seats[1]
    push({ x: cSeat, y: y1, align: "left", segs: [{ text: a ? a.label : "—", color: p.amberDim, size: 9 }] })
    if (b) push({ x: cSeat, y: y2, align: "left", segs: [{ text: b.label, color: p.amberDim, size: 9 }] })
    // 余票（右对齐）
    push({ x: cNum, y: y1, align: "right", segs: [{ text: a ? a.text : "—", color: toneOf(a, scheme), size: 14, bold: true, glow: led && !!a && (a.tone === "good" || a.tone === "few") }] })
    if (b) push({ x: cNum, y: y2, align: "right", segs: [{ text: b.text, color: toneOf(b, scheme), size: 11.5, bold: true, glow: led && (b.tone === "good" || b.tone === "few") }] })
    if (i < rows.length - 1) out.rules.push({ y: yTop + rowH, pad: 11, dash: true, color: withAlpha(p.amber, led ? 0.10 : 0.16) })
  })

  // ── 底部提示行：▶ + 文案（整行居中；文案长时缩字号）
  out.rules.push({ y: footerTop, pad: 11, color: RULE_MAIN(scheme) })
  const tSize = m.ticker.length > 30 ? 8.5 : 9.5
  push({
    x: W / 2, y: footerTop + (H - footerTop) / 2, align: "center",
    segs: [
      { text: "▶ ", color: p.green, size: 9 },
      { text: m.ticker, color: p.amberDim, size: tSize },
    ],
  })
  return out
}

export function buildParts(m: BoardModel, scheme: Scheme, family: string, size: { width: number; height: number }, maxRows = 6, lang: Lang = "zh-Hans"): ScreenParts {
  if (family === "systemSmall") return smallParts(m, scheme, size, lang)
  if (family === "systemMedium") return mediumParts(m, scheme, size, lang)
  if (family === "systemLarge" || family === "systemExtraLarge" || family === "systemExtraLargePortrait") return largeParts(m, scheme, size, maxRows, lang)
  return smallParts(m, scheme, size, lang)
}

/* ------------------------------------------------------------------ */
/* Canvas 入口                                                         */
/* ------------------------------------------------------------------ */

export function makeDraw(m: BoardModel, scheme: Scheme, family: string, size: { width: number; height: number }, maxRows = 6, lang: Lang = "zh-Hans"): DrawFn {
  const parts = buildParts(m, scheme, family, size, maxRows, lang)
  return (ctx, sz) => {
    try {
      paintBackgroundNow(ctx, sz, scheme)
      for (const b of parts.blocks) drawBlockNow(ctx, b.x, b.y, b.w, b.h, b.color)
      for (const r of parts.rules) drawRuleNow(ctx, sz, scheme, r.y, r)
      for (const l of parts.lines) drawLineNow(ctx, l)
    } catch (e) {
      try { console.error("TrainBoard draw error", (e as any)?.message ?? e) } catch { /* ignore */ }
      try {
        ctx.fillStyle = palette(scheme).ledBg
        ctx.fillRect(0, 0, sz.width, sz.height)
      } catch { /* ignore */ }
    }
  }
}

export function TrainBoardView(props: { model: BoardModel; scheme: Scheme; family: string; size: { width: number; height: number }; maxRows?: number; lang?: Lang }) {
  const { model, scheme, family, size, maxRows, lang } = props
  const draw = makeDraw(model, scheme, family, size, maxRows ?? 6, lang ?? "zh-Hans")
  return <Canvas frame={{ width: size.width, height: size.height }} draw={draw} />
}
