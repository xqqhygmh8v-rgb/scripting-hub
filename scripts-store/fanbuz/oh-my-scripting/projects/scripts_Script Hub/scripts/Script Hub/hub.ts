import { Script, Widget, useEffect, useRef, useState } from "scripting"
import { importEntry, installUrl } from "./actions"
import { installDirect, unfinishedNotices, uninstallLocal } from "./installer"
import { localized, t } from "./i18n"
import { compareVersions, currentHubName, hasExactOrigin, indexInstalled, indexMatches, localIdentity, matchForEntry, matchInstalled, refreshInstalled, refreshSingleInstalled, sameAuthor, sameProject, scriptScope } from "./installed"
import type { MatchLookup } from "./installed"
import { loadOfficial, loadSource, mergeEntries, OFFICIAL_ID, preferredEntry, withReleasePeaks } from "./registry"
import { HttpError, inBackground, sanitizeDisplayText, stableId } from "./safe"
import { clearIndex, HISTORY_LIMIT, loadClearedAt, loadHistory, loadLocal, loadSettings, markScanned, mergeIndex, readIndex, recentTimestamp, saveIndexMerged, saveLocal, scanIsRecent, updateHistory, updateSettings } from "./store"
import type { Entry, InstallRecord, LocalScript, Match, PendingImport, Settings, Snapshot, Source } from "./types"

type TaskOptions = { silent?: boolean }
export type Startup = { data: HubData; clearedAt: number }
type HubOptions = { close?: () => void; startup?: Startup }

// A cancelled import looks the same as one still in progress, so stop waiting after a day.
const PENDING_LIFETIME = 24 * 60 * 60_000

export type InstallStage = "preparing" | "downloading" | "confirming" | "writing" | "opening"
export type InstallProgress = { id: string; update: boolean; stage: InstallStage }
export type UninstallStage = "checking" | "confirming" | "removing"
export type UninstallProgress = { local: LocalScript; stage: UninstallStage } | undefined
export type ToastNotice = { id: number; message: string } | undefined

export type SimpleObservable<T> = {
  value: T
  setValue: (next: T) => void
  subscribe: (listener: (value: T) => void) => void
  unsubscribe: (listener: (value: T) => void) => void
}

function createObservable<T>(initial: T): SimpleObservable<T> {
  const listeners = new Set<(value: T) => void>()
  const observable: SimpleObservable<T> = {
    value: initial,
    setValue(next) {
      observable.value = next
      listeners.forEach((listener) => listener(next))
    },
    subscribe(listener) {
      listeners.add(listener)
    },
    unsubscribe(listener) {
      listeners.delete(listener)
    },
  }
  return observable
}

export type Channel<T> = {
  value: T
  listeners: Set<(value: T) => void>
}

export function createChannel<T>(initial: T): Channel<T> {
  return { value: initial, listeners: new Set() }
}

export function emitChannel<T>(channel: Channel<T>, next: T) {
  if (Object.is(channel.value, next)) return
  channel.value = next
  channel.listeners.forEach((listener) => listener(next))
}

export function useChannel<T>(channel: Channel<T>): T {
  const cell = useRef<{ value: T; channel: Channel<T> } | undefined>(undefined)
  const [, bump] = useState(0)
  if (!cell.current || cell.current.channel !== channel) {
    cell.current = { value: channel.value, channel }
  }
  useEffect(() => {
    const sync = (next: T) => {
      if (cell.current && !Object.is(cell.current.value, next)) {
        cell.current = { value: next, channel }
        bump((n) => n + 1)
      }
    }
    channel.listeners.add(sync)
    sync(channel.value)
    return () => { channel.listeners.delete(sync) }
  }, [channel])
  return cell.current.value
}

export function useSelector<T, R>(
  channel: Channel<T>,
  select: (value: T) => R,
  isEqual: (a: R, b: R) => boolean = Object.is,
  deps: readonly unknown[] = [],
): R {
  const selectRef = useRef(select)
  selectRef.current = select
  const isEqualRef = useRef(isEqual)
  isEqualRef.current = isEqual
  const cell = useRef<{ value: R; deps: readonly unknown[]; channel: Channel<T> } | undefined>(undefined)
  const [, bump] = useState(0)

  if (!cell.current || cell.current.channel !== channel ||
      deps.length !== cell.current.deps.length ||
      deps.some((dep, i) => !Object.is(dep, cell.current!.deps[i]))) {
    cell.current = { value: select(channel.value), deps, channel }
  }

  useEffect(() => {
    const sync = (next: T) => {
      const value = selectRef.current(next)
      if (cell.current && !isEqualRef.current(cell.current.value, value)) {
        cell.current = { ...cell.current, value }
        bump((n) => n + 1)
      }
    }
    channel.listeners.add(sync)
    sync(channel.value)
    return () => { channel.listeners.delete(sync) }
  }, [channel])

  return cell.current.value
}

export type CatalogSlice = {
  entries: Entry[]
  snapshots: Record<string, Snapshot>
  officialError: string
  loadingInitial: boolean
  day: string
  byId: Map<string, Entry>
  commitNoise: ReadonlySet<string>
}

export type InstalledSlice = {
  locals: LocalScript[]
  matches: Match[]
  matchLookup: MatchLookup
  fileAccessEnabled: boolean
  bindings: Record<string, string>
  updatesCount: number
  needsReload: boolean
}

export type SourcesSlice = {
  sources: Source[]
  snapshots: Record<string, Snapshot>
  refreshing: string[]
  errors: Record<string, string>
  cacheError?: string
  scanError: boolean
  scanning: boolean
  verificationError?: string
  access: Settings["access"]
  fileAccessEnabled: boolean
}

export type HubChannels = {
  catalog: Channel<CatalogSlice>
  favorites: Channel<ReadonlySet<string>>
  installed: Channel<InstalledSlice>
  installing: Channel<InstallProgress | undefined>
  history: Channel<InstallRecord[]>
  sources: Channel<SourcesSlice>
  uninstalling: Channel<UninstallProgress>
  toast: Channel<ToastNotice>
}

export type HubData = {
  settings: Settings
  snapshots: Record<string, Snapshot>
  entries: Entry[]
  locals: LocalScript[]
  matches: Match[]
  history: InstallRecord[]
  refreshing: string[]
  errors: Record<string, string>
  cacheError?: string
  verificationError?: string
  scanning: boolean
  scanError: boolean
  needsReload: boolean
  starting: boolean
  installing?: InstallProgress
}

type Activity = { value: HubData; listeners: Set<(data: HubData) => void> }

export type Hub = {
  uninstalling: SimpleObservable<UninstallProgress>
  activity: Activity
  data: SimpleObservable<HubData>
  channels: HubChannels
  notify: (message: string) => void
  finishStarting: () => void
  close?: () => void
  syncFromStorage: () => { officialRefreshedAt?: number } | undefined
  syncFromStorageAsync: () => Promise<{ officialRefreshedAt?: number } | undefined>
  refresh: (id: string, force?: boolean) => Promise<void>
  refreshAll: (options?: TaskOptions) => Promise<void>
  scan: () => Promise<void>
  enable: (isVisible?: () => boolean) => Promise<void>
  preview: (source: Source) => Promise<Snapshot>
  addSource: (source: Source, snapshot: Snapshot) => boolean
  removeSource: (source: Source) => void
  clear: () => void
  clearHistory: () => void
  favorite: (entry: Entry, favorited: boolean) => void
  uninstall: (local: LocalScript) => Promise<void>
  install: (entry: Entry, match?: Match) => Promise<void>
  verify: () => Promise<void>
  bind: (entry: Entry, local: LocalScript) => Promise<void>
  unbind: (local: LocalScript) => void
}

