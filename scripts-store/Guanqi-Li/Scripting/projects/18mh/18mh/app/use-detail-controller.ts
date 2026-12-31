// App layer (调度): detail loading, episode switching (only the
// stream changes, the page does not reload), chapter selection,
// and reading-progress lookup.

import { useEffect, useObservable } from "scripting"
import { errorText } from "../domain/format"
import type { Chapter, Detail, Episode, Item } from "../domain/types"
import { imageLoader } from "../services/image-loader"
import { readProgress } from "../services/progress"
import { fetchDetail } from "../services/site-api"
import { animate } from "../ui/animation"
import type { DetailViewProps } from "../ui/pages/DetailView"

type DetailController = Omit<
  DetailViewProps, "video" | "readerPresented" | "readerContent" |
  "onReaderPresentedChange"
> & {
  chapter: Chapter | null
  chapters: Chapter[]
  closeChapter: () => void
  openChapter: (chapter: Chapter) => void
}

export function useDetailController(
  initial: Item,
  onTagJump: (kind: string, tag: string) => void,
): DetailController {
  const item = useObservable<Item>(initial)
  const detail = useObservable<Detail | null>(null)
  const loading = useObservable(false)
  const error = useObservable("")
  const chapter = useObservable<Chapter | null>(null)
  const range = useObservable(0)
  const pressedChapter = useObservable<string | null>(null)
  const epId = useObservable<string | null>(null)
  const epBusy = useObservable(false)

  // 切集只换播放地址，不重载整个详情页，标题保持第一集的
  async function switchEpisode(ep: Episode) {
    if (epBusy.value || !detail.value) return
    epBusy.setValue(true)
    try {
      const target = { ...item.value, id: ep.id, path: ep.path }
      const parsed = await fetchDetail(target)
      item.setValue(target)
      epId.setValue(ep.id)
      detail.setValue({
        ...detail.value,
        stream: parsed.stream,
        playScript: parsed.playScript,
        episodes: parsed.episodes.length ? parsed.episodes : detail.value.episodes,
      })
    } catch { /* keep current episode */ }
    epBusy.setValue(false)
  }

  async function load(target: Item) {
    if (loading.value) return
    loading.setValue(true)
    error.setValue("")
    detail.setValue(null)
    animate(() => chapter.setValue(null))
    range.setValue(0)
    try {
      detail.setValue(await fetchDetail(target))
    } catch (caught) {
      error.setValue(errorText(caught))
    } finally {
      loading.setValue(false)
    }
  }

  useEffect(() => { void load(initial) }, [])

  const current = item.value
  const data = detail.value
  const chapters = data?.chapters ?? []
  const saved = chapters.length ? readProgress(current) : 0
  const savedChapter = chapters.find(entry => entry.n === saved)
  const continueLabel = saved
    ? `继续阅读 · ${savedChapter?.label ?? `第 ${saved} ${current.kind === "novel" ? "章" : "话"}`}`
    : null
  const activeEpisodeId = epId.value
    ?? (data?.episodes.some(e => e.id === current.id)
      ? current.id : data?.episodes[0]?.id)

  const openChapter = (entry: Chapter) =>
    animate(() => chapter.setValue(entry))

  return {
    current,
    data,
    loading: loading.value,
    error: error.value,
    range: range.value,
    pressedChapterPath: pressedChapter.value,
    activeEpisodeId,
    continueLabel,
    loader: imageLoader,
    chapter: chapter.value,
    chapters,
    closeChapter: () => animate(() => chapter.setValue(null)),
    openChapter,
    onRetry: () => void load(current),
    onSwitchEpisode: ep => void switchEpisode(ep),
    onTag: tag => onTagJump(current.kind, tag),
    onStartReading: () => {
      animate(() => chapter.setValue(savedChapter ?? chapters[0]))
    },
    onRange: next => range.setValue(next),
    onOpenChapter: entry => {
      pressedChapter.setValue(entry.path)
      setTimeout(() => {
        pressedChapter.setValue(null)
        openChapter(entry)
      }, 120)
    },
  }
}
