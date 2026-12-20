// ============================================================
// iCloudSync — 通过 iCloud Drive 快照同步书架 / 进度 / 历史 / 设置
// 冲突合并：进度与历史按时间戳取新，设置按最后修改时间取新，
// 书架与外部源取并集（同一条目保留更新时间较新的字段）。
// ============================================================

import {
  MangaInfo,
  HistoryEntry,
  ChapterProgress,
  ReaderSettings,
  GeneralSettings,
  ChapterSortSettings,
  CommunitySourceItem,
  TrackEntry,
  DEFAULT_READER_SETTINGS,
  DEFAULT_GENERAL_SETTINGS,
  DEFAULT_CHAPTER_SORT_SETTINGS,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { TrackerManager } from "../tracking/tracker"

const SYNC_DIR_NAME = "Otokon"
const SYNC_FILE_NAME = "otokon-sync.json"
// 旧版 Otokon（原 Aidoku）iCloud 同步目录，仅用于首次迁移读取
const LEGACY_SYNC_DIR_NAME = "Aidoku"
const LEGACY_SYNC_FILE_NAME = "aidoku-sync.json"
const SYNC_META_KEY = "aidoku_icloud_sync_meta"

export interface ICloudSyncMeta {
  lastSyncAt?: number
  lastMessage?: string
  lastError?: string
}

export interface ICloudSyncResult {
  ok: boolean
  message: string
  at: number
}

interface SyncSnapshot {
  version: number
  updatedAt: number
  settingsUpdatedAt: number
  library: MangaInfo[]
  libraryRemoved: Record<string, number>
  history: HistoryEntry[]
  progress: Record<string, ChapterProgress>
  readerSettings: ReaderSettings
  generalSettings: GeneralSettings
  chapterSortSettings: ChapterSortSettings
  externalSources: CommunitySourceItem[]
  externalSourcesAddedAt?: Record<string, number>
  externalSourcesRemoved?: Record<string, number>
  trackEntries?: TrackEntry[]
  sourceListUrls?: string[]
  defaultSourceId?: string
}

let applyingRemote = false
let activeSync: Promise<ICloudSyncResult> | null = null
let autoTimer: any = null
const syncListeners = new Set<(result: ICloudSyncResult) => void>()

function notify(result: ICloudSyncResult): void {
  syncListeners.forEach((fn) => {
    try {
      fn(result)
    } catch {
      // 忽略监听者异常
    }
  })
}

export function subscribeICloudSync(listener: (result: ICloudSyncResult) => void): () => void {
  syncListeners.add(listener)
  return () => {
    syncListeners.delete(listener)
  }
}

export function getICloudSyncMeta(): ICloudSyncMeta {
  try {
    const raw = Storage.get<string>(SYNC_META_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === "object") return parsed as ICloudSyncMeta
    }
  } catch {
    // 忽略损坏元数据
  }
  return {}
}

function saveMeta(meta: ICloudSyncMeta): void {
  try {
    Storage.set(SYNC_META_KEY, JSON.stringify(meta))
  } catch {
    // 忽略写入失败
  }
}

function buildLocalSnapshot(): SyncSnapshot {
  return {
    version: 1,
    updatedAt: Date.now(),
    settingsUpdatedAt: StorageManager.getSettingsUpdatedAt(),
    library: StorageManager.getLibrary(),
    libraryRemoved: StorageManager.getLibraryRemoved(),
    history: StorageManager.getHistory(),
    progress: StorageManager.exportProgressEntries(),
    readerSettings: StorageManager.getReaderSettings(),
    generalSettings: StorageManager.getGeneralSettings(),
    chapterSortSettings: StorageManager.getChapterSortSettings(),
    externalSources: StorageManager.getExternalSources(),
    externalSourcesAddedAt: StorageManager.getExternalSourcesAddedAt(),
    externalSourcesRemoved: StorageManager.getExternalSourcesRemoved(),
    trackEntries: TrackerManager.getTrackEntries(),
    sourceListUrls: StorageManager.getSourceListUrls(),
    defaultSourceId: StorageManager.getDefaultSourceId(),
  }
}

function snapshotContent(s: SyncSnapshot): string {
  return JSON.stringify({
    version: s.version,
    settingsUpdatedAt: s.settingsUpdatedAt,
    library: s.library,
    libraryRemoved: s.libraryRemoved,
    history: s.history,
    progress: s.progress,
    readerSettings: s.readerSettings,
    generalSettings: s.generalSettings,
    chapterSortSettings: s.chapterSortSettings,
    externalSources: s.externalSources,
    externalSourcesAddedAt: s.externalSourcesAddedAt || {},
    externalSourcesRemoved: s.externalSourcesRemoved || {},
    trackEntries: s.trackEntries || [],
    sourceListUrls: s.sourceListUrls || [],
    defaultSourceId: s.defaultSourceId || "",
  })
}

