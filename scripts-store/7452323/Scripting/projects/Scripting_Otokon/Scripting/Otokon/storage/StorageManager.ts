// ============================================================
// StorageManager — 带内存缓存的持久化层
// - 所有读取走 TTL 内存缓存，写入立即更新缓存并落盘
// - 唯一对外写入入口均做不可变更新并广播 revision
// - 兼容旧版 key（aidoku_library / aidoku_progress_* 等）
// ============================================================

import {
  MangaInfo,
  HistoryEntry,
  DownloadEntry,
  ChapterIdentifier,
  ReadingSession,
  ReaderSettings,
  GeneralSettings,
  ChapterSortSettings,
  DEFAULT_CHAPTER_SORT_SETTINGS,
  ChapterProgress,
  CommunitySourceItem,
  DEFAULT_READER_SETTINGS,
  DEFAULT_GENERAL_SETTINGS,
  DownloadStatus,
} from "../types/index"
import { migrateCachedDetail } from "../utils/detailCache"
import {
  getStructuredDownloads,
  getStructuredHistory,
  getStructuredLibrary,
  getStructuredProgressEntries,
  getStructuredSessions,
  importStructuredDataFromLegacyStorage,
  replaceStructuredProgress,
  saveStructuredDownloads,
  saveStructuredHistory,
  saveStructuredLibrary,
  saveStructuredSessions,
  setStructuredProgress,
} from "./database"

const KEYS = {
  LIBRARY: "aidoku_library",
  LIBRARY_REMOVED: "aidoku_library_removed",
  HISTORY: "aidoku_history",
  DOWNLOADS: "aidoku_downloads",
  PROGRESS_PREFIX: "aidoku_progress_",
  SETTINGS_READER: "aidoku_reader_settings",
  SETTINGS_GENERAL: "aidoku_general_settings",
  CHAPTER_SORT: "aidoku_chapter_sort",
  SESSIONS: "aidoku_sessions",
  EXTERNAL_SOURCES: "aidoku_external_sources",
  EXTERNAL_SOURCES_ADDED: "aidoku_external_sources_added",
  EXTERNAL_SOURCES_REMOVED: "aidoku_external_sources_removed",
  SOURCE_LIST_URLS: "aidoku_source_list_urls",
  SOURCE_LANGS_PREFIX: "aidoku_source_",
  SETTINGS_UPDATED_AT: "aidoku_settings_updated_at",
  ICLOUD_SYNC_META: "aidoku_icloud_sync_meta",
  DEFAULT_SOURCE: "aidoku_default_source",
  PINNED_SOURCES: "aidoku_pinned_sources",
  DISABLED_SOURCES: "aidoku_disabled_sources",
  LIBRARY_CATEGORIES: "aidoku_library_categories",
  LOCAL_FOLDERS: "aidoku_local_folders",
  LOGS: "aidoku_logs",
} as const

const TTL_MS = 3000

type CacheEntry = { value: any; at: number }

const cache = new Map<string, CacheEntry>()
const listeners = new Set<() => void>()
let revision = 0

function emit(): void {
  revision++
  listeners.forEach((fn) => {
    try {
      fn()
    } catch {
      // 监听者异常不能影响写入
    }
  })
}

function readCached<T>(key: string, fallback: T): T {
  if (key === KEYS.LIBRARY) return getStructuredLibrary() as T
  if (key === KEYS.HISTORY) return getStructuredHistory() as T
  if (key === KEYS.DOWNLOADS) return getStructuredDownloads() as T
  if (key === KEYS.SESSIONS) return getStructuredSessions() as T
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && now - hit.at < TTL_MS) return hit.value as T
  const raw = Storage.get<string>(key)
  let value: T = fallback
  if (raw != null) {
    try {
      value = JSON.parse(raw) as T
    } catch {
      value = fallback
    }
  }
  cache.set(key, { value, at: now })
  return value
}

function readMerged<T extends Record<string, any>>(key: string, defaults: T): T {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit && now - hit.at < TTL_MS) return hit.value as T
  const raw = Storage.get<string>(key)
  let value: T = { ...defaults }
  if (raw != null) {
    try {
      value = { ...defaults, ...(JSON.parse(raw) as Partial<T>) }
    } catch {
      value = { ...defaults }
    }
  }
  cache.set(key, { value, at: now })
  return value
}

function writeCached<T>(key: string, value: T): void {
  if (key === KEYS.LIBRARY) {
    saveStructuredLibrary(value as any)
    emit()
    return
  }
  if (key === KEYS.HISTORY) {
    saveStructuredHistory(value as any)
    emit()
    return
  }
  if (key === KEYS.DOWNLOADS) {
    saveStructuredDownloads(value as any)
    emit()
    return
  }
  if (key === KEYS.SESSIONS) {
    saveStructuredSessions(value as any)
    emit()
    return
  }
  cache.set(key, { value, at: Date.now() })
  Storage.set(key, JSON.stringify(value))
  emit()
}