let operating: Promise<void> | undefined

function beginOperation() {
  let finish!: () => void
  operating = new Promise<void>((resolve) => { finish = resolve })
  return () => {
    operating = undefined
    finish()
  }
}

// Only an explicit retry can take over an interrupted permission request.
const ACCESS_WAIT_LIMIT = 120_000
const LOADED_VERSION = Script.metadata?.version

export function needsHubReload(local?: LocalScript, loaded = LOADED_VERSION) {
  return !!(loaded && local?.versionStatus === "available" && local.version && local.version !== loaded)
}

export const samePending = (a: PendingImport, b: PendingImport) =>
  a.recordId === b.recordId && a.localName === b.localName && a.canonicalId === b.canonicalId

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    for (let i = 0; i < a.length; i++) if (!sameValue(a[i], b[i])) return false
    return true
  }
  const left = a as Record<string, unknown>
  const right = b as Record<string, unknown>
  const keys = Object.keys(left)
  const rightKeys = Object.keys(right)
  for (const key of keys) {
    if (!sameValue(left[key], right[key])) return false
  }
  for (const key of rightKeys) {
    if (!Object.hasOwn(left, key) && right[key] !== undefined) return false
  }
  return true
}

export function sameEntry(a: Entry, b: Entry): boolean {
  return sameValue(a, b)
}

export function sameMatch(a?: Match, b?: Match): boolean {
  if (a === b) return true
  if (!a || !b || a.confidence !== b.confidence || !sameLocal(a.local, b.local)) return false
  if ("entry" in a && "entry" in b) return a.status === b.status && sameEntry(a.entry, b.entry)
  if (a.confidence === "weak" && b.confidence === "weak") {
    return a.candidates.length === b.candidates.length &&
      a.candidates.every((item, i) => sameEntry(item, b.candidates[i]))
  }
  return true
}

export function sameInstallProgress(a?: InstallProgress, b?: InstallProgress): boolean {
  return a === b || (!!a && !!b && a.id === b.id && a.update === b.update && a.stage === b.stage)
}

export function importFinished(item: PendingImport, local: LocalScript, remote: Entry, target = remote.version): boolean {
  if (local.versionStatus !== "available") return false
  if (item.scope && (!local.directory || scriptScope(local.directory) !== item.scope)) return false
  const observed = !item.existed || local.version !== item.previousVersion
  const authorMatches = sameAuthor(local.author, remote.author)
  if (!authorMatches && (local.author.github || local.author.name) && (remote.author.github || remote.author.name)) return false
  if (!hasExactOrigin(local, remote)) {
    if (!observed || !authorMatches) return false
    if (local.remoteUrl && local.remoteUrl !== installUrl(remote) && local.remoteUrl !== remote.sourceUrl) return false
  }
  const { comparable, order } = compareVersions(local.version, target, target === remote.version ? remote.versionSource : undefined)
  // The latest package can be newer than the version in the index.
  return comparable ? order === 0 || (observed && order === 1) : !item.existed
}

export const sourceIsActive = (sources: Source[], source?: Source) =>
  !source || sources.some(({ id }) => id === source.id)

function sameInstallTarget(a: Entry, b: Entry) {
  return a.version === b.version && a.repo === b.repo && a.path === b.path && a.ref === b.ref &&
    a.commitSha === b.commitSha && a.sha256 === b.sha256 && a.packageSha256 === b.packageSha256 &&
    a.packageUrl === b.packageUrl && a.downloadUrl === b.downloadUrl && a.sourceUrl === b.sourceUrl
}

function sameLocal(a: LocalScript | undefined, b: LocalScript, allowLegacy = false) {
  return !!a && a.name === b.name && (a.directory === b.directory || (allowLegacy && !a.directory)) &&
    a.displayName === b.displayName &&
    a.version === b.version && a.versionStatus === b.versionStatus && a.remoteUrl === b.remoteUrl &&
    a.localizedNames.en === b.localizedNames.en && a.localizedNames.zh === b.localizedNames.zh &&
    a.author.name === b.author.name && a.author.github === b.author.github && a.author.url === b.author.url
}

function sameLocals(a: LocalScript[], b: LocalScript[]) {
  if (a === b) return true
  if (a.length !== b.length) return false
  const byName = new Map(a.map((script) => [script.name, script]))
  return b.every((script) => sameLocal(byName.get(script.name), script))
}

function sameSources(a: Source[], b: Source[]) {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((source, i) => {
    const other = b[i]
    if (!other || source.id !== other.id || source.kind !== other.kind) return false
    return source.kind === "registry" ? other.kind === "registry" && source.url === other.url
      : other.kind === "github" && source.repo === other.repo && source.ref === other.ref
  })
}

function sameStringRecord(a?: Record<string, string>, b?: Record<string, string>) {
  if (a === b) return true
  if (!a || !b) return !a && !b
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => a[key] === b[key])
}

function sameStringList(a: string[], b: string[]) {
  return a === b || (a.length === b.length && a.every((value, i) => value === b[i]))
}

function sameEntries(a: HubData["snapshots"], b: HubData["snapshots"]) {
  if (a === b) return true
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((id) => {
    const left = a[id]
    const right = b[id]
    if (!right) return false
    if (left.entries === right.entries) return true
    if (left.entries.length !== right.entries.length) return false
    return left.entries.every((entry, i) => sameEntry(entry, right.entries[i]))
  })
}

function computeCommitNoiseSet(entries: Entry[]): ReadonlySet<string> {
  const scripts = new Map<string, Set<string>>()
  for (const entry of entries) {
    if (!entry.lastCommitMessage) continue
    let ids = scripts.get(entry.lastCommitMessage)
    if (!ids) {
      ids = new Set<string>()
      scripts.set(entry.lastCommitMessage, ids)
    }
    ids.add(entry.canonicalId)
  }
  const noise = new Set<string>()
  for (const [message, ids] of scripts) {
    if (ids.size >= 3) noise.add(message)
  }
  return noise
}

function buildCatalogSlice(
  data: HubData,
  contentSnapshots: Record<string, Snapshot>,
  today: string,
  previous?: CatalogSlice,
): CatalogSlice {
  const entries = data.entries
  const officialError = data.errors[OFFICIAL_ID] || ""
  const loadingInitial = !entries.length && (data.starting || data.refreshing.length > 0)
  if (previous && previous.entries === entries && previous.snapshots === contentSnapshots &&
      previous.officialError === officialError && previous.loadingInitial === loadingInitial &&
      previous.day === today) {
    return previous
  }
  const reuseEntries = previous && previous.entries === entries && previous.snapshots === contentSnapshots
  let byId: Map<string, Entry>
  let commitNoise: ReadonlySet<string>
  if (reuseEntries) {
    byId = previous.byId
    commitNoise = previous.commitNoise
  } else {
    byId = new Map<string, Entry>()
    for (const entry of entries) {
      if (!byId.has(entry.canonicalId)) byId.set(entry.canonicalId, entry)
    }
    for (const snapshot of Object.values(contentSnapshots)) {
      for (const entry of snapshot.entries) {
        if (!byId.has(entry.canonicalId)) byId.set(entry.canonicalId, entry)
      }
    }
    commitNoise = previous && previous.entries === entries ? previous.commitNoise : computeCommitNoiseSet(entries)
  }
  return { entries, snapshots: contentSnapshots, officialError, loadingInitial, day: today, byId, commitNoise }
}

