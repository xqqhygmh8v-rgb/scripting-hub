import { Script } from "scripting"

export const DAYS = 7

const CACHE_KEY = "fitness-widget-studio.cache.v1"

/** 单日记录 */
export type DayRecord = {
  /** 当天 00:00 */
  date: Date
  /** 步数（步） */
  steps: number | null
  /** 昨夜主要睡眠的实际分钟数 */
  sleepMinutes: number | null
  /** 当日累计饮水量（毫升） */
  waterMl: number | null
}

export type DataSource = "health" | "mixed" | "cache" | "empty"

// 横轴按手机本地钟点排列。步数和睡眠每半小时一格，饮水每小时一格。
type TimeBins = { steps: number[]; sleepMinutes: number[]; waterMl: number[] }
function emptyBins(): TimeBins {
  return { steps: Array(48).fill(0), sleepMinutes: Array(48).fill(0), waterMl: Array(24).fill(0) }
}

export type FitnessData = {
  days: DayRecord[]
  bins: TimeBins
  source: DataSource
  updatedAt: number
}

/* ------------------------------------------------------------------ *
 * 日期工具
 * ------------------------------------------------------------------ */

export function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function addDays(date: Date, count: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + count)
  return d
}

export function dayKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0")
  const day = `${date.getDate()}`.padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

/** 最近 n 天的日期序列（升序，最后一项是今天） */
export function recentDates(days: number = DAYS, now = new Date()): Date[] {
  const today = startOfDay(now)
  return Array.from({ length: days }, (_, i) => addDays(today, i - days + 1))
}

export function progress(value: number | null, goal: number): number {
  if (value == null || !Number.isFinite(value) || goal <= 0) return 0
  return Math.max(0, Math.min(1, value / goal))
}

export function sleepText(minutes: number | null): string {
  if (minutes == null) return "—"
  const total = Math.round(minutes)
  return Math.floor(total / 60) + "时" + String(total % 60).padStart(2, "0") + "分"
}

const MINUTE = 60_000

function timeSlot(date: Date, minutes: number) {
  return Math.floor((date.getHours() * 60 + date.getMinutes()) / minutes)
}

// 睡眠可以跨午夜。只给实际睡着的时间分配柱高，午夜前的片段在图的右端。
function addSleepInterval(bins: number[], from: number, to: number) {
  while (from < to) {
    const date = new Date(from)
    const elapsed = date.getMinutes() % 30 * MINUTE + date.getSeconds() * 1000 + date.getMilliseconds()
    const next = Math.min(to, from + 30 * MINUTE - elapsed)
    bins[timeSlot(date, 30)] += (next - from) / MINUTE
    from = next
  }
}

function sleepStart(now: Date) {
  const start = addDays(now, -1)
  start.setHours(18, 0, 0, 0)
  return start
}

// 多个来源可能既写整夜睡眠又写分期。扫描所有起止点，只累计至少一条睡眠且无清醒记录的时间。
export function nightMinutes(
  samples: Pick<HealthCategorySample, "startDate" | "endDate" | "value">[],
  now: Date,
  bins?: number[],
): number | null {
  const stage = HealthCategoryValueSleepAnalysis
  const sleepValues = [stage.asleepUnspecified, stage.asleepCore, stage.asleepDeep, stage.asleepREM]
  const start = sleepStart(now).getTime()
  const midnight = startOfDay(now).getTime()
  const noon = new Date(now).setHours(12, 0, 0, 0)
  const end = Math.min(now.getTime(), new Date(now).setHours(18, 0, 0, 0))
  const events: { time: number; sleep: number; awake: number }[] = []
  for (const sample of samples) {
    const awake = sample.value === stage.awake ? 1 : 0
    const sleep = sleepValues.includes(sample.value) ? 1 : 0
    if (!sleep && !awake) continue
    const from = Math.max(start, sample.startDate.getTime())
    const to = Math.min(end, sample.endDate.getTime())
    if (!(from < to)) continue
    events.push({ time: from, sleep, awake }, { time: to, sleep: -sleep, awake: -awake })
  }
  events.sort((a, b) => a.time - b.time)
  let asleep = 0, awake = 0, previous = start
  let sessionStart = start, lastEnd = -Infinity, duration = 0, longest = 0
  let sessionBins: number[] | undefined
  let mainBins: number[] | undefined
  for (const event of events) {
    if (asleep > 0 && awake === 0 && previous < event.time) {
      // 短暂夜醒前后视为同一觉，空档不计时。中午以后新开始的睡眠不并入昨夜。
      if (previous - lastEnd > 90 * MINUTE || (previous >= noon && previous > lastEnd)) {
        sessionStart = previous
        duration = 0
        if (bins) sessionBins = Array(48).fill(0)
      }
      if (sessionBins) addSleepInterval(sessionBins, previous, event.time)
      duration += event.time - previous
      lastEnd = event.time
      if (sessionStart < noon && lastEnd > midnight && duration > longest) {
        longest = duration
        mainBins = sessionBins
      }
    }
    asleep += event.sleep
    awake += event.awake
    previous = event.time
  }
  if (bins && mainBins) mainBins.forEach((minutes, i) => { bins[i] = minutes })
  return longest > 0 ? longest / MINUTE : null
}