// 进度缓存：source::manga -> (chapterKey -> progress)
let progressBootstrapped = false
const progressMaps = new Map<string, Map<string, ChapterProgress>>()

function progressMapKey(sourceKey: string, mangaKey: string): string {
  return `${sourceKey}::${mangaKey}`
}

function bootstrapProgress(): void {
  if (progressBootstrapped) return
  progressBootstrapped = true
  try {
    const entries = getStructuredProgressEntries()
    for (const rel of Object.keys(entries)) {
      const sep1 = rel.indexOf(":")
      if (sep1 < 0) continue
      const sep2 = rel.indexOf(":", sep1 + 1)
      if (sep2 < 0) continue
      const sourceKey = rel.slice(0, sep1)
      const mangaKey = rel.slice(sep1 + 1, sep2)
      const chapterKey = rel.slice(sep2 + 1)
      const entry = entries[rel]
      if (!entry) continue
      const mk = progressMapKey(sourceKey, mangaKey)
      let map = progressMaps.get(mk)
      if (!map) {
        map = new Map<string, ChapterProgress>()
        progressMaps.set(mk, map)
      }
      map.set(chapterKey, entry)
    }
  } catch {
    // 无进度时按空处理
  }
}

function ensureProgressMap(sourceKey: string, mangaKey: string): Map<string, ChapterProgress> {
  bootstrapProgress()
  const mk = progressMapKey(sourceKey, mangaKey)
  let map = progressMaps.get(mk)
  if (!map) {
    map = new Map<string, ChapterProgress>()
    progressMaps.set(mk, map)
  }
  return map
}

function progressRel(id: ChapterIdentifier): string {
  return `${id.sourceKey}:${id.mangaKey}:${id.chapterKey}`
}

function sourceIdSuffix(id: string): string {
  const idx = id.indexOf(".")
  return idx >= 0 && idx < id.length - 1 ? id.slice(idx + 1) : id
}

export class StorageManager {
  // ============ 订阅 ============
  static get revision(): number {
    return revision
  }

  static subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  static broadcast(): void {
    emit()
  }

  static reloadFromStorage(): void {
    cache.clear()
    progressMaps.clear()
    progressBootstrapped = false
    importStructuredDataFromLegacyStorage()
    emit()
  }

  // ============ Library / 书架 ============

  static getLibrary(): MangaInfo[] {
    return readCached<MangaInfo[]>(KEYS.LIBRARY, [])
  }

  static saveLibrary(library: MangaInfo[]): void {
    writeCached(KEYS.LIBRARY, library)
  }

  static getLibraryRemoved(): Record<string, number> {
    return readCached<Record<string, number>>(KEYS.LIBRARY_REMOVED, {})
  }

  static saveLibraryRemoved(map: Record<string, number>): void {
    writeCached(KEYS.LIBRARY_REMOVED, map)
  }

  static hasManga(sourceId: string, mangaId: string): boolean {
    return StorageManager.getLibrary().some((m) => m.sourceId === sourceId && m.mangaId === mangaId)
  }

  static addToLibrary(info: MangaInfo): void {
    const lib = StorageManager.getLibrary()
    const idx = lib.findIndex((m) => m.sourceId === info.sourceId && m.mangaId === info.mangaId)
    let next: MangaInfo[]
    const now = Date.now()
    const stamped = { ...info, dateAdded: info.dateAdded || now, updatedAt: now }
    if (idx >= 0) {
      next = lib.slice()
      next[idx] = {
        ...lib[idx],
        ...stamped,
        dateAdded: lib[idx].dateAdded || stamped.dateAdded,
      }
    } else {
      next = [stamped, ...lib]
    }
    writeCached(KEYS.LIBRARY, next)
    const removed = StorageManager.getLibraryRemoved()
    const rk = `${info.sourceId}:${info.mangaId}`
    if (removed[rk] != null) {
      const copy = { ...removed }
      delete copy[rk]
      writeCached(KEYS.LIBRARY_REMOVED, copy)
    }
  }

  static removeFromLibrary(sourceId: string, mangaId: string): void {
    const next = StorageManager.getLibrary().filter(
      (m) => !(m.sourceId === sourceId && m.mangaId === mangaId),
    )
    writeCached(KEYS.LIBRARY, next)
    const removed = { ...StorageManager.getLibraryRemoved(), [`${sourceId}:${mangaId}`]: Date.now() }
    writeCached(KEYS.LIBRARY_REMOVED, removed)
  }