function buildInstalledSlice(data: HubData, previous?: InstalledSlice): InstalledSlice {
  const { locals, matches, needsReload } = data
  const { fileAccessEnabled, bindings } = data.settings
  if (previous && previous.locals === locals && previous.matches === matches &&
      previous.fileAccessEnabled === fileAccessEnabled && sameStringRecord(previous.bindings, bindings) &&
      previous.needsReload === needsReload) {
    return previous
  }
  const matchLookup = previous && previous.matches === matches ? previous.matchLookup : indexMatches(matches)
  const updatesCount = previous && previous.matches === matches
    ? previous.updatesCount
    : matches.filter((match) => "status" in match && match.status === "updateAvailable").length
  return { locals, matches, matchLookup, fileAccessEnabled, bindings, updatesCount, needsReload }
}

function buildSourcesSlice(data: HubData, previous?: SourcesSlice): SourcesSlice {
  const { snapshots, refreshing, errors, cacheError, scanError, scanning, verificationError } = data
  const { sources, access, fileAccessEnabled } = data.settings
  if (previous && sameSources(previous.sources, sources) && previous.snapshots === snapshots &&
      sameStringList(previous.refreshing, refreshing) && sameStringRecord(previous.errors, errors) &&
      previous.cacheError === cacheError && previous.scanError === scanError &&
      previous.scanning === scanning && previous.verificationError === verificationError &&
      previous.access === access && previous.fileAccessEnabled === fileAccessEnabled) {
    return previous
  }
  return { sources, snapshots, refreshing, errors, cacheError, scanError, scanning, verificationError, access, fileAccessEnabled }
}

function withMatches(next: HubData, previous?: HubData): HubData {
  const entries = previous && previous.snapshots === next.snapshots &&
    sameSources(previous.settings.sources, next.settings.sources)
    ? previous.entries : mergeEntries(next.snapshots, next.settings.sources)
  if (!next.settings.fileAccessEnabled || !next.locals.length) return { ...next, entries, matches: [] }
  const visible = new Set(entries.map((entry) => entry.canonicalId))
  const linked = new Set(Object.values(next.settings.bindings))
  const official = next.snapshots[OFFICIAL_ID]?.entries ?? []
  const extra = Object.values(next.snapshots).flatMap((source) => source.entries.filter((entry) =>
    !visible.has(entry.canonicalId) && linked.has(entry.canonicalId),
  ))
  const aliases = new Map(extra.map((entry) => [entry.canonicalId, preferredEntry(entry, official)]))
  const bindings = Object.fromEntries(Object.entries(next.settings.bindings).map(([name, id]) => [name, aliases.get(id)?.canonicalId ?? id]))
  const alternatives = extra.filter((entry) => aliases.get(entry.canonicalId)?.canonicalId === entry.canonicalId)
  const index = indexInstalled(entries, alternatives)
  const matches = next.locals.map((local) => matchInstalled(local, index, bindings, next.settings.bindingIdentities))
  return { ...next, entries, matches }
}

function readStartup(): Startup {
  const settings = loadSettings()
  const cache = readIndex(settings.fileAccessEnabled, { allowFallback: true })
  const base = withMatches({
    settings, snapshots: mergeIndex({}, cache?.snapshots ?? {}, settings.sources), entries: [],
    locals: settings.fileAccessEnabled ? loadLocal().scripts : [], matches: [], history: loadHistory(),
    refreshing: [], errors: {}, scanning: false, scanError: false, needsReload: false, starting: false,
    cacheError: cache ? undefined : t.cacheReadError,
  })
  return { data: { ...base, starting: !base.entries.length }, clearedAt: cache?.clearedAt ?? 0 }
}

export function sourceError(error: unknown, label = t.loadFailed) {
  return error instanceof HttpError ? `${label} · ${error.message}` : label
}

function alert(message: string) {
  void Dialog.alert({ message, buttonLabel: t.ok })
}

// Scripting walks enumerable component props, which would revisit the whole registry for every row.
function hideFromPropTraversal(hub: Hub) {
  for (const key of Reflect.ownKeys(hub)) Object.defineProperty(hub, key, { enumerable: false })
}

export function prepareHub(): Promise<Startup> {
  return inBackground(readStartup)
}

