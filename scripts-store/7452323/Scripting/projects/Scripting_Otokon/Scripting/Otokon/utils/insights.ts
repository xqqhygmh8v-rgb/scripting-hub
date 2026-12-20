// ============================================================
// insights — 阅读统计（对齐官方 InsightsData 口径）
// 数据来源：ReadingSession（阅读会话）+ History（章节进度）
// ============================================================

import { HistoryEntry, ReadingSession } from "../types/index"
import { StorageManager } from "../storage/StorageManager"

export interface YearlyMonthData {
  year: number
  months: number[] // 12 项，下标 0 = 1 月
}

export interface InsightsData {
  currentStreak: number
  longestStreak: number
  pagesTotal: number
  pagesMonth: number
  pagesYear: number
  seriesTotal: number
  seriesMonth: number
  seriesYear: number
  hoursTotal: number
  hoursMonth: number
  hoursYear: number
  activeDays: number
  heatmapStart: number
  heatmapValues: number[]
  yearlyMonths: YearlyMonthData[]
}

const MS_PER_DAY = 86400000

/** 本地日历日的 UTC 天序号，跨夏令时也保持整数差 */
function dayIndex(ts: number): number {
  const d = new Date(ts)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_PER_DAY)
}

/** 由天序号还原为本地零点时间戳 */
function localStartOfDayIndex(index: number): number {
  const u = new Date(index * MS_PER_DAY)
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime()
}

function chapterIdentity(session: ReadingSession): string {
  const id = session?.chapterIdentifier
  if (!id) return ""
  return `${id.sourceKey}::${id.mangaKey}::${id.chapterKey}`
}

function computeStreaks(sessions: ReadingSession[]): { currentStreak: number; longestStreak: number } {
  const daySet = new Set<number>()
  for (const s of sessions) {
    if (!s || !s.endDate) continue
    daySet.add(dayIndex(s.endDate))
  }
  const days = Array.from(daySet).sort((a, b) => a - b)
  // 官方口径：至少两个连续日才视作连续阅读
  if (days.length < 2) return { currentStreak: 0, longestStreak: 0 }
  let current = 1
  let longest = 1
  for (let i = 1; i < days.length; i++) {
    if (days[i] - days[i - 1] === 1) {
      current += 1
      if (current > longest) longest = current
    } else {
      current = 1
    }
  }
  const today = dayIndex(Date.now())
  const gap = today - days[days.length - 1]
  const isCurrent = (gap === 0 || gap === 1) && longest >= 2
  return {
    currentStreak: isCurrent ? current : 0,
    longestStreak: longest >= 2 ? longest : 0,
  }
}

export function emptyInsights(): InsightsData {
  const today = dayIndex(Date.now())
  const initialStart = today - 364
  const offset = new Date(localStartOfDayIndex(initialStart)).getDay()
  const alignedStart = initialStart - offset
  const totalDays = 365 + offset
  return {
    currentStreak: 0,
    longestStreak: 0,
    pagesTotal: 0,
    pagesMonth: 0,
    pagesYear: 0,
    seriesTotal: 0,
    seriesMonth: 0,
    seriesYear: 0,
    hoursTotal: 0,
    hoursMonth: 0,
    hoursYear: 0,
    activeDays: 0,
    heatmapStart: localStartOfDayIndex(alignedStart),
    heatmapValues: new Array(totalDays).fill(0),
    yearlyMonths: [],
  }
}