  static getLibraryManga(sourceId: string, mangaId: string): MangaInfo | null {
    return StorageManager.getLibrary().find((m) => m.sourceId === sourceId && m.mangaId === mangaId) || null
  }

  // ============ Library Categories / 自定义分类 ============

  static getLibraryCategories(): { id: number; name: string; locked?: boolean }[] {
    const list = readCached<{ id: number; name: string; locked?: boolean }[]>(KEYS.LIBRARY_CATEGORIES, [])
    if (Array.isArray(list) && list.length > 0) return list
    return [
      { id: 0, name: "未分类" },
      { id: 1, name: "在读" },
      { id: 2, name: "已读完" },
      { id: 3, name: "计划看" },
      { id: 4, name: "搁置" },
      { id: 5, name: "弃坑" },
      { id: 6, name: "重读" },
    ]
  }

  static saveLibraryCategories(categories: { id: number; name: string; locked?: boolean }[]): void {
    writeCached(KEYS.LIBRARY_CATEGORIES, categories)
  }

  static toggleLibraryCategoryLock(id: number): void {
    const cats = StorageManager.getLibraryCategories().map((c) =>
      c.id === id ? { ...c, locked: !c.locked } : c,
    )
    StorageManager.saveLibraryCategories(cats)
  }

  static addLibraryCategory(name: string): number {
    const cats = StorageManager.getLibraryCategories().slice()
    const nextId = cats.reduce((m, c) => Math.max(m, c.id), 6) + 1
    cats.push({ id: nextId, name: name.trim() || `分类 ${nextId}` })
    StorageManager.saveLibraryCategories(cats)
    return nextId
  }

  static renameLibraryCategory(id: number, name: string): void {
    const trimmed = name.trim()
    if (!trimmed) return
    const cats = StorageManager.getLibraryCategories().map((c) => (c.id === id ? { ...c, name: trimmed } : c))
    StorageManager.saveLibraryCategories(cats)
  }

  static deleteLibraryCategory(id: number): void {
    if (id === 0) return
    const cats = StorageManager.getLibraryCategories().filter((c) => c.id !== id)
    StorageManager.saveLibraryCategories(cats)
    const lib = StorageManager.getLibrary()
    if (lib.some((m) => m.category === id)) {
      const next = lib.map((m) => (m.category === id ? { ...m, category: 0 } : m))
      writeCached(KEYS.LIBRARY, next)
    }
  }

  static moveLibraryCategory(id: number, direction: -1 | 1): void {
    const cats = StorageManager.getLibraryCategories().slice()
    const idx = cats.findIndex((c) => c.id === id)
    const target = idx + direction
    if (idx < 0 || target < 0 || target >= cats.length) return
    const tmp = cats[idx]
    cats[idx] = cats[target]
    cats[target] = tmp
    StorageManager.saveLibraryCategories(cats)
  }

  // ============ Local CBZ folders / 本地漫画目录 ============

  static getLocalFolders(): { bookmarkName: string; name: string }[] {
    return readCached<{ bookmarkName: string; name: string }[]>(KEYS.LOCAL_FOLDERS, [])
  }

  static addLocalFolder(folder: { bookmarkName: string; name: string }): void {
    const list = StorageManager.getLocalFolders().slice()
    if (!list.some((f) => f.bookmarkName === folder.bookmarkName)) {
      list.push(folder)
      writeCached(KEYS.LOCAL_FOLDERS, list)
    }
  }

  static removeLocalFolder(bookmarkName: string): void {
    const list = StorageManager.getLocalFolders().filter((f) => f.bookmarkName !== bookmarkName)
    writeCached(KEYS.LOCAL_FOLDERS, list)
  }

  static updateLibraryManga(sourceId: string, mangaId: string, update: Partial<MangaInfo>): void {
    const lib = StorageManager.getLibrary()
    const idx = lib.findIndex((m) => m.sourceId === sourceId && m.mangaId === mangaId)
    if (idx < 0) return
    const next = lib.slice()
    next[idx] = { ...lib[idx], ...update, updatedAt: Date.now() }
    writeCached(KEYS.LIBRARY, next)
  }

  // ============ History / 阅读历史 ============

  static getHistory(): HistoryEntry[] {
    return readCached<HistoryEntry[]>(KEYS.HISTORY, [])
  }

  static saveHistory(history: HistoryEntry[]): void {
    writeCached(KEYS.HISTORY, history)
  }

  static addHistory(entry: HistoryEntry): void {
    const history = StorageManager.getHistory()
    const idx = history.findIndex(
      (h) =>
        h.sourceId === entry.sourceId &&
        h.mangaId === entry.mangaId &&
        h.chapterId === entry.chapterId,
    )
    const next = history.slice()
    if (idx >= 0) {
      next[idx] = entry
    } else {
      next.unshift(entry)
    }
    if (next.length > 500) next.length = 500
    writeCached(KEYS.HISTORY, next)
  }

