import { Path } from "scripting"
import { matchesRelease } from "./safe"
import { OFFICIAL_ID } from "./types"
import type { Entry, InstallRecord, LocalScript, Settings, Snapshot } from "./types"

const SETTINGS = "script-hub.settings"
const INDEX = "script-hub.index"
const LOCAL = "script-hub.installed"
const SCANNED = "script-hub.scanned"
const LEGACY_RELEASES = "script-hub.releases"
const RELEASES = "script-hub.releases.v2"
const PEAKS = "script-hub.peaks"
const COOLDOWN = "script-hub.github-cooldown"
const HISTORY = "script-hub.history"
const REFRESH_ATTEMPT = "script-hub.refresh-attempt"
const CLEARED_AT = "script-hub.index-cleared-at"
export const HISTORY_LIMIT = 50
const INDEX_CACHE_LIMIT = 2 * 1024 * 1024
export const INDEX_CLOCK_SKEW = 60_000

export const recentTimestamp = (at: number | undefined, now: number) =>
  at !== undefined && Number.isFinite(at) && at <= now + INDEX_CLOCK_SKEW ? at : undefined

export type Asset = { name: string; url: string; downloads: number; tag: string; publishedAt?: string; size?: number; singleAsset: boolean }
export type Peaks = Record<string, Record<string, number>>
type ReleaseCache = Record<string, { fetchedAt: number; assets: Asset[]; notesByTag: Record<string, string> }>
type IndexCache = { savedAt: number; clearedAt?: number; snapshots: Record<string, Snapshot> }
type LocalCache = { savedAt: number; scripts: LocalScript[] }

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value)
}
function hasTexts(value: unknown, keys: string[]) {
  return isRecord(value) && keys.every((key) => value[key] == null || typeof value[key] === "string")
}
function listOf<T>(value: T[], valid: (item: T) => boolean): T[] {
  return Array.isArray(value) ? value.filter(valid) : []
}

// A damaged value falls back on its own, so it can't keep the first screen from opening.
export function loadSettings(): Settings {
  const settings: Settings = {
    sources: [], favorites: [], bindings: {}, pending: [], access: "off",
    fileAccessEnabled: false, sort: "updated", filter: "all", tag: "",
    ...Storage.get<Settings>(SETTINGS),
  }
  return {
    ...settings,
    sources: listOf(settings.sources, (item) => hasTexts(item, ["id", "kind", "url", "repo", "ref"]) && !!item.id),
    favorites: listOf(settings.favorites, (item) => typeof item === "string"),
    pending: listOf(settings.pending, isRecord),
    bindings: isRecord(settings.bindings) ? settings.bindings : {},
  }
}

const saveSettings = (settings: Settings) => Storage.set(SETTINGS, settings)

export function updateSettings(updater: (latest: Settings) => Settings): Settings | undefined {
  try {
    const latest = loadSettings()
    const next = updater(latest)
    return next === latest || saveSettings(next) ? next : undefined
  } catch {
    return undefined
  }
}

export function loadLocal(): LocalCache {
  const stored = Storage.get<LocalCache | LocalScript[]>(LOCAL)
  const cache = !stored || Array.isArray(stored) ? { savedAt: 0, scripts: stored ?? [] } : stored
  const scripts = listOf(cache.scripts, (item) => isRecord(item) && typeof item.name === "string" &&
    hasTexts(item.localizedNames, ["en", "zh"]) && hasTexts(item.author, ["name", "github"]))
  return Array.isArray(cache.scripts) && scripts.length === cache.scripts.length ? cache : { savedAt: 0, scripts }
}

export const saveLocal = (cache: LocalCache) => Storage.set(LOCAL, cache)
export function scanIsRecent(now: number) {
  const last = recentTimestamp(Storage.get<number>(SCANNED) ?? 0, now)
  return !!last && now >= last && now - last < 30_000
}

export const markScanned = () => Storage.set(SCANNED, Date.now())

export function loadRefreshAttempt() {
  try {
    return Storage.get<number>(REFRESH_ATTEMPT) ?? 0
  } catch {
    return 0
  }
}

