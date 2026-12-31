// App layer (调度): directory load state for one book. The shared
// cache/full-load mechanics live in services/chapter-directory;
// this hook decides when to load and what to publish to the UI.

import { useEffect, useRef, useState } from "scripting"
import type { Chapter, ChapterDirectoryCache } from "../domain/types"
import {
  isDirectoryComplete, observeDirectoryLoad,
} from "../services/chapter-directory"

export type ChapterDirectoryController = {
  chapters: Chapter[]
  loading: boolean
  error: string
  retry: () => void
}

export function useChapterDirectory({ bookID, cache, onFirstChapter, onLatestChapter, directoryRevision = 0 }: {
  bookID: number
  cache: ChapterDirectoryCache
  onFirstChapter?: (chapter: Chapter | null) => void
  onLatestChapter?: (number: number | null) => void
  directoryRevision?: number
}): ChapterDirectoryController {
  const cached = cache.get(bookID)
  const complete = cached !== undefined && isDirectoryComplete(cached)
  const [chapters, setChapters] = useState<Chapter[]>(complete ? cached.chapters : [])
  const [loading, setLoading] = useState(!complete)
  const [error, setError] = useState("")
  const active = useRef<ReturnType<typeof observeDirectoryLoad> | null>(null)

  useEffect(() => {
    publishDirectory()
  }, [bookID, directoryRevision])

  useEffect(() => {
    void loadDirectory()
    return () => {
      active.current?.release()
      active.current = null
    }
  }, [bookID])

  function publishDirectory() {
    const directory = cache.get(bookID)
    if (!directory) return
    onFirstChapter?.(directory.pages.get(1)?.[0] ?? null)
    if (!isDirectoryComplete(directory)) return
    setChapters(directory.chapters)
    onLatestChapter?.(directory.chapters[directory.chapters.length - 1]?.number ?? null)
  }

  async function loadDirectory() {
    const current = cache.get(bookID)
    if (active.current || (current && isDirectoryComplete(current))) return

    const load = observeDirectoryLoad(bookID, cache, publishDirectory)
    active.current = load
    setLoading(true)
    setError("")
    try {
      await load.finished
    } catch (cause) {
      if (active.current === load) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      load.release()
      if (active.current === load) {
        active.current = null
        setLoading(false)
      }
    }
  }

  return { chapters, loading, error, retry: () => { void loadDirectory() } }
}