export function computeInsights(sessions: ReadingSession[], history: HistoryEntry[]): InsightsData {
  const base = emptyInsights()
  if (!Array.isArray(sessions) || sessions.length === 0) return base

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  let pagesTotal = 0
  let pagesMonth = 0
  let pagesYear = 0
  let hoursTotal = 0
  let hoursMonth = 0
  let hoursYear = 0
  let durationTotal = 0
  let durationMonth = 0
  let durationYear = 0
  const seriesAll = new Set<string>()
  const seriesMonthSet = new Set<string>()
  const seriesYearSet = new Set<string>()
  const daySet = new Set<number>()

  // 热力图：每天的天序号 -> 该天读过（有会话）的章节集合
  const today = dayIndex(Date.now())
  const initialStart = today - 364
  const offset = new Date(localStartOfDayIndex(initialStart)).getDay()
  const alignedStart = initialStart - offset
  const totalDays = 365 + offset
  const dayChapters = new Map<number, Set<string>>()

  // 月度章节数：章节 + 年 + 月 -> 页数合计
  interface ChapterMonthGroup {
    chapterKey: string
    year: number
    month: number
    pages: number
  }
  const groups = new Map<string, ChapterMonthGroup>()

  for (const s of sessions) {
    if (!s) continue
    const id = s.chapterIdentifier
    const endDate = Number(s.endDate || 0)
    const startDate = Number(s.startDate || 0)
    if (!id || !id.sourceKey || !id.mangaKey || !id.chapterKey || !endDate) continue
    const pagesRead = Math.max(0, Math.floor(Number(s.pagesRead) || 0))
    const duration = startDate > 0 && endDate > startDate ? endDate - startDate : 0
    const end = new Date(endDate)
    const year = end.getFullYear()
    const month = end.getMonth() + 1
    const seriesKey = `${id.sourceKey}::${id.mangaKey}`

    pagesTotal += pagesRead
    durationTotal += duration
    seriesAll.add(seriesKey)
    daySet.add(dayIndex(endDate))

    if (year === currentYear) {
      pagesYear += pagesRead
      durationYear += duration
      seriesYearSet.add(seriesKey)
      if (month === currentMonth) {
        pagesMonth += pagesRead
        durationMonth += duration
        seriesMonthSet.add(seriesKey)
      }
    }

    const dIdx = dayIndex(endDate)
    if (dIdx >= alignedStart && dIdx < alignedStart + totalDays) {
      const key = chapterIdentity(s)
      let set = dayChapters.get(dIdx)
      if (!set) {
        set = new Set<string>()
        dayChapters.set(dIdx, set)
      }
      set.add(key)
    }

    const chapterKey = chapterIdentity(s)
    const groupKey = `${chapterKey}|${year}|${month}`
    let g = groups.get(groupKey)
    if (!g) {
      g = { chapterKey, year, month, pages: 0 }
      groups.set(groupKey, g)
    }
    g.pages += pagesRead
  }

  hoursTotal = Math.floor(durationTotal / 3600000)
  hoursMonth = Math.floor(durationMonth / 3600000)
  hoursYear = Math.floor(durationYear / 3600000)

  const heatmapValues: number[] = []
  for (let i = 0; i < totalDays; i++) {
    heatmapValues.push(dayChapters.get(alignedStart + i)?.size || 0)
  }

  // 历史记录：章节当前是否读完 / 总页数
  const historyMap = new Map<string, HistoryEntry>()
  for (const h of history || []) {
    if (!h) continue
    const key = `${h.sourceId}::${h.mangaId}::${h.chapterId}`
    const prev = historyMap.get(key)
    if (!prev || (h.dateRead || 0) >= (prev.dateRead || 0)) historyMap.set(key, h)
  }

  const monthlyCount = new Map<number, number[]>()
  for (const g of groups.values()) {
    const h = historyMap.get(g.chapterKey)
    const isRead = h
      ? h.totalPages
        ? g.pages >= h.totalPages
        : !!h.completed
      : false
    if (!isRead) continue
    let months = monthlyCount.get(g.year)
    if (!months) {
      months = new Array(12).fill(0)
      monthlyCount.set(g.year, months)
    }
    if (g.month >= 1 && g.month <= 12) months[g.month - 1] += 1
  }
  const yearlyMonths: YearlyMonthData[] = Array.from(monthlyCount.keys())
    .sort((a, b) => a - b)
    .map((year) => ({ year, months: monthlyCount.get(year) || new Array(12).fill(0) }))

  const streak = computeStreaks(sessions)

  return {
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    pagesTotal,
    pagesMonth,
    pagesYear,
    seriesTotal: seriesAll.size,
    seriesMonth: seriesMonthSet.size,
    seriesYear: seriesYearSet.size,
    hoursTotal,
    hoursMonth,
    hoursYear,
    activeDays: daySet.size,
    heatmapStart: localStartOfDayIndex(alignedStart),
    heatmapValues,
    yearlyMonths,
  }
}

export function getInsightsData(): InsightsData {
  try {
    return computeInsights(StorageManager.getSessions(), StorageManager.getHistory())
  } catch {
    return emptyInsights()
  }
}
