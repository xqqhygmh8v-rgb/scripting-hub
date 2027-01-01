// services/library.ts — 本地库：收藏 / 历史 / 已读 / 目录缓存，只管持久化。

import type { Chapter, Comic, HistoryEntry } from "../domain/types"

function storageGet<T>(key: string, fallback: T): T {
  try {
    return Storage.get<T>(key) ?? fallback
  } catch {
    return fallback
  }
}

function storageSet(key: string, value: unknown) {
  try {
    Storage.set(key, value)
  } catch {
    // 存储不可用时静默降级，不影响阅读
  }
}

export const Library = {
  favorites(): Comic[] {
    return storageGet<Comic[]>("favorites", [])
  },
  isFavorite(comicId: string): boolean {
    return Library.favorites().some((comic) => comic.id === comicId)
  },
  toggleFavorite(comic: Comic): boolean {
    const list = Library.favorites()
    if (list.some((item) => item.id === comic.id)) {
      storageSet("favorites", list.filter((item) => item.id !== comic.id))
      return false
    }
    storageSet("favorites", [comic, ...list])
    return true
  },
  history(): HistoryEntry[] {
    return storageGet<HistoryEntry[]>("history", [])
  },
  recordHistory(comic: Comic, chapter: Chapter, page = 0) {
    const rest = Library.history().filter((entry) => entry.comic.id !== comic.id)
    storageSet("history", [{ comic, chapter, page, at: Date.now() }, ...rest].slice(0, 50))
    const read = Library.readChapters(comic.id)
    if (!read.includes(chapter.chapterId)) {
      storageSet(`read:${comic.id}`, [...read, chapter.chapterId])
    }
  },
  lastChapter(comicId: string): Chapter | null {
    return Library.history().find((entry) => entry.comic.id === comicId)?.chapter ?? null
  },
  lastEntry(comicId: string): HistoryEntry | null {
    return Library.history().find((entry) => entry.comic.id === comicId) ?? null
  },
  clearHistory() {
    storageSet("history", [])
  },
  removeFavorite(comicId: string) {
    storageSet("favorites", Library.favorites().filter((comic) => comic.id !== comicId))
  },
  readChapters(comicId: string): string[] {
    return storageGet<string[]>(`read:${comicId}`, [])
  },
  recentSearches(): string[] {
    return storageGet<string[]>("recentSearches", [])
  },
  recordSearch(keyword: string) {
    const word = keyword.trim()
    if (!word) return
    const rest = Library.recentSearches().filter((item) => item !== word)
    storageSet("recentSearches", [word, ...rest].slice(0, 10))
  },
  clearSearches() {
    storageSet("recentSearches", [])
  },
  cachedChapters(comicId: string): Chapter[] {
    return storageGet<Chapter[]>(`chapters:${comicId}`, [])
  },
  cacheChapters(comicId: string, chapters: Chapter[]) {
    if (chapters.length > 0) storageSet(`chapters:${comicId}`, chapters)
  },
}
