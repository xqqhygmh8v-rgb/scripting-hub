// App layer (调度): reader chapter switching/append, directory gap
// repair, controls, scroll policy and lifecycle. Viewport/prefetch,
// progress saving and diagnostics are sibling app hooks; download
// mechanics stay in services/reader-requests.

import { Navigation, useEffect, useObservable, useRef } from "scripting"
import { makeReaderPages } from "../domain/format"
import type {
  Chapter, ChapterDirectoryCache, Comic, ReaderOpening, ReaderPage,
} from "../domain/types"
import { ReaderRequests } from "../services/reader-requests"
import type { ReaderCache } from "../services/reader-image-cache"
import type { ReaderViewProps } from "../ui/ReaderView"
import { ReaderDirectory } from "./ReaderDirectory"
import { useReaderDiagnostics } from "./use-reader-diagnostics"
import { useReaderProgress } from "./use-reader-progress"
import { useReaderViewport } from "./use-reader-viewport"

export type ReaderControllerProps = {
  book: Comic
  chapter: Chapter
  initialPage: number
  opening: ReaderOpening
  cache: ReaderCache
  directoryCache: ChapterDirectoryCache
  getAdjacent: (chapter: Chapter, direction: -1 | 1) => Chapter | undefined
  getMissingPage: (chapter: Chapter) => number | undefined
  reloadDirectoryPage: (page: number, signal: AbortSignal) => Promise<void>
}

