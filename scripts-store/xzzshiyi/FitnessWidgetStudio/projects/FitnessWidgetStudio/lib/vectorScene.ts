import type { Palette } from "./appearance"
import type { DisplayData } from "./goals"
import type { Hex } from "./types"
import { metrics } from "./layout"
import type { previewInk } from "./draw"


export type PaintRequest = {
  family: string, index: number, medium: boolean, palette: Palette,
  // Labels use decimal hours. Time bins and progress calculations use minutes.
  goals: number[], targets: number[],
  values: (number | null)[], ratios: (number | null)[], series: number[][],
  hasCaption: boolean, clear: boolean, pen?: ReturnType<typeof previewInk>
}
type Mark = {
  x: number, y: number, text: string, size: number, fill: Hex, weight: number,
  align: "start" | "middle" | "end", family: string, tracking: number,
  italic: boolean, rotation: number, maxWidth: number
}

function twoLines(text: string) {
  const words = text.split(" ")
  if (words.length > 1) {
    const n = Math.ceil(words.length / 2)
    return [words.slice(0, n).join(" "), words.slice(n).join(" ")]
  }
  const chars = Array.from(text)
  const n = Math.ceil(chars.length / 2)
  return [chars.slice(0, n).join(""), chars.slice(n).join("")]
}

function labelBounds(m: Mark, text: string, span: number) {
  const vertical = m.rotation !== 0
  const caption = m.text.startsWith("@")
  const upright = vertical && /^[\u3400-\u9FFF\uF900-\uFAFF]+$/.test(text)
  const limited = caption && Array.from(text).length > 20 ? Array.from(text).slice(0,19).join("") + "…" : text
  const anchor = m.align === "start" ? 0 : m.align === "end" ? 1 : 0.5
  const available = anchor === 0 ? span - m.x : anchor === 1 ? m.x : 2 * Math.min(m.x, span - m.x)
  const cap = m.maxWidth || (m.text === "@caption" ? 5.05 * m.size : 3.65 * m.size)
  // Native Text shrinks within a bounded frame instead of pushing neighboring labels.
  const size = upright ? Math.min(m.size, 11.3) : m.size
  let units = 0
  for (const c of limited) {
    const narrow = /[ .:,，.\u2009]/.test(c)
    units += narrow ? 0.30 : /[\u3000-\u9fff\uff00-\uffef—]/.test(c) ? 1 : /[1-9a-zA-Z0]/.test(c) ? 0.60 : 0.55
  }
  const content = (units + 0.12) * size + m.tracking * Math.max(0, limited.length-1)
  const width = upright ? size * 1.3 : Math.max(1, Math.min(available, caption ? cap : content))
  const height = upright ? cap : size * 1.42
  const shown = upright ? Array.from(limited).slice(0, Math.max(1, Math.floor(height / (size * 1.17)))).join("") : limited
  return {
    ...m, text: shown, width, height, upright, size, caption,
    x: m.x - width * anchor,
    y: m.y - height / 2 - (vertical ? 0 : size * 0.343),
    rotation: upright ? 0 : m.rotation,
  }
}
export type NativeLabel = ReturnType<typeof labelBounds>

function fitNeighbors(labels: NativeLabel[]) {
  // Tables and fractions use independently anchored text. Limit each run to
  // the next run on its baseline, including narrow columns and five-digit steps.
  for (const a of labels) {
    if (a.rotation || a.upright) continue
    for (const b of labels) {
      if (b === a || b.rotation || b.upright || b.x <= a.x) continue
      const gap = Math.abs((a.y + a.height / 2 + a.size * 0.343) - (b.y + b.height / 2 + b.size * 0.343))
      if (gap > 0.45 * Math.min(a.size,b.size)) continue
      const over = a.x + a.width + 0.45 - b.x
      if (over <= 0 || over >= a.width) continue
      if (b.align === "end" && b.width > over + 0.8 * b.size && a.align === "end") {
        b.x += over
        b.width -= over
      } else {
        a.width -= over
      }
    }
  }
}

export type Painter = (request: PaintRequest) => { shapes:string, labels:Mark[] }

export function sceneFromPaint(paint: Painter, data: DisplayData, p: Palette, medium: boolean, caption = "", clear = false, pen?: PaintRequest["pen"]) {
  const items = metrics(data)
  const values = items.map(m => m.current == null ? null : Number(m.current))
  const ratios = items.map(m => m.current == null ? null : m.ratio)
  const title = caption.trim().replace(/\s+/g, " ")
  const [top,bottom] = twoLines(title)
  const width = medium ? 372 : 524/3, height = 524/3
  const showTime = medium || p.style.smallTimeline
  // Keep the real time resolution of each metric, including hourly water.
  const series = showTime ? items.map(m => {
    const bins = data.bins[m.key]
    return m.current == null ? Array<number>(bins.length).fill(0) : bins
  }) : []
  const request: PaintRequest = {
    family: p.style.family, index: p.style.index, medium, palette: p,
    goals: items.map(m => Number(m.goal)), targets: items.map(m => data.goals[m.key]),
    values, ratios, series, hasCaption: !!title, clear, pen
  }
  const art: { shapes: string, labels: Mark[] } = paint(request)
  const labels: NativeLabel[] = []
  for (const m of art.labels) {
    const text = m.text === "@caption" ? title : m.text === "@top" ? top : m.text === "@bottom" ? bottom : m.text
    if (text) labels.push(labelBounds(m, text, width))
  }
  fitNeighbors(labels)
  const spoken = items.map(m => m.label + "，" + m.description).join("。")
  const code = `<svg xmlns="http://www.w3.org/2000/svg" width="${medium ? 1116 : 524}" height="524" viewBox="0 0 ${width} ${height}">${art.shapes}</svg>`
  return { width, height, code, labels, spoken: title ? title + "。" + spoken : spoken }
}
