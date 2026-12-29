import { fetch, Notification } from "scripting"
import { Alerts, fmtBytes } from "./settings"

const PLANS_KEY = "loonplus.plans"
const SAMPLES_KEY = "loonplus.plan_samples"
const ALERT_KEY = "loonplus.plan_alerts"
const EVENT_KEY = "loonplus.plan_events"
const urlKey = (id: string) => `${PLANS_KEY}.${id}`

const DAY = 86_400_000
const HOUR = 3_600_000
const KEEP_DAYS = 62
const SAMPLE_DAYS = 3
const BULK_COOLDOWN = 30 * 60_000

export type PlanRecord = {
  id: string
  name: string
  used: number
  up?: number
  down?: number
  total: number
  expires?: number
  t: number
  every?: number // 0 = manual only, else hours between automatic refreshes
  resetDay?: number // 1..31 monthly reset day, 0 = none
  price?: number // cycle price in local currency
  ua?: string
  err?: string
  stale?: boolean
  history: { date: string; used: number }[]
}

export type SamplePoint = [number, number] // [timestampMs, cumulativeUsedBytes]

export type Forecast = {
  kind: "none" | "unlimited" | "out" | "idle" | "enough" | "runout"
  avg: number
  date?: number
  text: string
  short: string
}

export type DailyBudget = {
  days: number
  today: number
  over: number
  tomorrow: number
}

export type PlanView = {
  id: string
  name: string
  used: number
  up: number
  down: number
  total: number
  remain: number
  ratio: number
  expires?: number
  t: number
  every: number
  resetDay: number
  price: number
  ua: string
  hasUrl: boolean
  err?: string
  stale: boolean
  daily: (number | null)[]
  today: number
  hourly: (number | null)[]
  recent: { bytes: number; mbps: number } | null
  deadline: number
  deadlineWord: "重置" | "到期"
  budget: DailyBudget | null
  forecast: Forecast
  history: { date: string; used: number }[]
}

export type PlansOverview = {
  totalUsed: number
  totalRemain: number
  totalQuota: number
  today: number
  yesterday: number | null
  recent: { bytes: number; mbps: number } | null
  hourly: (number | null)[]
  peakHour: number
  month: {
    label: string
    total: number
    days: { d: string; v: number | null }[]
    avg: number
    max: { d: string; v: number } | null
    change: number | null
  }
}

export type UsageEvent = { t: number; title: string }