function mangaKeyOf(item: MangaInfo): string {
  return item.sourceId + ":" + item.mangaId
}

function mergeLibrary(local: MangaInfo[], remote: MangaInfo[]): MangaInfo[] {
  const map = new Map<string, MangaInfo>()
  const order: string[] = []
  const add = (item: MangaInfo) => {
    const key = mangaKeyOf(item)
    const cur = map.get(key)
    if (!cur) {
      map.set(key, { ...item })
      order.push(key)
      return
    }
    const curAt = cur.updatedAt || 0
    const itemAt = item.updatedAt || 0
    map.set(key, itemAt > curAt ? { ...cur, ...item } : { ...item, ...cur })
  }
  local.forEach(add)
  remote.forEach(add)
  return order.map((k) => map.get(k) as MangaInfo).filter((v) => !!v)
}

function mergeLibraryRemoved(
  local: Record<string, number>,
  remote: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = { ...local }
  for (const key of Object.keys(remote || {})) {
    const at = remote[key] || 0
    if (at > (out[key] || 0)) out[key] = at
  }
  return out
}

function filterRemovedLibrary(
  library: MangaInfo[],
  removed: Record<string, number>,
): MangaInfo[] {
  return library.filter((m) => {
    const removedAt = removed[mangaKeyOf(m)] || 0
    return removedAt <= (m.updatedAt || 0)
  })
}

function historyKeyOf(h: HistoryEntry): string {
  return `${h.sourceId}:${h.mangaId}:${h.chapterId}`
}

function mergeHistory(local: HistoryEntry[], remote: HistoryEntry[]): HistoryEntry[] {
  const map = new Map<string, HistoryEntry>()
  const add = (entry: HistoryEntry) => {
    const key = historyKeyOf(entry)
    const cur = map.get(key)
    if (!cur || (entry.dateRead || 0) > (cur.dateRead || 0)) {
      map.set(key, entry)
    }
  }
  local.forEach(add)
  remote.forEach(add)
  const out: HistoryEntry[] = []
  map.forEach((v) => out.push(v))
  out.sort((a, b) => (b.dateRead || 0) - (a.dateRead || 0))
  if (out.length > 500) out.length = 500
  return out
}

function mergeProgress(
  local: Record<string, ChapterProgress>,
  remote: Record<string, ChapterProgress>,
): Record<string, ChapterProgress> {
  const out: Record<string, ChapterProgress> = { ...local }
  for (const key of Object.keys(remote)) {
    const r = remote[key]
    if (!r) continue
    const l = out[key]
    if (!l || (r.updatedAt || 0) > (l.updatedAt || 0)) {
      out[key] = r
    }
  }
  return out
}

function mergeTrackEntries(local: TrackEntry[], remote: TrackEntry[]): TrackEntry[] {
  const map = new Map<string, TrackEntry>()
  const keyOf = (e: TrackEntry) => `${e.trackerType}:${e.sourceId}:${e.mangaId}`
  const add = (e: TrackEntry) => {
    if (!e) return
    const key = keyOf(e)
    const cur = map.get(key)
    if (!cur || (e.progress || 0) > (cur.progress || 0)) {
      map.set(key, { ...cur, ...e } as TrackEntry)
    }
  }
  local.forEach(add)
  remote.forEach(add)
  return Array.from(map.values())
}

function mergeStringUnion(local: string[], remote: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const arr of [local, remote]) {
    for (const raw of arr || []) {
      const value = String(raw || "")
      if (value && !seen.has(value)) {
        seen.add(value)
        out.push(value)
      }
    }
  }
  return out
}

function mergeTimestampMaps(
  local: Record<string, number>,
  remote: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = { ...(local || {}) }
  for (const key of Object.keys(remote || {})) {
    const value = remote[key] || 0
    if (value > (out[key] || 0)) out[key] = value
  }
  return out
}

