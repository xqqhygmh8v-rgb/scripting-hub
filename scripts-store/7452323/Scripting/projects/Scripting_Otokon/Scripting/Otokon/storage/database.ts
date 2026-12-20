// ============================================================
// database — SQLite 结构化数据层（书架 / 历史 / 进度 / 会话 / 下载 / 追踪）
// Scripting 的 SQLite API 为异步；对外保持同步内存缓存，
// 写入合并后异步落到 App Group 下按脚本目录隔离的 otokon.db。
// ============================================================

import { Script } from "scripting"
import {
  ChapterProgress,
  DownloadEntry,
  HistoryEntry,
  MangaInfo,
  ReadingSession,
  TrackEntry,
} from "../types/index"

const SCHEMA_VERSION = 1
const LEGACY_SHARED_DB_PATH = FileManager.appGroupDocumentsDirectory + "/otokon.db"

function hasLegacySharedDatabase(): boolean {
  try {
    return FileManager.existsSync(LEGACY_SHARED_DB_PATH)
  } catch {
    return false
  }
}

function stableHash(input: string): string {
  let hash = 2166136261
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

/**
 * 数据库按脚本目录隔离：不同脚本副本、远程重新拉取的实例互不共用书架数据。
 * 路径固定在 App Group 内，脚本更新/重载后仍可复用同一份数据。
 */
function scriptDatabasePath(): string {
  let scriptDir = ""
  try {
    scriptDir = String(Script.directory || "")
  } catch {
    scriptDir = ""
  }
  const key = stableHash(scriptDir || "default")
  const dir = FileManager.appGroupDocumentsDirectory + "/otokon_db/" + key
  try {
    if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
  } catch {
    // 目录已存在或无权限时交给 SQLite.open 报错处理
  }
  return dir + "/otokon.db"
}

const LEGACY_KEYS = {
  LIBRARY: "aidoku_library",
  HISTORY: "aidoku_history",
  DOWNLOADS: "aidoku_downloads",
  SESSIONS: "aidoku_sessions",
  PROGRESS_PREFIX: "aidoku_progress_",
  TRACK_ENTRIES: "aidoku_track_entries",
} as const

interface StructuredState {
  library: MangaInfo[]
  history: HistoryEntry[]
  downloads: DownloadEntry[]
  sessions: ReadingSession[]
  progress: Record<string, ChapterProgress>
  trackEntries: TrackEntry[]
}

const state: StructuredState = {
  library: [],
  history: [],
  downloads: [],
  sessions: [],
  progress: {},
  trackEntries: [],
}

interface SqliteDatabase {
  execute(sql: string, args?: any[]): Promise<void>
  fetchAll<T = any>(sql: string, args?: any[]): Promise<T[]>
  fetchOne<T = any>(sql: string, args?: any[]): Promise<T>
  transaction(steps: { sql: string; args?: any[] }[]): Promise<void>
}

let db: SqliteDatabase | null = null
let initPromise: Promise<void> | null = null
let sqliteReady = false
let flushRunning = false
let pendingProgressClear = false
const pendingTables = new Set<string>()
const pendingProgress = new Map<string, ChapterProgress | null>()

function parseJsonValue<T>(raw: any, fallback: T): T {
  if (raw == null) return fallback
  if (typeof raw !== "string") return raw as T
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function readLegacyArray<T>(key: string): T[] {
  try {
    const parsed = parseJsonValue<any>(Storage.get<string>(key), [])
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function parseProgressRel(rel: string): [string, string, string] | null {
  const sep1 = rel.indexOf(":")
  if (sep1 <= 0) return null
  const sep2 = rel.indexOf(":", sep1 + 1)
  if (sep2 <= sep1) return null
  const sourceKey = rel.slice(0, sep1)
  const mangaKey = rel.slice(sep1 + 1, sep2)
  const chapterKey = rel.slice(sep2 + 1)
  if (!sourceKey || !mangaKey || !chapterKey) return null
  return [sourceKey, mangaKey, chapterKey]
}

function hydrateFromLegacyStorage(): void {
  state.library = readLegacyArray<MangaInfo>(LEGACY_KEYS.LIBRARY)
  state.history = readLegacyArray<HistoryEntry>(LEGACY_KEYS.HISTORY)
  state.downloads = readLegacyArray<DownloadEntry>(LEGACY_KEYS.DOWNLOADS)
  state.sessions = readLegacyArray<ReadingSession>(LEGACY_KEYS.SESSIONS)
  state.trackEntries = readLegacyArray<TrackEntry>(LEGACY_KEYS.TRACK_ENTRIES)
  const progress: Record<string, ChapterProgress> = {}
  try {
    const keys = Storage.keys()
    for (const key of keys) {
      if (!key.startsWith(LEGACY_KEYS.PROGRESS_PREFIX)) continue
      const rel = key.slice(LEGACY_KEYS.PROGRESS_PREFIX.length)
      if (!parseProgressRel(rel)) continue
      const raw = Storage.get<string>(key)
      if (!raw) continue
      try {
        progress[rel] = JSON.parse(raw) as ChapterProgress
      } catch {
        // 忽略损坏条目
      }
    }
  } catch {
    // Storage.keys 不可用时按空进度处理
  }
  state.progress = progress
}

async function loadFromDatabase(): Promise<void> {
  const conn = db
  if (!conn) return
  const library = await conn.fetchAll<{ data: string }>(
    "SELECT data FROM library ORDER BY position ASC",
  )
  state.library = library
    .map((row: { data: string }) => parseJsonValue<MangaInfo>(row.data, null as any))
    .filter(Boolean)
  const history = await conn.fetchAll<{ data: string }>(
    "SELECT data FROM history ORDER BY position ASC",
  )
  state.history = history
    .map((row: { data: string }) => parseJsonValue<HistoryEntry>(row.data, null as any))
    .filter(Boolean)
  const downloads = await conn.fetchAll<{ data: string }>(
    "SELECT data FROM downloads ORDER BY position ASC",
  )
  state.downloads = downloads
    .map((row: { data: string }) => parseJsonValue<DownloadEntry>(row.data, null as any))
    .filter(Boolean)
  const sessions = await conn.fetchAll<{ data: string }>(
    "SELECT data FROM sessions ORDER BY position ASC",
  )
  state.sessions = sessions
    .map((row: { data: string }) => parseJsonValue<ReadingSession>(row.data, null as any))
    .filter(Boolean)
  const track = await conn.fetchAll<{ data: string }>("SELECT data FROM track_entries")
  state.trackEntries = track
    .map((row: { data: string }) => parseJsonValue<TrackEntry>(row.data, null as any))
    .filter(Boolean)
  const progress = await conn.fetchAll<{
    source_id: string
    manga_id: string
    chapter_key: string
    data: string
  }>("SELECT source_id, manga_id, chapter_key, data FROM progress")
  const progressMap: Record<string, ChapterProgress> = {}
  for (const row of progress) {
    const rel = `${row.source_id}:${row.manga_id}:${row.chapter_key}`
    const entry = parseJsonValue<ChapterProgress>(row.data, null as any)
    if (entry) progressMap[rel] = entry
  }
  state.progress = progressMap
}

async function runSteps(steps: { sql: string; args?: any[] }[]): Promise<void> {
  if (!db || steps.length === 0) return
  const chunkSize = 250
  for (let i = 0; i < steps.length; i += chunkSize) {
    await db.transaction(steps.slice(i, i + chunkSize))
  }
}

async function persistTableNow(table: string): Promise<void> {
  const steps: { sql: string; args?: any[] }[] = []
  if (table === "library") {
    steps.push({ sql: "DELETE FROM library" })
    state.library.forEach((item, idx) => {
      if (!item) return
      steps.push({
        sql: "INSERT OR REPLACE INTO library (source_id, manga_id, position, data) VALUES (?, ?, ?, ?)",
        args: [String(item.sourceId || ""), String(item.mangaId || ""), idx, JSON.stringify(item)],
      })
    })
  } else if (table === "history") {
    steps.push({ sql: "DELETE FROM history" })
    state.history.forEach((item, idx) => {
      if (!item) return
      steps.push({
        sql: "INSERT OR REPLACE INTO history (source_id, manga_id, chapter_id, position, data) VALUES (?, ?, ?, ?, ?)",
        args: [
          String(item.sourceId || ""),
          String(item.mangaId || ""),
          String(item.chapterId || ""),
          idx,
          JSON.stringify(item),
        ],
      })
    })
  } else if (table === "downloads") {
    steps.push({ sql: "DELETE FROM downloads" })
    state.downloads.forEach((item, idx) => {
      if (!item) return
      steps.push({
        sql: "INSERT OR REPLACE INTO downloads (position, data) VALUES (?, ?)",
        args: [idx, JSON.stringify(item)],
      })
    })
  } else if (table === "sessions") {
    steps.push({ sql: "DELETE FROM sessions" })
    state.sessions.forEach((item, idx) => {
      if (!item) return
      steps.push({
        sql: "INSERT OR REPLACE INTO sessions (position, data) VALUES (?, ?)",
        args: [idx, JSON.stringify(item)],
      })
    })
  } else if (table === "track_entries") {
    steps.push({ sql: "DELETE FROM track_entries" })
    state.trackEntries.forEach((item) => {
      if (!item) return
      steps.push({
        sql: "INSERT OR REPLACE INTO track_entries (tracker_type, manga_id, source_id, data) VALUES (?, ?, ?, ?)",
        args: [
          String(item.trackerType || ""),
          String(item.mangaId || ""),
          String(item.sourceId || ""),
          JSON.stringify(item),
        ],
      })
    })
  }
  await runSteps(steps)
}

function kickFlush(): void {
  if (!sqliteReady || !db || flushRunning) return
  flushRunning = true
  void (async () => {
    while (pendingTables.size > 0 || pendingProgress.size > 0 || pendingProgressClear) {
      const tables = Array.from(pendingTables)
      pendingTables.clear()
      const progressOps = new Map(pendingProgress)
      pendingProgress.clear()
      const clearProgress = pendingProgressClear
      pendingProgressClear = false
      try {
        for (const table of tables) {
          await persistTableNow(table)
        }
        if (clearProgress || progressOps.size > 0) {
          const steps: { sql: string; args?: any[] }[] = []
          if (clearProgress) steps.push({ sql: "DELETE FROM progress" })
          for (const [rel, entry] of progressOps) {
            const parsed = parseProgressRel(rel)
            if (!parsed) continue
            const [sourceKey, mangaKey, chapterKey] = parsed
            if (entry == null) {
              steps.push({
                sql: "DELETE FROM progress WHERE source_id = ? AND manga_id = ? AND chapter_key = ?",
                args: [sourceKey, mangaKey, chapterKey],
              })
            } else {
              steps.push({
                sql: "INSERT OR REPLACE INTO progress (source_id, manga_id, chapter_key, data) VALUES (?, ?, ?, ?)",
                args: [sourceKey, mangaKey, chapterKey, JSON.stringify(entry)],
              })
            }
          }
          await runSteps(steps)
        }
      } catch {
        // 数据库写入失败时保留内存数据，不阻断正常阅读
      }
    }
    flushRunning = false
    if (pendingTables.size > 0 || pendingProgress.size > 0 || pendingProgressClear) kickFlush()
  })()
}

async function persistAllProgressNow(): Promise<void> {
  if (!db) return
  const steps: { sql: string; args?: any[] }[] = [{ sql: "DELETE FROM progress" }]
  for (const rel of Object.keys(state.progress)) {
    const entry = state.progress[rel]
    const parsed = parseProgressRel(rel)
    if (!entry || !parsed) continue
    const [sourceKey, mangaKey, chapterKey] = parsed
    steps.push({
      sql: "INSERT OR REPLACE INTO progress (source_id, manga_id, chapter_key, data) VALUES (?, ?, ?, ?)",
      args: [sourceKey, mangaKey, chapterKey, JSON.stringify(entry)],
    })
  }
  await runSteps(steps)
}

const CREATE_TABLES = [
  "CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS library (source_id TEXT NOT NULL, manga_id TEXT NOT NULL, position INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (source_id, manga_id))",
  "CREATE TABLE IF NOT EXISTS history (source_id TEXT NOT NULL, manga_id TEXT NOT NULL, chapter_id TEXT NOT NULL, position INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (source_id, manga_id, chapter_id))",
  "CREATE TABLE IF NOT EXISTS progress (source_id TEXT NOT NULL, manga_id TEXT NOT NULL, chapter_key TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (source_id, manga_id, chapter_key))",
  "CREATE TABLE IF NOT EXISTS sessions (position INTEGER PRIMARY KEY, data TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS downloads (position INTEGER PRIMARY KEY, data TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS track_entries (tracker_type TEXT NOT NULL, manga_id TEXT NOT NULL, source_id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY (tracker_type, manga_id, source_id))",
]

export function initDatabase(pathOverride?: string): Promise<void> {
  if (initPromise) return initPromise
  initPromise = (async () => {
    try {
      const api: any = (globalThis as any).SQLite
      if (!api || typeof api.open !== "function") {
        hydrateFromLegacyStorage()
        return
      }
      db = api.open(pathOverride || scriptDatabasePath(), {
        foreignKeysEnabled: true,
        journalMode: "wal",
        busyMode: 5,
        label: "otokon-main",
      }) as SqliteDatabase
      for (const sql of CREATE_TABLES) await db.execute(sql)
      let version = 0
      try {
        const rows = await db.fetchAll<{ value: string }>(
          "SELECT value FROM meta WHERE key = ?",
          ["schema_version"],
        )
        if (rows.length > 0) version = Number(rows[0].value || 0)
      } catch {
        version = 0
      }
      if (version < SCHEMA_VERSION) {
        // 旧共享数据库存在说明该设备此前已迁移过 SQLite，不再从 Storage 回灌旧书架，
        // 避免重新导入脚本时旧数据被自动带出来。
        if (!hasLegacySharedDatabase()) {
          hydrateFromLegacyStorage()
          for (const table of ["library", "history", "downloads", "sessions", "track_entries"]) {
            await persistTableNow(table)
          }
          await persistAllProgressNow()
        }
        await db.execute(
          "INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)",
          ["schema_version", String(SCHEMA_VERSION)],
        )
      } else {
        await loadFromDatabase()
      }
      sqliteReady = true
    } catch {
      sqliteReady = false
      try {
        db = null
      } catch {
        // ignore
      }
      hydrateFromLegacyStorage()
    }
  })()
  return initPromise
}

function writeLegacyTable(key: string, value: any): void {
  try {
    Storage.set(key, JSON.stringify(value))
  } catch {
    // ignore
  }
}

function removeLegacyProgress(rel: string): void {
  try {
    const key = LEGACY_KEYS.PROGRESS_PREFIX + rel
    if (typeof (Storage as any).remove === "function") (Storage as any).remove(key)
    else Storage.set(key, "")
  } catch {
    // ignore
  }
}

function writeLegacyProgress(rel: string, entry: ChapterProgress | null): void {
  try {
    if (!entry) {
      removeLegacyProgress(rel)
      return
    }
    Storage.set(LEGACY_KEYS.PROGRESS_PREFIX + rel, JSON.stringify(entry))
  } catch {
    // ignore
  }
}

export function getStructuredLibrary(): MangaInfo[] {
  return state.library
}

export function saveStructuredLibrary(value: MangaInfo[]): void {
  state.library = Array.isArray(value) ? value : []
  if (sqliteReady) {
    pendingTables.add("library")
    kickFlush()
  } else {
    writeLegacyTable(LEGACY_KEYS.LIBRARY, state.library)
  }
}

export function getStructuredHistory(): HistoryEntry[] {
  return state.history
}

export function saveStructuredHistory(value: HistoryEntry[]): void {
  state.history = Array.isArray(value) ? value : []
  if (sqliteReady) {
    pendingTables.add("history")
    kickFlush()
  } else {
    writeLegacyTable(LEGACY_KEYS.HISTORY, state.history)
  }
}

export function getStructuredDownloads(): DownloadEntry[] {
  return state.downloads
}

export function saveStructuredDownloads(value: DownloadEntry[]): void {
  state.downloads = Array.isArray(value) ? value : []
  if (sqliteReady) {
    pendingTables.add("downloads")
    kickFlush()
  } else {
    writeLegacyTable(LEGACY_KEYS.DOWNLOADS, state.downloads)
  }
}

export function getStructuredSessions(): ReadingSession[] {
  return state.sessions
}

export function saveStructuredSessions(value: ReadingSession[]): void {
  state.sessions = Array.isArray(value) ? value : []
  if (sqliteReady) {
    pendingTables.add("sessions")
    kickFlush()
  } else {
    writeLegacyTable(LEGACY_KEYS.SESSIONS, state.sessions)
  }
}

export function getStructuredProgressEntries(): Record<string, ChapterProgress> {
  return { ...state.progress }
}

export function setStructuredProgress(rel: string, entry: ChapterProgress | null): void {
  if (entry) state.progress[rel] = entry
  else delete state.progress[rel]
  if (sqliteReady) {
    pendingProgress.set(rel, entry)
    kickFlush()
  } else {
    writeLegacyProgress(rel, entry)
  }
}

export function replaceStructuredProgress(entries: Record<string, ChapterProgress>): void {
  state.progress = { ...(entries || {}) }
  if (sqliteReady) {
    pendingProgressClear = true
    pendingProgress.clear()
    for (const rel of Object.keys(state.progress)) {
      pendingProgress.set(rel, state.progress[rel])
    }
    kickFlush()
  } else {
    try {
      const keys = Storage.keys()
      for (const key of keys) {
        if (!key.startsWith(LEGACY_KEYS.PROGRESS_PREFIX)) continue
        removeLegacyProgress(key.slice(LEGACY_KEYS.PROGRESS_PREFIX.length))
      }
    } catch {
      // ignore
    }
    for (const rel of Object.keys(state.progress)) writeLegacyProgress(rel, state.progress[rel])
  }
}

export function getStructuredTrackEntries(): TrackEntry[] {
  return state.trackEntries
}

export function saveStructuredTrackEntries(value: TrackEntry[]): void {
  state.trackEntries = Array.isArray(value) ? value : []
  if (sqliteReady) {
    pendingTables.add("track_entries")
    kickFlush()
  } else {
    writeLegacyTable(LEGACY_KEYS.TRACK_ENTRIES, state.trackEntries)
  }
}

/** 备份恢复后：从旧版 Storage 结构导入并替换 SQLite 数据。 */
export function importStructuredDataFromLegacyStorage(): void {
  hydrateFromLegacyStorage()
  if (!sqliteReady) return
  pendingTables.add("library")
  pendingTables.add("history")
  pendingTables.add("downloads")
  pendingTables.add("sessions")
  pendingTables.add("track_entries")
  pendingProgressClear = true
  pendingProgress.clear()
  for (const rel of Object.keys(state.progress)) {
    pendingProgress.set(rel, state.progress[rel])
  }
  kickFlush()
}

export async function flushDatabase(): Promise<void> {
  while (flushRunning || pendingTables.size > 0 || pendingProgress.size > 0 || pendingProgressClear) {
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 20))
  }
}

