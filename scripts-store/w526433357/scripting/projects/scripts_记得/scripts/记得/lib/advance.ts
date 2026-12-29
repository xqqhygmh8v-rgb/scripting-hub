import type { Item, Settings } from "./types"
import { draftOffsetsFor } from "./reminder-draft"

export const DEFAULT_CALENDAR_ADVANCE_MINUTES = 60
export const MAX_ADVANCE_MINUTES = 525600

/** null is off; an absent setting is the one-hour default. */
export type CalendarAdvanceSettings = Settings & { calendarAdvanceMinutes?: number | null }

function isAdvanceMinutes(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_ADVANCE_MINUTES
}

export function calendarAdvanceOf(settings: Settings): number | null {
  const value = (settings as CalendarAdvanceSettings).calendarAdvanceMinutes
  return value === null || isAdvanceMinutes(value) ? value : DEFAULT_CALENDAR_ADVANCE_MINUTES
}

export function parseCalendarAdvance(text: string): number | undefined {
  const value = text.trim()
  const minutes = Number(value)
  return /^\d+$/.test(value) && isAdvanceMinutes(minutes) ? minutes : undefined
}

/** New system objects only. An explicit AI value (including []) overrides defaults. */
export function creationOffsets(item: Item, settings: Settings, target: "calendar" | "reminder"): number[] {
  const advance: unknown = (item as any).advanceMinutes
  if (advance !== undefined) {
    if (!Array.isArray(advance) || !Array.from(advance).every(isAdvanceMinutes)) {
      throw new Error("advanceMinutes 必须是有效的非负整数分钟数组")
    }
    return [...new Set(advance)]
  }
  if (item.reminderOffsetsMinutes !== undefined || item.leadMinutes !== undefined || item.multiReminder !== undefined) {
    return draftOffsetsFor(item, settings)
  }
  // “几点提醒我” uses that time, never the calendar's default lead.
  if (target === "reminder") return [0]
  const minutes = calendarAdvanceOf(settings)
  return minutes === null ? [] : [minutes]
}