function mergeExternalSources(
  local: CommunitySourceItem[],
  remote: CommunitySourceItem[],
  localAddedAt: Record<string, number>,
  remoteAddedAt: Record<string, number>,
  localRemoved: Record<string, number>,
  remoteRemoved: Record<string, number>,
): {
  sources: CommunitySourceItem[]
  addedAt: Record<string, number>
  removed: Record<string, number>
} {
  const map = new Map<string, CommunitySourceItem>()
  const order: string[] = []
  const add = (item: CommunitySourceItem) => {
    if (!item || !item.id) return
    if (!map.has(item.id)) {
      map.set(item.id, item)
      order.push(item.id)
    }
  }
  local.forEach(add)
  remote.forEach(add)
  const addedAt = mergeTimestampMaps(localAddedAt, remoteAddedAt)
  const removed = mergeTimestampMaps(localRemoved, remoteRemoved)
  const finalRemoved: Record<string, number> = { ...removed }
  const finalAdded: Record<string, number> = { ...addedAt }
  const sources: CommunitySourceItem[] = []
  for (const id of order) {
    const removedAt = removed[id] || 0
    const addedTime = addedAt[id] || 0
    if (removedAt > 0 && removedAt >= addedTime) continue
    if (removedAt > 0 && addedTime > removedAt) delete finalRemoved[id]
    sources.push(map.get(id) as CommunitySourceItem)
  }
  return { sources, addedAt: finalAdded, removed: finalRemoved }
}

function syncDir(): string {
  return FileManager.iCloudDocumentsDirectory + "/" + SYNC_DIR_NAME
}

function syncFilePath(): string {
  return syncDir() + "/" + SYNC_FILE_NAME
}

function legacySyncFilePath(): string {
  return FileManager.iCloudDocumentsDirectory + "/" + LEGACY_SYNC_DIR_NAME + "/" + LEGACY_SYNC_FILE_NAME
}

function checkICloudAvailable(): boolean {
  try {
    return FileManager.isiCloudEnabled === true
  } catch {
    return false
  }
}

export function isICloudAvailable(): boolean {
  return checkICloudAvailable()
}

async function ensureCloudDir(dir: string): Promise<void> {
  let exists = false
  try {
    exists = await FileManager.exists(dir)
  } catch {
    exists = FileManager.existsSync(dir)
  }
  if (!exists) {
    await FileManager.createDirectory(dir, true)
  }
}

function collectSnapshotSourceIds(s: SyncSnapshot, out: Set<string>): void {
  for (const m of s.library || []) if (m?.sourceId) out.add(m.sourceId)
  for (const h of s.history || []) if (h?.sourceId) out.add(h.sourceId)
  for (const key of Object.keys(s.progress || {})) {
    const sep = key.indexOf(":")
    if (sep > 0) out.add(key.slice(0, sep))
  }
  for (const key of Object.keys(s.libraryRemoved || {})) {
    const sep = key.indexOf(":")
    if (sep > 0) out.add(key.slice(0, sep))
  }
}

function normalizeSnapshotSourceIds(s: SyncSnapshot, aliases: Record<string, string>): void {
  const mapId = (id: string) => (id && aliases[id]) || id
  if (Array.isArray(s.library)) {
    const merged = new Map<string, MangaInfo>()
    const order: string[] = []
    for (const m of s.library) {
      if (!m) continue
      const ns = mapId(m.sourceId)
      const nm: MangaInfo = ns !== m.sourceId ? { ...m, sourceId: ns } : m
      const key = nm.sourceId + ":" + nm.mangaId
      const cur = merged.get(key)
      if (!cur) {
        merged.set(key, nm)
        order.push(key)
      } else {
        const curAt = cur.updatedAt || 0
        const nextAt = nm.updatedAt || 0
        const unread = Math.max(cur.unread || 0, nm.unread || 0)
        merged.set(
          key,
          nextAt >= curAt ? { ...cur, ...nm, unread } : { ...nm, ...cur, unread },
        )
      }
    }
    s.library = order.map((k) => merged.get(k) as MangaInfo)
  }
  if (Array.isArray(s.history)) {
    const merged = new Map<string, HistoryEntry>()
    for (const h of s.history) {
      if (!h) continue
      const ns = mapId(h.sourceId)
      const nh: HistoryEntry = ns !== h.sourceId ? { ...h, sourceId: ns } : h
      const key = `${nh.sourceId}:${nh.mangaId}:${nh.chapterId}`
      const cur = merged.get(key)
      if (!cur || (nh.dateRead || 0) > (cur.dateRead || 0)) merged.set(key, nh)
    }
    s.history = Array.from(merged.values()).sort((a, b) => (b.dateRead || 0) - (a.dateRead || 0))
  }
  if (s.progress && typeof s.progress === "object") {
    const next: Record<string, ChapterProgress> = {}
    for (const key of Object.keys(s.progress)) {
      const sep = key.indexOf(":")
      const entry = s.progress[key]
      if (sep <= 0) {
        next[key] = entry
        continue
      }
      const ns = mapId(key.slice(0, sep))
      const nk = ns + key.slice(sep)
      const cur = next[nk]
      if (!cur || (entry?.updatedAt || 0) > (cur.updatedAt || 0)) next[nk] = entry
    }
    s.progress = next
  }
  if (s.libraryRemoved && typeof s.libraryRemoved === "object") {
    const next: Record<string, number> = {}
    for (const key of Object.keys(s.libraryRemoved)) {
      const sep = key.indexOf(":")
      const val = s.libraryRemoved[key] || 0
      const nk = sep > 0 ? mapId(key.slice(0, sep)) + key.slice(sep) : key
      if (val > (next[nk] || 0)) next[nk] = val
    }
    s.libraryRemoved = next
  }
}

