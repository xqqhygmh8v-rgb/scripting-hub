// data.ts — 数据层：行情抓取、缓存、偏好与格式化。
// 小组件 widget.tsx、AppIntent app_intents.tsx、App 内详情页 index.tsx 共用本文件。
import { fetch } from "scripting"

export const SYMBOLS = [
  { symbol: "sh000001", name: "上证指数", short: "上证", code: "000001" },
  { symbol: "sz399001", name: "深证成指", short: "深证", code: "399001" },
  { symbol: "sz399006", name: "创业板指", short: "创业板", code: "399006" },
  { symbol: "sh000300", name: "沪深300", short: "沪深300", code: "000300" },
  { symbol: "sh000016", name: "上证50", short: "上证50", code: "000016" },
  { symbol: "sh000905", name: "中证500", short: "中证500", code: "000905" },
]

export const PERIODS = [5, 10, 20, 30, 60]
export const KLINE_DAYS = 60

const CACHE_MAX_AGE = 30 * 60 * 1000   // 断网时最多使用 30 分钟前的缓存
const FRESH_USE_MS = 20 * 1000         // 刚写入的缓存 20 秒内直接复用（按钮交互后秒开）
const KLINE_REUSE_MS = 15 * 60 * 1000  // 同一交易日内复用已抓取的 60 日 K 线

const CACHE_KEY = "big_a_scripting_snapshot_v2"
const CACHE_FILE = "big_a_scripting_snapshot_v2.json"
const PREFS_KEY = "big_a_scripting_prefs_v2"
const PREFS_FILE = "big_a_scripting_prefs_v2.json"

const SINA_HEADERS = {
  Referer: "https://finance.sina.com.cn",
  "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15",
}

export type Quote = {
  price: number
  prevClose: number
  open: number
  high: number
  low: number
  amount: number
  change: number
  changePct: number
  isPreviousClose: boolean
  tradeDate: string | null
  tradeTime: string | null
  closes: number[]
}

export type Snapshot = { savedAt: number; quotes: Record<string, Quote> }

export type Row = {
  index: number
  symbol: string
  name: string
  short: string
  code: string
  quote: Quote | null
  stale: boolean
}

export type Status = "更新" | "缓存数据" | "数据暂不可用"

export type MarketPhase = { key: string; label: string; short: string; live: boolean }

export type Model = {
  rows: Row[]
  status: Status
  updatedAt: number
  market: MarketPhase
}

export type Prefs = { hero: number; period: number; updatedAt: number }

// ---------------------------------------------------------------- 基础工具