function localDateKey(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function normalizeDateKey(raw: string): string {
  const m = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  if (!m) return raw
  return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`
}

function shiftDate(iso: string, offsetDays: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

function daysBetweenIso(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / DAY)
}

export function formatMonthDay(ms: number): string {
  const d = new Date(ms)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

function nextResetMs(day: number, now = Date.now()): number {
  const cur = new Date(now)
  const make = (y: number, m: number) => {
    const last = new Date(y, m + 1, 0).getDate()
    return new Date(y, m, Math.min(day, last), 0, 0, 0, 0).getTime()
  }
  const thisMonth = make(cur.getFullYear(), cur.getMonth())
  return thisMonth > now ? thisMonth : make(cur.getFullYear(), cur.getMonth() + 1)
}

// ────────────────────────────────────────────────────────────
// Storage & Keychain
// ────────────────────────────────────────────────────────────
export function rawPlans(): PlanRecord[] {
  const list = Storage.get<PlanRecord[]>(PLANS_KEY)
  return Array.isArray(list) ? list : []
}

function saveRawPlans(list: PlanRecord[]): void {
  Storage.set(PLANS_KEY, list)
}

function readSamples(): Record<string, SamplePoint[]> {
  return Storage.get<Record<string, SamplePoint[]>>(SAMPLES_KEY) ?? {}
}

function writeSamples(all: Record<string, SamplePoint[]>): void {
  Storage.set(SAMPLES_KEY, all)
}

export function planUrl(id: string): string {
  return Keychain.get(urlKey(id)) || ""
}

export function planEvents(): UsageEvent[] {
  return Storage.get<UsageEvent[]>(EVENT_KEY) ?? []
}

// ────────────────────────────────────────────────────────────
// Subscription-Userinfo & Multi-format Importer
// ────────────────────────────────────────────────────────────
export type ParsedUsage = {
  up: number
  down: number
  used: number
  total: number
  expires?: number
}

export function parseUsage(header?: string | null): ParsedUsage {
  const values: Record<string, number> = {}
  for (const part of (header || "").split(/[;,\s]+/)) {
    const pair = /^(upload|download|total|expire)=(\d+(?:\.\d+)?(?:e\+?\d+)?)$/i.exec(part.trim())
    if (pair) {
      const n = Number(pair[2])
      if (Number.isFinite(n) && n >= 0) values[pair[1].toLowerCase()] = n
    }
  }
  const { upload, download, total, expire } = values
  if (total === undefined && download === undefined) {
    throw new Error("未收到有效的 Subscription-Userinfo 响应头")
  }
  const up = upload ?? 0
  const down = download ?? 0
  return {
    up,
    down,
    used: up + down,
    total: total ?? 0,
    expires: expire && expire > 0 ? expire * 1000 : undefined,
  }
}

export function validateHttpsUrl(url: string): string {
  const trimmed = url.trim()
  if (!/^https:\/\/[^/\s?#@]+(?:[/?][^\s]*)?$/i.test(trimmed)) {
    throw new Error("请填写完整的 HTTPS 订阅地址")
  }
  return trimmed
}

async function fetchPlanUsage(url: string, ua = "Loon"): Promise<ParsedUsage> {
  const safe = validateHttpsUrl(url)
  let res
  try {
    res = await fetch(safe, {
      timeout: 10,
      handleRedirect: async () => null,
      headers: {
        "User-Agent": ua || "Loon",
        Range: "bytes=0-0",
      },
    })
  } catch {
    throw new Error("订阅地址连接失败，请检查网络")
  }
  if (!res.ok) throw new Error(`订阅服务返回 HTTP ${res.status}`)
  const header = res.headers.get("subscription-userinfo")
  if (header) return parseUsage(header)
  const body = await res.text().catch(() => "")
  if (body && body.length < 1000) {
    try {
      return parseUsage(body)
    } catch {
      // fall through
    }
  }
  throw new Error("该订阅未返回 Subscription-Userinfo 用量信息")
}

/** Parses Loon [Remote Proxy], Clash/Stash proxy-providers YAML, "Name = URL", or raw HTTPS URLs. */
export function parseSubscriptionInput(text: string): { name: string; url: string }[] {
  const out: { name: string; url: string }[] = []
  const seen = new Set<string>()
  const push = (name: string, url: string) => {
    const cleanUrl = url.trim().replace(/^["']|["']$/g, "")
    if (!/^https:\/\/[^/\s?#@]+/i.test(cleanUrl)) return
    const key = cleanUrl.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    const fallbackName = cleanUrl.replace(/^https:\/\//i, "").split(/[/?#:]/)[0] || "订阅"
    const cleanName = name.trim().replace(/^["']|["']$/g, "") || fallbackName
    out.push({ name: cleanName, url: cleanUrl })
  }

  const lines = text.split(/\r?\n/)
  // 1. Check Clash / Stash proxy-providers YAML block
  let inProviders = false
  let providersIndent = -1
  let currentName = ""
  for (const rawLine of lines) {
    const line = rawLine.replace(/\t/g, "  ")
    if (/^\s*#/.test(line) || !line.trim()) continue
    const indent = line.search(/\S/)
    if (/^\s*proxy-providers\s*:\s*$/.test(line)) {
      inProviders = true
      providersIndent = indent
      currentName = ""
      continue
    }
    if (inProviders) {
      if (indent <= providersIndent) {
        inProviders = false
        currentName = ""
      } else {
        const inline = line.match(/^\s*([^:#\n]+?)\s*:\s*\{[^}]*\burl\s*:\s*["']?(https:\/\/[^"',}\s]+)/i)
        if (inline) {
          push(inline[1], inline[2])
          currentName = ""
          continue
        }
        const blockName = line.match(/^\s*([^:#\n]+?)\s*:\s*$/)
        if (blockName && indent <= providersIndent + 4) {
          currentName = blockName[1].trim()
          continue
        }
        const urlField = line.match(/^\s*url\s*:\s*["']?(https:\/\/[^"'\s#]+)/i)
        if (urlField && currentName) {
          push(currentName, urlField[1])
          continue
        }
      }
    }
  }
  if (out.length) return out

  // 2. Loon [Remote Proxy] or generic "Name = https://..." / raw URL lines
  const hasRemoteSection = lines.some((l) => /^\s*\[Remote Proxy\]\s*$/i.test(l))
  let active = !hasRemoteSection
  for (const raw of lines) {
    const line = raw.trim()
    if (!line || line.startsWith("#") || line.startsWith("//") || line.startsWith(";")) continue
    if (/^\[.+\]$/.test(line)) {
      active = /^\[Remote Proxy\]$/i.test(line)
      continue
    }
    if (!active || /,\s*enabled\s*=\s*false\b/i.test(line)) continue
    const eq = line.match(/^([^=]+?)\s*=\s*(https:\/\/[^,\s]+)/i)
    if (eq) {
      push(eq[1], eq[2])
      continue
    }
    const bare = line.match(/(https:\/\/[^\s,"']+)/i)
    if (bare) push("", bare[1])
  }
  return out
}

// ────────────────────────────────────────────────────────────
// Analytics: daily series, hourly profile, forecast & budget
// ────────────────────────────────────────────────────────────
function buildDailySeries(history: { date: string; used: number }[], n: number): (number | null)[] {
  const byDate: Record<string, number> = {}
  for (const item of history) {
    byDate[normalizeDateKey(item.date)] = item.used
  }
  const dates = Object.keys(byDate).sort()
  const deltas = new Map<string, number>()
  for (let i = 1; i < dates.length; i++) {
    const a = dates[i - 1]
    const b = dates[i]
    const diff = byDate[b] - byDate[a]
    const gap = Math.max(1, daysBetweenIso(a, b))
    const perDay = (diff >= 0 ? diff : byDate[b]) / gap
    for (let k = 1; k <= gap; k++) deltas.set(shiftDate(a, k), perDay)
  }
  const today = localDateKey(Date.now())
  return Array.from({ length: n }, (_, i) => deltas.get(shiftDate(today, i - n + 1)) ?? null)
}

function buildHourlySeries(samples: SamplePoint[]): (number | null)[] {
  const now = Date.now()
  const today = localDateKey(now)
  const curHour = new Date(now).getHours()
  const out: (number | null)[] = Array.from({ length: 24 }, (_, h) => (h <= curHour ? 0 : null))
  for (let i = 1; i < samples.length; i++) {
    const [ta, ua] = samples[i - 1]
    const [tb, ub] = samples[i]
    if (localDateKey(tb) !== today || ub <= ua) continue
    const from = localDateKey(ta) === today ? new Date(ta).getHours() : 0
    const to = new Date(tb).getHours()
    const perHour = (ub - ua) / Math.max(1, to - from + 1)
    for (let h = from; h <= to; h++) out[h] = (out[h] ?? 0) + perHour
  }
  return out
}

function computeRecentRate(samples: SamplePoint[]): { bytes: number; mbps: number } | null {
  const last = samples[samples.length - 1]
  if (!last) return null
  const candidate = samples
    .filter((x) => {
      const age = last[0] - x[0]
      return age >= HOUR / 3 && age <= 2 * HOUR
    })
    .sort((a, b) => Math.abs(last[0] - a[0] - HOUR) - Math.abs(last[0] - b[0] - HOUR))[0]
  if (!candidate || last[1] < candidate[1]) return null
  const sec = (last[0] - candidate[0]) / 1000
  if (sec <= 0) return null
  const delta = last[1] - candidate[1]
  return { bytes: (delta * 3600) / sec, mbps: (delta * 8) / sec / 1e6 }
}

function computeForecast(p: PlanRecord, daily: (number | null)[], deadline: number, word: "重置" | "到期"): Forecast {
  if (p.total <= 0) return { kind: "unlimited", avg: 0, text: "不限流量", short: "不限量" }
  const remain = p.total - p.used
  if (remain <= 0) return { kind: "out", avg: 0, text: "流量已用完", short: "已用完" }
  const prior = daily.slice(-8, -1).filter((v): v is number => v !== null)
  const pool = prior.length ? prior : daily.slice(-1).filter((v): v is number => v !== null)
  if (!pool.length) return { kind: "none", avg: 0, text: "记录几天后可预测用量", short: "记录中" }
  const avg = pool.reduce((a, b) => a + b, 0) / pool.length
  if (avg <= 0) {
    return {
      kind: "idle",
      avg: 0,
      text: deadline ? `够用到${formatMonthDay(deadline)}${word}` : "近期几乎没有用量",
      short: "充足",
    }
  }
  const runout = Date.now() + (remain / avg) * DAY
  if (deadline && runout >= deadline) {
    return { kind: "enough", avg, date: runout, text: `够用到${formatMonthDay(deadline)}${word}`, short: "够用" }
  }
  return { kind: "runout", avg, date: runout, text: `预计${formatMonthDay(runout)}用完`, short: `${formatMonthDay(runout)}用完` }
}

function computeBudget(p: PlanRecord, remain: number, today: number, deadline: number): DailyBudget | null {
  if (p.total <= 0 || !deadline) return null
  const days = Math.max(1, Math.ceil((deadline - Date.now()) / DAY))
  const todayBudget = (remain + today) / days
  return {
    days,
    today: todayBudget,
    over: Math.max(0, today - todayBudget),
    tomorrow: days > 1 ? remain / (days - 1) : 0,
  }
}

function toView(p: PlanRecord, samples: SamplePoint[]): PlanView {
  const remain = p.total > 0 ? Math.max(0, p.total - p.used) : 0
  const ratio = p.total > 0 ? Math.max(0, Math.min(1, p.used / p.total)) : 0
  const daily = buildDailySeries(p.history, KEEP_DAYS)
  const today = daily[daily.length - 1] ?? 0
  const resetDay = p.resetDay ?? 0
  const reset = resetDay > 0 ? nextResetMs(resetDay) : 0
  const exp = p.expires ?? 0
  const deadline = reset && (!exp || reset < exp) ? reset : exp
  const deadlineWord: "重置" | "到期" = deadline && deadline === reset ? "重置" : "到期"
  return {
    id: p.id,
    name: p.name,
    used: p.used,
    up: p.up ?? 0,
    down: p.down ?? p.used,
    total: p.total,
    remain,
    ratio,
    expires: p.expires,
    t: p.t,
    every: p.every ?? 0,
    resetDay,
    price: p.price ?? 0,
    ua: p.ua ?? "Loon",
    hasUrl: Boolean(planUrl(p.id)),
    err: p.err,
    stale: Boolean(p.stale),
    daily,
    today,
    hourly: buildHourlySeries(samples),
    recent: computeRecentRate(samples),
    deadline,
    deadlineWord,
    budget: computeBudget(p, remain, today, deadline),
    forecast: computeForecast(p, daily, deadline, deadlineWord),
    history: p.history,
  }
}

export function listPlanViews(): PlanView[] {
  const samples = readSamples()
  return rawPlans().map((p) => toView(p, samples[p.id] ?? []))
}

export function aggregatePlans(views: PlanView[]): PlansOverview {
  const sumAt = (idx: number) => {
    const vals = views.map((v) => v.daily[idx]).filter((x): x is number => x !== null)
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null
  }
  const today = localDateKey(Date.now())
  const monthPrefix = today.slice(0, 7)
  const series = Array.from({ length: KEEP_DAYS }, (_, i) => ({
    d: shiftDate(today, i - KEEP_DAYS + 1),
    v: sumAt(i),
  }))
  const inMonth = series.filter((x) => x.d.startsWith(monthPrefix))
  const known = inMonth.filter((x): x is { d: string; v: number } => x.v !== null)
  const prevStart = shiftDate(`${monthPrefix}-01`, -31)
  const prevKnown = series.filter((x): x is { d: string; v: number } => x.v !== null && x.d < `${monthPrefix}-01` && x.d >= prevStart)
  const monthTotal = known.reduce((a, b) => a + b.v, 0)
  const monthAvg = known.length ? monthTotal / known.length : 0
  const prevAvg = prevKnown.length >= 5 ? prevKnown.reduce((a, b) => a + b.v, 0) / prevKnown.length : null
  const hourly = Array.from({ length: 24 }, (_, h) => {
    const vals = views.map((v) => v.hourly[h]).filter((x): x is number => x !== null)
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null
  })
  const peakHour = hourly.reduce<number>((best, v, h) => ((v ?? 0) > (best < 0 ? 0 : (hourly[best] ?? 0)) ? h : best), -1)
  const recents = views.map((v) => v.recent).filter((r): r is { bytes: number; mbps: number } => Boolean(r))
  return {
    totalUsed: views.reduce((a, v) => a + v.used, 0),
    totalRemain: views.reduce((a, v) => a + v.remain, 0),
    totalQuota: views.reduce((a, v) => a + v.total, 0),
    today: views.reduce((a, v) => a + v.today, 0),
    yesterday: sumAt(KEEP_DAYS - 2),
    recent: recents.length
      ? {
          bytes: recents.reduce((a, r) => a + r.bytes, 0),
          mbps: recents.reduce((a, r) => a + r.mbps, 0),
        }
      : null,
    hourly,
    peakHour,
    month: {
      label: `${Number(monthPrefix.slice(5, 7))} 月`,
      total: monthTotal,
      days: inMonth,
      avg: monthAvg,
      max: known.length ? known.reduce((a, b) => (b.v > a.v ? b : a)) : null,
      change: prevAvg && monthAvg ? monthAvg / prevAvg - 1 : null,
    },
  }
}

// ────────────────────────────────────────────────────────────
// Mutations: Add, Manual, Batch Import, Update, Refresh, Remove
// ────────────────────────────────────────────────────────────
function recordSample(id: string, used: number, t: number): void {
  const all = readSamples()
  const next = [...(all[id] ?? []).filter((x) => t - x[0] < SAMPLE_DAYS * DAY), [t, used] as SamplePoint]
  all[id] = next
  writeSamples(all)
}

function mergeHistory(prior: { date: string; used: number }[], used: number, t: number): { date: string; used: number }[] {
  const date = localDateKey(t)
  const cleaned = prior.map((h) => ({ date: normalizeDateKey(h.date), used: h.used })).filter((h) => h.date !== date)
  return [...cleaned, { date, used }].slice(-KEEP_DAYS)
}

export async function addUrlPlan(input: {
  name: string
  url: string
  every?: number
  resetDay?: number
  price?: number
  ua?: string
}): Promise<PlanView> {
  const name = input.name.trim()
  if (!name || /https?:\/\/|[?&].*=/i.test(name)) throw new Error("请填写简短的订阅显示名称")
  const list = rawPlans()
  if (list.some((p) => p.name === name)) throw new Error("已存在同名的订阅")
  const safeUrl = validateHttpsUrl(input.url)
  const ua = input.ua?.trim() || "Loon"
  const usage = await fetchPlanUsage(safeUrl, ua)
  const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  if (!Keychain.set(urlKey(id), safeUrl)) throw new Error("无法将订阅地址写入钥匙串")
  const now = Date.now()
  const item: PlanRecord = {
    id,
    name,
    used: usage.used,
    up: usage.up,
    down: usage.down,
    total: usage.total,
    expires: usage.expires,
    t: now,
    every: input.every ?? 0,
    resetDay: input.resetDay ?? 0,
    price: input.price ?? 0,
    ua,
    history: mergeHistory([], usage.used, now),
  }
  saveRawPlans([item, ...list])
  recordSample(id, usage.used, now)
  return toView(item, readSamples()[id] ?? [])
}

export function addManualPlan(input: {
  name: string
  usedGb: number
  totalGb: number
  expires?: number
  resetDay?: number
  price?: number
}): PlanView {
  const name = input.name.trim()
  if (!name || /https?:\/\//i.test(name)) throw new Error("请填写有效的订阅名称")
  const list = rawPlans()
  if (list.some((p) => p.name === name)) throw new Error("已存在同名的订阅")
  if (!Number.isFinite(input.usedGb) || input.usedGb < 0) throw new Error("已用流量不能为负数")
  if (!Number.isFinite(input.totalGb) || input.totalGb < 0) throw new Error("总流量不能为负数")
  const G = 1024 ** 3
  const used = Math.round(input.usedGb * G)
  const total = Math.round(input.totalGb * G)
  const id = `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
  const now = Date.now()
  const item: PlanRecord = {
    id,
    name,
    used,
    up: 0,
    down: used,
    total,
    expires: input.expires,
    t: now,
    every: 0,
    resetDay: input.resetDay ?? 0,
    price: input.price ?? 0,
    ua: "Loon",
    history: mergeHistory([], used, now),
  }
  saveRawPlans([item, ...list])
  recordSample(id, used, now)
  return toView(item, readSamples()[id] ?? [])
}

export function importBatchPlans(items: { name: string; url: string }[], every = 0): { added: string[]; skipped: string[] } {
  const list = rawPlans()
  const existing = new Set(list.map((p) => p.name))
  const added: string[] = []
  const skipped: string[] = []
  const nextList = [...list]
  for (const item of items) {
    if (existing.has(item.name)) {
      skipped.push(item.name)
      continue
    }
    const safeUrl = validateHttpsUrl(item.url)
    const id = `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
    if (!Keychain.set(urlKey(id), safeUrl)) throw new Error(`写入 ${item.name} 地址到钥匙串失败`)
    existing.add(item.name)
    added.push(item.name)
    nextList.push({
      id,
      name: item.name,
      used: 0,
      up: 0,
      down: 0,
      total: 0,
      t: 0,
      every,
      resetDay: 0,
      price: 0,
      ua: "Loon",
      history: [],
    })
  }
  saveRawPlans(nextList)
  return { added, skipped }
}

export function updatePlanMeta(
  id: string,
  patch: Partial<Pick<PlanRecord, "name" | "every" | "resetDay" | "price" | "ua" | "used" | "total" | "expires">>,
  newUrl?: string,
): void {
  if (newUrl !== undefined) {
    const trimmed = newUrl.trim()
    if (trimmed) {
      const safe = validateHttpsUrl(trimmed)
      if (!Keychain.set(urlKey(id), safe)) throw new Error("无法更新钥匙串中的订阅地址")
    } else if (planUrl(id)) {
      Keychain.remove(urlKey(id))
    }
  }
  const now = Date.now()
  const list = rawPlans().map((p) => {
    if (p.id !== id) return p
    const updatedUsed = patch.used !== undefined ? patch.used : p.used
    const nextHistory = patch.used !== undefined ? mergeHistory(p.history, updatedUsed, now) : p.history
    if (patch.used !== undefined) recordSample(id, updatedUsed, now)
    return {
      ...p,
      ...patch,
      t: patch.used !== undefined ? now : p.t,
      history: nextHistory,
      err: patch.used !== undefined ? undefined : p.err,
      stale: patch.used !== undefined ? false : p.stale,
    }
  })
  saveRawPlans(list)
}

export function pinPlanPrimary(id: string): void {
  const list = rawPlans()
  const target = list.find((p) => p.id === id)
  if (!target) return
  saveRawPlans([target, ...list.filter((p) => p.id !== id)])
}

export async function refreshSinglePlan(id: string): Promise<PlanView> {
  const list = rawPlans()
  const target = list.find((p) => p.id === id)
  if (!target) throw new Error("订阅不存在")
  const url = planUrl(id)
  if (!url) throw new Error("该订阅未绑定链接，请编辑添加链接或手动更新")
  const usage = await fetchPlanUsage(url, target.ua || "Loon")
  const now = Date.now()
  const updated: PlanRecord = {
    ...target,
    used: usage.used,
    up: usage.up,
    down: usage.down,
    total: usage.total,
    expires: usage.expires,
    t: now,
    err: undefined,
    stale: false,
    history: mergeHistory(target.history, usage.used, now),
  }
  saveRawPlans(rawPlans().map((p) => (p.id === id ? updated : p)))
  recordSample(id, usage.used, now)
  return toView(updated, readSamples()[id] ?? [])
}

/** Refreshes auto-scheduled plans that are due. Manual-only plans (every === 0) are never contacted automatically. */
export async function syncDuePlans(force = false): Promise<PlanView[]> {
  const list = rawPlans()
  const now = Date.now()
  const next = [...list]
  await Promise.all(
    list.map(async (p, idx) => {
      const every = p.every ?? 0
      if (every <= 0 && !force) return
      const url = planUrl(p.id)
      if (!url) return
      const minGap = force ? BULK_COOLDOWN : every * HOUR
      if (p.t > 0 && now - p.t < minGap) return
      try {
        const usage = await fetchPlanUsage(url, p.ua || "Loon")
        next[idx] = {
          ...p,
          used: usage.used,
          up: usage.up,
          down: usage.down,
          total: usage.total,
          expires: usage.expires,
          t: now,
          err: undefined,
          stale: false,
          history: mergeHistory(p.history, usage.used, now),
        }
        recordSample(p.id, usage.used, now)
      } catch (e) {
        next[idx] = {
          ...p,
          err: e instanceof Error ? e.message : "刷新失败",
          stale: p.t > 0,
        }
      }
    }),
  )
  saveRawPlans(next)
  return listPlanViews()
}

export function removePlan(id: string): void {
  if (planUrl(id) && !Keychain.remove(urlKey(id))) {
    throw new Error("无法从钥匙串移除订阅地址")
  }
  saveRawPlans(rawPlans().filter((p) => p.id !== id))
  const samples = readSamples()
  delete samples[id]
  writeSamples(samples)
}

export function clearPlanHistory(): void {
  Storage.remove(SAMPLES_KEY)
  saveRawPlans(rawPlans().map((p) => ({ ...p, history: p.t > 0 ? [{ date: localDateKey(p.t), used: p.used }] : [] })))
}

export function expiryLabel(p: Pick<PlanView, "expires" | "resetDay" | "deadline" | "deadlineWord">): string {
  if (!p.deadline) return "未设周期"
  const days = Math.ceil((p.deadline - Date.now()) / DAY)
  if (days < 0) return "已到期"
  if (days === 0) return `今日${p.deadlineWord}`
  return `${days} 天后${p.deadlineWord}`
}

// ────────────────────────────────────────────────────────────
// Usage Alerts (triggered only once per condition until cleared)
// ────────────────────────────────────────────────────────────
export async function checkPlanAlerts(views: PlanView[], alerts: Alerts): Promise<void> {
  if (!alerts.usage && !alerts.runout && !alerts.expire) return
  const sent = Storage.get<Record<string, boolean>>(ALERT_KEY) ?? {}
  const events = planEvents()
  const before = JSON.stringify(sent)

  const notify = async (key: string, active: boolean, title: string, body: string) => {
    if (!active) {
      delete sent[key]
      return
    }
    if (sent[key]) return
    sent[key] = true
    events.unshift({ t: Date.now(), title })
    await Notification.schedule({ title, body })
  }

  for (const p of views) {
    if (p.t <= 0 || p.stale || p.total <= 0) continue
    const extra = p.budget ? `，${p.deadlineWord}前日均可用 ${fmtBytes(p.budget.today)}` : ""
    if (alerts.usage) {
      await notify(`${p.id}:90`, p.ratio >= 0.9, `${p.name} 已用 90%`, `${p.forecast.text}${extra}`)
      await notify(`${p.id}:80`, p.ratio >= 0.8 && p.ratio < 0.9, `${p.name} 已用 80%`, `${p.forecast.text}${extra}`)
    }
    if (alerts.runout) {
      await notify(
        `${p.id}:runout`,
        p.forecast.kind === "runout" && (p.forecast.date ?? 0) - Date.now() < 3 * DAY,
        `${p.name} 预计 3 天内耗尽`,
        `${p.forecast.text}，剩余 ${fmtBytes(p.remain)}`,
      )
    }
    if (alerts.expire) {
      await notify(
        `${p.id}:expire`,
        Boolean(p.expires && p.expires - Date.now() < 3 * DAY && p.expires > Date.now()),
        `${p.name} 即将到期`,
        expiryLabel(p),
      )
    }
  }

  if (JSON.stringify(sent) !== before) {
    Storage.set(ALERT_KEY, sent)
    Storage.set(EVENT_KEY, events.slice(0, 20))
  }
}

// ────────────────────────────────────────────────────────────
// Made-up subscriptions for widget previews before any are added
// ────────────────────────────────────────────────────────────
export function samplePlans(): PlanView[] {
  const G = 1024 ** 3
  const now = Date.now()
  const today = localDateKey(now)
  const build = (
    id: string,
    name: string,
    totalG: number,
    usedG: number,
    baseG: number,
    ampG: number,
    seed: number,
    expireDays: number,
    resetDay: number,
    price: number,
  ): PlanView => {
    const history: { date: string; used: number }[] = []
    let cursor = usedG * G
    for (let i = 0; i < 36; i++) {
      history.unshift({ date: shiftDate(today, -i), used: Math.max(0, cursor) })
      const delta = Math.max(0.25, baseG + ampG * Math.sin(i * 0.85 + seed) + ((i * 5 + seed) % 4) * 0.28)
      cursor = Math.max(0, cursor - delta * G)
    }
    const curHour = new Date(now).getHours()
    const samples: SamplePoint[] = []
    let level = history[history.length - 2]?.used ?? usedG * G * 0.96
    const step = (usedG * G - level) / Math.max(1, curHour + 1)
    for (let h = 0; h <= curHour; h++) {
      level += step * (0.65 + ((h + seed) % 4) * 0.2)
      samples.push([now - (curHour - h) * HOUR, Math.min(usedG * G, level)])
    }
    const rec: PlanRecord = {
      id,
      name,
      used: usedG * G,
      up: usedG * G * 0.11,
      down: usedG * G * 0.89,
      total: totalG * G,
      expires: expireDays ? now + expireDays * DAY : undefined,
      t: now,
      every: 12,
      resetDay,
      price,
      ua: "Loon",
      history,
    }
    return toView(rec, samples)
  }

  return [
    build("demo-1", "主力专线", 200, 118.6, 3.4, 1.5, 1, 24, 1, 32),
    build("demo-2", "备用节点", 120, 44.2, 1.3, 0.7, 3, 68, 0, 18),
    build("demo-3", "自建线路", 1024, 386.0, 9.2, 4.1, 5, 0, 1, 0),
  ]
}
