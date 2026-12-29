import type { DisplayData } from "./goals"
import { progress, sleepText } from "./core"
import type { Palette } from "./appearance"

export const SERIES = [
  { key: "steps", label: "步数", unit: "步" },
  { key: "sleepMinutes", label: "睡眠", unit: "小时" },
  { key: "waterMl", label: "饮水", unit: "毫升" },
] as const

export function metrics({ days, goals }: DisplayData) {
  const today = days[days.length - 1]
  return SERIES.map(item => {
    const { key, unit } = item
    const amount = today[key]
    const format = (n: number) => key === "sleepMinutes"
      ? String(Number((Math.round(n) / 60).toFixed(2))) : String(n)
    const spoken = (n: number) => key === "sleepMinutes" ? sleepText(n) : n + unit
    return {
      ...item, ratio: progress(amount, goals[key]),
      current: amount == null ? null : format(amount), goal: format(goals[key]),
      description: (amount == null ? "暂无记录" : spoken(amount)) + "，目标" + spoken(goals[key]),
    }
  })
}

// All coordinates are in the original 524 px @3x design space. Reserve
// one square for the summary and give the remaining width to the timeline.
const SIDE = 524 / 3
export function layout(data: DisplayData, p: Palette, width: number, height: number,
                       medium: boolean, caption = "", accessibility = false, large = false) {
  const scale = Math.max(0.01, Math.min(width / (medium ? 2 * SIDE : SIDE), height / SIDE))
  const dx = medium ? 0 : (width - SIDE * scale) / 2
  const dy = (height - SIDE * scale) / 2
  const text = caption.trim().replace(/\s+/g, " ")
  const rows = p.style.summary === "rows"
  const caps = p.style.timeline === "caps"
  const vertical = medium && !rows
  const signature = {
    text, vertical, x: vertical ? 166.9 : rows ? 87 : 115.4,
    y: vertical ? 87.3 : rows ? 20 : 41,
    extent: vertical ? 104 : rows ? 142 : 78,
    font: vertical ? 13.5 : rows ? 14.5 : 13.3,
  }
  const shift = rows && !text ? -8.2 : 0
  const items = metrics(data).map((m, i) => {
    const missing = m.current == null
    const baseline = (rows ? 57.9 + shift + i * 43.6 : 95.2 + i * 28.25)
    const chartBaseline = 28 + i * (caps ? 45 : 48.8)
    const noRecord = missing && rows
    return {
      ...m, x: rows ? 52 : 16, width: rows ? 106 : 138, baseline,
      value: m.current ?? (rows ? "未记录" : "—"),
      color: missing ? p.muted : p.ink,
      numberSize: noRecord ? 12.6 : (rows ? 18.5 : 21) + (large ? 2 : 0),
      goalSize: rows ? (noRecord ? 10.2 : 10.9) : 13.25,
      unitSize: rows ? (noRecord ? 10.2 : 10.9) : 11.7,
      showGoal: !accessibility || missing,
      iconY: baseline - 6,
      chartBaseline, chartY: chartBaseline + (caps ? 5 : 6.5),
      chartHeight: caps ? [22, 17, 12][i] : i === 2 ? 9 : 22.6,
      noChart: caps && missing, bins: medium ? data.bins[m.key] : [],
    }
  })
  const chartX = caps ? 193 : 203.2
  const chartWidth = medium ? width / scale - chartX - (caps ? 18 : 16.2) : 0
  const ticks = (caps ? [0, 6, 12, 18, 24] : [0, 6, 12, 18]).map(h => ({
    label: h + "时", x: chartX + chartWidth * h / 24,
    align: !caps || h === 0 ? "leading" as const : h === 24 ? "trailing" as const : "center" as const,
  }))
  return {
    scale, dx, dy, width, height, medium, rows, caps, items, signature,
    chartX, chartWidth, ticks, tickSize: caps ? 9.1 : 10.9,
    labelSize: (caps ? 11.15 : 11.6) + (large ? 1.5 : 0),
    key: [p.id, data.updatedAt, medium, width, height, shift, ...items.map(m => m.goal)].join(":"),
  }
}

export type Layout = ReturnType<typeof layout>
