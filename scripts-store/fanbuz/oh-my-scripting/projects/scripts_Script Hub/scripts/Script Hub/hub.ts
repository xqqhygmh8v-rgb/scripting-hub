import { Script, useObservable, useRef } from "scripting"
import { importEntry } from "./actions"
import { t } from "./i18n"
import { compareVersions, currentHubName, hasExactOrigin, matchInstalled, refreshInstalled, refreshSingleInstalled, sameAuthor } from "./installed"
import { loadOfficial, loadSource, mergeEntries, OFFICIAL_ID, preferredEntry, withReleasePeaks } from "./registry"
import { HttpError, sanitizeDisplayText } from "./safe"
import { clearIndex, HISTORY_LIMIT, loadHistory, loadLocal, loadSettings, mergeIndex, readIndex, recentTimestamp, saveIndexMerged, saveLocal, updateHistory, updateSettings } from "./store"
import type { Entry, InstallRecord, LocalScript, Match, PendingImport, Settings, Snapshot, Source } from "./types"

type TaskOptions = { silent?: boolean }
type HubOptions = { close?: () => void; onImportStarted?: () => () => void }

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
}

export type Hub = {
  data: ReturnType<typeof useObservable<HubData>>
  close?: () => void
  syncFromStorage: () => { officialRefreshedAt?: number } | undefined
  refresh: (id: string, force?: boolean) => Promise<void>
  refreshAll: (options?: TaskOptions) => Promise<void>
  refreshDownloads: () => Promise<void>
  scan: () => Promise<void>
  enable: () => Promise<void>
  preview: (source: Source) => Promise<Snapshot>
  addSource: (source: Source, snapshot: Snapshot) => boolean
  removeSource: (source: Source) => void
  clear: () => void
  clearHistory: () => void
  favorite: (entry: Entry, favorited: boolean) => void
  install: (entry: Entry, match?: Match) => Promise<void>
  verify: (entry?: Entry, options?: TaskOptions) => Promise<void>
  abandonPending: (target?: Entry | PendingImport, expected?: readonly PendingImport[]) => void
  bind: (entry: Entry, local: LocalScript) => Promise<void>
  unbind: (local: LocalScript) => void
}

const LOADED_VERSION = Script.metadata?.version

export function needsHubReload(local?: LocalScript, loaded = LOADED_VERSION) {
  return !!(loaded && local?.versionStatus === "available" && local.version && local.version !== loaded)
}

export const samePending = (a: PendingImport, b: PendingImport) =>
  a.recordId === b.recordId && a.localName === b.localName && a.canonicalId === b.canonicalId

export const sourceIsActive = (sources: Source[], source?: Source) =>
  !source || sources.some(({ id }) => id === source.id)

function sameLocal(a: LocalScript | undefined, b: LocalScript) {
  return !!a && a.name === b.name && a.displayName === b.displayName &&
    a.version === b.version && a.versionStatus === b.versionStatus && a.remoteUrl === b.remoteUrl &&
    a.localizedNames.en === b.localizedNames.en && a.localizedNames.zh === b.localizedNames.zh &&
    a.author.name === b.author.name && a.author.github === b.author.github && a.author.url === b.author.url
}

function sameLocals(a: LocalScript[], b: LocalScript[]) {
  if (a.length !== b.length) return false
  const byName = new Map(a.map((script) => [script.name, script]))
  return b.every((script) => sameLocal(byName.get(script.name), script))
}

function withMatches(next: HubData): HubData {
  const entries = mergeEntries(next.snapshots, next.settings.sources)
  const visible = new Set(entries.map((entry) => entry.canonicalId))
  const linked = new Set(Object.values(next.settings.bindings))
  const official = next.snapshots[OFFICIAL_ID]?.entries ?? []
  const extra = Object.values(next.snapshots).flatMap((source) => source.entries.filter((entry) =>
    !visible.has(entry.canonicalId) && linked.has(entry.canonicalId),
  ))
  const aliases = new Map(extra.map((entry) => [entry.canonicalId, preferredEntry(entry, official)]))
  const bindings = Object.fromEntries(Object.entries(next.settings.bindings).map(([name, id]) => [name, aliases.get(id)?.canonicalId ?? id]))
  const alternatives = extra.filter((entry) => aliases.get(entry.canonicalId)?.canonicalId === entry.canonicalId)
  const matches = next.settings.fileAccessEnabled ? next.locals.map((local) => {
    const explicit = alternatives.find((entry) => entry.canonicalId === bindings[local.name])
    return matchInstalled(local, explicit ? [...entries, explicit] : entries, bindings)
  }) : []
  return { ...next, entries, matches }
}