export function saveRefreshAttempt(at: number) {
  try {
    const previous = recentTimestamp(loadRefreshAttempt(), at) ?? 0
    return Storage.set(REFRESH_ATTEMPT, Math.max(at, previous))
  } catch {
    return false
  }
}
export function loadReleaseCache(): ReleaseCache {
  Storage.remove(LEGACY_RELEASES)
  return Storage.get<ReleaseCache>(RELEASES) ?? {}
}
export const saveReleaseCache = (cache: ReleaseCache) => Storage.set(RELEASES, cache)
export const loadPeaks = () => Storage.get<Peaks>(PEAKS) ?? {}
export const savePeaks = (peaks: Peaks) => Storage.set(PEAKS, peaks)
export const loadCooldown = () => Storage.get<number>(COOLDOWN) ?? 0
export const saveCooldown = (until: number) => Storage.set(COOLDOWN, until)
export const loadHistory = () => (Storage.get<InstallRecord[]>(HISTORY) ?? []).slice(0, HISTORY_LIMIT)
export function updateHistory(updater: (latest: InstallRecord[]) => InstallRecord[]): InstallRecord[] | undefined {
  try {
    const latest = loadHistory()
    const next = updater(latest)
    if (next === latest) return latest
    const seen = new Set<string>()
    const records = next.filter(({ id }) => {
      if (seen.has(id)) return false
      seen.add(id)
      return true
    }).slice(0, HISTORY_LIMIT)
    return Storage.set(HISTORY, records) ? records : undefined
  } catch {
    return undefined
  }
}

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
      // Earlier snapshots could attach the latest release to newer source code.
      if (id !== OFFICIAL_ID && !snapshot.fromOfficial && hydrated.githubVerified && hydrated.downloadUrl &&
          !matchesRelease(hydrated.version, hydrated.ref, hydrated.releaseTag)) {
        delete hydrated.downloadUrl
        delete hydrated.releaseTag
        delete hydrated.releasePublishedAt
        delete hydrated.releaseNotes
        delete hydrated.packageSize
        hydrated.installMethod = "source"
      }
      for (const key of entryArrays) {
        if (!Array.isArray(hydrated[key])) hydrated[key] = []
      }
      // 1.2.3 and earlier stored the sum of all releases.
      if ((hydrated.downloadScope as string) === "cumulative") {
        hydrated.downloadCount = Math.max(0, ...(hydrated.releaseHistory ?? []).map((release) => release.downloads))
        hydrated.downloadScope = "peak"
      }
      if (hydrated.downloadCount > 0) hydrated.downloadScope ??= "release"
      return hydrated
    }),
  }]))
}

const isCacheEntry = (entry: Entry) => typeof entry?.canonicalId === "string" && typeof entry.name === "string" &&
  hasTexts(entry.localizedNames, ["en", "zh"]) && hasTexts(entry.summary, ["en", "zh"]) && hasTexts(entry.author, ["name", "github"])

function decodeIndex(stored: IndexCache): IndexCache {
  if (!Number.isFinite(stored?.savedAt) || (stored.clearedAt !== undefined && !Number.isFinite(stored.clearedAt)) ||
      !isRecord(stored.snapshots) || Object.values(stored.snapshots).some((snapshot) =>
        !Number.isFinite(snapshot?.refreshedAt) || !Array.isArray(snapshot.entries) || !snapshot.entries.every(isCacheEntry))) {
    throw new Error("Invalid index cache")
  }
  return { ...stored, snapshots: hydrateSnapshots(stored.snapshots) }
}

function readDiskIndex(backupCorrupt: boolean): IndexCache | undefined {
  const path = cachePath()
  if (!FileManager.existsSync(path)) return
  const raw = FileManager.readAsStringSync(path)
  try {
    return decodeIndex(JSON.parse(raw) as IndexCache)
  } catch {
    // Keep the original until a refresh has new data and can back up the damaged file.
    if (backupCorrupt) FileManager.writeAsStringSync(path + ".corrupt", raw)
  }
}

