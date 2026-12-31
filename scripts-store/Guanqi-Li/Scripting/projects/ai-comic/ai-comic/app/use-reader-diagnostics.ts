// App layer (调度): inline image-timing diagnostic panel state/text.

import { useObservable } from "scripting"
import { chapterLabel, describeImageTiming } from "../domain/format"
import type { ReaderPage } from "../domain/types"
import type { ReaderCache } from "../services/reader-image-cache"
import type { ReaderRequests } from "../services/reader-requests"
import type { ReaderViewport } from "./use-reader-viewport"

export function useReaderDiagnostics({ pages, viewport, requests, cache, hideControlsLater, clearHideTimer }: {
  pages: { value: ReaderPage[] }
  viewport: ReaderViewport
  requests: ReaderRequests
  cache: ReaderCache
  hideControlsLater: () => void
  clearHideTimer: () => void
}) {
  const imageTimings = useObservable<string | null>(null)

  function imageTimingText() {
    const items = pages.value
    const currentID = viewport.target.current ?? viewport.activePage.current?.id ?? viewport.visible.current[0]
    const index = currentID ? viewport.pageIndex().get(currentID) ?? 0 : 0
    const now = Date.now()
    const first = Math.max(0, index - 1)
    const lines = items.slice(first, index + 3).map((page, offset) => {
      const timing = requests.imageTiming(page.url)
      const label = `${chapterLabel(page.chapter)} · 第 ${page.number} 张`
      const isCurrent = first + offset === index
      const detail = timing ? describeImageTiming(timing, now)
        : cache.images.has(page.url) ? "来自内存缓存" : page.url ? "尚未入队" : "图片地址无效"
      return `${isCurrent ? "当前 · " : ""}${label}\n${detail}`
    })
    return lines.join("\n\n") || "本章还没有图片加载记录。"
  }

  function toggleImageTimings() {
    if (imageTimings.value !== null) {
      imageTimings.setValue(null)
      hideControlsLater()
    } else {
      clearHideTimer()
      imageTimings.setValue(imageTimingText())
    }
  }

  return {
    imageTimings,
    toggleImageTimings,
    refreshImageTimings: () => imageTimings.setValue(imageTimingText()),
    clearImageTimings: () => imageTimings.setValue(null),
  }
}
