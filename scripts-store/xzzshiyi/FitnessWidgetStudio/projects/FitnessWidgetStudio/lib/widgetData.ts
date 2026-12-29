import { Script } from "scripting"
import { dayKey, startOfDay, widgetHealth } from "./core"
import type { DayRecord, FitnessData } from "./core"

// Widgets and the Studio's default view only need today. Keep day caches separate from the seven-day
// history and distinguish summary-only data from a snapshot with timeline bins.
const FULL = "fitness-widget-studio.widget.timeline.v1"
const BASIC = "fitness-widget-studio.widget.summary.v1"
const FRESH_MS = 90_000
const BUDGET_MS = 2_500
const metrics = ["steps", "sleepMinutes", "waterMl"] as const
const populated = (d: DayRecord) => metrics.some(k => d[k] != null)

function chooseTodayCache(timeline: boolean, now: Date) {
  const stamp = now.getTime(), dates = [startOfDay(now)]
  const read = (k?: string) => widgetHealth.readCache(dates, k)
  const candidates = [{ data: read(), chart: true }, { data: read(FULL), chart: true },
    { data: read(BASIC), chart: false }].filter(x => x.data.updatedAt > 0 && x.data.updatedAt <= stamp && populated(x.data.days[0]))
    .sort((a,b) => b.data.updatedAt - a.data.updatedAt)
  // Prefer a chart-capable snapshot for the timeline. Do not promote a summary
  // to a fresh timeline just because several widgets refreshed simultaneously.
  const chosen = candidates.find(x => !timeline || x.chart) ?? candidates[0]
  const fallback: FitnessData = chosen?.data ?? { days: [{ date: dates[0], steps:null, sleepMinutes:null, waterMl:null }],
    bins: widgetHealth.emptyBins(), source:"empty", updatedAt:0 }
  return { chosen, fallback }
}

// No HealthKit calls. App startup can open immediately using a same-day snapshot.
export function readTodayCache(timeline: boolean): FitnessData {
  return chooseTodayCache(timeline, new Date()).fallback
}

type LoadOptions = { force?: boolean; budgetMs?: number | null }

export async function loadWidgetData(timeline: boolean, options: LoadOptions = {}): Promise<FitnessData> {
  const now = new Date(), stamp = now.getTime(), dates = [startOfDay(now)]
  const { chosen, fallback } = chooseTodayCache(timeline, now)
  if (!options.force && chosen && (!timeline || chosen.chart) && stamp - fallback.updatedAt < FRESH_MS) return fallback
  try { if (!Script.hasFullAccess() || typeof Health === "undefined" || !Health.isHealthDataAvailable) return fallback }
  catch { return fallback }

  const day = { ...fallback.days[0] }
  const bins = { steps:[...fallback.bins.steps], sleepMinutes:[...fallback.bins.sleepMinutes], waterMl:[...fallback.bins.waterMl] }
  const got = new Set<typeof metrics[number]>()
  let active = true, count = 0, timer: number | undefined
  const budget = options.budgetMs === null ? null : (options.budgetMs ?? BUDGET_MS)
  const stopAt = budget === null ? Infinity : Date.now() + budget
  const accepting = () => active && Date.now() < stopAt
  const doneCharts = new Set<string>()
  type QuantityKey = "steps" | "waterMl"
  const kind = (key: QuantityKey) => key === "steps" ? "stepCount" : "dietaryWater"
  const quantity = (key: QuantityKey) => async () => {
    const v = (await widgetHealth.dailyTotals(kind(key), dates, now))[0]
    if (!accepting() || v == null) return
    day[key] = v; got.add(key); if (timeline) tasks.push(chart(key))
    if (!chosen?.chart || v !== fallback.days[0][key]) bins[key] = Array(key === "steps" ? 48 : 24).fill(0)
  }
  const sleep = async () => {
    const out = Array(48).fill(0), v = (await widgetHealth.nightlyTotals(dates, now, out))[0]
    if (!accepting() || v == null) return
    day.sleepMinutes = v; bins.sleepMinutes = out; got.add("sleepMinutes")
  }
  const chart = (key: QuantityKey) => async () => {
    if (!got.has(key)) return
    const values = await widgetHealth.todayBins(kind(key), now)
    if (accepting()) { bins[key] = values; doneCharts.add(key) }
  }
  const tasks = [quantity("steps"), sleep, quantity("waterMl")]

  // At most two native requests in flight. A late callback cannot alter the
  // returned snapshot, start a new query, write storage or present a second UI.
  // Native Health promises do not expose cancellation.
  const run = async () => {
    while (accepting() && count < tasks.length) { const task = tasks[count++]; try { await task() } catch { /* keep same-day cached value */ } }
  }
  const pending = Promise.all([run(),run()])
  // The app waits for its native calls while keeping its editor responsive.
  // The widget cannot wait indefinitely; do not start further queries if it times out.
  try {
    if (budget === null) await pending
    else await Promise.race([pending, new Promise<void>(resolve => { timer = setTimeout(resolve, budget) })])
  }
  finally { active = false; clearTimeout(timer) }
  const end = new Date()
  if (dayKey(end) !== dayKey(now)) return chooseTodayCache(timeline, end).fallback
  if (!got.size) return fallback
  const mixed = metrics.some(k => !got.has(k) && day[k] != null)
  const result: FitnessData = { days:[day], bins, source:mixed ? "mixed" : "health", updatedAt:stamp }
  // Only mark a timeline snapshot fresh when its live quantities have matching
  // chart reads. Partial results may still be presented but never displace the
  // last valid full snapshot. Never write to the seven-day app cache here.
  const complete = !timeline || (["steps","waterMl"] as const).every(k=>day[k]==null || doneCharts.has(k))
  if (complete) try {
    const key = timeline ? FULL : BASIC
    // Prefer the newer snapshot if an overlapping widget/app refresh has just
    // finished. This avoids the ordinary out-of-order overwrite; not an atomic
    // cross-process transaction, but isolated from the app's historical cache.
    const current = widgetHealth.readCache(dates, key)
    if (current.updatedAt > stamp && current.updatedAt <= end.getTime()) return result
    Storage.set(key, JSON.stringify({ updatedAt:stamp, binDay:dayKey(now), bins,
      days:[{t:day.date.getTime(), steps:day.steps, sleepMinutes:day.sleepMinutes, waterMl:day.waterMl}] }))
  } catch { /* storage may be unavailable while locked */ }
  return result
}
