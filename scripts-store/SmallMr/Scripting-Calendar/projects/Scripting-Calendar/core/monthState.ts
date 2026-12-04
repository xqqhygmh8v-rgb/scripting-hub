export type MonthCursor = {
  year: number
  month: number
}

export type MonthInfo = {
  cursor: MonthCursor
  at: number
}

export const MONTH_TTL = 60 * 1000

const MONTH_KEY = 'calendar-month-cursor'

function isValidCursor(value: MonthCursor) {
  return (
    Number.isInteger(value.year) &&
    value.year >= 1901 &&
    value.year <= 2099 &&
    Number.isInteger(value.month) &&
    value.month >= 1 &&
    value.month <= 12
  )
}

export function readMonthInfo(): MonthInfo | null {
  const raw = Storage.get<unknown>(MONTH_KEY)
  if (!raw) return null

  if (typeof raw === 'string') {
    if (!/^\d{4}-\d{2}$/.test(raw)) return null
    const [year, month] = raw.split('-').map(Number)
    const value = { year, month }
    return isValidCursor(value) ? { cursor: value, at: 0 } : null
  }

  if (typeof raw === 'object') {
    const value = raw as { year?: unknown; month?: unknown; at?: unknown }
    const cursor = { year: Number(value.year), month: Number(value.month) }
    if (!isValidCursor(cursor)) return null
    return { cursor, at: Number(value.at) || 0 }
  }

  return null
}

export function readMonthCursor(): MonthCursor | null {
  return readMonthInfo()?.cursor ?? null
}

export function writeMonthCursor(cursor: MonthCursor) {
  if (!isValidCursor(cursor)) return
  Storage.set(MONTH_KEY, {
    year: cursor.year,
    month: cursor.month,
    at: Date.now()
  })
}

export function resetMonthCursor() {
  Storage.remove(MONTH_KEY)
}

export function shiftMonthCursor(delta: number) {
  const now = new Date()
  const current =
    readMonthCursor() ?? { year: now.getFullYear(), month: now.getMonth() + 1 }
  const target = new Date(current.year, current.month - 1 + delta, 1)
  writeMonthCursor({
    year: target.getFullYear(),
    month: target.getMonth() + 1
  })
}

export function isCurrentMonth(cursor: MonthCursor, now = new Date()) {
  return (
    cursor.year === now.getFullYear() && cursor.month === now.getMonth() + 1
  )
}
