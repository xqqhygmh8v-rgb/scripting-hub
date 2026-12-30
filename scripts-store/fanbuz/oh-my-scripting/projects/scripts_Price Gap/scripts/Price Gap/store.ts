import { Device } from "scripting"
import { AppSummary } from "./api"
import { DEFAULT_REGIONS, findRegion, Region, REGIONS } from "./regions"

export type Settings = { home: string; regions: string[]; revision?: string }

const SETTINGS_KEY = "settings"
const RECENTS_KEY = "recents"
const MAX_RECENTS = 20

export function defaultSettings(): Settings {
  const home = findRegion(Device.systemCountryCode)?.code ?? "us"
  return { home, regions: withHome(DEFAULT_REGIONS, home) }
}

export function loadSettings(): Settings {
  const saved = Storage.get<Settings>(SETTINGS_KEY)
  if (!saved || !findRegion(saved.home)) return defaultSettings()
  return { ...saved, regions: withHome(saved.regions, saved.home) }
}

export function saveSettings(edit: (current: Settings) => Settings): Settings {
  const current = loadSettings()
  const next = edit(current)
  if (settingsKey(next) === settingsKey(current)) return current
  const saved = { ...next, revision: newRevision() }
  return Storage.set(SETTINGS_KEY, saved) ? saved : loadSettings()
}

// Include the revision so an in-flight request also catches A → B → A edits.
export const settingsKey = (settings: Settings) =>
  JSON.stringify([settings.revision, settings.home, selectedRegions(settings).map((region) => region.code)])

export const newRevision = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`

// The reference region is always part of the comparison.
export function withHome(codes: string[], home: string): string[] {
  return codes.includes(home) ? codes : [home, ...codes]
}

export function selectedRegions(settings: Settings): Region[] {
  return REGIONS.filter((region) => settings.regions.includes(region.code))
}

export function loadRecents(): AppSummary[] {
  return Storage.get<AppSummary[]>(RECENTS_KEY) ?? []
}

export function addRecent(app: AppSummary): AppSummary[] {
  return saveRecents([app, ...loadRecents().filter((item) => item.id !== app.id)].slice(0, MAX_RECENTS))
}

export function removeRecent(id: string): AppSummary[] {
  return saveRecents(loadRecents().filter((item) => item.id !== id))
}

export function clearRecents(): AppSummary[] {
  return saveRecents([])
}

function saveRecents(recents: AppSummary[]) {
  Storage.set(RECENTS_KEY, recents)
  return recents
}