  static removeHistory(sourceId: string, mangaId: string, chapterId: string): void {
    const next = StorageManager.getHistory().filter(
      (h) => !(h.sourceId === sourceId && h.mangaId === mangaId && h.chapterId === chapterId),
    )
    writeCached(KEYS.HISTORY, next)
  }

  static clearHistory(): void {
    writeCached(KEYS.HISTORY, [])
  }

  // ============ Progress / 阅读进度 ============

  static getProgress(chapterId: ChapterIdentifier): ChapterProgress | null {
    const map = ensureProgressMap(chapterId.sourceKey, chapterId.mangaKey)
    return map.get(chapterId.chapterKey) || null
  }

  static getProgressMap(sourceKey: string, mangaKey: string): Map<string, ChapterProgress> {
    return ensureProgressMap(sourceKey, mangaKey)
  }

  static setProgress(
    chapterId: ChapterIdentifier,
    progress: number,
    totalPages: number,
    completed: boolean = false,
    scrollPosition?: number,
  ): void {
    const map = ensureProgressMap(chapterId.sourceKey, chapterId.mangaKey)
    const entry: ChapterProgress = {
      completed,
      progress,
      totalPages,
      scrollPosition,
      updatedAt: Date.now(),
    }
    map.set(chapterId.chapterKey, entry)
    setStructuredProgress(progressRel(chapterId), entry)
  }

  static exportProgressEntries(): Record<string, ChapterProgress> {
    bootstrapProgress()
    return getStructuredProgressEntries()
  }

  static importProgressEntries(entries: Record<string, ChapterProgress>): number {
    bootstrapProgress()
    let changed = 0
    for (const rel of Object.keys(entries)) {
      const entry = entries[rel]
      if (!entry) continue
      const sep1 = rel.indexOf(":")
      if (sep1 < 0) continue
      const sep2 = rel.indexOf(":", sep1 + 1)
      if (sep2 < 0) continue
      const sourceKey = rel.slice(0, sep1)
      const mangaKey = rel.slice(sep1 + 1, sep2)
      const chapterKey = rel.slice(sep2 + 1)
      const map = ensureProgressMap(sourceKey, mangaKey)
      const cur = map.get(chapterKey)
      if (cur && (cur.updatedAt || 0) >= (entry.updatedAt || 0)) continue
      map.set(chapterKey, entry)
      setStructuredProgress(rel, entry)
      changed++
    }
    return changed
  }

  // ============ Sessions / 阅读会话 ============

  static getSessions(): ReadingSession[] {
    return readCached<ReadingSession[]>(KEYS.SESSIONS, [])
  }

  static addSession(session: ReadingSession): void {
    const sessions = StorageManager.getSessions().slice()
    sessions.unshift(session)
    if (sessions.length > 200) sessions.length = 200
    writeCached(KEYS.SESSIONS, sessions)
  }

  // ============ Downloads / 下载管理 ============

  static getDownloads(): DownloadEntry[] {
    return readCached<DownloadEntry[]>(KEYS.DOWNLOADS, [])
  }

  static saveDownloads(downloads: DownloadEntry[]): void {
    writeCached(KEYS.DOWNLOADS, downloads)
  }

  static getDownload(identifier: ChapterIdentifier): DownloadEntry | null {
    return (
      StorageManager.getDownloads().find(
        (d) =>
          d.sourceKey === identifier.sourceKey &&
          d.mangaKey === identifier.mangaKey &&
          d.chapterKey === identifier.chapterKey,
      ) || null
    )
  }

  static getDownloadStatus(identifier: ChapterIdentifier): DownloadStatus {
    const dl = StorageManager.getDownload(identifier)
    return dl?.status || DownloadStatus.Pending
  }

  static addDownload(entry: DownloadEntry): void {
    const downloads = StorageManager.getDownloads()
    const idx = downloads.findIndex((d) => d.id === entry.id)
    const next = downloads.slice()
    if (idx >= 0) {
      next[idx] = entry
    } else {
      next.unshift(entry)
    }
    writeCached(KEYS.DOWNLOADS, next)
  }

  static updateDownload(id: string, update: Partial<DownloadEntry>): void {
    const downloads = StorageManager.getDownloads()
    const idx = downloads.findIndex((d) => d.id === id)
    if (idx < 0) return
    const next = downloads.slice()
    next[idx] = { ...downloads[idx], ...update }
    writeCached(KEYS.DOWNLOADS, next)
  }

  static removeDownload(id: string): void {
    const next = StorageManager.getDownloads().filter((d) => d.id !== id)
    writeCached(KEYS.DOWNLOADS, next)
  }

  // ============ Settings / 设置 ============

