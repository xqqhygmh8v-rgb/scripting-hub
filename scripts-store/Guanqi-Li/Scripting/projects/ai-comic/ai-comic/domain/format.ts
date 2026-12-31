// Pure formatting helpers shared by UI and app layers.

import type { Chapter, ImageTiming, ReaderChapter, ReaderPage } from "./types"

export function chapterLabel(chapter: Chapter): string {
  const number = chapter.number ?? chapter.title.match(/^第\s*(\d+)\s*[话話]/)?.[1]
  return number === undefined ? chapter.title : `第${number}话`
}

export function makeReaderPages(data: ReaderChapter): ReaderPage[] {
  return data.images.map((url, index) => ({
    id: `${data.chapter.id}:${index + 1}`, url, chapter: data.chapter,
    number: index + 1, count: data.images.length,
  }))
}

export function describeImageTiming(timing: Readonly<ImageTiming>, now: number): string {
  const parts: string[] = []
  const end = timing.finishedAt ?? now
  const elapsed = (from: number, to: number) => `${Math.max(0, to - from)} ms`
  parts.push(`排队 ${elapsed(timing.queuedAt, timing.startedAt ?? end)}`)
  if (timing.startedAt !== undefined) {
    parts.push(`下载 ${elapsed(timing.startedAt, timing.receivedAt ?? end)}`)
  }
  if (timing.processingAt !== undefined) parts.push(`处理 ${elapsed(timing.processingAt, end)}`)

  const status = timing.outcome === "ready" ? "已就绪" : timing.outcome === "failed" ? "失败"
    : timing.outcome === "cancelled" ? "已取消" : timing.processingAt !== undefined ? "处理中"
    : timing.receivedAt !== undefined ? "已下载"
    : timing.startedAt !== undefined ? "下载中" : "排队中"
  return `${status} · ${parts.join(" / ")}`
}