function initialData(lastIndexClear: { current: number }): HubData {
  const settings = loadSettings()
  const cache = readIndex(settings.fileAccessEnabled, { allowFallback: true })
  lastIndexClear.current = cache?.clearedAt ?? 0
  return withMatches({
    settings, snapshots: mergeIndex({}, cache?.snapshots ?? {}, settings.sources), entries: [],
    locals: settings.fileAccessEnabled ? loadLocal().scripts : [], matches: [], history: loadHistory(),
    refreshing: [], errors: {}, scanning: false, scanError: false, needsReload: false,
    cacheError: cache ? undefined : t.cacheReadError,
  })
}

export function sourceError(error: unknown, label = t.loadFailed) {
  return error instanceof HttpError ? `${label} · ${error.message}` : label
}

function alert(message: string) {
  void Dialog.alert({ message, buttonLabel: t.ok })
}

export function useHub({ close, onImportStarted }: HubOptions = {}): Hub {
  const lastIndexClear = useRef(0)
  const data = useObservable(() => initialData(lastIndexClear))
  const refreshes = useRef(new Map<string, Promise<void>>())
  const batchRefresh = useRef<Promise<void> | undefined>(undefined)
  const scanning = useRef<Promise<void> | undefined>(undefined)
  const verifying = useRef<Promise<void | false> | undefined>(undefined)
  const asking = useRef(false)
  const importing = useRef(false)
  const lastLocalSave = useRef(-1)

  function change(patch: Partial<HubData>, rematch = false) {
    const next = { ...data.value, ...patch }
    data.setValue(rematch ? withMatches(next) : next)
  }

  function syncFromStorage() {
    try {
      const current = data.value
      const settings = loadSettings()
      const history = loadHistory()
      const locals = settings.fileAccessEnabled ? loadLocal() : undefined
      const index = readIndex(settings.fileAccessEnabled)
      const clearedAt = index?.clearedAt ?? 0
      const indexCleared = clearedAt > lastIndexClear.current
      const snapshots = mergeIndex(indexCleared ? {} : current.snapshots, index?.snapshots ?? {}, settings.sources)
      lastIndexClear.current = Math.max(lastIndexClear.current, clearedAt)
      const patch: Partial<HubData> = {}
      if (JSON.stringify(settings) !== JSON.stringify(current.settings)) patch.settings = settings
      if (JSON.stringify(history) !== JSON.stringify(current.history)) patch.history = history
      if (indexCleared || Object.keys(snapshots).length !== Object.keys(current.snapshots).length ||
          Object.entries(snapshots).some(([id, snapshot]) => snapshot.refreshedAt !== current.snapshots[id]?.refreshedAt)) patch.snapshots = snapshots
      if (locals && (locals.savedAt !== lastLocalSave.current || !current.settings.fileAccessEnabled)) {
        lastLocalSave.current = locals.savedAt
        if (!sameLocals(current.locals, locals.scripts)) patch.locals = locals.scripts
      } else if (!locals && current.locals.length) {
        patch.locals = []
      }
      const cacheError = !index ? t.cacheReadError : current.cacheError === t.cacheReadError ? undefined : current.cacheError
      if (cacheError !== current.cacheError) patch.cacheError = cacheError
      if (!settings.pending.length && current.verificationError) patch.verificationError = undefined
      if (Object.keys(patch).length) change(patch, !!(patch.snapshots || patch.settings || patch.locals))
      return index && { officialRefreshedAt: index.snapshots[OFFICIAL_ID]?.refreshedAt }
    } catch {
      change({ cacheError: t.cacheReadError })
    }
  }

  function mutateSettings(updater: (latest: Settings) => Settings, { silent = false }: TaskOptions = {}) {
    const settings = updateSettings(updater)
    if (settings) change({ settings }, true)
    else if (silent) change({ verificationError: t.settingsError })
    else alert(t.settingsError)
    return settings
  }

  function mutateHistory(updater: (latest: InstallRecord[]) => InstallRecord[], { silent = false }: TaskOptions = {}) {
    const history = updateHistory(updater)
    if (history) change({ history })
    else if (silent) change({ verificationError: t.historyError })
    else alert(t.historyError)
    return history
  }

  function updateSnapshots(snapshots: HubData["snapshots"], { silent = false }: TaskOptions = {}, clearVersion?: number) {
    const saved = saveIndexMerged(snapshots, clearVersion)
    if (saved) {
      lastIndexClear.current = saved.clearedAt ?? 0
      change({ snapshots: saved.snapshots, cacheError: undefined }, true)
    } else {
      // Keep fetched results usable if the cache is unavailable or oversized.
      change({
        snapshots: mergeIndex(data.value.snapshots, snapshots, data.value.settings.sources), cacheError: t.cacheError,
      }, true)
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
      const updated = await withReleasePeaks(official)
      if (updated !== official) updateSnapshots({ [OFFICIAL_ID]: updated }, { silent: true }, clearVersion)
    } catch {
      // Keep the registry’s own counts.
    }
  }

  // Updates the counts of an index that is recent enough not to be fetched again.
  async function refreshDownloads() {
    const official = data.value.snapshots[OFFICIAL_ID]
    if (official) await updateDownloads(official, lastIndexClear.current)
  }

  function refresh(id: string, force = false): Promise<void> {
    const active = refreshes.current.get(id)
    if (active) return active
    if (batchRefresh.current) return force ? batchRefresh.current.then(() => refresh(id, true)) : batchRefresh.current
    syncFromStorage()
    const source = data.value.settings.sources.find((item) => item.id === id)
    if (id !== OFFICIAL_ID && !source) return Promise.resolve()
    const clearVersion = lastIndexClear.current
    change({ refreshing: [...data.value.refreshing, id], errors: { ...data.value.errors, [id]: "" } })
    const request = (async () => {
      try {
        const next = await fetchSnapshot(id, source, force, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
        if (next) updateSnapshots({ [id]: next }, {}, clearVersion)
        if (next && id === OFFICIAL_ID) void updateDownloads(next, clearVersion)
      } finally {
        refreshes.current.delete(id)
        change({ refreshing: data.value.refreshing.filter((item) => item !== id) })
      }
    })()
    refreshes.current.set(id, request)
    return request
  }

  function refreshAll(options: TaskOptions = {}) {
    if (batchRefresh.current) return batchRefresh.current
    const request = (async () => {
      if (refreshes.current.size) await Promise.all(refreshes.current.values())
      syncFromStorage()
      const clearVersion = lastIndexClear.current
      const sources = data.value.settings.sources
      const ids = [OFFICIAL_ID, ...sources.map((source) => source.id)]
      change({ refreshing: ids, errors: { ...data.value.errors, ...Object.fromEntries(ids.map((id) => [id, ""])) } })
      const official = await fetchSnapshot(OFFICIAL_ID, undefined, false, [])
      const officialEntries = official?.entries ?? data.value.snapshots[OFFICIAL_ID]?.entries ?? []
      const loaded: Record<string, Snapshot> = official ? { [OFFICIAL_ID]: official } : {}
      for (const source of sources) {
        if (!sourceIsActive(loadSettings().sources, source)) continue
        const snapshot = await fetchSnapshot(source.id, source, false, officialEntries)
        if (snapshot) loaded[source.id] = snapshot
      }
      if (Object.keys(loaded).length) updateSnapshots(loaded, options, clearVersion)
      if (official) void updateDownloads(official, clearVersion)
    })().catch(() => change({ cacheError: t.cacheReadError })).finally(() => {
      batchRefresh.current = undefined
      change({ refreshing: [] })
    })
    batchRefresh.current = request
    return request
  }

  function updateLocal(scripts: LocalScript[], savedAt: number) {
    const saved = saveLocal({ scripts, savedAt })
    if (saved) lastLocalSave.current = savedAt
    change({ locals: scripts, ...(saved ? {} : { scanError: true }) }, true)
  }

  function scan() {
    if (!data.value.settings.fileAccessEnabled) return Promise.resolve()
    if (scanning.current) return scanning.current
    const baseline = loadLocal().savedAt
    change({ scanning: true, scanError: false })
    const request = Promise.all([
      refreshInstalled(), refreshSingleInstalled(currentHubName()).catch(() => null),
    ]).then(([scripts, self]) => {
      if (!loadSettings().fileAccessEnabled) return
      const latest = loadLocal()
      if (latest.savedAt !== baseline || sameLocals(latest.scripts, scripts)) {
        lastLocalSave.current = latest.savedAt
        if (!sameLocals(data.value.locals, latest.scripts)) change({ locals: latest.scripts }, true)
      } else {
        const now = Date.now()
        const previous = recentTimestamp(latest.savedAt, now) ?? 0
        updateLocal(scripts, Math.max(now, previous + 1))
      }
      if (self !== null) {
        const needsReload = needsHubReload(self)
        if (needsReload !== data.value.needsReload) change({ needsReload })
      }
    }).catch(() => change({ scanError: true })).finally(() => {
      scanning.current = undefined
      change({ scanning: false })
    })
    scanning.current = request
    return request
  }

  async function enable() {
    if (asking.current) return
    asking.current = true
    try {
      const granted = (await Script.requestAccess(["fileSystem"])).includes("fileSystem")
      if (!mutateSettings((current) => ({ ...current, fileAccessEnabled: granted, access: granted ? "enabled" : "denied" }))) return
      if (granted) {
        updateSnapshots({})
        await scan()
        await verify(undefined, { silent: true })
      }
    } catch {
      mutateSettings((current) => ({ ...current, fileAccessEnabled: false, access: "denied" }))
    } finally {
      asking.current = false
    }
  }

  function markAbandoned(items: PendingImport[]) {
    const ids = new Set(items.map((item) => item.recordId).filter(Boolean))
    const legacy = new Set(items.filter((item) => !item.recordId).map((item) => item.canonicalId))
    if (ids.size || legacy.size) {
      const retained = new Set(data.value.settings.pending.map((item) => item.recordId))
      mutateHistory((history) => history.map((record) => {
        const matchesLegacy = !retained.has(record.id) && legacy.has(record.canonicalId)
        if (record.status !== "launched" || (!ids.has(record.id) && !matchesLegacy)) return record
        if (matchesLegacy) legacy.delete(record.canonicalId)
        return { ...record, status: "abandoned" }
      }))
    }
  }

  function abandonPending(target?: Entry | PendingImport, expected?: readonly PendingImport[]) {
    const removed: PendingImport[] = []
    const saved = mutateSettings((current) => {
      const pending = current.pending.filter((item) => {
        const matchesTarget = !target || ("localName" in target ? samePending(item, target) : item.canonicalId === target.canonicalId)
        const remove = matchesTarget &&
          (!expected || expected.some((target) => samePending(item, target)))
        if (remove) removed.push(item)
        return !remove
      })
      return removed.length ? { ...current, pending } : current
    })
    if (saved) {
      change({ verificationError: undefined })
      markAbandoned(removed)
    }
  }

  async function install(requested: Entry, match?: Match) {
    if (importing.current) return
    importing.current = true
    try {
      syncFromStorage()
      const entry = preferredEntry(requested, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
      if (match && "entry" in match && match.entry.canonicalId !== entry.canonicalId) match = undefined
      const update = !!match && (match.confidence === "exact" || match.confidence === "strong") && match.status === "updateAvailable"
      const localName = update && match ? match.local.name : entry.name
      const local = data.value.settings.fileAccessEnabled
        ? await refreshSingleInstalled(localName).catch(() => data.value.locals.find((item) => item.name === localName))
        : undefined
      const related = (item: PendingImport) => item.localName === localName || item.canonicalId === entry.canonicalId
      let attempt: { pending: PendingImport; saved: boolean; previous: PendingImport[]; evicted?: InstallRecord } | undefined
      let cancelChecks: (() => void) | undefined
      let launched = false
      try {
        launched = await importEntry(entry, {
          update, strong: update && match?.confidence === "strong", fromCustomSource: requested.sourceId !== OFFICIAL_ID,
          openTimeout: 5000,
          // The native importer may suspend Script Hub immediately.
          beforeOpen: () => {
            let id = ""
            let evicted: InstallRecord | undefined
            const at = Date.now()
            const history = mutateHistory((latest) => {
              id = `${Math.max(at, (latest[0]?.at ?? 0) + 1)}:${entry.canonicalId}`
              while (latest.some((item) => item.id === id)) id += ":"
              evicted = latest[HISTORY_LIMIT - 1]
              const item: InstallRecord = {
                id, canonicalId: entry.canonicalId, sourceId: requested.sourceId, name: entry.name,
                localizedNames: entry.localizedNames, icon: entry.icon, color: entry.color, author: entry.author,
                action: update ? "update" : "install", fromVersion: local?.version ?? (update ? match?.local.version : undefined),
                targetVersion: entry.version, at, status: "launched",
              }
              return [item, ...latest]
            })
            const pending: PendingImport = {
              canonicalId: entry.canonicalId, localName, previousVersion: local?.version, existed: !!local,
              recordId: history ? id : undefined,
            }
            let previous: PendingImport[] = []
            const saved = mutateSettings((current) => {
              previous = current.pending.filter(related)
              return { ...current, pending: [...current.pending.filter((item) => !related(item)), pending] }
            })
            attempt = { pending, saved: !!saved, previous: saved ? previous : [], evicted }
            if (saved) cancelChecks = onImportStarted?.()
          },
        })
      } finally {
        if (launched) {
          if (attempt) markAbandoned(attempt.previous)
        } else if (attempt) {
          cancelChecks?.()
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
      importing.current = false
    }
  }

  async function verify(entry?: Entry, options: TaskOptions = {}) {
    try {
      await verifyPending(entry, options)
    } catch {
      change({ verificationError: t.verifyError })
      if (!options.silent) alert(t.verifyError)
    }
  }

  async function verifyPending(entry: Entry | undefined, options: TaskOptions) {
    const { silent = false } = options
    if (scanning.current) await scanning.current
    while (verifying.current) await verifying.current
    const settings = loadSettings()
    if (!settings.fileAccessEnabled) {
      if (entry && !silent) alert(t.pendingPermission)
      return
    }
    const pending = settings.pending.filter((item) => !entry || item.canonicalId === entry.canonicalId)
    if (!pending.length) return
    let conflict = false
    let readFailed = false

    async function check() {
      change({ verificationError: undefined })
      const entries = new Map(Object.values(data.value.snapshots).flatMap((source) =>
        source.entries.map((script) => [script.canonicalId, script] as const),
      ))
      for (const item of pending) {
        const remote = entry ?? entries.get(item.canonicalId)
        if (!remote) continue
        const local = await refreshSingleInstalled(item.localName).catch(() => {
          readFailed = true
          return undefined
        })
        if (!local) continue
        const current = loadSettings()
        if (!current.fileAccessEnabled || !current.pending.some((record) => samePending(item, record))) continue
        if (local.name === currentHubName()) {
          const needsReload = needsHubReload(local)
          if (needsReload !== data.value.needsReload) change({ needsReload })
        }
        if (!sameLocal(data.value.locals.find((script) => script.name === local.name), local)) {
          const latest = loadLocal()
          const scripts = [...latest.scripts.filter((script) => script.name !== local.name), local]
          if (sameLocal(latest.scripts.find((script) => script.name === local.name), local)) {
            change({ locals: latest.scripts }, true)
          } else {
            updateLocal(scripts, Math.max(Date.now(), latest.savedAt + 1))
          }
        }
        const observed = !item.existed || local.version !== item.previousVersion
        const launched = loadHistory().find((record) => record.status === "launched" &&
          (item.recordId ? record.id === item.recordId : record.canonicalId === item.canonicalId))
        const target = launched?.targetVersion ?? remote.version
        const comparison = compareVersions(local.version, target, target === remote.version ? remote.versionSource : undefined)
        const verified = local.versionStatus === "available" && comparison.comparable && comparison.order === 0 &&
          (hasExactOrigin(local, remote) || (observed && sameAuthor(local.author, remote.author)))
        if (!verified) continue
        let removed = false
        const saved = mutateSettings((latest) => {
          if (!latest.fileAccessEnabled || !latest.pending.some((record) => samePending(record, item))) return latest
          const bound = Object.hasOwn(latest.bindings, local.name) ? latest.bindings[local.name] : undefined
          if (bound && bound !== remote.canonicalId) {
            conflict = true
            return latest
          }
          removed = true
          return {
            ...latest, pending: latest.pending.filter((record) => !samePending(record, item)),
            bindings: { ...latest.bindings, [local.name]: remote.canonicalId },
          }
        }, options)
        if (saved && removed && launched) {
          mutateHistory((history) => history.map((record) =>
            record.id === launched.id && record.status === "launched" ? { ...record, status: "verified" } : record,
          ), options)
        }
      }
      if (conflict) change({ verificationError: t.choseDifferentSource })
      else if (readFailed && !data.value.verificationError) change({ verificationError: t.verifyError })
    }

    const request = check().catch(() => {
      change({ verificationError: t.verifyError })
      if (!silent) alert(t.verifyError)
      return false as const
    }).finally(() => { verifying.current = undefined })
    verifying.current = request
    if (await request === false) return
    if (silent || !loadSettings().pending.some((item) => pending.some((target) => samePending(item, target)))) return

    const message = conflict ? t.choseDifferentSource : t.importUnconfirmed
    if (!entry) {
      alert(message)
      return
    }
    if (readFailed) {
      alert(t.verifyError)
      return
    }

    const action = await Dialog.actionSheet({
      title: t.verify,
      message,
      actions: [{ label: t.importAgain }, { label: t.abandonPending, destructive: true }],
    })
    if (action === 0) {
      syncFromStorage()
      if (!data.value.settings.pending.some((item) => pending.some((target) => samePending(item, target)))) return
      const match = data.value.matches.find((item) => "entry" in item && item.entry.canonicalId === entry.canonicalId)
      await install(entry, match)
    } else if (action === 1) {
      abandonPending(entry, pending)
    }
  }

  return {
    data, close, syncFromStorage, refresh, refreshAll, refreshDownloads, scan, enable,
    preview: (source) => loadSource(source, data.value.snapshots[OFFICIAL_ID]?.entries ?? []),
    addSource(source, snapshot) {
      let added = false
      const saved = mutateSettings((current) => {
        if (sourceIsActive(current.sources, source)) return current
        added = true
        return { ...current, sources: [...current.sources, source] }
      })
      if (!saved || !added) return false
      updateSnapshots({ [source.id]: snapshot })
      return true
    },
    removeSource(source) {
      if (!mutateSettings((current) => ({ ...current, sources: current.sources.filter((item) => item.id !== source.id) }))) return
      updateSnapshots({})
    },
    clear() {
      if (data.value.refreshing.length) return
      const cleared = clearIndex()
      if (cleared) {
        lastIndexClear.current = cleared.clearedAt ?? 0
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
    install, verify, abandonPending,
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
          pending: current.pending.filter((item) => item.localName !== local.name),
        }
      })
      if (saved) {
        change({ verificationError: undefined })
        markAbandoned(removed)
      }
    },
    unbind(local) {
      mutateSettings((current) => {
        const bindings = { ...current.bindings }
        delete bindings[local.name]
        return { ...current, bindings }
      })
    },
  }
}
