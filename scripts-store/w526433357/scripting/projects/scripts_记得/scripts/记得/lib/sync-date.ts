import type { Item, SharedDate } from './types'

/** Date-only strings are civil dates, never UTC instants. */
export function parseCivilDate(text: string): number {
  const m = text.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : Date.parse(text)
}
export function dayStart(time: number): number {
  const d = new Date(time)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}
export function nextDay(time: number): number {
  const d = new Date(time)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
}
/** Scripting's native all-day end is inclusive; the domain end is exclusive.
 * Keep timed values untouched. Native midnight fakes/legacy values already are exclusive.
 */
export function toNativeCalendarEnd(endAt: number, allDay: boolean): number {
  return allDay ? endAt - 1000 : endAt
}
export function fromNativeCalendarEnd(endAt: number, allDay: boolean): number {
  if (!allDay || !Number.isFinite(endAt)) return endAt
  const d = new Date(endAt)
  return d.getHours() === 23 && d.getMinutes() === 59 && d.getSeconds() === 59
    ? nextDay(dayStart(endAt)) : endAt
}

/** One projection for create/update and three-way comparison. End is exclusive. */
export function sharedDateOf(item: SyncDateSource, calendar: boolean): SharedDate {
  const allDay = item.dueAt != null && !!(item.allDay || item.dateOnly)
  const dueAt = item.dueAt == null ? null : allDay ? dayStart(item.dueAt) : item.dueAt
  let endAt: number | null = null
  if (dueAt != null) {
    if (allDay) {
      const end = item.endAt == null ? NaN : dayStart(item.endAt)
      endAt = Number.isFinite(end) && end > dueAt ? end : nextDay(dueAt)
    } else endAt = item.endAt != null && Number.isFinite(item.endAt) && item.endAt > dueAt ? item.endAt : dueAt + 3600000
  }
  return { dueAt, ...(calendar ? { endAt } : {}), allDay }
}

/** A date-only reminder keeps its civil due date. 09:00 is only the native
 * notification reference; do not subtract minute offsets from stored midnight. */
export function reminderAlarmBase(date: SharedDate): number | null {
  if (date.dueAt == null || !date.allDay) return date.dueAt
  const d = new Date(date.dueAt)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9).getTime()
}

export type SyncDateSource = Pick<Item, 'dueAt' | 'endAt' | 'allDay' | 'dateOnly'>
export type SyncDatePatch = Required<Pick<Item, 'dueAt' | 'endAt' | 'allDay' | 'dateOnly'>>

/** Pure remote-date merge shared by automatic pulls and explicit conflict choices.
 * Missing/undefined remote endAt is not an instruction to retain an absolute end.
 * Explicit null clears the end; a supplied numeric end wins (without guessing).
 */
export function mergeRemoteDate(current: SyncDateSource, remote: SharedDate): SyncDatePatch {
  let endAt: number | null = null
  if (remote.dueAt != null) {
    if (remote.endAt !== undefined) endAt = remote.endAt
    else if (!remote.allDay && !current.allDay && !current.dateOnly &&
      current.dueAt != null && Number.isFinite(current.dueAt) &&
      current.endAt != null && Number.isFinite(current.endAt) && current.endAt > current.dueAt) {
      endAt = remote.dueAt + (current.endAt - current.dueAt)
    }
  }
  // A reminder has no end field. Preserve a proven multi-day civil span when moved.
  if (remote.endAt === undefined && remote.dueAt != null && remote.allDay &&
      (current.allDay || current.dateOnly) && current.dueAt != null && current.endAt != null &&
      Number.isFinite(current.endAt) && dayStart(current.endAt) > dayStart(current.dueAt)) {
    const a = new Date(current.dueAt), b = new Date(current.endAt), d = new Date(remote.dueAt)
    const days = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000)
    endAt = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime()
  }
  const allDay = remote.dueAt != null && remote.allDay
  return { dueAt: remote.dueAt == null ? null : allDay ? dayStart(remote.dueAt) : remote.dueAt, endAt, allDay, dateOnly: allDay }
}
