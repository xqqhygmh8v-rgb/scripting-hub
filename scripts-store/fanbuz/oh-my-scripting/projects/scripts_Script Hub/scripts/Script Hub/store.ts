import { Path } from "scripting"
import type { Entry, InstallRecord, LocalScript, Settings, Snapshot } from "./types"

const SETTINGS = "script-hub.settings"
const INDEX = "script-hub.index"
const LOCAL = "script-hub.installed"
const LEGACY_RELEASES = "script-hub.releases"
const RELEASES = "script-hub.releases.v2"
const COOLDOWN = "script-hub.github-cooldown"
const HISTORY = "script-hub.history"
export const HISTORY_LIMIT = 50
const INDEX_CACHE_LIMIT = 2 * 1024 * 1024

export type Asset = { name: string; url: string; downloads: number; tag: string; publishedAt?: string; size?: number; singleAsset: boolean }
type ReleaseCache = Record<string, { fetchedAt: number; assets: Asset[]; notesByTag: Record<string, string> }>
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
export function loadReleaseCache(): ReleaseCache {
  Storage.remove(LEGACY_RELEASES)
  return Storage.get<ReleaseCache>(RELEASES) ?? {}
}
export const saveReleaseCache = (cache: ReleaseCache) => Storage.set(RELEASES, cache)
export const loadCooldown = () => Storage.get<number>(COOLDOWN) ?? 0
export const saveCooldown = (until: number) => Storage.set(COOLDOWN, until)
export const loadHistory = () => (Storage.get<InstallRecord[]>(HISTORY) ?? []).slice(0, HISTORY_LIMIT)
export const saveHistory = (records: InstallRecord[]) => Storage.set(HISTORY, records.slice(0, HISTORY_LIMIT))
export const clearHistory = () => Storage.remove(HISTORY)

const cachePath = () => Path.join(FileManager.appGroupDocumentsDirectory, "script-hub-cache.json")

const entryArrays = [
  "capabilities", "languages", "permissions", "permissionsAdded", "permissionsRemoved",
  "capabilitiesAdded", "capabilitiesRemoved", "tags",
] as const

export function hydrateSnapshots(snapshots: Record<string, Snapshot>): Record<string, Snapshot> {
  return Object.fromEntries(Object.entries(snapshots).map(([id, snapshot]) => [id, {
    ...snapshot,
    entries: snapshot.entries.map((entry) => {
      const hydrated = { ...entry }
      for (const key of entryArrays) {
        if (!Array.isArray(hydrated[key])) hydrated[key] = []
      }
      if (hydrated.downloadCount > 0) hydrated.downloadScope ??= "release"
      return hydrated
    }),
  }]))
}

export function loadIndex(fileAccessEnabled: boolean): Record<string, Snapshot> {
  const fallback = Storage.get<IndexCache>(INDEX)
  // File APIs may prompt on first use, so prefer Storage until the user opts in.
  if (fileAccessEnabled) {
    try {
      const path = cachePath()
      if (FileManager.existsSync(path)) {
        const stored = JSON.parse(FileManager.readAsStringSync(path)) as IndexCache
        if (stored.snapshots && stored.savedAt > (fallback?.savedAt ?? 0)) return hydrateSnapshots(stored.snapshots)
      }
    } catch {
      // Storage also covers environments where App Group access is unavailable.
    }
  }
  return hydrateSnapshots(fallback?.snapshots ?? {})
}

function withoutNotes(entry: Entry): Entry {
  const { changelog, releaseNotes, releaseHistory, ...metadata } = entry
  return {
    ...metadata,
    releaseHistory: releaseHistory?.map(({ notes, ...release }) => release),
  }
}

export function saveIndex(snapshots: Record<string, Snapshot>, fileAccessEnabled: boolean): boolean {
  let cache: IndexCache = { savedAt: Date.now(), snapshots }
  let serialized = JSON.stringify(cache)
  const encoder = new TextEncoder()
  if (encoder.encode(serialized).byteLength > INDEX_CACHE_LIMIT) {
    cache = { ...cache, snapshots: Object.fromEntries(Object.entries(snapshots).map(([id, snapshot]) => [
      id, { ...snapshot, entries: snapshot.entries.map(withoutNotes) },
    ])) }
    serialized = JSON.stringify(cache)
    if (encoder.encode(serialized).byteLength > INDEX_CACHE_LIMIT) return false
  }
  if (fileAccessEnabled) {
    try {
      FileManager.writeAsStringSync(cachePath(), serialized)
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
  Storage.remove(LEGACY_RELEASES)
  if (cleared) Storage.remove(RELEASES)
  return cleared
}
