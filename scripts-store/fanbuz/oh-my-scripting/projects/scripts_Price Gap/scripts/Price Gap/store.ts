import { Device } from "scripting"
import { AppSummary } from "./api"
import { DEFAULT_REGIONS, findRegion, Region, REGIONS } from "./regions"

export type Settings = { home: string; regions: string[] }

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
  return { home: saved.home, regions: withHome(saved.regions, saved.home) }
}

export function saveSettings(settings: Settings) {
  Storage.set(SETTINGS_KEY, settings)
}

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