/* ------------------------------------------------------------------ *
 * 聚合
 * ------------------------------------------------------------------ */

// 圆环、读数与 App 明细共用日统计，独立于分时查询。
async function dailyTotals(kind: "stepCount" | "dietaryWater", dates: Date[], now: Date) {
  const collection = await Health.queryStatisticsCollection(kind, {
    startDate: dates[0], endDate: now, anchorDate: dates[0],
    intervalComponents: new DateComponents({ day: 1 }),
    statisticsOptions: "cumulativeSum",
  })
  const water = kind === "dietaryWater"
  const unit = water ? HealthUnit.liter() : HealthUnit.count()
  return dates.map(date => {
    const total = valid(collection.statisticsFor(date)?.sumQuantity(unit))
    return total == null ? null : Math.round(total * (water ? 1000 : 1))
  })
}

async function todayBins(kind: "stepCount" | "dietaryWater", now: Date) {
  const start = startOfDay(now)
  const water = kind === "dietaryWater"
  const interval = water ? 60 : 30
  const bins: number[] = Array(1440 / interval).fill(0)
  if (start.getTime() === now.getTime()) return bins
  const collection = await Health.queryStatisticsCollection(kind, {
    startDate: start, endDate: now, anchorDate: start,
    intervalComponents: new DateComponents({ minute: interval }),
    statisticsOptions: "cumulativeSum",
  })
  const unit = water ? HealthUnit.liter() : HealthUnit.count()
  for (let t = start.getTime(); t < now.getTime(); t += interval * MINUTE) {
    const date = new Date(t)
    const value = valid(collection.statisticsFor(date)?.sumQuantity(unit))
    if (value != null) bins[timeSlot(date, interval)] += value * (water ? 1000 : 1)
  }
  return bins
}

// 同一次读取生成整周日统计和昨夜分时图，避免重复读取睡眠分期。
async function nightlyTotals(dates: Date[], now: Date, bins: number[]) {
  const samples = await Health.queryCategorySamples("sleepAnalysis", {
    startDate: sleepStart(dates[0]), endDate: now,
  })
  return dates.map((date, index) => {
    const cutoff = new Date(date)
    cutoff.setHours(18, 0, 0, 0)
    return index === dates.length - 1 ? nightMinutes(samples, now, bins) : nightMinutes(samples, cutoff)
  })
}

function valid(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : null
}