export function useReaderController({
  book, chapter, initialPage, opening, cache, directoryCache,
  getAdjacent, getMissingPage, reloadDirectoryPage,
}: ReaderControllerProps): ReaderViewProps {
  const dismiss = Navigation.useDismiss()
  const request = useRef<ReaderRequests | null>(null)
  const requests = request.current ?? (request.current = new ReaderRequests(cache, book.bookID))
  const initialPages = useRef<ReaderPage[] | null>(null)
  if (initialPages.current === null) initialPages.current = "data" in opening ? makeReaderPages(opening.data) : []
  const initialTarget = initialPages.current[Math.min(initialPages.current.length, Math.max(1, initialPage)) - 1]
  const openingError = "error" in opening ? opening.error : undefined
  const pages = useObservable(initialPages.current)
  const selected = useObservable(initialTarget?.chapter ?? chapter)
  const controls = useObservable(false)
  const busy = useObservable(false)
  const error = useObservable("error" in opening
    ? openingError instanceof Error ? openingError.message : String(openingError)
    : "")
  const errorKind = useRef<"open" | "append">("open")
  const directoryGap = useObservable<number | null>(null)
  const directoryError = useObservable("")
  const directoryRequest = useRef<AbortController | null>(null)
  const mounted = useRef(true)
  const scrollKey = useObservable(0)
  const restoredScrollKey = useRef<number | null>(null)
  const switchingChapter = useRef(false)
  const retry = useRef<(() => void) | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const directoryOpen = useRef(false)
  const moving = useRef(false)

  const progress = useReaderProgress({ book, cache, mounted, moving })
  const viewport = useReaderViewport({
    pages, selected, requests, mounted, moving, switchingChapter,
    initialTargetID: initialTarget?.id ?? null,
    recordVisiblePage: progress.recordVisiblePage,
    scheduleSave: progress.scheduleSave,
    cancelScheduledSave: progress.cancelScheduledSave,
    getAdjacent,
  })
  const diagnostics = useReaderDiagnostics({
    pages, viewport, requests, cache,
    hideControlsLater,
    clearHideTimer: () => clearTimeout(hideTimer.current),
  })

  function close() {
    if (!mounted.current) return
    mounted.current = false
    clearTimeout(hideTimer.current)
    progress.save()
    stopRequests()
    dismiss()
  }

  function hideControlsLater() {
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => controls.setValue(false), 4500)
  }

  function showControls() {
    controls.setValue(!controls.value)
    if (diagnostics.imageTimings.value !== null) diagnostics.clearImageTimings()
    if (controls.value) hideControlsLater()
    else clearTimeout(hideTimer.current)
  }

  function setChapterError(cause: unknown, kind: "open" | "append") {
    if (!mounted.current) return
    errorKind.current = kind
    error.setValue(cause instanceof Error ? cause.message : String(cause))
  }

  async function openChapter(next: Chapter, resumePage = 1) {
    if (busy.value || !mounted.current) return
    busy.setValue(true)
    switchingChapter.current = true
    viewport.stopPrefetch()
    requests.pauseImages()
    error.setValue("")
    retry.current = () => { void openChapter(next, resumePage) }
    try {
      const data = await requests.chapter(next)
      if (!mounted.current) return
      progress.save()
      progress.reset()
      viewport.resetForChapter()
      directoryGap.setValue(null)
      directoryError.setValue("")
      const items = makeReaderPages(data)
      const start = items[Math.min(items.length, Math.max(1, resumePage)) - 1]
      viewport.target.current = start.id
      selected.setValue(data.chapter)
      scrollKey.setValue(scrollKey.value + 1)
      pages.setValue(items)
      switchingChapter.current = false
      viewport.queueChapterImages()
      viewport.prioritize([start.id])
    } catch (cause) {
      switchingChapter.current = false
      setChapterError(cause, "open")
      if (mounted.current) {
        viewport.queueChapterImages()
        viewport.prioritize(viewport.visible.current)
      }
    } finally {
      switchingChapter.current = false
      if (mounted.current) busy.setValue(false)
    }
  }

  function maybeAppend() {
    if (!mounted.current || viewport.target.current) return
    const tail = pages.value[pages.value.length - 1]
    if (!tail || viewport.reachedEnd.current !== tail.id || (error.value && errorKind.current === "append")) return
    if (tail.url && !cache.images.has(tail.url) && !requests.failed.has(tail.url)) return
    if (getAdjacent(tail.chapter, 1)) {
      if (directoryGap.value !== null) directoryGap.setValue(null)
      void appendChapter()
    } else {
      const page = getMissingPage(tail.chapter) ?? null
      if (page !== directoryGap.value) directoryGap.setValue(page)
    }
  }

  async function appendChapter() {
    const items = pages.value
    if (busy.value || !mounted.current || !items.length) return
    const next = getAdjacent(items[items.length - 1].chapter, 1)
    if (!next) return
    busy.setValue(true)
    error.setValue("")
    retry.current = () => { void appendChapter() }
    try {
      const data = await requests.chapter(next)
      if (!mounted.current) return
      viewport.reachedEnd.current = null
      pages.setValue([...items, ...makeReaderPages(data)])
      viewport.queueChapterImages()
      viewport.prioritize(viewport.visible.current)
    } catch (cause) {
      setChapterError(cause, "append")
    } finally {
      if (mounted.current) busy.setValue(false)
    }
  }

  async function retryDirectory() {
    const page = directoryGap.value
    if (page === null || directoryRequest.current) return
    const controller = new AbortController()
    directoryRequest.current = controller
    directoryError.setValue("")
    try {
      await reloadDirectoryPage(page, controller.signal)
      if (!controller.signal.aborted) maybeAppend()
    } catch {
      if (!controller.signal.aborted) directoryError.setValue("下一话目录加载失败。")
    } finally {
      if (directoryRequest.current === controller) directoryRequest.current = null
    }
  }

  function stopRequests() {
    viewport.stopPrefetch()
    directoryRequest.current?.abort()
    requests.close()
  }

  function choose(next: Chapter) {
    if (next.id !== selected.value.id) {
      controls.setValue(false)
      void openChapter(next)
    }
  }

  async function showDirectory() {
    if (directoryOpen.current) return
    directoryOpen.current = true
    clearTimeout(hideTimer.current)
    controls.setValue(false)
    let choice: Chapter | undefined
    try {
      await Navigation.present({ element: <ReaderDirectory bookID={book.bookID} directoryCache={directoryCache} chapterID={selected.value.id} select={item => { choice = item }} /> })
      if (choice && mounted.current) choose(choice)
    } catch {
      if (mounted.current) {
        progress.warning.setValue("无法打开目录。")
        showControls()
      }
    } finally {
      directoryOpen.current = false
    }
  }

  useEffect(() => {
    mounted.current = true
    requests.changed = url => {
      const page = viewport.activePage.current
      if (page?.url === url && viewport.visible.current.includes(page.id)) progress.recordVisiblePage(page)
      if (pages.value[pages.value.length - 1]?.url === url) maybeAppend()
      if (controls.value && diagnostics.imageTimings.value !== null) diagnostics.refreshImageTimings()
    }
    if (initialTarget) {
      viewport.queueChapterImages()
      viewport.prioritize([initialTarget.id])
    } else retry.current = () => { void openChapter(chapter, initialPage) }
    return () => {
      mounted.current = false
      clearTimeout(hideTimer.current)
      progress.save()
      stopRequests()
      viewport.clearDeferred()
    }
  }, [])

  const previous = controls.value ? getAdjacent(selected.value, -1) : undefined
  const next = controls.value ? getAdjacent(selected.value, 1) : undefined

  return {
    items: pages.value,
    scrollKey: scrollKey.value,
    selected: selected.value,
    controls: controls.value,
    busy: busy.value,
    error: error.value,
    directoryGap: directoryGap.value,
    directoryError: directoryError.value,
    warning: progress.warning.value,
    imageTimings: diagnostics.imageTimings.value,
    previous,
    next,
    getImageState: (page, previousURL, nextURL) => ({
      image: cache.images.get(page.url)?.image ?? null,
      failed: requests.failed.has(page.url),
      ratio: cache.ratios.get(page.url),
      expectedRatio: (previousURL && cache.ratios.get(previousURL)) ||
        (nextURL && cache.ratios.get(nextURL)) || undefined,
    }),
    observeImage: (url, update) => requests.observe(url, update),
    retryImage: url => requests.retry(url),
    updateRow: viewport.updateRow,
    showControls,
    close,
    retryChapter: () => retry.current?.(),
    dismissError: () => { error.setValue(""); maybeAppend() },
    retryDirectory: () => { void retryDirectory() },
    toggleImageTimings: diagnostics.toggleImageTimings,
    choosePrevious: () => { if (previous) choose(previous) },
    chooseNext: () => { if (next) choose(next) },
    showDirectory: () => { void showDirectory() },
    onAppear: (proxy, chapterScrollKey, firstID) => {
      const id = viewport.target.current
      if (!id || scrollKey.value !== chapterScrollKey || restoredScrollKey.current === chapterScrollKey) return
      restoredScrollKey.current = chapterScrollKey
      if (id !== firstID) proxy.scrollTo(id, "top")
    },
    onVisibilityChange: (ids, tail, endMarker) => {
      if (pages.value[pages.value.length - 1]?.id !== tail.id) return
      const pageIDs = ids.filter((id): id is string => typeof id === "string" && id !== endMarker)
      viewport.reportVisible(pageIDs)
      if (viewport.target.current) return
      viewport.reachedEnd.current = ids.includes(endMarker) ? tail.id : null
      maybeAppend()
    },
    onScrollPhaseChange: (previousPhase, nextPhase, geometry, tail) => {
      viewport.setScrollMoving(nextPhase === "tracking" || nextPhase === "interacting" || nextPhase === "decelerating")
      if (nextPhase === "interacting" && viewport.target.current) {
        viewport.target.current = null
        viewport.reportVisible(viewport.visible.current)
      }
      if (previousPhase !== "interacting" && previousPhase !== "decelerating") return
      if (!viewport.target.current && pages.value[pages.value.length - 1]?.id === tail.id && viewport.visible.current.includes(tail.id)) {
        const bottom = Math.max(-geometry.contentInsets.top,
          geometry.contentSize.height - geometry.containerSize.height + geometry.contentInsets.bottom)
        if (geometry.contentOffset.y < bottom - 2) return
        viewport.reachedEnd.current = tail.id
        maybeAppend()
      }
    },
  }
}
