// ============================================================
// yearReview — 年度回顾统计（对齐官方 Year in Review 口径）
// ============================================================

import { HistoryEntry, ReadingSession } from "../types/index"
import { StorageManager } from "../storage/StorageManager"

export interface YearReviewSeries {
  sourceKey: string
  mangaKey: string
  title: string
  pages: number
  chapters: number
}

export interface YearReviewData {
  year: number
  activeDays: number
  chaptersRead: number
  pagesRead: number
  minutesRead: number
  sessionCount: number
  longestStreak: number
  monthlyPages: number[] // 12
  topSeries: YearReviewSeries[]
  firstReadAt?: number
}

const MS_PER_DAY = 86400000

function localDayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

function dayIndex(ts: number): number {
  const d = new Date(ts)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY)
}

export function computeYearReview(year: number = new Date().getFullYear()): YearReviewData {
  const sessions = StorageManager.getSessions() || []
  const history = StorageManager.getHistory() || []
  const library = StorageManager.getLibrary() || []

  const titleMap: Record<string, string> = {}
  for (const m of library) titleMap[`${m.sourceId}::${m.mangaId}`] = m.title || m.mangaId
  for (const h of history) {
    if (h.mangaTitle) titleMap[`${h.sourceId}::${h.mangaId}`] = h.mangaTitle
  }

  const yearSessions: ReadingSession[] = sessions.filter((s) => {
    if (!s || !s.endDate) return false
    return new Date(s.endDate).getFullYear() === year
  })

  const daySet = new Set<string>()
  const chapterSet = new Set<string>()
  const seriesMap = new Map<string, YearReviewSeries>()
  const monthlyPages = new Array(12).fill(0)
  let pagesRead = 0
  let minutesRead = 0
  let firstReadAt = 0

  for (const s of yearSessions) {
    const end = s.endDate
    if (!firstReadAt || end < firstReadAt) firstReadAt = end
    daySet.add(localDayKey(end))
    const pages = Math.max(0, Number(s.pagesRead) || 0)
    pagesRead += pages
    const month = new Date(end).getMonth()
    if (month >= 0 && month < 12) monthlyPages[month] += pages
    const duration = Math.max(0, (Number(s.endDate) || 0) - (Number(s.startDate) || 0))
    if (duration > 0 && duration < 12 * 3600 * 1000) minutesRead += duration / 60000
    const id = s.chapterIdentifier
    if (!id) continue
    const chapterKey = `${id.sourceKey}::${id.mangaKey}::${id.chapterKey}`
    chapterSet.add(chapterKey)
    const seriesKey = `${id.sourceKey}::${id.mangaKey}`
    const cur = seriesMap.get(seriesKey) || {
      sourceKey: id.sourceKey,
      mangaKey: id.mangaKey,
      title: titleMap[seriesKey] || id.mangaKey,
      pages: 0,
      chapters: 0,
    }
    cur.pages += pages
    cur.chapters += 1
    seriesMap.set(seriesKey, cur)
  }

  // 历史里本年读完的章节（会话可能缺失时兜底）
  for (const h of history as HistoryEntry[]) {
    if (!h || !h.dateRead || new Date(h.dateRead).getFullYear() !== year) continue
    if (!h.completed) continue
    chapterSet.add(`${h.sourceId}::${h.mangaId}::${h.chapterId}`)
  }

  const days = Array.from(daySet).map((k) => {
    const [y, m, d] = k.split("-").map(Number)
    return Math.floor(Date.UTC(y, m - 1, d) / MS_PER_DAY)
  }).sort((a, b) => a - b)
  let longestStreak = 0
  let run = 0
  let prev = 0
  for (const d of days) {
    if (prev && d === prev + 1) run += 1
    else run = 1
    prev = d
    if (run > longestStreak) longestStreak = run
  }

  const topSeries = Array.from(seriesMap.values())
    .sort((a, b) => b.pages - a.pages || b.chapters - a.chapters)
    .slice(0, 5)

  return {
    year,
    activeDays: daySet.size,
    chaptersRead: chapterSet.size,
    pagesRead,
    minutesRead: Math.round(minutesRead),
    sessionCount: yearSessions.length,
    longestStreak,
    monthlyPages,
    topSeries,
    firstReadAt: firstReadAt || undefined,
  }
}
