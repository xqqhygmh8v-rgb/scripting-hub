// App layer (调度): visible-page tracking, image prioritization and
// next-chapter prefetch policy. Download/decode mechanics stay in
// services/reader-requests.

import { useRef } from "scripting"
import type { Chapter, ReaderPage } from "../domain/types"
import { isTransientRequestError } from "../request"
import type { ReaderRequests } from "../services/reader-requests"

type Observable<T> = { value: T; setValue: (value: T) => void }
type Ref<T> = { current: T }

export type ReaderViewport = {
  visible: Ref<string[]>
  activePage: Ref<ReaderPage | null>
  target: Ref<string | null>
  reachedEnd: Ref<string | null>
  moving: Ref<boolean>
  pageIndex: () => Map<string, number>
  queueChapterImages: (next?: string[]) => void
  prioritize: (ids: string[]) => void
  reportVisible: (ids: string[]) => void
  updateRow: (id: string, update: () => void) => void
  setScrollMoving: (next: boolean) => void
  resetForChapter: () => void
  clearDeferred: () => void
  stopPrefetch: () => void
}

export function useReaderViewport({ pages, selected, requests, mounted, moving, switchingChapter, initialTargetID, recordVisiblePage, scheduleSave, cancelScheduledSave, getAdjacent }: {
  pages: Observable<ReaderPage[]>
  selected: Observable<Chapter>
  requests: ReaderRequests
  mounted: Ref<boolean>
  moving: Ref<boolean>
  switchingChapter: Ref<boolean>
  initialTargetID: string | null
  recordVisiblePage: (page: ReaderPage) => void
  scheduleSave: () => void
  cancelScheduledSave: () => void
  getAdjacent: (chapter: Chapter, direction: -1 | 1) => Chapter | undefined
}): ReaderViewport {
  const deferredRows = useRef(new Map<string, () => void>())
  const visible = useRef<string[]>([])
  const reachedEnd = useRef<string | null>(null)
  const activePage = useRef<ReaderPage | null>(null)
  const indexed = useRef<{ items: ReaderPage[]; byID: Map<string, number> } | null>(null)
  const target = useRef<string | null>(initialTargetID)
  const prefetch = useRef<{ forChapter: number } | null>(null)
  const prefetchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  function pageIndex() {
    const items = pages.value
    if (indexed.current?.items !== items) {
      indexed.current = { items, byID: new Map(items.map((page, index) => [page.id, index])) }
    }
    return indexed.current.byID
  }

  function queueChapterImages(next: string[] = []) {
    const id = target.current ?? activePage.current?.id ?? visible.current[0]
    const focus = pages.value.find(page => page.id === id)?.url
    requests.queueImages([...pages.value.map(page => page.url), ...next], focus)
  }

  function reachedPrefetchPoint(page: ReaderPage, tail: ReaderPage): boolean {
    return page.chapter.id === tail.chapter.id && page.number * 3 >= page.count * 2
  }

  function prioritize(ids: string[]) {
    if (switchingChapter.current) return
    const items = pages.value
    const positions = pageIndex()
    const indexes = ids.map(id => positions.get(id)).filter((index): index is number => index !== undefined).sort((a, b) => a - b)
    if (!indexes.length) return
    const nearby = indexes.map(index => items[index])
    const start = indexes[0]
    const end = indexes[indexes.length - 1]
    const ahead = items.slice(end + 1, end + 6)
    const behind = items.slice(Math.max(0, start - 2), start)
    const tail = items[items.length - 1]
    const nearEnd = reachedPrefetchPoint(items[end], tail)
    const prefetchState = prefetch.current
    requests.prioritize([...nearby, ...ahead, ...behind].map(page => page.url).filter(Boolean),
      nearby.map(page => page.url).filter(Boolean))

    if (nearEnd && prefetchState?.forChapter !== tail.chapter.id) {
      const nextChapter = getAdjacent(tail.chapter, 1)
      if (!nextChapter) return
      const waiting = { forChapter: tail.chapter.id }
      prefetch.current = waiting

      const preload = async (attempt: number) => {
        try {
          const data = await requests.chapter(nextChapter)
          if (!mounted.current || prefetch.current !== waiting) return
          queueChapterImages(data.images)
        } catch (error) {
          if (!mounted.current || prefetch.current !== waiting || attempt > 0 || !isTransientRequestError(error)) return
          prefetchTimer.current = setTimeout(() => {
            const ids = visible.current.length ? visible.current : target.current ? [target.current] : []
            if (prefetch.current === waiting && ids.some(id => {
              const index = pageIndex().get(id)
              return index !== undefined && reachedPrefetchPoint(pages.value[index], tail)
            })) void preload(1)
            else if (prefetch.current === waiting) prefetch.current = null
          }, 700)
        }
      }
      void preload(0)
    }
  }

  function confirmPage(id: string | null) {
    if (!id || !visible.current.includes(id) || activePage.current?.id === id) return
    const index = pageIndex().get(id)
    if (index === undefined) return
    const page = pages.value[index]
    activePage.current = page
    if (selected.value.id !== page.chapter.id) selected.setValue(page.chapter)
    recordVisiblePage(page)
  }

  function reportVisible(ids: string[]) {
    if (!mounted.current) return
    const changed = ids.length !== visible.current.length || ids.some(id => !visible.current.includes(id))
    visible.current = ids
    if (changed) {
      for (const id of ids) {
        const update = deferredRows.current.get(id)
        deferredRows.current.delete(id)
        update?.()
      }
      prioritize(ids)
    }
    const restore = target.current
    if (restore && !ids.includes(restore)) return
    target.current = null
    if (restore) confirmPage(restore)
    else if (!activePage.current || !ids.includes(activePage.current.id)) {
      const positions = pageIndex()
      const first = ids.reduce<string | null>((best, id) =>
        (positions.get(id) ?? Infinity) < (best ? positions.get(best) ?? Infinity : Infinity) ? id : best, null)
      confirmPage(first)
    }
  }

  function updateRow(id: string, update: () => void) {
    if (moving.current && !visible.current.includes(id)) {
      deferredRows.current.set(id, update)
    } else {
      deferredRows.current.delete(id)
      update()
    }
  }

  function setScrollMoving(next: boolean) {
    if (moving.current === next) return
    moving.current = next
    if (next) {
      cancelScheduledSave()
    } else {
      for (const update of deferredRows.current.values()) update()
      deferredRows.current.clear()
      scheduleSave()
    }
  }

  return {
    visible,
    activePage,
    target,
    reachedEnd,
    moving,
    pageIndex,
    queueChapterImages,
    prioritize,
    reportVisible,
    updateRow,
    setScrollMoving,
    resetForChapter: () => {
      visible.current = []
      activePage.current = null
      deferredRows.current.clear()
      moving.current = false
      reachedEnd.current = null
      clearTimeout(prefetchTimer.current)
      prefetch.current = null
    },
    clearDeferred: () => deferredRows.current.clear(),
    stopPrefetch: () => {
      clearTimeout(prefetchTimer.current)
      prefetch.current = null
    },
  }
}