function num(value: any): number {
  const n = typeof value === "number" ? value : Number.parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

function cachePath(): string {
  try { return FileManager.appGroupDocumentsDirectory + "/" + CACHE_FILE } catch { return "" }
}

function prefsPath(): string {
  try { return FileManager.appGroupDocumentsDirectory + "/" + PREFS_FILE } catch { return "" }
}

function parseMaybe(raw: any): any | null {
  if (raw == null) return null
  if (typeof raw === "string") {
    try { return JSON.parse(raw) } catch { return null }
  }
  return typeof raw === "object" ? raw : null
}

async function readFileJson(path: string): Promise<any | null> {
  if (!path) return null
  try {
    const text = await FileManager.readAsString(path)
    return parseMaybe(text)
  } catch {
    return null
  }
}

// 同时写 App Group 文件与 Storage，读取时取较新的一份，避免两个环境不同步。
async function writeJson(path: string, key: string, value: any): Promise<void> {
  const encoded = JSON.stringify(value)
  if (path) {
    try { await FileManager.writeAsString(path, encoded) } catch { /* 文件不可写时依赖 Storage */ }
  }
  try { Storage.set(key, encoded) } catch { /* 忽略 */ }
}

async function readJson(path: string, key: string, stampField: string): Promise<any | null> {
  const fromFile = await readFileJson(path)
  let fromStorage: any | null = null
  try { fromStorage = parseMaybe(Storage.get(key)) } catch { fromStorage = null }
  if (fromFile && fromStorage) {
    const a = Number(fromFile[stampField]) || 0
    const b = Number(fromStorage[stampField]) || 0
    return b > a ? fromStorage : fromFile
  }
  return fromFile || fromStorage
}

// ---------------------------------------------------------------- 行情抓取

async function getText(url: string): Promise<string> {
  const response = await fetch(url, { headers: SINA_HEADERS, timeout: 6 })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

function parseRealtime(text: string): Record<string, Quote> {
  const quotes: Record<string, Quote> = {}
  for (const match of text.matchAll(/var hq_str_([^=]+)="([^"]*)";/g)) {
    const fields = match[2].split(",")
    const prevClose = num(fields[2])
    const rawPrice = num(fields[3])
    if (!(prevClose > 0)) continue
    const isPreviousClose = !(rawPrice > 0)
    const price = isPreviousClose ? prevClose : rawPrice
    const rawOpen = num(fields[1])
    const rawHigh = num(fields[4])
    const rawLow = num(fields[5])
    const open = rawOpen > 0 ? rawOpen : price
    const high = rawHigh > 0 ? Math.max(rawHigh, price) : price
    const low = rawLow > 0 ? Math.min(rawLow, price) : price
    const amount = num(fields[9]) > 0 ? num(fields[9]) : 0
    const change = isPreviousClose ? 0 : price - prevClose
    quotes[match[1]] = {
      price,
      prevClose,
      open,
      high,
      low,
      amount,
      change,
      changePct: (change / prevClose) * 100,
      isPreviousClose,
      tradeDate: /^\d{4}-\d{2}-\d{2}$/.test(fields[30] || "") ? fields[30] : null,
      tradeTime: /^\d{2}:\d{2}:\d{2}$/.test(fields[31] || "") ? fields[31] : null,
      closes: [],
    }
  }
  return quotes
}

async function fetchKline(symbol: string, beforeDate: string | null): Promise<number[]> {
  const url = `https://money.finance.sina.com.cn/quotes_service/api/json_v2.php/CN_MarketData.getKLineData?symbol=${symbol}&scale=240&ma=no&datalen=${KLINE_DAYS}`
  const text = await getText(url)
  let records: any
  try { records = JSON.parse(text) }
  catch { records = JSON.parse(text.replace(/([{,])(\w+):/g, '$1"$2":')) }
  if (!Array.isArray(records)) return []
  const closes: number[] = []
  for (const item of records) {
    if (!item || typeof item.day !== "string") continue
    if (beforeDate && item.day >= beforeDate) continue
    const close = num(item.close)
    if (close > 0) closes.push(close)
  }
  return closes.slice(-KLINE_DAYS)
}

function mergeCloses(rt: Quote, cachedQuote: Quote | null, klineCloses: number[] | null): number[] {
  let series: number[] = []
  if (klineCloses && klineCloses.length >= 2) {
    series = klineCloses.slice()
    if (series[series.length - 1] !== rt.price) series.push(rt.price)
  } else if (cachedQuote && cachedQuote.closes.length >= 2) {
    series = cachedQuote.closes.slice()
    const sameDay = !!cachedQuote.tradeDate && cachedQuote.tradeDate === rt.tradeDate
    const last = series[series.length - 1]
    if (last !== rt.price) {
      if (sameDay) series[series.length - 1] = rt.price
      else series.push(rt.price)
    }
  } else {
    series = [rt.prevClose, rt.price]
  }
  return series.slice(-KLINE_DAYS)
}

function validQuote(raw: any): boolean {
  if (!raw || typeof raw !== "object") return false
  return Number.isFinite(raw.price) && raw.price > 0 &&
    Number.isFinite(raw.prevClose) && raw.prevClose > 0 &&
    Number.isFinite(raw.change) &&
    typeof raw.isPreviousClose === "boolean" &&
    Array.isArray(raw.closes) &&
    raw.closes.every((n: any) => Number.isFinite(n) && n > 0)
}

function normalizeQuote(raw: any): Quote {
  const price = raw.price
  const prevClose = raw.prevClose
  const change = Number.isFinite(raw.change) ? raw.change : price - prevClose
  const open = Number.isFinite(raw.open) && raw.open > 0 ? raw.open : prevClose
  const high = Number.isFinite(raw.high) && raw.high > 0 ? Math.max(raw.high, price) : price
  const low = Number.isFinite(raw.low) && raw.low > 0 ? Math.min(raw.low, price) : price
  return {
    price,
    prevClose,
    open,
    high,
    low,
    amount: Number.isFinite(raw.amount) && raw.amount > 0 ? raw.amount : 0,
    change,
    changePct: Number.isFinite(raw.changePct) ? raw.changePct : (change / prevClose) * 100,
    isPreviousClose: raw.isPreviousClose,
    tradeDate: typeof raw.tradeDate === "string" ? raw.tradeDate : null,
    tradeTime: typeof raw.tradeTime === "string" ? raw.tradeTime : null,
    closes: raw.closes.slice(-KLINE_DAYS),
  }
}

// ---------------------------------------------------------------- 缓存

function parseSnapshot(raw: any): Snapshot | null {
  try {
    const data = parseMaybe(raw)
    if (!data || !Number.isFinite(data.savedAt) || data.savedAt > Date.now() + 60 * 1000 || !data.quotes) return null
    const quotes: Record<string, Quote> = {}
    for (const item of SYMBOLS) {
      const q = data.quotes[item.symbol]
      if (validQuote(q)) quotes[item.symbol] = normalizeQuote(q)
    }
    return { savedAt: data.savedAt, quotes }
  } catch {
    return null
  }
}

async function readSnapshot(): Promise<Snapshot | null> {
  return parseSnapshot(await readJson(cachePath(), CACHE_KEY, "savedAt"))
}

async function writeSnapshot(snapshot: Snapshot): Promise<void> {
  await writeJson(cachePath(), CACHE_KEY, snapshot)
}

// ---------------------------------------------------------------- 偏好设置

export async function loadPrefs(): Promise<Prefs> {
  const raw = await readJson(prefsPath(), PREFS_KEY, "updatedAt")
  const hero = raw && Number.isInteger(raw.hero) && raw.hero >= 0 && raw.hero < SYMBOLS.length ? raw.hero : 0
  const period = raw && PERIODS.indexOf(raw.period) >= 0 ? raw.period : 30
  return { hero, period, updatedAt: raw && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0 }
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  const hero = Number.isInteger(prefs.hero) && prefs.hero >= 0 && prefs.hero < SYMBOLS.length ? prefs.hero : 0
  const period = PERIODS.indexOf(prefs.period) >= 0 ? prefs.period : 30
  await writeJson(prefsPath(), PREFS_KEY, { hero, period, updatedAt: Date.now() })
}

export function nextPeriod(current: number): number {
  const i = PERIODS.indexOf(current)
  return PERIODS[(i + 1) % PERIODS.length]
}

// ---------------------------------------------------------------- 市场状态与刷新时机

export function beijingParts(now: number): { weekday: number; minutes: number; date: string } {
  const d = new Date(now + 8 * 3600 * 1000)
  const y = d.getUTCFullYear()
  const mo = d.getUTCMonth() + 1
  const day = d.getUTCDate()
  return {
    weekday: d.getUTCDay(),
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    date: `${y}-${String(mo).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
  }
}

export function marketPhase(quotes: Record<string, Quote>, now: number = Date.now()): MarketPhase {
  const b = beijingParts(now)
  if (b.weekday === 0 || b.weekday === 6) {
    return { key: "holiday", label: "周末休市", short: "休市", live: false }
  }
  const sample = quotes[SYMBOLS[0].symbol]
  // 工作日开盘后，若行情日期仍停留在更早的交易日，基本可判定为节假日休市
  const staleDay = !!sample && !!sample.tradeDate && sample.tradeDate < b.date
  if (b.minutes < 9 * 60 + 15) return { key: "pre", label: "未开盘", short: "未开盘", live: false }
  if (b.minutes < 9 * 60 + 30) return { key: "auction", label: "集合竞价", short: "竞价", live: true }
  if (b.minutes < 9 * 60 + 36 && staleDay) return { key: "auction", label: "集合竞价", short: "竞价", live: true }
  if (b.minutes < 11 * 60 + 30) {
    return staleDay
      ? { key: "holiday", label: "休市", short: "休市", live: false }
      : { key: "trading", label: "交易中", short: "交易中", live: true }
  }
  if (b.minutes < 13 * 60) {
    return staleDay
      ? { key: "holiday", label: "休市", short: "休市", live: false }
      : { key: "break", label: "午间休市", short: "午休", live: false }
  }
  if (b.minutes < 15 * 60) {
    return staleDay
      ? { key: "holiday", label: "休市", short: "休市", live: false }
      : { key: "trading", label: "交易中", short: "交易中", live: true }
  }
  return { key: "closed", label: "已收盘", short: "收盘", live: false }
}

// 智能刷新：交易时段 5 分钟一次；午休/收盘/周末/节假日直接排到下一个关键时点
export function nextRefreshAt(now: number, phase: MarketPhase): number {
  const b = beijingParts(now)
  const at = (dayOffset: number, hour: number, minute: number): number => {
    const d = new Date(now + 8 * 3600 * 1000)
    const base = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + dayOffset, hour, minute, 0, 0)
    return base - 8 * 3600 * 1000
  }
  if (phase.key === "trading") return now + 5 * 60 * 1000
  if (phase.key === "auction") return at(0, 9, 31)
  if (phase.key === "pre") return at(0, 9, 20)
  if (phase.key === "break") return at(0, 13, 1)
  let off = 1
  while (true) {
    const wd = (b.weekday + off) % 7
    if (wd !== 0 && wd !== 6) break
    off++
  }
  return at(off, 9, 20)
}

// ---------------------------------------------------------------- 模型组装

function buildModel(
  quotes: Record<string, Quote>,
  updatedAt: number,
  status: Status,
  freshKeys?: Record<string, boolean> | null
): Model {
  const rows: Row[] = SYMBOLS.map((item, index) => {
    const quote = quotes[item.symbol] || null
    return {
      index,
      symbol: item.symbol,
      name: item.name,
      short: item.short,
      code: item.code,
      quote,
      stale: quote ? (freshKeys ? !freshKeys[item.symbol] : false) : false,
    }
  })
  return { rows, status, updatedAt, market: marketPhase(quotes, Date.now()) }
}

export async function loadModel(options?: { force?: boolean }): Promise<Model> {
  const force = !!(options && options.force)
  const cached = await readSnapshot()
  const now = Date.now()

  // 刚写入的缓存直接复用，避免点按钮刷新后再次等待网络
  if (!force && cached && now - cached.savedAt <= FRESH_USE_MS) {
    return buildModel(cached.quotes, cached.savedAt, "更新")
  }

  let realtime: Record<string, Quote> = {}
  try {
    const ids = SYMBOLS.map(item => item.symbol).join(",")
    realtime = parseRealtime(await getText(`https://hq.sinajs.cn/list=${ids}`))
  } catch { /* 使用有效缓存 */ }

  const freshKeys: Record<string, boolean> = {}
  const fetched = await Promise.all(SYMBOLS.map(async item => {
    const rt = realtime[item.symbol]
    if (!rt) return null
    const prev = cached ? cached.quotes[item.symbol] || null : null
    // 同一交易日内复用已有 K 线，只刷新实时价；跨日或缓存过旧时重新抓取 60 日 K 线
    const canReuse = !!prev && prev.closes.length >= 2 && !!prev.tradeDate &&
      !!rt.tradeDate && prev.tradeDate === rt.tradeDate &&
      now - cached!.savedAt <= KLINE_REUSE_MS
    let klineCloses: number[] | null = null
    if (!canReuse) {
      try { klineCloses = await fetchKline(item.symbol, rt.isPreviousClose ? rt.tradeDate : null) }
      catch { /* 保留实时价格 */ }
    }
    const quote: Quote = { ...rt, closes: mergeCloses(rt, prev, klineCloses) }
    return { symbol: item.symbol, quote }
  }))

  const fresh: Record<string, Quote> = {}
  for (const result of fetched) {
    if (!result) continue
    fresh[result.symbol] = result.quote
    freshKeys[result.symbol] = true
  }

  const hasFresh = Object.keys(fresh).length > 0
  if (hasFresh) {
    const merged: Record<string, Quote> = { ...(cached ? cached.quotes : {}), ...fresh }
    await writeSnapshot({ savedAt: now, quotes: merged })
  }

  const usable = !!cached && now - cached.savedAt <= CACHE_MAX_AGE
  const quotes: Record<string, Quote> = {}
  for (const item of SYMBOLS) {
    const q = fresh[item.symbol] || (usable && cached ? cached.quotes[item.symbol] : null)
    if (q) quotes[item.symbol] = q
  }
  const status: Status = hasFresh ? "更新" : usable ? "缓存数据" : "数据暂不可用"
  const updatedAt = hasFresh ? now : usable && cached ? cached.savedAt : now
  return buildModel(quotes, updatedAt, status, hasFresh ? freshKeys : {})
}

// ---------------------------------------------------------------- 格式化与派生指标

export function fmtPrice(value: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function fmtSigned(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}`
}

export function fmtPct(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}%`
}

export function fmtAmount(value: number): string {
  if (!(value > 0)) return "--"
  if (value >= 1e12) return `${(value / 1e12).toFixed(2)}万亿`
  if (value >= 1e8) return `${Math.round(value / 1e8).toLocaleString("en-US")}亿`
  if (value >= 1e4) return `${Math.round(value / 1e4)}万`
  return `${Math.round(value)}`
}

export function clockText(ts: number): string {
  const b = beijingParts(ts)
  return `${String(Math.floor(b.minutes / 60)).padStart(2, "0")}:${String(b.minutes % 60).padStart(2, "0")}`
}

export function chartSeries(quote: Quote | null, period: number): number[] {
  if (!quote || !quote.closes || quote.closes.length === 0) return []
  const n = Math.max(2, Math.min(period, quote.closes.length))
  return quote.closes.slice(-n)
}

export function seriesReturn(series: number[]): number | null {
  if (!series || series.length < 2) return null
  const first = series[0]
  const last = series[series.length - 1]
  if (!(first > 0)) return null
  return (last / first - 1) * 100
}

export function toneOf(quote: Quote | null): "up" | "down" | "flat" {
  if (!quote || quote.isPreviousClose || !quote.change) return "flat"
  return quote.change > 0 ? "up" : "down"
}

export function amplitude(quote: Quote | null): number | null {
  if (!quote || !(quote.prevClose > 0)) return null
  return ((quote.high - quote.low) / quote.prevClose) * 100
}