async function performSync(): Promise<ICloudSyncResult> {
  const now = Date.now()
  if (!checkICloudAvailable()) {
    const message = "未登录 iCloud 或未授权 Scripting 使用 iCloud"
    const result: ICloudSyncResult = { ok: false, message, at: now }
    saveMeta({ ...getICloudSyncMeta(), lastError: message })
    notify(result)
    return result
  }

  try {
    const dir = syncDir()
    await ensureCloudDir(dir)
    const path = syncFilePath()
    let remote: SyncSnapshot | null = null
    let fileExists = false
    let readPath = path
    try {
      fileExists = await FileManager.exists(path)
    } catch {
      fileExists = false
    }
    if (!fileExists) {
      try {
        const legacy = legacySyncFilePath()
        if (await FileManager.exists(legacy)) {
          fileExists = true
          readPath = legacy
        }
      } catch {
        // ignore legacy check failure
      }
    }
    if (fileExists) {
      let downloaded = true
      try {
        downloaded = FileManager.isiCloudFileDownloaded(readPath)
      } catch {
        downloaded = true
      }
      if (!downloaded) {
        const ok = await FileManager.downloadFileFromiCloud(readPath)
        if (!ok) throw new Error("iCloud 同步文件下载失败")
      }
      const raw = await FileManager.readAsString(readPath)
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as SyncSnapshot
          if (parsed && parsed.version === 1) remote = parsed
        } catch {
          remote = null
        }
      }
    }

    const local = buildLocalSnapshot()
    const aliasCandidates = new Set<string>()
    collectSnapshotSourceIds(local, aliasCandidates)
    if (remote) collectSnapshotSourceIds(remote, aliasCandidates)
    const sourceAliases = StorageManager.getSourceAliasMap(aliasCandidates)
    if (Object.keys(sourceAliases).length > 0) {
      normalizeSnapshotSourceIds(local, sourceAliases)
      if (remote) normalizeSnapshotSourceIds(remote, sourceAliases)
    }
    if (!remote) {
      const first: SyncSnapshot = { ...local, updatedAt: Date.now() }
      await FileManager.writeAsString(path, JSON.stringify(first))
      const result: ICloudSyncResult = { ok: true, message: "已上传本机数据到 iCloud", at: Date.now() }
      saveMeta({ lastSyncAt: result.at, lastMessage: result.message })
      notify(result)
      return result
    }

    const mergedRemoved = mergeLibraryRemoved(
      local.libraryRemoved || {},
      remote.libraryRemoved || {},
    )
    const mergedLibrary = filterRemovedLibrary(
      mergeLibrary(local.library, remote.library || []),
      mergedRemoved,
    )
    const mergedHistory = mergeHistory(local.history, remote.history || [])
    const mergedProgress = mergeProgress(local.progress, remote.progress || {})
    const mergedTrackEntries = mergeTrackEntries(local.trackEntries || [], remote.trackEntries || [])
    const mergedSourceListUrls = mergeStringUnion(local.sourceListUrls || [], remote.sourceListUrls || [])
    const mergedDefaultSourceId = local.defaultSourceId || remote.defaultSourceId || ""
    const mergedSourceState = mergeExternalSources(
      local.externalSources,
      remote.externalSources || [],
      local.externalSourcesAddedAt || {},
      remote.externalSourcesAddedAt || {},
      local.externalSourcesRemoved || {},
      remote.externalSourcesRemoved || {},
    )
    const remoteSettingsNewer = (remote.settingsUpdatedAt || 0) > (local.settingsUpdatedAt || 0)
    const maxSettingsAt = Math.max(local.settingsUpdatedAt || 0, remote.settingsUpdatedAt || 0)

    applyingRemote = true
    try {
      if (JSON.stringify(local.library) !== JSON.stringify(mergedLibrary)) {
        StorageManager.saveLibrary(mergedLibrary)
      }
      if (JSON.stringify(local.libraryRemoved || {}) !== JSON.stringify(mergedRemoved)) {
        StorageManager.saveLibraryRemoved(mergedRemoved)
      }
      if (JSON.stringify(local.history) !== JSON.stringify(mergedHistory)) {
        StorageManager.saveHistory(mergedHistory)
      }
      const progressChanged = StorageManager.importProgressEntries(mergedProgress)
      if (progressChanged > 0) StorageManager.broadcast()
      if (remoteSettingsNewer) {
        const reader: ReaderSettings = { ...DEFAULT_READER_SETTINGS, ...(remote.readerSettings || {}) }
        const general: GeneralSettings = { ...DEFAULT_GENERAL_SETTINGS, ...(remote.generalSettings || {}) }
        const sort: ChapterSortSettings = {
          ...DEFAULT_CHAPTER_SORT_SETTINGS,
          ...(remote.chapterSortSettings || {}),
        }
        StorageManager.setReaderSettings(reader)
        StorageManager.setGeneralSettings(general)
        StorageManager.setChapterSortSettings(sort)
      }
      const currentSources = StorageManager.getExternalSources()
      const currentAddedAt = StorageManager.getExternalSourcesAddedAt()
      const currentRemoved = StorageManager.getExternalSourcesRemoved()
      if (
        JSON.stringify(currentSources) !== JSON.stringify(mergedSourceState.sources) ||
        JSON.stringify(currentAddedAt) !== JSON.stringify(mergedSourceState.addedAt) ||
        JSON.stringify(currentRemoved) !== JSON.stringify(mergedSourceState.removed)
      ) {
        StorageManager.applyExternalSourceSyncState(
          mergedSourceState.sources,
          mergedSourceState.addedAt,
          mergedSourceState.removed,
        )
      }
      if (StorageManager.getSettingsUpdatedAt() !== maxSettingsAt) {
        StorageManager.setSettingsUpdatedAt(maxSettingsAt)
      }
      const currentTrackEntries = TrackerManager.getTrackEntries()
      if (JSON.stringify(currentTrackEntries) !== JSON.stringify(mergedTrackEntries)) {
        TrackerManager.saveTrackEntries(mergedTrackEntries)
      }
      const currentListUrls = StorageManager.getSourceListUrls()
      for (const u of currentListUrls) {
        if (!mergedSourceListUrls.includes(u)) StorageManager.removeSourceListUrl(u)
      }
      for (const u of mergedSourceListUrls) {
        if (!currentListUrls.includes(u)) StorageManager.addSourceListUrl(u)
      }
      if (mergedDefaultSourceId && StorageManager.getDefaultSourceId() !== mergedDefaultSourceId) {
        StorageManager.setDefaultSourceId(mergedDefaultSourceId)
      }
    } finally {
      applyingRemote = false
    }

    const merged: SyncSnapshot = {
      ...buildLocalSnapshot(),
      updatedAt: Date.now(),
      settingsUpdatedAt: maxSettingsAt,
    }
    if (snapshotContent(merged) !== snapshotContent(remote)) {
      await FileManager.writeAsString(path, JSON.stringify(merged))
    }
    const result: ICloudSyncResult = { ok: true, message: "iCloud 同步完成", at: Date.now() }
    saveMeta({ lastSyncAt: result.at, lastMessage: result.message })
    notify(result)
    return result
  } catch (e: any) {
    const message = String(e?.message || e || "iCloud 同步失败")
    const result: ICloudSyncResult = { ok: false, message, at: Date.now() }
    saveMeta({ ...getICloudSyncMeta(), lastError: message })
    notify(result)
    return result
  }
}

export async function syncNow(): Promise<ICloudSyncResult> {
  if (activeSync) return activeSync
  activeSync = performSync().finally(() => {
    activeSync = null
  })
  return activeSync
}

/** 本地数据写入后防抖自动同步（需在设置中开启 iCloud 同步） */
export function scheduleAutoSync(delayMs: number = 1800): void {
  try {
    if (applyingRemote) return
    if (!StorageManager.getGeneralSettings().iCloudSync) return
    if (autoTimer != null) clearTimeout(autoTimer)
    autoTimer = setTimeout(() => {
      autoTimer = null
      void syncNow()
    }, delayMs)
  } catch {
    // 定时器不可用时立即尝试同步
    try {
      if (!applyingRemote && StorageManager.getGeneralSettings().iCloudSync) {
        void syncNow()
      }
    } catch {
      // 忽略
    }
  }
}
