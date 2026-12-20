// ============================================================
// backup — 备份导出 / 从文件恢复（JSON 快照）+ 自动备份（按分类）
// ============================================================

import { StorageManager } from "../storage/StorageManager"
import { TrackerManager } from "../tracking/tracker"

const BACKUP_VERSION = 2
const BACKUP_STRUCTURE_VERSION = 2
const SKIP_KEYS = new Set(["aidoku_icloud_sync_meta"])
const AUTO_BACKUP_META_KEY = "aidoku_auto_backup_meta"
const AUTO_BACKUP_KEEP = 5

export type BackupCategory =
  | "library"
  | "progress"
  | "history"
  | "settings"
  | "sources"
  | "tracking"
  | "downloads"
  | "sessions"

export const BACKUP_CATEGORY_OPTIONS: { value: BackupCategory; label: string }[] = [
  { value: "library", label: "书架与分类" },
  { value: "progress", label: "章节阅读进度" },
  { value: "history", label: "阅读历史" },
  { value: "settings", label: "阅读与通用设置" },
  { value: "sources", label: "外部源与源列表" },
  { value: "tracking", label: "追踪条目与登录" },
  { value: "downloads", label: "下载记录" },
  { value: "sessions", label: "阅读会话" },
]

export function backupCategoryOf(key: string): BackupCategory | null {
  if (key === "aidoku_library" || key === "aidoku_library_removed" || key === "aidoku_library_categories") return "library"
  if (key.startsWith("aidoku_progress_")) return "progress"
  if (key === "aidoku_history") return "history"
  if (
    key === "aidoku_reader_settings" ||
    key === "aidoku_general_settings" ||
    key === "aidoku_chapter_sort" ||
    key === "aidoku_settings_updated_at"
  ) {
    return "settings"
  }
  if (
    key.startsWith("aidoku_external_sources") ||
    key === "aidoku_source_list_urls" ||
    key === "aidoku_default_source" ||
    key === "aidoku_local_folders" ||
    key === "aidoku_pinned_sources" ||
    key === "aidoku_disabled_sources" ||
    key.startsWith("aidoku_source_")
  ) {
    return "sources"
  }
  if (
    key === "aidoku_tracker_auth" ||
    key === "aidoku_track_entries" ||
    key === "aidoku_tracker_relogin"
  ) {
    return "tracking"
  }
  if (key === "aidoku_downloads") return "downloads"
  if (key === "aidoku_sessions") return "sessions"
  return null
}

export interface BackupSummary {
  exportedAt: number
  entries: number
}

export function buildBackupJson(categories?: BackupCategory[]): string {
  const entries: Record<string, string> = {}
  let keys: string[] = []
  try {
    keys = Storage.keys()
  } catch {
    keys = []
  }
  const allowed = categories ? new Set(categories) : null
  for (const key of keys) {
    if (!key || !key.startsWith("aidoku_") || SKIP_KEYS.has(key)) continue
    if (allowed) {
      const cat = backupCategoryOf(key)
      if (!cat || !allowed.has(cat)) continue
    }
    try {
      const value = Storage.get<string>(key)
      if (typeof value === "string") entries[key] = value
    } catch {
      // ignore bad entries
    }
  }
  const allow = (cat: BackupCategory) => !allowed || allowed.has(cat)
  if (allow("library")) {
    entries["aidoku_library"] = JSON.stringify(StorageManager.getLibrary())
    entries["aidoku_library_removed"] = JSON.stringify(StorageManager.getLibraryRemoved())
  }
  if (allow("history")) {
    entries["aidoku_history"] = JSON.stringify(StorageManager.getHistory())
  }
  if (allow("downloads")) {
    entries["aidoku_downloads"] = JSON.stringify(StorageManager.getDownloads())
  }
  if (allow("sessions")) {
    entries["aidoku_sessions"] = JSON.stringify(StorageManager.getSessions())
  }
  if (allow("progress")) {
    for (const key of Object.keys(entries)) {
      if (key.startsWith("aidoku_progress_")) delete entries[key]
    }
    const progress = StorageManager.exportProgressEntries()
    for (const rel of Object.keys(progress)) {
      entries["aidoku_progress_" + rel] = JSON.stringify(progress[rel])
    }
  }
  if (allow("tracking")) {
    entries["aidoku_track_entries"] = JSON.stringify(TrackerManager.getTrackEntries())
  }
  return JSON.stringify({
    app: "Otokon",
    version: BACKUP_VERSION,
    structureVersion: BACKUP_STRUCTURE_VERSION,
    schemaVersion: BACKUP_STRUCTURE_VERSION,
    exportedAt: Date.now(),
    categories: allowed ? Array.from(allowed) : BACKUP_CATEGORY_OPTIONS.map((o) => o.value),
    libraryCategories:
      !allowed || allowed.has("library") ? StorageManager.getLibraryCategories() : [],
    sessions: !allowed || allowed.has("sessions") ? StorageManager.getSessions() : [],
    trackEntries: !allowed || allowed.has("tracking") ? TrackerManager.getTrackEntries() : [],
    settings:
      !allowed || allowed.has("settings")
        ? {
            readerSettings: StorageManager.getReaderSettings(),
            generalSettings: StorageManager.getGeneralSettings(),
            chapterSortSettings: StorageManager.getChapterSortSettings(),
          }
        : undefined,
    entries,
  })
}

