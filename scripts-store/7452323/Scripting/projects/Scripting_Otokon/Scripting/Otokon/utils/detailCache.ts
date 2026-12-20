// ============================================================
// detailCache — 详情与章节的持久化本地缓存
// 命中后直接显示，不自动联网；只有手动刷新才会重新请求并覆盖
// ============================================================

import { Manga, Chapter } from "../types/index"

export interface DetailCacheEntry {
  manga: Manga
  chapters: Chapter[]
  savedAt: number
}

const CACHE_DIR = FileManager.appGroupDocumentsDirectory + "/aidoku_detail_cache"
let dirReady = false
const memory = new Map<string, DetailCacheEntry>()

function keyOf(sourceKey: string, mangaKey: string): string {
  return `${sourceKey}:${mangaKey}`
}

function hashKey(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")
}

function ensureDir(): boolean {
  if (dirReady) return true
  try {
    if (!FileManager.existsSync(CACHE_DIR)) {
      FileManager.createDirectorySync(CACHE_DIR, true)
    }
    dirReady = true
    return true
  } catch {
    return false
  }
}

function filePathFor(sourceKey: string, mangaKey: string): string {
  return CACHE_DIR + "/" + hashKey(keyOf(sourceKey, mangaKey)) + ".json"
}

export function getCachedDetail(sourceKey: string, mangaKey: string): DetailCacheEntry | null {
  const key = keyOf(sourceKey, mangaKey)
  const mem = memory.get(key)
  if (mem) return mem
  try {
    if (!ensureDir()) return null
    const path = filePathFor(sourceKey, mangaKey)
    if (!FileManager.existsSync(path)) return null
    const raw = FileManager.readAsStringSync(path)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && parsed.manga && Array.isArray(parsed.chapters)) {
      const entry: DetailCacheEntry = {
        manga: parsed.manga as Manga,
        chapters: parsed.chapters as Chapter[],
        savedAt: Number(parsed.savedAt || 0),
      }
      memory.set(key, entry)
      return entry
    }
  } catch {
    // 缓存损坏时忽略并重新请求
  }
  return null
}

export function saveCachedDetail(
  sourceKey: string,
  mangaKey: string,
  manga: Manga,
  chapters: Chapter[],
): void {
  const key = keyOf(sourceKey, mangaKey)
  const entry: DetailCacheEntry = {
    manga,
    chapters,
    savedAt: Date.now(),
  }
  memory.set(key, entry)
  try {
    if (!ensureDir()) return
    FileManager.writeAsStringSync(
      filePathFor(sourceKey, mangaKey),
      JSON.stringify({ version: 1, ...entry }),
    )
  } catch {
    // 写入失败不影响当前显示
  }
}

export function clearCachedDetail(sourceKey: string, mangaKey: string): void {
  const key = keyOf(sourceKey, mangaKey)
  memory.delete(key)
  try {
    const path = filePathFor(sourceKey, mangaKey)
    if (FileManager.existsSync(path)) FileManager.removeSync(path)
  } catch {
    // 忽略删除失败
  }
}

/** 将详情缓存从旧源 ID 迁移到新源 ID（保留章节列表与详情）。 */
export function migrateCachedDetail(
  sourceKey: string,
  mangaKey: string,
  newSourceKey: string,
): boolean {
  if (!sourceKey || !mangaKey || !newSourceKey || sourceKey === newSourceKey) return false
  const oldEntry = getCachedDetail(sourceKey, mangaKey)
  if (!oldEntry) return false
  const migratedManga: Manga = { ...oldEntry.manga, sourceKey: newSourceKey }
  const existingNew = getCachedDetail(newSourceKey, mangaKey)
  if (!existingNew || oldEntry.savedAt >= existingNew.savedAt) {
    saveCachedDetail(newSourceKey, mangaKey, migratedManga, oldEntry.chapters)
  }
  clearCachedDetail(sourceKey, mangaKey)
  return true
}