// 仅缓存汇总数值，旧版记录缺少睡眠和饮水时保持空值。
function readCache(dates: Date[], cacheKey = CACHE_KEY): FitnessData {
  const saved = new Map<string, DayRecord>()
  const bins = emptyBins()
  let updatedAt = 0
  try {
    const raw = Storage.get(cacheKey)
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw
    if (parsed && Array.isArray(parsed.days)) {
      for (const item of parsed.days) saved.set(dayKey(new Date(item.t)), item)
      updatedAt = valid(parsed.updatedAt) ?? 0
      if (parsed.binDay === dayKey(dates[dates.length - 1])) {
        for (const key of ["steps", "sleepMinutes", "waterMl"] as const) {
          const values = parsed.bins?.[key]
          if (Array.isArray(values) && values.length === bins[key].length) {
            bins[key] = values.map(n => valid(n) ?? 0)
          }
        }
      }
    }
  } catch { /* 本地记录不可用时仍允许查询健康 */ }
  const days = dates.map(date => {
    const hit = saved.get(dayKey(date))
    return {
      date, steps: valid(hit?.steps),
      sleepMinutes: valid(hit?.sleepMinutes), waterMl: valid(hit?.waterMl),
    }
  })
  return { days, bins, source: days.some(hasData) ? "cache" : "empty", updatedAt }
}

function hasData(d: DayRecord) {
  return [d.steps, d.sleepMinutes, d.waterMl].some(n => n != null)
}

export async function loadFitnessData(days: number = DAYS, includeTimeline = true): Promise<FitnessData> {
  const now = new Date()
  const dates = recentDates(days, now)
  const cached = readCache(dates)
  if (!Script.hasFullAccess() || !Health.isHealthDataAvailable) return cached

  // 仅在某一整项读取失败时沿用同日期的缓存，缺失的单日记录保留为空。
  const bins = emptyBins()
  const [steps, sleep, water, stepBins, waterBins] = await Promise.allSettled([
    dailyTotals("stepCount", dates, now), nightlyTotals(dates, now, bins.sleepMinutes),
    dailyTotals("dietaryWater", dates, now),
    includeTimeline ? todayBins("stepCount", now) : undefined,
    includeTimeline ? todayBins("dietaryWater", now) : undefined,
  ])
  const records: DayRecord[] = dates.map((date, i) => ({
    date,
    steps: steps.status === "fulfilled" ? steps.value[i] : null,
    sleepMinutes: sleep.status === "fulfilled" ? sleep.value[i] : null,
    waterMl: water.status === "fulfilled" ? water.value[i] : null,
  }))
  if (!records.some(hasData)) return cached

  let usedCache = false
  for (const key of ["steps", "sleepMinutes", "waterMl"] as const) {
    if (!records.some(r => r[key] != null)) {
      records.forEach((r, i) => {
        r[key] = cached.days[i][key]
        if (r[key] != null) usedCache = true
      })
      bins[key] = cached.bins[key]
      continue
    }
    if (key === "sleepMinutes") continue
    const result = key === "steps" ? stepBins : waterBins
    const i = records.length - 1
    if (records[i][key] == null) continue
    if (result.status === "fulfilled" && result.value) {
      bins[key] = result.value
    } else if (records[i][key] === cached.days[i][key] && cached.bins[key].some(n => n > 0)) {
      // 小号不请求分时统计。总数没变时保留当天已有的图，以备健康数据临时不可读。
      bins[key] = cached.bins[key]
      if (includeTimeline) usedCache = true
    }
  }
  const updatedAt = now.getTime()
  try {
    Storage.set(CACHE_KEY, JSON.stringify({
      updatedAt, binDay: dayKey(now), bins,
      days: records.map(({ date, ...totals }) => ({ t: date.getTime(), ...totals })),
    }))
  } catch { /* 缓存写入失败不影响本次展示 */ }
  return { days: records, bins, source: usedCache ? "mixed" : "health", updatedAt }
}

/* ------------------------------------------------------------------ *
 * 展示格式化
 * ------------------------------------------------------------------ */

/** 整数千分位 */
export function formatInt(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0
  return safe.toLocaleString("en-US")
}

/**
 * 时间轴标签：最近两天显示「昨天 / 今天」，其余显示 M.D
 */
export function axisLabels(days: DayRecord[]): string[] {
  return days.map((record, index) => {
    const fromEnd = days.length - 1 - index
    if (fromEnd === 0) return "今天"
    if (fromEnd === 1) return "昨天"
    const month = record.date.getMonth() + 1
    const day = record.date.getDate()
    return `${month}.${day}`
  })
}

// Reuse exactly the app's day, unit and overnight-sleep definitions in the extension.
export const widgetHealth = { readCache, dailyTotals, todayBins, nightlyTotals, emptyBins }
