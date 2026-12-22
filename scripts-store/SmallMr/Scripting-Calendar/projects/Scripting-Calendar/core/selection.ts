export type DateSelection = {
  key: string
  at: number
}

export const SELECTION_TTL = 2 * 60 * 1000

const SELECTION_KEY = 'calendar-selected-date'

function isValidKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function readSelection(): DateSelection | null {
  try {
    const value = Storage.get<DateSelection>(SELECTION_KEY)
    if (!value || !isValidKey(value.key)) return null
    return { key: value.key, at: Number(value.at) || 0 }
  } catch (error) {
    console.error(error)
    return null
  }
}

export function writeSelection(key: string) {
  if (!isValidKey(key)) return
  Storage.set<DateSelection>(SELECTION_KEY, { key, at: Date.now() })
}

export function clearSelection() {
  try {
    Storage.remove(SELECTION_KEY)
  } catch (error) {
    console.error(error)
  }
}

export function isSelectionActive(
  selection: DateSelection | null,
  now = Date.now()
) {
  if (!selection) return false
  return now - selection.at < SELECTION_TTL
}

export function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}
