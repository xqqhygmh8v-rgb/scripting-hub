// App layer (调度): reading-progress recording and debounced saving.
// Persistence itself stays in the reading-history service.

import { useObservable, useRef } from "scripting"
import type { Comic, ReaderPage, ReadingRecord } from "../domain/types"
import { saveReadingRecord } from "../reading-history"
import type { ReaderCache } from "../services/reader-image-cache"

export type ReaderProgress = {
  warning: { value: string; setValue: (value: string) => void }
  save: () => void
  recordVisiblePage: (page: ReaderPage) => void
  scheduleSave: () => void
  cancelScheduledSave: () => void
  reset: () => void
}

export function useReaderProgress({ book, cache, mounted, moving }: {
  book: Comic
  cache: ReaderCache
  mounted: { current: boolean }
  moving: { current: boolean }
}): ReaderProgress {
  const warning = useObservable("")
  const last = useRef<ReadingRecord | null>(null)
  const lastSaved = useRef("")
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  function save() {
    clearTimeout(saveTimer.current)
    saveTimer.current = undefined
    if (!last.current) return
    const key = `${last.current.chapter.id}:${last.current.page}`
    if (key === lastSaved.current) return
    try {
      saveReadingRecord(last.current)
      lastSaved.current = key
      if (mounted.current && warning.value) warning.setValue("")
    } catch {
      if (mounted.current) warning.setValue("阅读进度保存失败。")
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer.current)
    if (last.current) saveTimer.current = setTimeout(save, 850)
  }

  function recordVisiblePage(page: ReaderPage) {
    if (!cache.images.has(page.url)) return
    if (last.current?.chapter.id === page.chapter.id && last.current.page === page.number) return
    last.current = { book, chapter: page.chapter, page: page.number, pageCount: page.count, readAt: Date.now() }
    if (!moving.current) scheduleSave()
  }

  return {
    warning,
    save,
    recordVisiblePage,
    scheduleSave,
    cancelScheduledSave: () => clearTimeout(saveTimer.current),
    reset: () => { last.current = null },
  }
}
