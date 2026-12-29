import { Path } from "scripting"
import type { LocalScript, Settings, Snapshot } from "./types"

const SETTINGS = "script-hub.settings"
const INDEX = "script-hub.index"
const LOCAL = "script-hub.installed"
const RELEASES = "script-hub.releases"
const COOLDOWN = "script-hub.github-cooldown"

export type Asset = { name: string; url: string; downloads: number; tag: string; publishedAt?: string }
type ReleaseCache = Record<string, { fetchedAt: number; assets: Asset[] }>
type IndexCache = { savedAt: number; snapshots: Record<string, Snapshot> }

export function loadSettings(): Settings {
  return {
    sources: [], favorites: [], bindings: {}, pending: [], access: "off",
    fileAccessEnabled: false, sort: "updated", filter: "all", tag: "",
    ...Storage.get<Settings>(SETTINGS),
  }
}

export const saveSettings = (settings: Settings) => Storage.set(SETTINGS, settings)
export const loadLocal = () => Storage.get<LocalScript[]>(LOCAL) ?? []
export const saveLocal = (scripts: LocalScript[]) => Storage.set(LOCAL, scripts)
export const loadReleaseCache = () => Storage.get<ReleaseCache>(RELEASES) ?? {}
export const saveReleaseCache = (cache: ReleaseCache) => Storage.set(RELEASES, cache)
export const loadCooldown = () => Storage.get<number>(COOLDOWN) ?? 0
export const saveCooldown = (until: number) => Storage.set(COOLDOWN, until)

const cachePath = () => Path.join(FileManager.appGroupDocumentsDirectory, "script-hub-cache.json")

export function loadIndex(fileAccessEnabled: boolean): Record<string, Snapshot> {
  const fallback = Storage.get<IndexCache>(INDEX)
  // File APIs may prompt on first use, so prefer Storage until the user opts in.
  if (fileAccessEnabled) {
    try {
      const path = cachePath()
      if (FileManager.existsSync(path)) {
        const stored = JSON.parse(FileManager.readAsStringSync(path)) as IndexCache
        if (stored.snapshots && stored.savedAt > (fallback?.savedAt ?? 0)) return stored.snapshots
      }
    } catch {
      // Storage also covers environments where App Group access is unavailable.
    }
  }
  return fallback?.snapshots ?? {}
}

export function saveIndex(snapshots: Record<string, Snapshot>, fileAccessEnabled: boolean): boolean {
  const cache = { savedAt: Date.now(), snapshots }
  if (fileAccessEnabled) {
    try {
      FileManager.writeAsStringSync(cachePath(), JSON.stringify(cache))
      Storage.remove(INDEX)
      return true
    } catch {
      // Keep the newest copy in Storage when the file cannot be written.
    }
  }
  return Storage.set(INDEX, cache)
}

export function clearIndex(fileAccessEnabled: boolean): boolean {
  // An empty snapshot also supersedes any inaccessible App Group copy.
  const cleared = saveIndex({}, fileAccessEnabled)
  if (cleared) Storage.remove(RELEASES)
  return cleared
}
