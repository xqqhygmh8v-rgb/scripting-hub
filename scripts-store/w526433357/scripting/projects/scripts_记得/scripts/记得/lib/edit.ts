import { Item, Kind } from "./types"
import { isCurrentKind } from "./kinds"

export type ItemDraft = { title: string; due: string; end: string; place: string; note: string; dateOnly?: boolean; kind?: Kind }

const pad = (n: number) => String(n).padStart(2, "0")
const DAY = 86400000

export function fmtDueText(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 时间编辑使用设备本地时区，避免 Date.parse 对无时区字符串的不同解释。 */
export function itemDraft(item: Item): ItemDraft {
  return {
    dateOnly: !!(item.dateOnly || item.allDay),
    title: item.title,
    kind: item.kind,
    due: item.dueAt == null ? "" : fmtDueText(item.dueAt),
    end: item.endAt == null ? "" : fmtDueText(item.endAt),
    place: item.place ?? "",
    note: item.note ?? "",
  }
}

/** DatePicker 需要一个 number；草稿不是标准格式时退回旧时间。 */
export function draftDueTimestamp(draft: ItemDraft, fallback: number): number {
  const m = draft.due.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{1,2})$/)
  if (!m) return fallback
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]))
  return isNaN(d.getTime()) ? fallback : d.getTime()
}

const RANGE_SEP = /^(.+?)\s*(?:至|到|~|～|—|–)\s*(.+)$/
const TIME_DASH = /^(\d{1,2}[:.]\d{1,2})\s*[-－]\s*(\d{1,2}[:.]\d{1,2})$/

function normalize(s: string): string {
  return s.replace(/[：]/g, ":").replace(/[／]/g, "/").replace(/\u3000/g, " ").trim()
}

/** 把「14:00 至 15:00」「14:00-15:00」拆成两段；拆不出来返回 null */
export function splitRange(input: string): [string, string] | null {
  const raw = normalize(input)
  const m = raw.match(RANGE_SEP) ?? raw.match(TIME_DASH)
  if (!m) return null
  const left = m[1].trim()
  const right = m[2].trim()
  if (!left || !right) return null
  return [left, right]
}

type Parsed = { dueAt: number | null } | { error: string }

/**
 * 宽松时间解析，只缺省「没写的部分」：
 * - 15:00 / 15点 / 15点半 / 15点30
 * - 10/27 15:00、2026-10-27 15:00、2026-10-27 15点
 * 只写时间时沿用 item.dueAt 的日期；什么都没写视为清除。
 */
export function parseDueText(input: string, item: Item): Parsed {
  const raw = normalize(input)
  if (!raw) return { dueAt: null }

  // 「2026-10-27 14:00 15:00」这类多写了一个时间的，取前面那个
  const dup = raw.match(/^(.+?)\s+(\d{1,2}[:.]\d{1,2})$/)
  if (dup && /\d{1,2}[:.]\d{1,2}/.test(dup[1])) {
    const first = parseDueText(dup[1], item)
    if ("dueAt" in first) return first
  }

  const base = new Date(item.dueAt ?? Date.now())
  let y = base.getFullYear()
  let mo = base.getMonth() + 1
  let d = base.getDate()
  let h = base.getHours()
  let mi = 0

  const setHM = (hh?: string, mm?: string, half?: boolean) => {
    if (hh == null) return
    h = Number(hh)
    mi = half ? 30 : mm == null ? 0 : Number(mm.replace(/分$/, ""))
  }

  let m: RegExpMatchArray | null
  if ((m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[\sT]+(\d{1,2})[:.](\d{1,2}))?$/))) {
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3]); setHM(m[4], m[5])
  } else if ((m = raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\s+(\d{1,2})\s*[点时](半|\d{1,2}分?)?$/))) {
    y = Number(m[1]); mo = Number(m[2]); d = Number(m[3])
    setHM(m[4], m[5], m[5] === "半")
  } else if ((m = raw.match(/^(\d{1,2})[-/](\d{1,2})(?:[\sT]+(\d{1,2})[:.](\d{1,2}))?$/))) {
    mo = Number(m[1]); d = Number(m[2]); setHM(m[3], m[4])
  } else if ((m = raw.match(/^(\d{1,2})[:.](\d{1,2})$/))) {
    setHM(m[1], m[2])
  } else if ((m = raw.match(/^(\d{1,2})\s*[点时](半|\d{1,2}分?)?$/))) {
    setHM(m[1], m[2], m[2] === "半")
  } else {
    return { error: "没看懂这个时间。点上面的时间直接选最快，或写「15:00」「15点」「10/27 15:00」" }
  }

  const dt = new Date(y, mo - 1, d, h, mi)
  if (
    dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d ||
    dt.getHours() !== h || dt.getMinutes() !== mi
  ) {
    return { error: `没有 ${mo} 月 ${d} 日 ${h}:${pad(mi)} 这个时间` }
  }
  const ts = dt.getTime()
  const now = Date.now()
  if (ts <= now - 365 * DAY || ts >= now + 3 * 365 * DAY) {
    return { error: "时间应在一年前到三年后之间" }
  }
  return { dueAt: ts }
}

