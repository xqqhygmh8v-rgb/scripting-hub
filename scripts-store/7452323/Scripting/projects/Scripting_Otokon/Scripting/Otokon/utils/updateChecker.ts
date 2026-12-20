// ============================================================
// updateChecker — 书架更新检查
// ============================================================

import {
  ContentRating,
  Manga,
  MangaStatus,
  Viewer,
} from "../types/index"
import { StorageManager } from "../storage/StorageManager"
import { ensureWasmSource } from "../sources/wasmSource"
import { getCachedDetail, saveCachedDetail } from "./detailCache"
import { logError, logInfo } from "./logger"

const LAST_CHECK_KEY = "aidoku_last_update_check"

export interface UpdateCheckResult {
  checked: number
  updated: number
  newChapters: number
  errors: number
}

function infoToManga(info: { sourceId: string; mangaId: string; title?: string; coverUrl?: string }): Manga {
  return {
    sourceKey: info.sourceId,
    key: info.mangaId,
    title: info.title || info.mangaId,
    cover: info.coverUrl,
    status: MangaStatus.Unknown,
    contentRating: ContentRating.Safe,
    viewer: Viewer.Default,
  }
}

export async function checkLibraryUpdates(
  onProgress?: (done: number, total: number, title: string) => void,
): Promise<UpdateCheckResult> {
  const library = StorageManager.getLibrary()
  const result: UpdateCheckResult = { checked: 0, updated: 0, newChapters: 0, errors: 0 }
  let skipTitles: string[] = []
  let excludedCategories: number[] = []
  try {
    const general = StorageManager.getGeneralSettings()
    skipTitles = Array.isArray(general.librarySkipTitles) ? general.librarySkipTitles : []
    excludedCategories = Array.isArray(general.libraryExcludedCategories)
      ? general.libraryExcludedCategories
      : []
  } catch {
    skipTitles = []
    excludedCategories = []
  }
  for (let i = 0; i < library.length; i++) {
    const info = library[i]
    onProgress?.(i, library.length, info.title || info.mangaId)
    try {
      // 跳过更新项（对齐官方 Library.skipTitles）
      if (skipTitles.includes("hasUnread") && (info.unread || 0) > 0) continue
      if (info.category != null && excludedCategories.includes(info.category)) continue
      if (skipTitles.includes("completed") && info.category === 2) continue
      if (skipTitles.includes("notStarted")) {
        const hasHistory = StorageManager.getHistory().some(
          (h) => h.sourceId === info.sourceId && h.mangaId === info.mangaId,
        )
        const map = StorageManager.getProgressMap(info.sourceId, info.mangaId)
        if (!hasHistory && map.size === 0) continue
      }
      const source = await ensureWasmSource(info.sourceId)
      const manga = infoToManga(info)
      const details = await source.getMangaDetails(manga)
      const chapters = await source.getChapterList(manga)
      const previous = getCachedDetail(info.sourceId, info.mangaId)
      const known = new Set((previous?.chapters || []).map((c) => c.key))
      const added = chapters.filter((c) => !known.has(c.key)).length
      result.checked += 1
      if (chapters.length > 0) {
        saveCachedDetail(info.sourceId, info.mangaId, { ...manga, ...details }, chapters)
      }
      if (added > 0) {
        result.updated += 1
        result.newChapters += added
        StorageManager.updateLibraryManga(info.sourceId, info.mangaId, {
          unread: (info.unread || 0) + added,
          title: details.title || info.title,
          coverUrl: details.cover || info.coverUrl,
          lastUpdated: Date.now(),
        })
        logInfo("更新", `${info.title || info.mangaId} 新增 ${added} 章`)
      }
    } catch (e: any) {
      result.errors += 1
      logError("更新", `${info.title || info.mangaId}：${String(e?.message || e)}`)
    }
    await new Promise<void>((resolve) => setTimeout(() => resolve(), 0))
  }
  onProgress?.(library.length, library.length, "")
  try {
    Storage.set(LAST_CHECK_KEY, String(Date.now()))
  } catch {
    // ignore
  }
  if (result.newChapters > 0) {
    try {
      const general = StorageManager.getGeneralSettings()
      if (general.newChapterNotifications !== false) {
        await Notification.schedule({
          title: "Otokon 新章节提醒",
          body: `${result.updated} 部漫画有更新，共 ${result.newChapters} 个新章节`,
          threadIdentifier: "otokon-updates",
        })
      }
    } catch (e: any) {
      logError("通知", String(e?.message || e))
    }
  }
  return result
}

export function getLastUpdateCheck(): number {
  try {
    const raw = Storage.get<string>(LAST_CHECK_KEY)
    const n = raw ? Number(raw) : 0
    return Number.isFinite(n) ? n : 0
  } catch {
    return 0
  }
}

export async function maybeAutoCheckUpdates(
  onProgress?: (done: number, total: number, title: string) => void,
): Promise<UpdateCheckResult | null> {
  try {
    const settings = StorageManager.getGeneralSettings()
    const intervalHours = Math.max(1, Number(settings.updateInterval || 6))
    const last = getLastUpdateCheck()
    if (last > 0 && Date.now() - last < intervalHours * 3600 * 1000) return null
    if (StorageManager.getLibrary().length === 0) return null
    if (settings.updateOnlyOnWifi) {
      try {
        const state: any = await (Device as any).getNetworkState()
        const ifaces: string[] = Array.isArray(state?.interfaces) ? state.interfaces : []
        if (ifaces.length > 0 && !ifaces.includes("wifi")) return null
      } catch {
        // 无法检测网络时不阻止
      }
    }
    return await checkLibraryUpdates(onProgress)
  } catch {
    return null
  }
}
