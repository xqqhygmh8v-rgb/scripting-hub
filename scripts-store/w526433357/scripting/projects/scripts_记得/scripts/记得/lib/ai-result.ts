import type { ParsedItem } from './types'
import { isCurrentKind } from './kinds'

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function invalid(): never { throw new Error('识别结果字段异常，未录入；请重试或分段输入') }
function optionalText(value: unknown): string | null | undefined {
  if (value == null) return value as null | undefined
  if (typeof value !== 'string') invalid()
  return value
}
function dateText(value: unknown): string | null | undefined {
  const text = optionalText(value)
  if (text == null) return text
  // Do not let Date.parse silently normalize impossible calendar dates.
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/)
  if (!match) invalid()
  const time = text.match(/T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-](\d{2}):(\d{2}))$/)
  if (time && (Number(time[1]) > 23 || Number(time[2]) > 59 || Number(time[3] ?? 0) > 59 || Number(time[5] ?? 0) > 23 || Number(time[6] ?? 0) > 59)) invalid()
  const y = Number(match[1]), m = Number(match[2]), d = Number(match[3])
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d || !Number.isFinite(Date.parse(text))) invalid()
  return text
}
function flag(value: unknown): boolean | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') invalid()
  return value
}

/** Validate the whole response before committing anything; never silently drop rows. */
export function parseAIResult(content: unknown, finishReason?: unknown): ParsedItem[] {
  if (finishReason === 'length') throw new Error('识别结果过长，未录入；请将内容分段后重试')
  if (typeof content !== 'string' || !content.trim()) throw new Error('DeepSeek 没有返回有效内容')
  let text = content.trim()
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  if (fence) text = fence[1]
  let parsed: unknown
  try { parsed = JSON.parse(text) } catch { throw new Error('识别结果不是完整 JSON，未录入；请重试') }
  if (!object(parsed) || !Array.isArray(parsed.items)) invalid()
  if (parsed.items.length > 12) throw new Error('一次最多识别12条，未录入；请分段输入，避免遗漏')
  return parsed.items.map((value: unknown) => {
    if (!object(value) || typeof value.title !== 'string' || !value.title.trim()) invalid()
    if (value.kind != null && !isCurrentKind(value.kind)) invalid()
    if (value.syncDestination != null && !['calendar', 'reminder', 'both', 'none'].includes(value.syncDestination as string)) invalid()
    if (value.amount != null && (typeof value.amount !== 'number' || !Number.isFinite(value.amount))) invalid()
    let ticket: ParsedItem['ticket']
    if (value.ticket != null) {
      if (!object(value.ticket)) invalid()
      ticket = { no: optionalText(value.ticket.no), seat: optionalText(value.ticket.seat), gate: optionalText(value.ticket.gate) }
    }
    const dueAt = dateText(value.dueAt), endAt = dateText(value.endAt)
    const dateOnlyFlag = flag(value.dateOnly), allDayFlag = flag(value.allDay)
    const only = !!dueAt && (/^\d{4}-\d{2}-\d{2}$/.test(dueAt) || dateOnlyFlag === true || allDayFlag === true)
    const times=value.advanceMinutes
    if(times!=null&&(!Array.isArray(times)||times.length>3||times.some(t=>!Number.isInteger(t)||t<0||t>525600)))invalid()
    return { ...(Array.isArray(times)?{advanceMinutes:[...new Set<number>(times)]}:{}),title: value.title.trim(), kind: value.kind as string | undefined,
      syncDestination: value.syncDestination as ParsedItem['syncDestination'],
      dueAt, endAt, dateOnly: !!dueAt && only, allDay: !!dueAt && only,
      place: optionalText(value.place), note: optionalText(value.note), amount: value.amount as number | null | undefined, ticket }
  })
}