export async function exportBackupFile(categories?: BackupCategory[]): Promise<string> {
  const json = buildBackupJson(categories)
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  const name = `OtokonBackup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.json`
  const data = Data.fromRawString(json, "utf-8")
  if (!data) throw new Error("生成备份数据失败")
  const exported = await DocumentPicker.exportFiles({ files: [{ data, name }] })
  if (!exported || exported.length === 0) throw new Error("已取消导出")
  return exported[0]
}

export async function pickBackupFile(): Promise<string | null> {
  const picked = await DocumentPicker.pickFiles()
  if (!picked || picked.length === 0) return null
  const path = String(picked[0])
  const json = FileManager.readAsStringSync(path)
  if (!json) throw new Error("读取备份文件失败")
  return json
}

export function restoreBackupJson(json: string): BackupSummary {
  let parsed: any
  try {
    parsed = JSON.parse(json)
  } catch {
    throw new Error("备份文件不是有效的 JSON")
  }
  // 兼容旧版备份 app 字段（"Aidoku"），新备份一律写入 "Otokon"
  if (!parsed || (parsed.app !== "Otokon" && parsed.app !== "Aidoku") || !parsed.entries || typeof parsed.entries !== "object") {
    throw new Error("不是 Otokon 备份文件")
  }
  if (Number(parsed.version || 1) > BACKUP_VERSION) {
    throw new Error("备份版本过新，当前版本无法恢复")
  }
  const entries: Record<string, any> = parsed.entries
  // 新版结构化备份兼容：顶层字段回填到 Storage 条目
  if (Array.isArray(parsed.libraryCategories) && !("aidoku_library_categories" in entries)) {
    entries.aidoku_library_categories = JSON.stringify(parsed.libraryCategories)
  }
  if (Array.isArray(parsed.sessions) && !("aidoku_sessions" in entries)) {
    entries.aidoku_sessions = JSON.stringify(parsed.sessions)
  }
  if (Array.isArray(parsed.trackEntries) && !("aidoku_track_entries" in entries)) {
    entries.aidoku_track_entries = JSON.stringify(parsed.trackEntries)
  }
  if (parsed.settings && typeof parsed.settings === "object") {
    if (parsed.settings.readerSettings && !("aidoku_reader_settings" in entries)) {
      entries.aidoku_reader_settings = JSON.stringify(parsed.settings.readerSettings)
    }
    if (parsed.settings.generalSettings && !("aidoku_general_settings" in entries)) {
      entries.aidoku_general_settings = JSON.stringify(parsed.settings.generalSettings)
    }
    if (parsed.settings.chapterSortSettings && !("aidoku_chapter_sort" in entries)) {
      entries.aidoku_chapter_sort = JSON.stringify(parsed.settings.chapterSortSettings)
    }
  }
  try {
    const existing = Storage.keys()
    for (const key of existing) {
      if (!key || !key.startsWith("aidoku_") || SKIP_KEYS.has(key)) continue
      if (key === AUTO_BACKUP_META_KEY) continue
      if (!(key in entries)) {
        try {
          if (typeof (Storage as any).remove === "function") (Storage as any).remove(key)
          else Storage.set(key, "")
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
  let restored = 0
  for (const key of Object.keys(entries)) {
    if (!key.startsWith("aidoku_") || SKIP_KEYS.has(key)) continue
    const value = entries[key]
    if (typeof value !== "string") continue
    try {
      Storage.set(key, value)
      restored += 1
    } catch {
      // ignore
    }
  }
  StorageManager.reloadFromStorage()
  return { exportedAt: Number(parsed.exportedAt || 0), entries: restored }
}

// ============ 自动备份 ============

export interface AutoBackupMeta {
  lastBackupAt: number
  lastPath?: string
}

export function getAutoBackupMeta(): AutoBackupMeta {
  try {
    const raw = Storage.get<string>(AUTO_BACKUP_META_KEY)
    if (!raw) return { lastBackupAt: 0 }
    const parsed = JSON.parse(raw)
    return {
      lastBackupAt: Number(parsed?.lastBackupAt) || 0,
      lastPath: typeof parsed?.lastPath === "string" ? parsed.lastPath : undefined,
    }
  } catch {
    return { lastBackupAt: 0 }
  }
}

function autoBackupDir(): string {
  return `${FileManager.appGroupDocumentsDirectory}/otokon_backups`
}

export async function runAutoBackup(
  force: boolean = false,
): Promise<{ ok: boolean; path?: string; reason?: string }> {
  try {
    const settings = StorageManager.getGeneralSettings()
    if (!force && settings.autoBackupEnabled === false) {
      return { ok: false, reason: "自动备份未开启" }
    }
    const intervalDays = Math.max(1, Number(settings.autoBackupIntervalDays) || 1)
    const meta = getAutoBackupMeta()
    if (!force && meta.lastBackupAt > 0 && Date.now() - meta.lastBackupAt < intervalDays * 86400000) {
      return { ok: false, reason: "尚未到备份间隔" }
    }
    const dir = autoBackupDir()
    try {
      if (!FileManager.existsSync(dir)) FileManager.createDirectorySync(dir, true)
    } catch {
      // ignore
    }
    const selected = Array.isArray(settings.autoBackupCategories)
      ? (settings.autoBackupCategories as BackupCategory[])
      : undefined
    const categories = selected !== undefined ? selected : undefined
    const json = buildBackupJson(categories)
    const now = new Date()
    const pad = (n: number) => String(n).padStart(2, "0")
    const name = `Otokon-AutoBackup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}.json`
    const path = `${dir}/${name}`
    await FileManager.writeAsString(path, json)
    // 保留最近若干份自动备份
    try {
      const files = await FileManager.readDirectory(dir)
      const backups = files.filter((f) => f.endsWith(".json")).sort()
      while (backups.length > AUTO_BACKUP_KEEP) {
        const old = backups.shift()
        if (old) {
          try {
            FileManager.removeSync(old)
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore pruning failures
    }
    Storage.set(
      AUTO_BACKUP_META_KEY,
      JSON.stringify({ lastBackupAt: Date.now(), lastPath: path }),
    )
    return { ok: true, path }
  } catch (e: any) {
    return { ok: false, reason: String(e?.message || e || "自动备份失败") }
  }
}

export async function maybeAutoBackup(): Promise<void> {
  try {
    const settings = StorageManager.getGeneralSettings()
    if (settings.autoBackupEnabled === false) return
    const meta = getAutoBackupMeta()
    const intervalDays = Math.max(1, Number(settings.autoBackupIntervalDays) || 1)
    if (meta.lastBackupAt > 0 && Date.now() - meta.lastBackupAt < intervalDays * 86400000) return
    await runAutoBackup(false)
  } catch {
    // ignore auto backup failures
  }
}