/** 起止一起解析：`14:00 至 15:00` 会同时给出 endAt */
export function parseDueRange(
  input: string,
  item: Item
): { dueAt: number | null; endAt: number | null } | { error: string } {
  const raw = normalize(input)
  if (!raw) return { dueAt: null, endAt: null }
  const range = splitRange(raw)
  const startParsed = parseDueText(range ? range[0] : raw, item)
  if ("error" in startParsed) return startParsed
  if (!range || startParsed.dueAt == null) return { dueAt: startParsed.dueAt, endAt: null }
  const endParsed = parseDueText(range[1], { ...item, dueAt: startParsed.dueAt })
  if ("error" in endParsed || endParsed.dueAt == null) return { dueAt: startParsed.dueAt, endAt: null }
  const end = endParsed.dueAt <= startParsed.dueAt ? endParsed.dueAt + DAY : endParsed.dueAt
  return { dueAt: startParsed.dueAt, endAt: end }
}

function build(item: Item, draft: ItemDraft, dueAt: number | null, endAt: number | null): Item {
  const safeEnd = dueAt != null && endAt != null && endAt > dueAt ? endAt : null
  return {
    ...item,
    kind: isCurrentKind(draft.kind) || draft.kind === "pickup" ? draft.kind : item.kind,
    title: draft.title.trim().slice(0, 80) || "未命名",
    dueAt,
    dateOnly: dueAt != null && !!draft.dateOnly,
    allDay: dueAt != null && !!draft.dateOnly,
    endAt: safeEnd,
    place: draft.place.trim().slice(0, 60) || undefined,
    note: draft.note.trim().slice(0, 200) || undefined,
  }
}

/** 界面用：时间看不懂时不拦截整次保存，保留原时间并给出提示。 */
export function applyDraft(item: Item, draft: ItemDraft): { item: Item; timeWarning?: string } {
  const dueText = draft.due.trim()
  const endText = draft.end.trim()
  const oldDueText = item.dueAt == null ? "" : fmtDueText(item.dueAt)
  const oldEndText = item.endAt == null ? "" : fmtDueText(item.endAt)

  let dueAt = item.dueAt ?? null
  let endAt = item.endAt ?? null
  let timeWarning: string | undefined
  let endFromRange: number | null = null

  if (!dueText) {
    dueAt = null
    endAt = null
  } else if (dueText !== oldDueText) {
    const r = parseDueRange(dueText, item)
    if ("error" in r) {
      timeWarning = `${r.error}（时间保留了原来的${item.dueAt ? " " + oldDueText : "「无」，要清空就把时间留空"}）`
    } else {
      dueAt = r.dueAt
      endFromRange = r.endAt
      if (endFromRange != null) endAt = endFromRange
    }
  }

  if (dueAt == null) {
    endAt = null
  } else if (endFromRange == null && endText !== oldEndText) {
    if (!endText) {
      endAt = null
    } else {
      const r = parseDueText(endText, { ...item, dueAt })
      if ("error" in r) {
        timeWarning = [timeWarning, `${r.error}（结束时间已清空）`].filter(Boolean).join("；")
        endAt = null
      } else if (r.dueAt != null) {
        let e = r.dueAt
        if (e <= dueAt) {
          // 22:00 → 01:00 这种跨夜的写法
          if (dueAt - e > 12 * 3600000) e += DAY
          else {
            timeWarning = [timeWarning, "结束时间要晚于开始时间，已按默认 1 小时处理"].filter(Boolean).join("；")
            e = dueAt + 3600000
          }
        }
        endAt = e
      }
    }
  }

  return { item: build(item, draft, dueAt, endAt), timeWarning }
}

/** 严格版：时间看不懂就报错，调用方不做任何改动。 */
export function editItem(item: Item, draft: ItemDraft): Item {
  const r = applyDraft(item, draft)
  if (r.timeWarning) throw new Error(r.timeWarning)
  return r.item
}