export function useHub({ close, startup }: HubOptions = {}): Hub {
  const closeRef = useRef(close)
  closeRef.current = close
  const hubRef = useRef<Hub | undefined>(undefined)

  if (!hubRef.current) {
    const initial = startup ?? readStartup()
    const initialData = initial.data
    let lastIndexClear = initial.clearedAt
    let lastLocalSave = -1
    let currentDay = new Date().toDateString()
    let contentSnapshots = initialData.snapshots
    let asking = false
    let toastSerial = 0
    const explicitUnbinds = new Map<string, number>()
    const refreshes = new Map<string, Promise<void>>()
    let batchRefresh: Promise<void> | undefined
    let scanning: Promise<void> | undefined
    let verifying: Promise<void> | undefined
    const latestClearVersion = () => Math.max(lastIndexClear, loadClearedAt())

    const uninstalling = createObservable<UninstallProgress>(undefined)
    const published = createObservable<HubData>(initialData)
    const data: Activity = { value: initialData, listeners: new Set() }
    const ch: HubChannels = {
      catalog: createChannel(buildCatalogSlice(initialData, contentSnapshots, currentDay)),
      favorites: createChannel<ReadonlySet<string>>(new Set(initialData.settings.favorites)),
      installed: createChannel(buildInstalledSlice(initialData)),
      installing: createChannel<InstallProgress | undefined>(initialData.installing),
      history: createChannel(initialData.history),
      sources: createChannel(buildSourcesSlice(initialData)),
      uninstalling: createChannel<UninstallProgress>(undefined),
      toast: createChannel<ToastNotice>(undefined),
    }

    function setUninstalling(progress: UninstallProgress) {
      uninstalling.setValue(progress)
      emitChannel(ch.uninstalling, progress)
    }

    function notify(message: string) {
      if (!message) return
      emitChannel(ch.toast, { id: ++toastSerial, message })
    }

    function change(patch: Partial<HubData>, indexChanged = !!patch.snapshots && !sameEntries(data.value.snapshots, patch.snapshots)) {
      const current = data.value
      const next = { ...current, ...patch }
      const today = new Date().toDateString()
      const dayChanged = currentDay !== today
      currentDay = today
      const visible = dayChanged || indexChanged || next.locals !== current.locals || next.settings !== current.settings ||
        next.history !== current.history || next.installing !== current.installing || next.needsReload !== current.needsReload ||
        next.starting !== current.starting ||
        (current.errors[OFFICIAL_ID] || "") !== (next.errors[OFFICIAL_ID] || "") ||
        (!next.entries.length && next.refreshing.length !== current.refreshing.length)
      const rematch = indexChanged || !!patch.locals || (!!patch.settings && (
        current.settings.fileAccessEnabled !== next.settings.fileAccessEnabled ||
        !sameStringRecord(current.settings.bindingIdentities, next.settings.bindingIdentities) ||
        !sameStringRecord(current.settings.bindings, next.settings.bindings) ||
        !sameSources(current.settings.sources, next.settings.sources)
      ))
      const resolved = rematch ? withMatches(next, current) : next
      if (indexChanged) contentSnapshots = resolved.snapshots
      data.value = resolved

      if (visible) published.setValue(resolved)

      // Emit only to fine-grained channels whose relevant slice actually changed.
      const nextCatalog = buildCatalogSlice(resolved, contentSnapshots, currentDay, ch.catalog.value)
      if (nextCatalog !== ch.catalog.value) emitChannel(ch.catalog, nextCatalog)

      if (!sameStringList(current.settings.favorites, resolved.settings.favorites)) {
        emitChannel(ch.favorites, new Set(resolved.settings.favorites))
      }

      const nextInstalled = buildInstalledSlice(resolved, ch.installed.value)
      if (nextInstalled !== ch.installed.value) emitChannel(ch.installed, nextInstalled)

      if (!sameInstallProgress(ch.installing.value, resolved.installing)) {
        emitChannel(ch.installing, resolved.installing)
      }

      if (current.history !== resolved.history) {
        emitChannel(ch.history, resolved.history)
      }

      const nextSources = buildSourcesSlice(resolved, ch.sources.value)
      if (nextSources !== ch.sources.value) emitChannel(ch.sources, nextSources)

      if (data.listeners.size) data.listeners.forEach((listener) => listener(resolved))
    }

    function report(verificationError?: string) {
      if (verificationError !== data.value.verificationError) change({ verificationError })
    }

    function applyStorageSync(
      settings: Settings,
      history: InstallRecord[],
      locals: ReturnType<typeof loadLocal> | undefined,
      index: ReturnType<typeof readIndex>,
    ) {
      const current = data.value
      const clearedAt = index?.clearedAt ?? 0
      const indexCleared = clearedAt > lastIndexClear
      const snapshots = mergeIndex(indexCleared ? {} : current.snapshots, index?.snapshots ?? {}, settings.sources)
      lastIndexClear = Math.max(lastIndexClear, clearedAt)
      const patch: Partial<HubData> = {}
      if (!sameValue(settings, current.settings)) patch.settings = settings
      if (!sameValue(history, current.history)) patch.history = history
      if (indexCleared || Object.keys(snapshots).length !== Object.keys(current.snapshots).length ||
          Object.entries(snapshots).some(([id, snapshot]) => snapshot.refreshedAt !== current.snapshots[id]?.refreshedAt)) {
        patch.snapshots = snapshots
      }
      if (locals && (locals.savedAt !== lastLocalSave || !current.settings.fileAccessEnabled)) {
        lastLocalSave = locals.savedAt
        if (!sameLocals(current.locals, locals.scripts)) patch.locals = locals.scripts
      } else if (!locals && current.locals.length) {
        patch.locals = []
      }
      const cacheError = !index ? t.cacheReadError : current.cacheError === t.cacheReadError ? undefined : current.cacheError
      if (cacheError !== current.cacheError) patch.cacheError = cacheError
      if (!settings.pending.length && current.verificationError) patch.verificationError = undefined
      if (Object.keys(patch).length || new Date().toDateString() !== currentDay) change(patch)
      return index && { officialRefreshedAt: index.snapshots[OFFICIAL_ID]?.refreshedAt }
    }

    function syncFromStorage() {
      try {
        const settings = loadSettings()
        const history = loadHistory()
        const locals = settings.fileAccessEnabled ? loadLocal() : undefined
        const index = readIndex(settings.fileAccessEnabled)
        return applyStorageSync(settings, history, locals, index)
      } catch {
        change({ cacheError: t.cacheReadError })
      }
    }

    async function syncFromStorageAsync() {
      try {
        const initialFileAccess = loadSettings().fileAccessEnabled
        const clearVersionBeforeRead = latestClearVersion()
        const diskIndex = await inBackground(() => readIndex(initialFileAccess))
        // Read fast local records *after* awaiting disk index so concurrent favorites/bindings/scans are never clobbered.
        const settings = loadSettings()
        const history = loadHistory()
        const locals = settings.fileAccessEnabled ? loadLocal() : undefined
        const currentCleared = latestClearVersion()
        let index = diskIndex
        if (settings.fileAccessEnabled !== initialFileAccess) {
          index = readIndex(settings.fileAccessEnabled)
        } else if (currentCleared > clearVersionBeforeRead && (index?.clearedAt ?? 0) < currentCleared) {
          // Cache was cleared (by this or another instance) while the background read was in flight.
          index = readIndex(settings.fileAccessEnabled)
        }
        return applyStorageSync(settings, history, locals, index)
      } catch {
        change({ cacheError: t.cacheReadError })
      }
    }

    function mutateSettings(updater: (latest: Settings) => Settings, { silent = false }: TaskOptions = {}) {
      const settings = updateSettings(updater)
      if (settings) change({ settings })
      else if (silent) report(t.settingsError)
      else alert(t.settingsError)
      return settings
    }

    function mutateHistory(updater: (latest: InstallRecord[]) => InstallRecord[], { silent = false }: TaskOptions = {}) {
      const history = updateHistory(updater)
      if (history) change({ history })
      else if (silent) report(t.historyError)
      else alert(t.historyError)
      return history
    }

    async function updateSnapshots(snapshots: HubData["snapshots"], { silent = false }: TaskOptions = {}, clearVersion?: number) {
      const previous = data.value.snapshots
      const isClearedAfter = () => clearVersion !== undefined && latestClearVersion() > clearVersion
      if (isClearedAfter()) return
      const save = () => {
        const saved = saveIndexMerged(snapshots, clearVersion)
        return { saved, changed: !!saved && !sameEntries(previous, saved.snapshots) }
      }
      const { saved, changed } = clearVersion !== undefined ? await inBackground(save) : save()
      if (isClearedAfter()) return
      if (saved) {
        if (clearVersion !== undefined && (saved.clearedAt ?? 0) > clearVersion) {
          lastIndexClear = Math.max(lastIndexClear, saved.clearedAt ?? 0)
          return
        }
        if (previous !== data.value.snapshots) {
          syncFromStorage()
          return
        }
        lastIndexClear = Math.max(lastIndexClear, saved.clearedAt ?? 0)
        change({ snapshots: saved.snapshots, cacheError: undefined }, changed)
      } else {
        // Keep fetched results usable if the cache is unavailable or oversized, unless cache was cleared concurrently.
        if (isClearedAfter()) return
        change({
          snapshots: mergeIndex(data.value.snapshots, snapshots, data.value.settings.sources), cacheError: t.cacheError,
        })
        if (!silent) alert(t.cacheError)
      }
    }

    async function fetchSnapshot(id: string, source: Source | undefined, force: boolean, official: Entry[]) {
      try {
        return source ? await loadSource(source, official, force, data.value.snapshots[id]) : await loadOfficial()
      } catch (error) {
        if (sourceIsActive(data.value.settings.sources, source)) {
          change({ errors: { ...data.value.errors, [id]: sourceError(error) } })
        }
        return undefined
      }
    }

    // Runs after the index is on screen, so a slow GitHub never holds up browsing.
    async function updateDownloads(official: Snapshot, clearVersion: number) {
      try {
        const isStale = () => latestClearVersion() > clearVersion
        const updated = await withReleasePeaks(official, isStale)
        if (!isStale() && updated !== official) await updateSnapshots({ [OFFICIAL_ID]: updated }, { silent: true }, clearVersion)
      } catch {
        // Keep the registry’s own counts.
      }
    }

    function refresh(id: string, force = false): Promise<void> {
      const active = refreshes.get(id)
      if (active) return active
      if (batchRefresh) return force ? batchRefresh.then(() => refresh(id, true)) : batchRefresh
      const request = (async () => {
        await syncFromStorageAsync()
        const source = data.value.settings.sources.find((item) => item.id === id)
        if (id !== OFFICIAL_ID && !source) return
        const clearVersion = latestClearVersion()
        change({ refreshing: [...data.value.refreshing, id], errors: { ...data.value.errors, [id]: "" } })
        try {
          const next = await fetchSnapshot(id, source, force, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
          if (next) await updateSnapshots({ [id]: next }, {}, clearVersion)
          if (next && id === OFFICIAL_ID) void updateDownloads(next, clearVersion)
        } finally {
          change({ refreshing: data.value.refreshing.filter((item) => item !== id) })
        }
      })().finally(() => {
        refreshes.delete(id)
      })
      refreshes.set(id, request)
      return request
    }

    function refreshAll(options: TaskOptions = {}) {
      if (batchRefresh) return batchRefresh
      const request = (async () => {
        if (refreshes.size) await Promise.all(refreshes.values())
        if (!options.silent) await syncFromStorageAsync()
        const clearVersion = latestClearVersion()
        const sources = data.value.settings.sources
        const ids = [OFFICIAL_ID, ...sources.map((source) => source.id)]
        change({ refreshing: ids, errors: { ...data.value.errors, ...Object.fromEntries(ids.map((id) => [id, ""])) } })
        const official = await fetchSnapshot(OFFICIAL_ID, undefined, false, [])
        const officialEntries = official?.entries ?? data.value.snapshots[OFFICIAL_ID]?.entries ?? []
        const loaded: Record<string, Snapshot> = official ? { [OFFICIAL_ID]: official } : {}
        // Show the first usable index without waiting for slower subscriptions.
        if (official?.entries.length && sources.length && !data.value.entries.length) {
          await updateSnapshots(loaded, options, clearVersion)
          if (!data.value.cacheError) delete loaded[OFFICIAL_ID]
        }
        for (const source of sources) {
          if (!sourceIsActive(loadSettings().sources, source)) continue
          const snapshot = await fetchSnapshot(source.id, source, false, officialEntries)
          if (snapshot) loaded[source.id] = snapshot
        }
        if (Object.keys(loaded).length) await updateSnapshots(loaded, options, clearVersion)
        if (official && !options.silent) void updateDownloads(official, clearVersion)
      })().catch(() => change({ cacheError: t.cacheReadError })).finally(() => {
        batchRefresh = undefined
        change({ refreshing: [] })
      })
      batchRefresh = request
      return request
    }

    function updateLocal(scripts: LocalScript[], savedAt: number, needsReload = data.value.needsReload) {
      const saved = saveLocal({ scripts, savedAt })
      if (saved) lastLocalSave = savedAt
      change({ locals: scripts, needsReload, ...(saved ? {} : { scanError: true }) })
    }

    function scan() {
      if (!data.value.settings.fileAccessEnabled) return Promise.resolve()
      if (scanning) return scanning
      const baseline = loadLocal().savedAt
      change({ scanning: true, scanError: false })
      const request = Promise.all([
        refreshInstalled(), refreshSingleInstalled(currentHubName()).catch(() => null),
      ]).then(([scripts, self]) => {
        if (!loadSettings().fileAccessEnabled) return
        const latest = loadLocal()
        const needsReload = self === null ? data.value.needsReload : needsHubReload(self)
        if (latest.savedAt !== baseline || sameLocals(latest.scripts, scripts)) {
          lastLocalSave = latest.savedAt
          if (!sameLocals(data.value.locals, latest.scripts)) change({ locals: latest.scripts, needsReload })
          else if (needsReload !== data.value.needsReload) change({ needsReload })
        } else {
          const now = Date.now()
          const previous = recentTimestamp(latest.savedAt, now) ?? 0
          updateLocal(scripts, Math.max(now, previous + 1), needsReload)
        }
        if (latest.savedAt === baseline && !data.value.scanError) markScanned()
      }).catch(() => change({ scanError: true })).finally(() => {
        scanning = undefined
        change({ scanning: false })
      })
      scanning = request
      return request
    }

    async function enable(isVisible?: () => boolean) {
      if (asking) return
      asking = true
      try {
        // Home and full screen may have separate JS runtimes. Claim the first
        // request in Storage before yielding, and join a request already in flight.
        while (operating) await operating
        if (isVisible && !isVisible()) return
        const now = Date.now()
        let claimed = false
        let settings = updateSettings((current) => {
          if (current.fileAccessEnabled || (isVisible && current.access !== "off")) return current
          if (current.accessRequestedAt !== undefined &&
              (isVisible || Math.abs(now - current.accessRequestedAt) < ACCESS_WAIT_LIMIT)) return current
          claimed = true
          return { ...current, accessRequestedAt: now }
        })
        if (!settings) return report(t.settingsError)
        if (claimed) {
          let granted = false
          try {
            granted = (await Script.requestAccess(["fileSystem"])).includes("fileSystem")
          } catch {
            // An unavailable or dismissed prompt also consumes the automatic attempt.
          }
          // An import started without access must finish on its original path.
          while (operating) await operating
          const saved = updateSettings((current) => {
            if (current.accessRequestedAt !== now || current.fileAccessEnabled) return current
            const { accessRequestedAt, ...rest } = current
            return {
              ...rest, fileAccessEnabled: granted, access: granted ? "enabled" : "denied",
              // Checking old imports must not create links as a side effect of automatic access.
              pending: granted && isVisible ? current.pending.map((item) => ({ ...item, skipBinding: true })) : current.pending,
            }
          })
          if (!saved) return report(t.settingsError)
        } else {
          while (!settings.fileAccessEnabled && settings.accessRequestedAt !== undefined &&
                 Math.abs(Date.now() - settings.accessRequestedAt) < ACCESS_WAIT_LIMIT) {
            await new Promise<void>((resolve) => setTimeout(resolve, 250))
            if (isVisible && !isVisible()) return
            settings = loadSettings()
          }
          while (operating) await operating
        }
        // Keep the existing cache in place. A refresh will migrate it on its
        // next save. Never write an index captured before the permission sheet.
        syncFromStorage()
        if (!data.value.settings.fileAccessEnabled) return
        if (claimed || !scanIsRecent(Date.now()) || data.value.needsReload) await scan()
        await verify()
      } catch {
        report(t.settingsError)
      } finally {
        asking = false
      }
    }

    function applyAbandonedToHistory(history: InstallRecord[], items: PendingImport[], retainedPending: PendingImport[]) {
      const ids = new Set(items.map((item) => item.recordId).filter(Boolean))
      const legacy = new Set(items.filter((item) => !item.recordId).map((item) => item.canonicalId))
      if (!ids.size && !legacy.size) return history
      const retained = new Set(retainedPending.map((item) => item.recordId))
      return history.map((record) => {
        const matchesLegacy = !retained.has(record.id) && legacy.has(record.canonicalId)
        if (record.status !== "launched" || (!ids.has(record.id) && !matchesLegacy)) return record
        if (matchesLegacy) legacy.delete(record.canonicalId)
        return { ...record, status: "abandoned" as const }
      })
    }

    function markAbandoned(items: PendingImport[]) {
      const ids = new Set(items.map((item) => item.recordId).filter(Boolean))
      const legacy = new Set(items.filter((item) => !item.recordId).map((item) => item.canonicalId))
      if (ids.size || legacy.size) {
        mutateHistory((history) => applyAbandonedToHistory(history, items, data.value.settings.pending))
      }
    }

    function appendRecord(record: Omit<InstallRecord, "id" | "at">) {
      let id = ""
      let evicted: InstallRecord | undefined
      const at = Date.now()
      const history = mutateHistory((latest) => {
        id = `${Math.max(at, (latest[0]?.at ?? 0) + 1)}:${record.canonicalId}`
        while (latest.some((item) => item.id === id)) id += ":"
        evicted = latest[HISTORY_LIMIT - 1]
        return [{ ...record, id, at }, ...latest]
      })
      return { recordId: history ? id : undefined, at, evicted }
    }

    function finishOperation(toastMessage?: string) {
      try { Widget.reloadAll() } catch {}
      try { HapticFeedback.notificationSuccess() } catch {}
      if (toastMessage) notify(toastMessage)
    }

    function persistSettledTransaction(
      nextLocals: LocalScript[],
      savedAt: number,
      needsReload: boolean,
      script: LocalScript,
      canonicalId: string | undefined,
      record: Omit<InstallRecord, "id" | "at">,
      { pendingName = script.name, uninstall = false, clearInstalling = false, bookkeepingFailed = false, bindingGuard }: {
        pendingName?: string
        uninstall?: boolean
        clearInstalling?: boolean
        bookkeepingFailed?: boolean
        bindingGuard?: { initialBinding?: string; startedAt: number }
      },
    ): boolean {
      const localSaved = saveLocal({ scripts: nextLocals, savedAt })
      if (localSaved) lastLocalSave = savedAt

      const name = script.name
      let removed: PendingImport[] = []
      const settings = updateSettings((current) => {
        removed = current.pending.filter((item) => item.localName === name || item.localName === pendingName ||
          (canonicalId && item.canonicalId === canonicalId))
        const bindings = { ...current.bindings }
        const bindingIdentities = { ...current.bindingIdentities }
        if (uninstall) {
          delete bindings[name]
          delete bindingIdentities[name]
        } else if (canonicalId) {
          const existing = Object.hasOwn(current.bindings, name) ? current.bindings[name] : undefined
          const userUnbound = bindingGuard && (
            (explicitUnbinds.get(name) ?? 0) >= bindingGuard.startedAt ||
            (!!bindingGuard.initialBinding && existing === undefined) ||
            (!!existing && existing !== canonicalId && existing !== bindingGuard.initialBinding)
          )
          if (!userUnbound) {
            bindings[name] = canonicalId
            bindingIdentities[name] = localIdentity(script)
          }
        }
        return { ...current, pending: current.pending.filter((item) => !removed.includes(item)), bindings, bindingIdentities }
      })

      const at = Date.now()
      const history = updateHistory((latest) => {
        const updated = settings ? applyAbandonedToHistory(latest, removed, settings.pending) : latest
        let id = `${Math.max(at, (updated[0]?.at ?? 0) + 1)}:${record.canonicalId}`
        while (updated.some((item) => item.id === id)) id += ":"
        return [{ ...record, id, at }, ...updated]
      })

      const patch: Partial<HubData> = {
        locals: nextLocals,
        needsReload,
        ...(localSaved ? {} : { scanError: true }),
        ...(settings ? { settings, verificationError: undefined } : {}),
        ...(history ? { history } : {}),
        ...(clearInstalling ? { installing: undefined } : {}),
      }
      change(patch)
      const errors = [
        (!settings || bookkeepingFailed) && t.settingsError,
        !history && t.historyError,
        !localSaved && t.cacheError,
      ].filter((value): value is string => !!value)
      const uniqueErrors = [...new Set(errors)]
      if (uniqueErrors.length) {
        alert(uniqueErrors.join("\n"))
        return false
      }
      return true
    }

    async function uninstall(local: LocalScript) {
      if (operating) {
        try { HapticFeedback.notificationWarning() } catch {}
        notify(t.busyNotice)
        return
      }
      if (!data.value.settings.fileAccessEnabled) return
      const endOperation = beginOperation()
      const startedAt = Date.now()
      let removingAt = 0
      let cleanupFailed = false
      try {
        setUninstalling({ local, stage: "checking" })
        const latestSettings = loadSettings()
        if (!latestSettings.fileAccessEnabled) return
        const match = data.value.matches.find((item) => item.local.name === local.name)
        const boundId = Object.hasOwn(latestSettings.bindings, local.name) ? latestSettings.bindings[local.name] : undefined
        const entry = match && "entry" in match ? match.entry : boundId ? ch.catalog.value.byId.get(boundId) : undefined
        const dismissHudBeforeModal = async (nextStage: UninstallProgress) => {
          const hudMightShow = removingAt > 0 ? Date.now() - removingAt >= 150 : Date.now() - startedAt >= 200
          setUninstalling(nextStage)
          if (hudMightShow) await new Promise<void>((resolve) => setTimeout(resolve, 50))
        }
        const removed = await uninstallLocal(local, !!entry, {
          onConfirming: () => dismissHudBeforeModal({ local, stage: "confirming" }),
          onRemoving: () => {
            removingAt = Date.now()
            setUninstalling({ local, stage: "removing" })
          },
          onBeforeAlert: () => dismissHudBeforeModal(undefined),
          onCleanupFailed: () => { cleanupFailed = true },
        })
        if (!removed) return
        const latest = loadLocal()
        const nextLocals = latest.scripts.filter((item) => item.name !== local.name)
        const displayName = localized(removed.localizedNames, removed.displayName ?? removed.name)
        const savedAll = persistSettledTransaction(
          nextLocals,
          Math.max(Date.now(), latest.savedAt + 1),
          data.value.needsReload,
          local,
          entry?.canonicalId,
          {
            canonicalId: entry?.canonicalId ?? stableId("local", local.name), sourceId: entry?.sourceId ?? "local",
            name: removed.displayName || removed.name, localizedNames: removed.localizedNames,
            icon: entry?.icon, color: entry?.color, author: removed.author,
            action: "uninstall", fromVersion: removed.version, status: "uninstalled",
          },
          { uninstall: true },
        )
        finishOperation(savedAll && !cleanupFailed ? t.uninstalledToast(displayName) : undefined)
      } finally {
        setUninstalling(undefined)
        endOperation()
      }
    }

    async function install(requested: Entry, match?: Match) {
      if (operating) {
        try { HapticFeedback.notificationWarning() } catch {}
        notify(t.busyNotice)
        return
      }
      const endOperation = beginOperation()
      const startedAt = Date.now()
      const setStage = (id: string, update: boolean, stage: InstallStage) => {
        change({ installing: { id, update, stage } })
      }
      try {
        const hadAccess = data.value.settings.fileAccessEnabled
        const shown = preferredEntry(requested, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
        const initialUpdate = !!match && (match.confidence === "exact" || match.confidence === "strong") && match.status === "updateAvailable"
        const initialLocalName = initialUpdate && match ? match.local.name : shown.name
        const initialBinding = Object.hasOwn(data.value.settings.bindings, initialLocalName)
          ? data.value.settings.bindings[initialLocalName] : undefined
        // Reflect immediately in the tapped button before any disk or network I/O.
        setStage(shown.canonicalId, initialUpdate, "preparing")
        await syncFromStorageAsync()
        const latest = data.value.snapshots[requested.sourceId]?.entries.find((item) => item.canonicalId === requested.canonicalId)
        if (!latest || !sameInstallTarget(latest, requested)) {
          alert(t.localChanged)
          return
        }
        const entry = preferredEntry(latest, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
        if (shown.sourceId !== entry.sourceId || shown.canonicalId !== entry.canonicalId || !sameInstallTarget(shown, entry) ||
            (match && "entry" in match && match.entry.canonicalId !== entry.canonicalId)) {
          alert(t.localChanged)
          return
        }
        const update = !!match && (match.confidence === "exact" || match.confidence === "strong") && match.status === "updateAvailable"
        const localName = update && match ? match.local.name : entry.name
        const hasAccess = hadAccess && data.value.settings.fileAccessEnabled
        const local = hasAccess
          ? await refreshSingleInstalled(localName).catch(() => undefined)
          : undefined
        function record(status: "verified" | "launched") {
          return appendRecord({
            canonicalId: entry.canonicalId, sourceId: entry.sourceId, name: entry.name,
            localizedNames: entry.localizedNames, icon: entry.icon, color: entry.color, author: entry.author,
            action: update ? "update" : "install", fromVersion: local?.version ?? (update ? match?.local.version : undefined),
            targetVersion: entry.version, status,
          })
        }

        const related = (item: PendingImport) => item.localName === localName || item.canonicalId === entry.canonicalId
        // Scripting’s own auto-update may have been faster than the last scan.
        if (update && local) {
          const { comparable, order = 0 } = compareVersions(local.version, entry.version, entry.versionSource)
          if (comparable && order >= 0) {
            rememberLocal(local)
            return
          }
        }
        const current = !update || (match && local && sameLocal(match.local, local, true) &&
          compareVersions(local.version, entry.version, entry.versionSource).order === -1)
        const active = update && match ? matchForEntry(entry, data.value.matches.filter((item) => item.local.name === match.local.name)) : undefined
        if (!current || (update && (!active || !("entry" in active) || active.status !== "updateAvailable" || active.confidence !== match?.confidence))) {
          alert(t.localChanged)
          void scan()
          return
        }
        let importReason: string | undefined
        if (!update && local) {
          rememberLocal(local)
          alert(t.nameConflict)
          return
        }
        if (entry.sourceId === OFFICIAL_ID && hasAccess) {
          let bookkeepingFailed = false
          const result = await installDirect(entry, update ? local : undefined, match?.confidence === "strong", {
            onStage: (stage) => setStage(entry.canonicalId, update, stage),
            onBookkeepingError: () => { bookkeepingFailed = true },
          })
          if (result === "cancelled") return
          if (typeof result !== "string") {
            const refreshed = await refreshSingleInstalled(result.name).catch(() => undefined)
            // Verify the script actually on disk still matches what we just committed before binding or marking verified.
            if (refreshed && !sameLocal(refreshed, result)) {
              rememberLocal(refreshed)
              alert(t.localChanged)
              return
            }
            const settled = refreshed ?? result
            const latestLocals = loadLocal()
            const nextLocals = [...latestLocals.scripts.filter((script) => script.name !== settled.name), settled]
            const nextNeedsReload = settled.name === currentHubName() ? needsHubReload(settled) : data.value.needsReload
            const displayName = localized(entry.localizedNames, entry.name)
            const savedAll = persistSettledTransaction(
              nextLocals,
              Math.max(Date.now(), latestLocals.savedAt + 1),
              nextNeedsReload,
              settled,
              entry.canonicalId,
              {
                canonicalId: entry.canonicalId, sourceId: entry.sourceId, name: entry.name,
                localizedNames: entry.localizedNames, icon: entry.icon, color: entry.color, author: entry.author,
                action: update ? "update" : "install", fromVersion: local?.version ?? (update ? match?.local.version : undefined),
                targetVersion: entry.version, status: "verified",
              },
              {
                pendingName: localName,
                clearInstalling: true,
                bookkeepingFailed,
                bindingGuard: { initialBinding, startedAt },
              },
            )
            finishOperation(savedAll ? (update ? t.updatedToast(displayName) : t.installedToast(displayName)) : undefined)
            return
          }
          if (result !== "fallback") importReason = t[result]
        }
        // Native import only accepts a URL. It cannot select a renamed copy
        // when the original script still exists alongside it.
        if (update && local && local.name.normalize("NFC").toLowerCase() !== entry.name.normalize("NFC").toLowerCase()) {
          const original = await refreshSingleInstalled(entry.name).catch(() => true)
          if (original) {
            alert([importReason, t.ambiguousImport(sanitizeDisplayText(entry.name), sanitizeDisplayText(local.name))].filter(Boolean).join("\n\n"))
            return
          }
        }
        let attempt: { pending: PendingImport; saved: boolean; previous: PendingImport[]; evicted?: InstallRecord } | undefined
        let launched = false
        const needsConfirm = !!(importReason || entry.trust !== "official" || (update && match?.confidence === "strong") || (update && local))
        setStage(entry.canonicalId, update, needsConfirm ? "confirming" : "opening")
        try {
          launched = await importEntry(entry, {
            update, local: update ? local : undefined, strong: update && match?.confidence === "strong", importReason, openTimeout: 5000,
            // The native importer may suspend Script Hub immediately.
            beforeOpen: () => {
              setStage(entry.canonicalId, update, "opening")
              const { recordId, at, evicted } = record("launched")
              const pending: PendingImport = {
                canonicalId: entry.canonicalId, localName, previousVersion: local?.version, existed: !!local,
                sourceId: entry.sourceId, scope: local?.directory ? scriptScope(local.directory) : undefined,
                recordId, at,
              }
              let previous: PendingImport[] = []
              const saved = mutateSettings((current) => {
                previous = current.pending.filter(related)
                return { ...current, pending: [...current.pending.filter((item) => !related(item)), pending] }
              })
              attempt = { pending, saved: !!saved, previous: saved ? previous : [], evicted }
            },
          })
        } finally {
          if (launched) {
            if (attempt) markAbandoned(attempt.previous)
          } else if (attempt) {
            const { pending, saved, previous, evicted } = attempt
            let rolledBack = false
            const restored = mutateSettings((current) => {
              if (!current.pending.some((item) => samePending(item, pending))) return current
              const remaining = current.pending.filter((item) => !samePending(item, pending))
              const history = loadHistory()
              const recoverable = previous.filter((item) =>
                (!item.recordId || history.some((record) => record.id === item.recordId && record.status === "launched")) &&
                !remaining.some((other) => other.localName === item.localName || other.canonicalId === item.canonicalId),
              )
              rolledBack = true
              return { ...current, pending: [...remaining, ...recoverable] }
            })
            if (restored && pending.recordId) {
              mutateHistory((latest) => {
                if (!latest.some((item) => item.id === pending.recordId && item.status === "launched")) return latest
                if (saved && !rolledBack) {
                  return latest.map((item) => item.id === pending.recordId ? { ...item, status: "abandoned" } : item)
                }
                return [...latest.filter((item) => item.id !== pending.recordId), ...(evicted ? [evicted] : [])]
              })
            }
          }
        }
      } finally {
        endOperation()
        if (data.value.installing !== undefined) change({ installing: undefined })
      }
    }

    function rememberLocal(local: LocalScript) {
      if (local.name === currentHubName()) {
        const needsReload = needsHubReload(local)
        if (needsReload !== data.value.needsReload) change({ needsReload })
      }
      if (sameLocal(data.value.locals.find((script) => script.name === local.name), local)) return
      const latest = loadLocal()
      if (sameLocal(latest.scripts.find((script) => script.name === local.name), local)) {
        change({ locals: latest.scripts })
      } else {
        updateLocal([...latest.scripts.filter((script) => script.name !== local.name), local], Math.max(Date.now(), latest.savedAt + 1))
      }
    }

    function verify(): Promise<void> {
      verifying ??= verifyPending().catch(() => report(t.verifyError)).finally(() => { verifying = undefined })
      return verifying
    }

    async function verifyPending() {
      if (scanning) await scanning
      const settings = loadSettings()
      if (!settings.fileAccessEnabled) return
      if (!settings.pending.length) {
        // Another instance may have settled the imports already.
        if (data.value.settings.pending.length) change({ settings })
        return
      }
      const entries = new Map(Object.values(data.value.snapshots).flatMap((source) =>
        source.entries.map((script) => [script.canonicalId, script] as const),
      ))
      let failed = false
      for (const item of settings.pending) {
        const remote = item.sourceId ? data.value.snapshots[item.sourceId]?.entries.find((entry) =>
          entry.canonicalId === item.canonicalId) : entries.get(item.canonicalId)
        let local: LocalScript | undefined
        try {
          if (remote) local = await refreshSingleInstalled(item.localName)
        } catch {
          // The next check reads it again.
          continue
        }
        const current = loadSettings()
        if (!current.fileAccessEnabled || !current.pending.some((record) => samePending(item, record))) continue
        if (local) rememberLocal(local)
        const launched = loadHistory().find((record) => record.status === "launched" &&
          (item.recordId ? record.id === item.recordId : record.canonicalId === item.canonicalId))
        const status = remote && local && importFinished(item, local, remote, launched?.targetVersion) ? "verified"
          : Math.abs(Date.now() - (item.at ?? launched?.at ?? 0)) >= PENDING_LIFETIME ? "abandoned" : undefined
        if (!status) continue
        let removed = false
        const saved = mutateSettings((latest) => {
          if (!latest.fileAccessEnabled || !latest.pending.some((record) => samePending(record, item))) return latest
          removed = true
          const next = { ...latest, pending: latest.pending.filter((record) => !samePending(record, item)) }
          if (item.skipBinding || status !== "verified" || !local || !remote) return next
          // A manual link takes precedence, even if the native importer returned later.
          const name = item.localName
          const bound = Object.hasOwn(latest.bindings, name) ? latest.bindings[name] : undefined
          const previous = bound && entries.get(bound)
          if (bound && bound !== item.canonicalId && !(previous && sameProject(previous, remote))) return next
          return {
            ...next, bindings: { ...latest.bindings, [name]: bound ?? item.canonicalId },
            bindingIdentities: { ...latest.bindingIdentities, [name]: localIdentity(local) },
          }
        }, { silent: true })
        if (!saved) failed = true
        else if (removed && launched && !mutateHistory((history) => history.map((record) =>
          record.id === launched.id && record.status === "launched" ? { ...record, status } : record,
        ), { silent: true })) failed = true
      }
      if (!failed) report(undefined)
    }

    hubRef.current = {
      data: published,
      activity: data,
      uninstalling,
      channels: ch,
      notify,
      finishStarting() {
        if (data.value.starting) change({ starting: false })
      },
      get close() { return closeRef.current },
      syncFromStorage, syncFromStorageAsync, refresh, refreshAll, scan, enable,
      preview: (source) => loadSource(source, data.value.snapshots[OFFICIAL_ID]?.entries ?? []),
      addSource(source, snapshot) {
        let added = false
        const saved = mutateSettings((current) => {
          if (sourceIsActive(current.sources, source)) return current
          added = true
          return { ...current, sources: [...current.sources, source] }
        })
        if (!saved || !added) return false
        void updateSnapshots({ [source.id]: snapshot })
        return true
      },
      removeSource(source) {
        if (!mutateSettings((current) => ({ ...current, sources: current.sources.filter((item) => item.id !== source.id) }))) return
        void updateSnapshots({})
      },
      clear() {
        if (data.value.refreshing.length) return
        const cleared = clearIndex()
        if (cleared) {
          lastIndexClear = cleared.clearedAt ?? 0
          change({ snapshots: {}, errors: {}, cacheError: undefined }, true)
        } else {
          change({ cacheError: t.cacheError })
          alert(t.cacheError)
        }
      },
      clearHistory: () => { mutateHistory(() => []) },
      favorite(entry, favorited) {
        const preferred = preferredEntry(entry, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
        const ids = new Set([entry.canonicalId, preferred.canonicalId])
        mutateSettings((current) => {
          const favorites = current.favorites.filter((id) => !ids.has(id))
          return { ...current, favorites: favorited ? [...favorites, preferred.canonicalId] : favorites }
        })
      },
      install, uninstall, verify,
      async bind(entry, local) {
        const confirmed = await Dialog.confirm({
          title: t.link,
          message: [
            sanitizeDisplayText(local.name),
            [entry.name, entry.author.name ?? entry.author.github ?? t.unknownAuthor, entry.repo].filter(Boolean).map((value) => sanitizeDisplayText(value)).join(" · "),
            t.confirmLink,
          ].join("\n\n"),
          cancelLabel: t.cancel, confirmLabel: t.link,
        })
        if (!confirmed) return
        let removed: PendingImport[] = []
        const saved = mutateSettings((current) => {
          removed = current.pending.filter((item) => item.localName === local.name)
          return {
            ...current, bindings: { ...current.bindings, [local.name]: entry.canonicalId },
            bindingIdentities: { ...current.bindingIdentities, [local.name]: localIdentity(local) },
            pending: current.pending.filter((item) => item.localName !== local.name),
          }
        })
        if (saved) {
          explicitUnbinds.delete(local.name)
          report(undefined)
          markAbandoned(removed)
        }
      },
      unbind(local) {
        let removed: PendingImport[] = []
        const saved = mutateSettings((current) => {
          removed = current.pending.filter((item) => item.localName === local.name)
          const bindings = { ...current.bindings }
          const bindingIdentities = { ...current.bindingIdentities }
          delete bindings[local.name]
          delete bindingIdentities[local.name]
          return {
            ...current, bindings, bindingIdentities,
            pending: current.pending.filter((item) => item.localName !== local.name),
          }
        })
        if (saved) {
          explicitUnbinds.set(local.name, Date.now())
          report(undefined)
          markAbandoned(removed)
        }
      },
    }
    hideFromPropTraversal(hubRef.current)
  }

  const hub = hubRef.current
  useEffect(() => {
    if (!hub.activity.value.settings.fileAccessEnabled) return
    const message = unfinishedNotices(true).map((notice) => notice.message).join("\n\n")
    if (message) alert(message)
  }, [hub])

  return hub
}