export function readIndex(fileAccessEnabled: boolean, { allowFallback = false, backupCorrupt = false } = {}): IndexCache | undefined {
  let fallback: IndexCache | undefined
  let failed = false
  let stored: IndexCache | null | undefined
  try {
    stored = Storage.get<IndexCache>(INDEX)
  } catch {
    if (!allowFallback) return undefined
    failed = true
  }
  if (stored != null) {
    try {
      fallback = decodeIndex(stored)
    } catch {
      if (backupCorrupt) {
        try {
          if (!Storage.set(INDEX + ".corrupt", stored)) {
            if (!allowFallback) return undefined
            failed = true
          }
        } catch {
          if (!allowFallback) return undefined
          failed = true
        }
      }
    }
  }
  // File APIs may prompt on first use, so read them only after the user opts in.
  if (fileAccessEnabled) {
    try {
      const disk = readDiskIndex(backupCorrupt)
      if (disk) {
        if (!fallback) return disk
        // A clear while access was off also invalidates an inaccessible disk copy,
        // even if the disk clock was ahead or both writes fell in the same millisecond.
        if ((disk.clearedAt ?? 0) !== (fallback.clearedAt ?? 0)) {
          return (disk.clearedAt ?? 0) > (fallback.clearedAt ?? 0) ? disk : fallback
        }
        const newer = disk.savedAt >= fallback.savedAt ? disk : fallback
        const older = newer === disk ? fallback : disk
        const ids = [...new Set([...Object.keys(newer.snapshots), ...Object.keys(older.snapshots)])]
        return { ...newer, snapshots: mergeIndex(newer.snapshots, older.snapshots, ids.map((id) => ({ id }))) }
      }
    } catch {
      if (!allowFallback) return undefined
      failed = true
    }
  }
  return fallback ?? (failed ? undefined : { savedAt: 0, snapshots: {} })
}

export function mergeIndex(current: IndexCache["snapshots"], incoming: IndexCache["snapshots"], sources: readonly { id: string }[]) {
  const futureLimit = Date.now() + INDEX_CLOCK_SKEW
  const merged: [string, Snapshot][] = []
  for (const id of new Set([OFFICIAL_ID, ...sources.map((source) => source.id)])) {
    const old = Object.hasOwn(current, id) ? current[id] : undefined
    const next = Object.hasOwn(incoming, id) ? incoming[id] : undefined
    let newest = old ?? next
    if (old && next) {
      const oldInFuture = old.refreshedAt > futureLimit
      const nextInFuture = next.refreshedAt > futureLimit
      if (oldInFuture !== nextInFuture ? !nextInFuture : next.refreshedAt > old.refreshedAt) newest = next
    }
    if (newest) merged.push([id, newest])
  }
  return Object.fromEntries(merged)
}

function withoutNotes(entry: Entry): Entry {
  const { changelog, releaseNotes, releaseHistory, ...metadata } = entry
  return {
    ...metadata,
    releaseHistory: releaseHistory?.map(({ notes, ...release }) => release),
  }
}

function saveIndex(cache: IndexCache, fileAccessEnabled: boolean): boolean {
  const { snapshots } = cache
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
    } catch {
      // Keep the newest copy in Storage when the file cannot be written.
      return Storage.set(INDEX, cache)
    }
    Storage.remove(INDEX)
    return true
  }
  return Storage.set(INDEX, cache)
}

export function saveIndexMerged(snapshots: IndexCache["snapshots"], clearVersion?: number): IndexCache | undefined {
  try {
    const settings = loadSettings()
    const latest = readIndex(settings.fileAccessEnabled, { backupCorrupt: true })
    if (!latest) return undefined
    if (clearVersion !== undefined && (latest.clearedAt ?? 0) > clearVersion) return latest
    const next = {
      savedAt: Math.max(Date.now(), latest.savedAt + 1),
      clearedAt: latest.clearedAt,
      snapshots: mergeIndex(latest.snapshots, snapshots, settings.sources),
    }
    return saveIndex(next, settings.fileAccessEnabled) ? next : undefined
  } catch {
    return undefined
  }
}

export function loadClearedAt(): number {
  try {
    return Storage.get<number>(CLEARED_AT) ?? 0
  } catch {
    return 0
  }
}

export function clearIndex(): IndexCache | undefined {
  try {
    const { fileAccessEnabled } = loadSettings()
    const latest = readIndex(fileAccessEnabled, { allowFallback: true })
    const at = Math.max(Date.now(), (latest?.savedAt ?? 0) + 1, loadClearedAt() + 1)
    // An empty snapshot also supersedes any inaccessible App Group copy.
    const cleared = { savedAt: at, clearedAt: at, snapshots: {} }
    if (!saveIndex(cleared, fileAccessEnabled)) return undefined
    Storage.set(CLEARED_AT, at)
    Storage.remove(LEGACY_RELEASES)
    Storage.remove(RELEASES)
    Storage.remove(PEAKS)
    Storage.remove("script-hub.downloads-checked") // Legacy statistics timer
    Storage.remove(REFRESH_ATTEMPT)
    return cleared
  } catch {
    return undefined
  }
}
