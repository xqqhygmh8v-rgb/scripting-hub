import { Navigation, NavigationStack, Script, Tab, TabView, useEffect, useObservable, useRef } from "scripting"
import type { Observable } from "scripting"
import { importEntry } from "./actions"
import { t } from "./i18n"
import { compareVersions, hasExactOrigin, matchInstalled, refreshInstalled, refreshSingleInstalled, sameAuthor } from "./installed"
import { loadOfficial, loadSource, mergeEntries, OFFICIAL_ID, preferredEntry } from "./registry"
import { HttpError, sanitizeDisplayText } from "./safe"
import { clearIndex, loadIndex, loadLocal, loadSettings, saveIndex, saveLocal, saveSettings } from "./store"
import { DiscoverPage } from "./pages/discover"
import { InstalledPage } from "./pages/installed"
import { SourcesPage } from "./pages/sources"
import type { Entry, LocalScript, Match, PendingImport, Settings, Snapshot, Source } from "./types"

type HubData = {
  settings: Settings
  snapshots: Record<string, Snapshot>
  entries: Entry[]
  locals: LocalScript[]
  matches: Match[]
  refreshing: string[]
  errors: Record<string, string>
  scanning: boolean
  scanError: boolean
}

export type Hub = {
  data: Observable<HubData>
  close: () => void
  refresh: (id: string, force?: boolean) => Promise<void>
  refreshAll: () => Promise<void>
  scan: () => Promise<void>
  enable: () => Promise<void>
  preview: (source: Source) => Promise<Snapshot>
  addSource: (source: Source, snapshot: Snapshot) => boolean
  removeSource: (source: Source) => void
  clear: () => void
  settings: (value: Partial<Settings>) => boolean
  favorite: (entry: Entry) => void
  install: (entry: Entry, match?: Match) => Promise<void>
  verify: (entry?: Entry) => Promise<void>
  bind: (entry: Entry, local: LocalScript) => Promise<void>
  unbind: (local: LocalScript) => void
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
  const alternatives = extra.filter((entry) => aliases.get(entry.canonicalId) === entry)
  const matches = next.settings.fileAccessEnabled ? next.locals.map((local) => {
    const explicit = alternatives.find((entry) => entry.canonicalId === bindings[local.name])
    return matchInstalled(local, explicit ? [...entries, explicit] : entries, bindings)
  }) : []
  return { ...next, entries, matches }
}

function initialData(): HubData {
  const settings = loadSettings()
  return withMatches({
    settings, snapshots: loadIndex(settings.fileAccessEnabled), entries: [],
    locals: settings.fileAccessEnabled ? loadLocal() : [], matches: [],
    refreshing: [], errors: {}, scanning: false, scanError: false,
  })
}

export function sourceError(error: unknown, label = t.loadFailed) {
  return error instanceof HttpError ? `${label} · ${error.message}` : label
}

function alert(message: string) {
  void Dialog.alert({ message, buttonLabel: t.ok })
}

