// App layer (调度): detail loading, directory summary state and the
// open-reader flow (prepare chapter, present reader, refresh history).
// Requests/caches stay in services; rendering stays in the view.

import { Dialog, Navigation, useEffect, useRef, useState } from "scripting"
import { ChapterReader } from "../ChapterReader"
import { fetchBookDetails } from "../catalog"
import type {
  Chapter, ChapterDirectoryCache, Comic, ReaderOpening, ReadingRecord,
} from "../domain/types"
import { ApiError } from "../request"
import {
  getAdjacentChapter, getPendingNextPage, readDirectoryPage,
} from "../services/chapter-directory"
import { ReaderRequests } from "../services/reader-requests"
import type { ReaderCache } from "../services/reader-image-cache"

export type ComicDetailController = {
  display: Comic
  error: string
  firstChapter: Chapter | null
  latestChapter: number | null
  directoryRevision: number
  openingChapterID: number | null
  openingError: string
  retryDetail: () => void
  openReader: (chapter: Chapter, page?: number) => void
  onFirstChapter: (chapter: Chapter | null) => void
  onLatestChapter: (number: number | null) => void
}

export function useComicDetailController({ book, cache, directories, readerCache, progress, refreshHistory }: {
  book: Comic
  cache: Map<number, Comic>
  directories: ChapterDirectoryCache
  readerCache: ReaderCache
  progress?: ReadingRecord
  refreshHistory: () => void
}): ComicDetailController {
  const [detail, setDetail] = useState<Comic | null>(cache.get(book.bookID) ?? null)
  const [error, setError] = useState("")
  const active = useRef<AbortController | null>(null)
  const [firstChapter, setFirstChapter] = useState<Chapter | null>(directories.get(book.bookID)?.pages.get(1)?.[0] ?? null)
  const [directoryLatest, setDirectoryLatest] = useState<number | null>(null)
  const [directoryRevision, setDirectoryRevision] = useState(0)
  const [openingChapterID, setOpeningChapterID] = useState<number | null>(null)
  const [openingError, setOpeningError] = useState("")
  const opening = useRef(false)
  const preparation = useRef<ReaderRequests | null>(null)

  useEffect(() => {
    if (!detail) void loadDetails()
    return () => {
      active.current?.abort()
      active.current = null
      preparation.current?.close()
      preparation.current = null
    }
  }, [book.bookID])

  async function loadDetails() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setError("")
    try {
      const result = await fetchBookDetails(book, controller.signal)
      if (controller.signal.aborted) return
      cache.set(book.bookID, result)
      setDetail(result)
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      if (active.current === controller) active.current = null
    }
  }

  const display = detail ?? book

  async function openReader(chapter: Chapter, page = 1) {
    if (opening.current) return
    opening.current = true
    setOpeningChapterID(chapter.id)
    setOpeningError("")
    const requests = new ReaderRequests(readerCache, display.bookID)
    preparation.current = requests
    try {
      let result: ReaderOpening
      try {
        result = { data: await requests.chapter(chapter) }
      } catch (cause) {
        if (preparation.current === requests && progress?.chapter.id === chapter.id &&
          cause instanceof ApiError && (cause.status === 404 || cause.code === 404)) {
          setOpeningError("上次阅读的章节已不可用，请从目录选择一话。")
          return
        }
        result = { error: cause }
      }
      if (preparation.current !== requests) return
      preparation.current = null
      requests.close()

      await Navigation.present({
        element: <ChapterReader book={display} chapter={chapter} initialPage={page} opening={result} cache={readerCache}
          directoryCache={directories}
          getAdjacent={(current, direction) => getAdjacentChapter(book.bookID, directories, current, direction)}
          getMissingPage={current => getPendingNextPage(book.bookID, directories, current)}
          reloadDirectoryPage={async (directoryPage, signal) => {
            await readDirectoryPage(book.bookID, directories, directoryPage, signal)
            if (!signal.aborted) setDirectoryRevision(revision => revision + 1)
          }} />,
        modalPresentationStyle: "fullScreen",
      })
    } catch (cause) {
      await Dialog.alert({ title: "无法打开阅读器", message: cause instanceof Error ? cause.message : String(cause) })
    } finally {
      if (preparation.current === requests) {
        preparation.current = null
        requests.close()
      }
      opening.current = false
      setOpeningChapterID(null)
      refreshHistory()
    }
  }

  return {
    display,
    error,
    firstChapter,
    latestChapter: directoryLatest ?? display.latestChapter,
    directoryRevision,
    openingChapterID,
    openingError,
    retryDetail: () => { void loadDetails() },
    openReader: (chapter, page) => { void openReader(chapter, page) },
    onFirstChapter: setFirstChapter,
    onLatestChapter: setDirectoryLatest,
  }
}
