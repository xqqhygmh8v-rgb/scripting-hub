// Service: chapter directory cache, indexing and shared full-load.
// Detail and reader share one cache/load per book; UI only renders
// the chapters the app layer publishes.

import { fetchChapterPage } from "../catalog"
import type {
  Chapter, ChapterDirectory, ChapterDirectoryCache,
} from "../domain/types"

const MAX_CONCURRENT_PAGES = 3

function updateDirectoryIndex(directory: ChapterDirectory) {
  const chapters: Chapter[] = []
  const index: ChapterDirectory["index"] = new Map()
  const pages = [...directory.pages.entries()].sort(([left], [right]) => left - right)
  for (const [page, rows] of pages) {
    for (const row of rows) {
      if (index.has(row.id)) continue
      index.set(row.id, { offset: chapters.length, page })
      chapters.push(row)
    }
  }
  directory.chapters = chapters
  directory.index = index
}

export function getChapters(bookID: number, cache: ChapterDirectoryCache): Chapter[] {
  return cache.get(bookID)?.chapters ?? []
}

export function getAdjacentChapter(
  bookID: number, cache: ChapterDirectoryCache, current: Chapter, direction: -1 | 1,
): Chapter | undefined {
  const directory = cache.get(bookID)
  const currentIndex = directory?.index.get(current.id)
  if (!directory || !currentIndex) return undefined
  const next = directory.chapters[currentIndex.offset + direction]
  const nextIndex = next && directory.index.get(next.id)
  if (!nextIndex) return undefined
  for (let page = Math.min(currentIndex.page, nextIndex.page) + 1; page < Math.max(currentIndex.page, nextIndex.page); page++) {
    if (!directory.pages.has(page)) return undefined
  }
  return next
}

export function getPendingNextPage(bookID: number, cache: ChapterDirectoryCache, chapter: Chapter): number | undefined {
  const directory = cache.get(bookID)
  if (!directory) return 1
  if (getAdjacentChapter(bookID, cache, chapter, 1)) return undefined
  const page = directory.index.get(chapter.id)?.page
  for (let missing = page === undefined ? 1 : page + 1; missing <= directory.totalPage; missing++) {
    if (!directory.pages.has(missing)) return missing
  }
  return undefined
}

export async function readDirectoryPage(
  bookID: number, cache: ChapterDirectoryCache, page: number, signal: AbortSignal,
) {
  const { totalPage, chapters } = await fetchChapterPage(bookID, page, signal)
  if (signal.aborted) return
  let directory = cache.get(bookID)
  if (!directory) {
    directory = { totalPage, pages: new Map(), chapters: [], index: new Map() }
    cache.set(bookID, directory)
  }
  if (page === 1) directory.totalPage = totalPage
  directory.pages.set(page, chapters)
  updateDirectoryIndex(directory)
}

export function isDirectoryComplete(directory: ChapterDirectory): boolean {
  return missingDirectoryPages(directory).length === 0
}

function missingDirectoryPages(directory: ChapterDirectory): number[] {
  const pages: number[] = []
  for (let page = 1; page <= Math.max(1, directory.totalPage); page++) {
    if (!directory.pages.has(page)) pages.push(page)
  }
  return pages
}

type DirectoryLoad = {
  controller: AbortController
  observers: Set<() => void>
  finished: Promise<void>
}

const directoryLoads = new WeakMap<ChapterDirectoryCache, Map<number, DirectoryLoad>>()

async function loadAllPages(
  bookID: number, cache: ChapterDirectoryCache, signal: AbortSignal, publish: () => void,
) {
  if (signal.aborted) return
  if (!cache.get(bookID)?.pages.has(1)) {
    await readDirectoryPage(bookID, cache, 1, signal)
    if (signal.aborted) return
    publish()
  }

  const directory = cache.get(bookID)
  if (!directory) return
  const pending = missingDirectoryPages(directory)
  for (let offset = 0; offset < pending.length && !signal.aborted; offset += MAX_CONCURRENT_PAGES) {
    const batch = pending.slice(offset, offset + MAX_CONCURRENT_PAGES).filter(page => !directory.pages.has(page))
    const results = await Promise.allSettled(batch.map(page => fetchChapterPage(bookID, page, signal)))
    if (signal.aborted) return
    results.forEach((result, index) => {
      if (result.status === "fulfilled") directory.pages.set(batch[index], result.value.chapters)
    })
    updateDirectoryIndex(directory)
    publish()
  }
  if (signal.aborted) return
  const remaining = missingDirectoryPages(directory)
  if (remaining.length) throw new Error(`第 ${remaining.join("、")} 页加载失败。`)
}

export function observeDirectoryLoad(bookID: number, cache: ChapterDirectoryCache, publish: () => void) {
  let byBook = directoryLoads.get(cache)
  if (!byBook) {
    byBook = new Map()
    directoryLoads.set(cache, byBook)
  }
  const loads = byBook
  let load = loads.get(bookID)
  if (!load) {
    const controller = new AbortController()
    const observers = new Set<() => void>()
    const finished = Promise.resolve().then(() =>
      loadAllPages(bookID, cache, controller.signal, () => observers.forEach(update => update())),
    ).finally(() => {
      if (loads.get(bookID)?.controller === controller) loads.delete(bookID)
    })
    load = { controller, observers, finished }
    loads.set(bookID, load)
  }

  const joined = load
  joined.observers.add(publish)
  return {
    finished: joined.finished,
    release() {
      joined.observers.delete(publish)
      if (joined.observers.size === 0 && loads.get(bookID) === joined) {
        loads.delete(bookID)
        joined.controller.abort()
      }
    },
  }
}