  static getReaderSettings(): ReaderSettings {
    const settings = readMerged<ReaderSettings>(KEYS.SETTINGS_READER, DEFAULT_READER_SETTINGS)
    // 兼容旧版：仅有 dualPage 开关时映射到 pageLayout
    if (settings.dualPage && settings.pageLayout === "single") {
      return { ...settings, pageLayout: "double" }
    }
    return settings
  }

  static setReaderSettings(settings: Partial<ReaderSettings>): void {
    const current = StorageManager.getReaderSettings()
    const merged = { ...current, ...settings }
    // 保持 dualPage 与 pageLayout 同步
    if (settings.pageLayout !== undefined && settings.dualPage === undefined) {
      merged.dualPage = settings.pageLayout === "double"
    } else if (settings.dualPage !== undefined && settings.pageLayout === undefined) {
      merged.pageLayout = settings.dualPage ? "double" : "single"
    }
    Storage.set(KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    writeCached(KEYS.SETTINGS_READER, merged)
  }

  static getGeneralSettings(): GeneralSettings {
    const settings = readMerged<GeneralSettings>(KEYS.SETTINGS_GENERAL, DEFAULT_GENERAL_SETTINGS)
    if (settings.translationTarget !== "zh-Hans" && settings.translationTarget !== "zh-Hant") {
      return { ...settings, translationTarget: "zh-Hans" }
    }
    return settings
  }

  static setGeneralSettings(settings: Partial<GeneralSettings>): void {
    const merged = { ...StorageManager.getGeneralSettings(), ...settings }
    Storage.set(KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    writeCached(KEYS.SETTINGS_GENERAL, merged)
  }

  static getChapterSortSettings(): ChapterSortSettings {
    return readMerged<ChapterSortSettings>(KEYS.CHAPTER_SORT, DEFAULT_CHAPTER_SORT_SETTINGS)
  }

  static setChapterSortSettings(settings: Partial<ChapterSortSettings>): void {
    const merged = { ...StorageManager.getChapterSortSettings(), ...settings }
    Storage.set(KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    writeCached(KEYS.CHAPTER_SORT, merged)
  }

  static getSettingsUpdatedAt(): number {
    const raw = Storage.get<string>(KEYS.SETTINGS_UPDATED_AT)
    const n = raw != null ? Number(raw) : 0
    return Number.isFinite(n) ? n : 0
  }

  static setSettingsUpdatedAt(at: number): void {
    Storage.set(KEYS.SETTINGS_UPDATED_AT, String(at))
  }

  // ============ 旧源 ID 迁移 ============

  /** 对已不在外部源列表里的旧源 ID，按后缀（如 .jmcomic）唯一匹配当前已安装源。 */
  static getSourceAliasMap(sourceIds?: Iterable<string>): Record<string, string> {
    const aliases: Record<string, string> = {}
    if (!sourceIds) return aliases
    const active = StorageManager.getExternalSources()
      .map((s) => String(s?.id || ""))
      .filter(Boolean)
    if (active.length === 0) return aliases
    const activeSet = new Set(active)
    const bySuffix = new Map<string, string[]>()
    for (const id of active) {
      const sfx = sourceIdSuffix(id)
      const arr = bySuffix.get(sfx)
      if (arr) arr.push(id)
      else bySuffix.set(sfx, [id])
    }
    for (const raw of sourceIds) {
      const id = String(raw || "")
      if (!id || activeSet.has(id)) continue
      const candidates = bySuffix.get(sourceIdSuffix(id)) || []
      if (candidates.length === 1) aliases[id] = candidates[0]
    }
    return aliases
  }

  static resolveSourceAlias(sourceId: string, aliasMap?: Record<string, string>): string {
    if (!sourceId) return sourceId
    const map = aliasMap || StorageManager.getSourceAliasMap([sourceId])
    return map[sourceId] || sourceId
  }

  /** 把指向已移除源的书架、历史、进度、会话、下载与详情缓存迁移到当前可用的同名源。 */
  static migrateOrphanSourceIds(): number {
    let migrated = 0
    try {
      const external = StorageManager.getExternalSources()
      if (!Array.isArray(external) || external.length === 0) return 0
      const library = readCached<MangaInfo[]>(KEYS.LIBRARY, [])
      const history = readCached<HistoryEntry[]>(KEYS.HISTORY, [])
      const removedLib = readCached<Record<string, number>>(KEYS.LIBRARY_REMOVED, {})
      const downloads = readCached<DownloadEntry[]>(KEYS.DOWNLOADS, [])
      const sessions = readCached<ReadingSession[]>(KEYS.SESSIONS, [])
      const progressEntries = StorageManager.exportProgressEntries()

      const candidateIds = new Set<string>()
      if (Array.isArray(library)) library.forEach((m) => { if (m?.sourceId) candidateIds.add(m.sourceId) })
      if (Array.isArray(history)) history.forEach((h) => { if (h?.sourceId) candidateIds.add(h.sourceId) })
      Object.keys(progressEntries).forEach((rel) => {
        const sep = rel.indexOf(":")
        if (sep > 0) candidateIds.add(rel.slice(0, sep))
      })
      Object.keys(removedLib || {}).forEach((key) => {
        const sep = key.indexOf(":")
        if (sep > 0) candidateIds.add(key.slice(0, sep))
      })
      if (Array.isArray(downloads)) downloads.forEach((d) => { if (d?.sourceKey) candidateIds.add(d.sourceKey) })
      if (Array.isArray(sessions)) sessions.forEach((s) => { const sk = s?.chapterIdentifier?.sourceKey; if (sk) candidateIds.add(sk) })

      const aliases = StorageManager.getSourceAliasMap(candidateIds)
      if (Object.keys(aliases).length === 0) return 0
      const mapSource = (id: string): string => aliases[id] || id
      let anyChanged = false
      const detailMigrations = new Map<string, { sourceKey: string; mangaKey: string; newSourceKey: string }>()

      const mergedLibrary: MangaInfo[] = []
      const libIndex = new Map<string, number>()
      let libraryChanged = false
      for (const item of Array.isArray(library) ? library : []) {
        if (!item) continue
        const newSource = item.sourceId ? mapSource(item.sourceId) : item.sourceId
        const nextItem: MangaInfo = newSource !== item.sourceId ? { ...item, sourceId: newSource } : item
        if (newSource !== item.sourceId) {
          libraryChanged = true
          migrated += 1
          if (item.sourceId && item.mangaId) {
            detailMigrations.set(`${item.sourceId}:${item.mangaId}`, {
              sourceKey: item.sourceId,
              mangaKey: item.mangaId,
              newSourceKey: newSource,
            })
          }
        }
        const key = `${nextItem.sourceId}:${nextItem.mangaId}`
        const existingIdx = libIndex.get(key)
        if (existingIdx == null) {
          libIndex.set(key, mergedLibrary.length)
          mergedLibrary.push(nextItem)
        } else {
          libraryChanged = true
          const cur = mergedLibrary[existingIdx]
          const curAt = cur.updatedAt || 0
          const nextAt = nextItem.updatedAt || 0
          const unread = Math.max(cur.unread || 0, nextItem.unread || 0)
          mergedLibrary[existingIdx] = nextAt >= curAt
            ? { ...cur, ...nextItem, unread }
            : { ...nextItem, ...cur, unread }
        }
      }
      if (libraryChanged) {
        saveStructuredLibrary(mergedLibrary)
        anyChanged = true
      }

      let removedChanged = false
      const nextRemoved: Record<string, number> = { ...(removedLib || {}) }
      for (const key of Object.keys(removedLib || {})) {
        const sep = key.indexOf(":")
        if (sep <= 0) continue
        const oldSource = key.slice(0, sep)
        const newSource = mapSource(oldSource)
        if (newSource === oldSource) continue
        const at = nextRemoved[key]
        delete nextRemoved[key]
        const nextKey = newSource + key.slice(sep)
        if (at != null && (nextRemoved[nextKey] || 0) < at) nextRemoved[nextKey] = at
        removedChanged = true
      }
      if (removedChanged) {
        cache.set(KEYS.LIBRARY_REMOVED, { value: nextRemoved, at: Date.now() })
        Storage.set(KEYS.LIBRARY_REMOVED, JSON.stringify(nextRemoved))
        anyChanged = true
      }

      let historyChanged = false
      const mergedHistory = new Map<string, HistoryEntry>()
      for (const h of Array.isArray(history) ? history : []) {
        if (!h) continue
        const newSource = h.sourceId ? mapSource(h.sourceId) : h.sourceId
        const nextH: HistoryEntry = newSource !== h.sourceId ? { ...h, sourceId: newSource } : h
        if (newSource !== h.sourceId) {
          historyChanged = true
          migrated += 1
          if (h.sourceId && h.mangaId) {
            detailMigrations.set(`${h.sourceId}:${h.mangaId}`, {
              sourceKey: h.sourceId,
              mangaKey: h.mangaId,
              newSourceKey: newSource,
            })
          }
        }
        const key = `${nextH.sourceId}:${nextH.mangaId}:${nextH.chapterId}`
        const cur = mergedHistory.get(key)
        if (!cur || (nextH.dateRead || 0) > (cur.dateRead || 0)) {
          if (cur) historyChanged = true
          mergedHistory.set(key, nextH)
        } else {
          historyChanged = true
        }
      }
      if (historyChanged) {
        const nextHistory = Array.from(mergedHistory.values()).sort(
          (a, b) => (b.dateRead || 0) - (a.dateRead || 0),
        )
        saveStructuredHistory(nextHistory)
        anyChanged = true
      }

      let progressChanged = false
      const nextProgress: Record<string, ChapterProgress> = { ...progressEntries }
      for (const rel of Object.keys(progressEntries)) {
        const sep = rel.indexOf(":")
        if (sep <= 0) continue
        const oldSource = rel.slice(0, sep)
        const newSource = mapSource(oldSource)
        if (newSource === oldSource) continue
        const entry = progressEntries[rel]
        if (!entry) continue
        const newRel = newSource + rel.slice(sep)
        const existing = nextProgress[newRel]
        if (!existing || (existing.updatedAt || 0) <= (entry.updatedAt || 0)) {
          nextProgress[newRel] = entry
        }
        delete nextProgress[rel]
        progressChanged = true
        migrated += 1
        const mangaSep = rel.indexOf(":", sep + 1)
        const mangaKey = mangaSep > sep ? rel.slice(sep + 1, mangaSep) : ""
        if (mangaKey) {
          detailMigrations.set(`${oldSource}:${mangaKey}`, {
            sourceKey: oldSource,
            mangaKey,
            newSourceKey: newSource,
          })
        }
      }
      if (progressChanged) {
        replaceStructuredProgress(nextProgress)
        progressBootstrapped = false
        progressMaps.clear()
        anyChanged = true
      }

      let downloadsChanged = false
      const nextDownloads = (Array.isArray(downloads) ? downloads : []).map((d) => {
        if (!d?.sourceKey) return d
        const ns = mapSource(d.sourceKey)
        if (ns === d.sourceKey) return d
        downloadsChanged = true
        migrated += 1
        return { ...d, sourceKey: ns }
      })
      if (downloadsChanged) {
        saveStructuredDownloads(nextDownloads)
        anyChanged = true
      }

      let sessionsChanged = false
      const nextSessions = (Array.isArray(sessions) ? sessions : []).map((s) => {
        const oldSource = s?.chapterIdentifier?.sourceKey
        if (!oldSource) return s
        const ns = mapSource(oldSource)
        if (ns === oldSource) return s
        sessionsChanged = true
        return { ...s, chapterIdentifier: { ...s.chapterIdentifier, sourceKey: ns } }
      })
      if (sessionsChanged) {
        saveStructuredSessions(nextSessions)
        anyChanged = true
      }

      const defaultSource = readCached<string>(KEYS.DEFAULT_SOURCE, "")
      if (defaultSource && aliases[defaultSource]) {
        const nextDefault = aliases[defaultSource]
        cache.set(KEYS.DEFAULT_SOURCE, { value: nextDefault, at: Date.now() })
        Storage.set(KEYS.DEFAULT_SOURCE, JSON.stringify(nextDefault))
        anyChanged = true
      }

      detailMigrations.forEach((p) => {
        try {
          if (migrateCachedDetail(p.sourceKey, p.mangaKey, p.newSourceKey)) anyChanged = true
        } catch {
          // ignore detail cache migration failure
        }
      })

      if (anyChanged) emit()
    } catch {
      // 迁移失败不影响正常读写
    }
    return migrated
  }

  // ============ 外部源（元数据） ============

  static getExternalSources(): CommunitySourceItem[] {
    return readCached<CommunitySourceItem[]>(KEYS.EXTERNAL_SOURCES, [])
  }

  static getExternalSourcesAddedAt(): Record<string, number> {
    const raw = readCached<Record<string, number>>(KEYS.EXTERNAL_SOURCES_ADDED, {})
    return raw && typeof raw === "object" ? raw : {}
  }

  static getExternalSourcesRemoved(): Record<string, number> {
    const raw = readCached<Record<string, number>>(KEYS.EXTERNAL_SOURCES_REMOVED, {})
    return raw && typeof raw === "object" ? raw : {}
  }

  static addExternalSource(item: CommunitySourceItem): void {
    const list = StorageManager.getExternalSources()
    const idx = list.findIndex((s) => s.id === item.id)
    if (idx >= 0) {
      const next = list.slice()
      next[idx] = { ...list[idx], ...item }
      writeCached(KEYS.EXTERNAL_SOURCES, next)
    } else {
      writeCached(KEYS.EXTERNAL_SOURCES, [...list, item])
    }
    const removed = StorageManager.getExternalSourcesRemoved()
    const wasRemoved = removed[item.id] != null
    if (wasRemoved) {
      const nextRemoved = { ...removed }
      delete nextRemoved[item.id]
      writeCached(KEYS.EXTERNAL_SOURCES_REMOVED, nextRemoved)
    }
    const addedAt = StorageManager.getExternalSourcesAddedAt()
    if (wasRemoved || !addedAt[item.id]) {
      writeCached(KEYS.EXTERNAL_SOURCES_ADDED, { ...addedAt, [item.id]: Date.now() })
    }
    StorageManager.migrateOrphanSourceIds()
  }

  static removeExternalSource(id: string, recordTombstone: boolean = true): void {
    const list = StorageManager.getExternalSources()
    const next = list.filter((s) => s.id !== id)
    if (next.length !== list.length) {
      writeCached(KEYS.EXTERNAL_SOURCES, next)
    }
    if (recordTombstone) {
      const removed = { ...StorageManager.getExternalSourcesRemoved(), [id]: Date.now() }
      writeCached(KEYS.EXTERNAL_SOURCES_REMOVED, removed)
      const addedAt = StorageManager.getExternalSourcesAddedAt()
      if (addedAt[id] != null) {
        const nextAdded = { ...addedAt }
        delete nextAdded[id]
        writeCached(KEYS.EXTERNAL_SOURCES_ADDED, nextAdded)
      }
    }
    StorageManager.migrateOrphanSourceIds()
  }

  static applyExternalSourceSyncState(
    sources: CommunitySourceItem[],
    addedAt: Record<string, number>,
    removed: Record<string, number>,
  ): void {
    writeCached(KEYS.EXTERNAL_SOURCES, sources)
    writeCached(KEYS.EXTERNAL_SOURCES_ADDED, addedAt)
    writeCached(KEYS.EXTERNAL_SOURCES_REMOVED, removed)
    StorageManager.migrateOrphanSourceIds()
  }

  hasExternalSource(id: string): boolean {
    return StorageManager.getExternalSources().some((s) => s.id === id)
  }

  // ============ 外部源列表 URL ============

  static getSourceListUrls(): string[] {
    const raw = readCached<string[]>(KEYS.SOURCE_LIST_URLS, [])
    return Array.isArray(raw) ? raw.filter((u) => typeof u === "string" && !!u) : []
  }

  static addSourceListUrl(url: string): void {
    const target = url.trim()
    if (!target) return
    const list = StorageManager.getSourceListUrls()
    if (list.includes(target)) return
    writeCached(KEYS.SOURCE_LIST_URLS, [...list, target])
  }

  static removeSourceListUrl(url: string): void {
    const next = StorageManager.getSourceListUrls().filter((u) => u !== url)
    writeCached(KEYS.SOURCE_LIST_URLS, next)
  }

  // ============ 默认识源 ============

  static getDefaultSourceId(): string {
    const id = readCached<string>(KEYS.DEFAULT_SOURCE, "")
    if (!id || typeof id !== "string" || id === "mangadex") return ""
    return id
  }

  static setDefaultSourceId(id: string): void {
    writeCached(KEYS.DEFAULT_SOURCE, id)
  }

  // ============ 源置顶 / 禁用 ============

  static getPinnedSourceIds(): string[] {
    const raw = Storage.get<string>(KEYS.PINNED_SOURCES)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : []
    } catch {
      return []
    }
  }

  static togglePinnedSource(id: string): boolean {
    const list = StorageManager.getPinnedSourceIds()
    const has = list.includes(id)
    const next = has ? list.filter((x) => x !== id) : [...list, id]
    writeCached(KEYS.PINNED_SOURCES, next)
    return !has
  }

  static getDisabledSourceIds(): string[] {
    const raw = Storage.get<string>(KEYS.DISABLED_SOURCES)
    if (!raw) return []
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : []
    } catch {
      return []
    }
  }

  static setSourceDisabled(id: string, disabled: boolean): void {
    const list = StorageManager.getDisabledSourceIds()
    const has = list.includes(id)
    if (disabled === has) return
    const next = disabled ? [...list, id] : list.filter((x) => x !== id)
    writeCached(KEYS.DISABLED_SOURCES, next)
  }

  static removeSourceRefs(id: string): void {
    try {
      const pinned = StorageManager.getPinnedSourceIds().filter((x) => x !== id)
      writeCached(KEYS.PINNED_SOURCES, pinned)
      const disabled = StorageManager.getDisabledSourceIds().filter((x) => x !== id)
      writeCached(KEYS.DISABLED_SOURCES, disabled)
    } catch {
      // ignore
    }
  }

  // ============ Source 配置 ============

  static getSourceLanguages(sourceId: string): string[] {
    return readCached<string[]>(`${KEYS.SOURCE_LANGS_PREFIX}${sourceId}_langs`, ["en"])
  }

  static setSourceLanguages(sourceId: string, langs: string[]): void {
    writeCached(`${KEYS.SOURCE_LANGS_PREFIX}${sourceId}_langs`, langs)
  }
}