function App() {
  const dismiss = Navigation.useDismiss()
  const tab = useObservable("discover")
  const data = useObservable(initialData)
  const refreshes = useRef(new Map<string, Promise<void>>())
  const scanning = useRef<Promise<void> | undefined>(undefined)
  const verifying = useRef<Promise<void> | undefined>(undefined)
  const asking = useRef(false)
  const importing = useRef(false)

  function change(patch: Partial<HubData>, rematch = false) {
    const next = { ...data.value, ...patch }
    data.setValue(rematch ? withMatches(next) : next)
  }

  function settings(value: Partial<Settings>) {
    const next = { ...data.value.settings, ...value }
    if (!saveSettings(next)) {
      alert(t.settingsError)
      return false
    }
    change({ settings: next }, !!(value.sources || value.bindings || value.fileAccessEnabled !== undefined))
    return true
  }

  function updateSnapshots(snapshots: HubData["snapshots"]) {
    const saved = saveIndex(snapshots, data.value.settings.fileAccessEnabled)
    change({ snapshots }, true)
    if (!saved) alert(t.cacheError)
  }

  function refresh(id: string, force = false): Promise<void> {
    const active = refreshes.current.get(id)
    if (active) return active
    const source = data.value.settings.sources.find((item) => item.id === id)
    if (id !== OFFICIAL_ID && !source) return Promise.resolve()
    change({ refreshing: [...data.value.refreshing, id], errors: { ...data.value.errors, [id]: "" } })
    const request = (async () => {
      try {
        const previous = data.value.snapshots[id]
        const next = source
          ? await loadSource(source, data.value.snapshots[OFFICIAL_ID]?.entries ?? [], force, previous)
          : await loadOfficial()
        if (source && !data.value.settings.sources.includes(source)) return
        updateSnapshots({ ...data.value.snapshots, [id]: next })
      } catch (error) {
        if (!source || data.value.settings.sources.includes(source)) {
          change({ errors: { ...data.value.errors, [id]: sourceError(error) } })
        }
      } finally {
        refreshes.current.delete(id)
        change({ refreshing: data.value.refreshing.filter((item) => item !== id) })
      }
    })()
    refreshes.current.set(id, request)
    return request
  }

  async function refreshAll() {
    await refresh(OFFICIAL_ID)
    for (const source of data.value.settings.sources) await refresh(source.id)
  }

  function updateLocal(locals: LocalScript[]) {
    if (!saveLocal(locals)) change({ scanError: true })
    change({ locals }, true)
  }

  function scan() {
    if (!data.value.settings.fileAccessEnabled) return Promise.resolve()
    if (scanning.current) return scanning.current
    change({ scanning: true, scanError: false })
    const request = refreshInstalled().then(updateLocal).catch(() => change({ scanError: true })).finally(() => {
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
      if (!settings({ fileAccessEnabled: granted, access: granted ? "enabled" : "denied" })) return
      if (granted) {
        if (!saveIndex(data.value.snapshots, true)) alert(t.cacheError)
        await scan()
        await verify()
      }
    } catch {
      settings({ fileAccessEnabled: false, access: "denied" })
    } finally {
      asking.current = false
    }
  }

  async function install(requested: Entry, match?: Match) {
    if (importing.current) return
    importing.current = true
    try {
      const entry = preferredEntry(requested, data.value.snapshots[OFFICIAL_ID]?.entries ?? [])
      if (match && "entry" in match && match.entry.canonicalId !== entry.canonicalId) match = undefined
      const update = !!match && (match.confidence === "exact" || match.confidence === "strong") && match.status === "updateAvailable"
      const localName = update && match ? match.local.name : entry.name
      const local = data.value.settings.fileAccessEnabled
        ? await refreshSingleInstalled(localName).catch(() => data.value.locals.find((item) => item.name === localName))
        : undefined
      const record: PendingImport = {
        canonicalId: entry.canonicalId, localName, previousVersion: local?.version, existed: !!local,
      }
      const launched = await importEntry(entry, {
        update, strong: update && match?.confidence === "strong", fromCustomSource: requested.sourceId !== OFFICIAL_ID,
        // Opening the native importer may suspend Script Hub immediately.
        beforeOpen: () => {
          settings({ pending: [
            ...data.value.settings.pending.filter((item) => item.localName !== localName && item.canonicalId !== entry.canonicalId),
            record,
          ] })
        },
      })
      if (!launched && data.value.settings.pending.includes(record)) {
        settings({ pending: data.value.settings.pending.filter((item) => item !== record) })
      }
    } finally {
      importing.current = false
    }
  }

  async function verify(entry?: Entry) {
    if (!data.value.settings.fileAccessEnabled) {
      if (entry) alert(t.pendingPermission)
      return
    }
    if (verifying.current) await verifying.current
    if (scanning.current) await scanning.current
    async function check() {
      const pending = data.value.settings.pending.filter((item) => !entry || item.canonicalId === entry.canonicalId)
      for (const item of pending) {
        const remote = entry ?? Object.values(data.value.snapshots).flatMap((source) => source.entries).find((script) => script.canonicalId === item.canonicalId)
        if (!remote) continue
        const local = await refreshSingleInstalled(item.localName).catch(() => undefined)
        if (!local) continue
        updateLocal([...data.value.locals.filter((script) => script.name !== local.name), local])
        const observed = !item.existed || local.version !== item.previousVersion
        const comparison = compareVersions(local.version, remote.version, remote.versionSource)
        const verified = local.versionStatus === "available" && comparison.comparable && comparison.order === 0 &&
          (hasExactOrigin(local, remote) || (observed && sameAuthor(local.author, remote.author)))
        const current = data.value.settings
        if (!verified || !current.pending.includes(item)) continue
        const bound = Object.hasOwn(current.bindings, local.name) ? current.bindings[local.name] : undefined
        if (bound && bound !== remote.canonicalId) {
          if (entry) alert(t.choseDifferentSource)
          continue
        }
        settings({
          pending: current.pending.filter((record) => record !== item),
          bindings: { ...current.bindings, [local.name]: remote.canonicalId },
        })
      }
    }
    const request = check().finally(() => { verifying.current = undefined })
    verifying.current = request
    await request
    if (entry && data.value.settings.pending.some((item) => item.canonicalId === entry.canonicalId)) alert(t.importUnconfirmed)
  }

  const app: Hub = {
    data, close: () => dismiss(), refresh, refreshAll, scan, enable,
    preview: (source) => loadSource(source, data.value.snapshots[OFFICIAL_ID]?.entries ?? []),
    addSource(source, snapshot) {
      if (data.value.settings.sources.some((item) => item.id === source.id)) return false
      if (!settings({ sources: [...data.value.settings.sources, source] })) return false
      updateSnapshots({ ...data.value.snapshots, [source.id]: snapshot })
      return true
    },
    removeSource(source) {
      if (!settings({ sources: data.value.settings.sources.filter((item) => item.id !== source.id) })) return
      const snapshots = { ...data.value.snapshots }
      delete snapshots[source.id]
      updateSnapshots(snapshots)
    },
    clear() {
      if (data.value.refreshing.length) return
      if (clearIndex(data.value.settings.fileAccessEnabled)) change({ snapshots: {}, errors: {} }, true)
      else alert(t.cacheError)
    },
    settings,
    favorite(entry) {
      const { favorites } = data.value.settings
      settings({ favorites: favorites.includes(entry.canonicalId)
        ? favorites.filter((id) => id !== entry.canonicalId)
        : [...favorites, entry.canonicalId] })
    },
    install, verify,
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
      const current = data.value.settings
      settings({ bindings: { ...current.bindings, [local.name]: entry.canonicalId },
        pending: current.pending.filter((item) => item.localName !== local.name) })
    },
    unbind(local) {
      const bindings = { ...data.value.settings.bindings }
      delete bindings[local.name]
      settings({ bindings })
    },
  }

  useEffect(() => {
    void refreshAll()
    void scan()
  }, [])

  useEffect(() => {
    const check = (value: string) => { if (value === "installed") void verify() }
    tab.subscribe(check)
    return () => tab.unsubscribe(check)
  }, [])

  return (
    <TabView selection={tab}>
      <Tab title={t.discover} systemImage="storefront" value="discover">
        <NavigationStack><DiscoverPage app={app} /></NavigationStack>
      </Tab>
      <Tab title={t.installed} systemImage="arrow.triangle.2.circlepath" value="installed">
        <NavigationStack><InstalledPage app={app} /></NavigationStack>
      </Tab>
      <Tab title={t.sources} systemImage="tray.2" value="sources">
        <NavigationStack><SourcesPage app={app} /></NavigationStack>
      </Tab>
    </TabView>
  )
}

async function main() {
  await Navigation.present({ element: <App />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "dismiss" })
  Script.exit()
}

main()
