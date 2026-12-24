import { fetch } from "scripting"
import { CustomDays, parseCalendar, Pattern, Specials } from "./days"

export type Settings = Pattern & { remind: boolean }

type Saved = { specials: Specials; fetchedAt: number }

// Apple's China mainland holiday calendar, the one the Calendar app subscribes to.
const SOURCE = "https://calendars.icloud.com/holidays/cn_zh.ics"
const MAX_AGE = 24 * 60 * 60 * 1000

const SETTINGS_KEY = "settings"
const SPECIALS_KEY = "specials"
const CUSTOM_DAYS_KEY = "customDates"

export function loadSettings(): Settings {
  return Storage.get<Settings>(SETTINGS_KEY) ?? { rest: "double", remind: false }
}

export function saveSettings(settings: Settings) {
  Storage.set(SETTINGS_KEY, settings)
}

export function loadCustomDays(): CustomDays {
  return Storage.get<CustomDays>(CUSTOM_DAYS_KEY) ?? {}
}

export function saveCustomDays(customDays: CustomDays) {
  Storage.set(CUSTOM_DAYS_KEY, customDays)
}

export function savedSpecials(): Specials | undefined {
  return Storage.get<Saved>(SPECIALS_KEY)?.specials
}

// The schedule changes about once a year, so a saved copy is fine when offline.
export async function loadSpecials(refresh = false): Promise<Specials> {
  const saved = Storage.get<Saved>(SPECIALS_KEY)
  if (saved && !refresh && Date.now() - saved.fetchedAt < MAX_AGE) return saved.specials
  try {
    const response = await fetch(SOURCE, { timeout: 12 })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const specials = parseCalendar(await response.text())
    if (!Object.keys(specials).length) throw new Error("No holidays found")
    Storage.set(SPECIALS_KEY, { specials, fetchedAt: Date.now() })
    return specials
  } catch (error) {
    if (saved) return saved.specials
    throw error
  }
}
