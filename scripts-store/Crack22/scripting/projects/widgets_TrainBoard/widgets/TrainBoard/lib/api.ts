/**
 * 12306 余票查询：零依赖（只用 fetch），不登录、不查个人身份、不下单。
 *
 * 走 12306 公开接口（与官方 App/网页同源）：
 *   1. station_name.js        —— 车站电报码表（约 170 KB）
 *   2. /otn/leftTicket/init   —— 读取 CLeftTicketUrl（路径会变），可选取 JSESSIONID
 *   3. /otn/<path>?leftTicketDTO.*  —— 余票 JSON
 *
 * 实测（2026-12-18）：
 *   - 余票接口直接请求会被 302 到 error.html；带上至少一个 Cookie 即可（JSESSIONID 或任意
 *     `a=b`）。Cookie 值不影响结果，属于最基本的反爬。fetch 在 Scripting 里有 Cookie 存储，
 *     但我们手动在 header 里补一个，保证每次都能过。
 *   - 返回的内容是 JSON；若被风控则是 HTML 或 {status:false}。
 */

import { QueryError, parseQueryResponse, TrainQuery } from "./seats"
import { isValidDate } from "./time"
import { T, currentLang, type Lang } from "./i18n"

const API_BASE = "https://kyfw.12306.cn"
const STATION_JS = `${API_BASE}/otn/resources/js/framework/station_name.js`
const INIT_URL = `${API_BASE}/otn/leftTicket/init`
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0 Safari/537.36"

export interface Station {
  code: string   // VNP
  name: string   // 北京南
  pinyin: string
  short: string
  city: string   // 北京
}

/** 查询用的 fetch 类型（测试时可注入） */
export type FetchLike = (url: string, init?: any) => Promise<any>

export interface Transport {
  fetch: FetchLike
  now: () => number
}

const DEFAULT_TRANSPORT: Transport = {
  fetch: (url, init) => (globalThis as any).fetch(url, init),
  now: () => Date.now(),
}

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let done = false
    const timer = setTimeout(() => {
      if (done) return
      done = true
      reject(new QueryError("network", T(currentLang(), "err.timeout", { label, s: Math.round(ms / 1000) })))
    }, ms)
    p.then(
      v => {
        if (done) return
        done = true
        clearTimeout(timer)
        resolve(v)
      },
      e => {
        if (done) return
        done = true
        clearTimeout(timer)
        reject(e instanceof QueryError ? e : new QueryError("network", T(currentLang(), "err.fail", { label, msg: String(e?.message ?? e) })))
      },
    )
  })
}

async function getText(res: any, label: string): Promise<string> {
  try {
    return await res.text()
  } catch (e: any) {
    throw new QueryError("network", T(currentLang(), "err.readFail", { label, msg: String(e?.message ?? e) }))
  }
}

export function parseStations(raw: string): Station[] {
  let body = raw.replace(/^[^']*'/, "").replace(/';?\s*$/, "")
  if (body.startsWith("@")) body = body.slice(1)
  // 记录以 @ 开头：5 个符号 + 中文站名 + 电报码 + 拼音 + 短拼 + 序号 + 电话区号 + 城市 + 省略
  const out: Station[] = []
  for (const rec of body.split("@")) {
    if (!rec) continue
    const g = rec.split("|")
    if (g.length < 8 || !g[1] || !g[2]) continue
    out.push({ code: g[2], name: g[1], pinyin: g[3], short: g[4], city: g[7] })
  }
  return out
}

export function findStation(list: Station[], input: string | undefined): Station | null {
  const s = String(input ?? "").trim().replace(/站$/, "")
  if (!s) return null
  if (/^[A-Za-z]{3}$/.test(s)) {
    const hit = list.find(x => x.code.toUpperCase() === s.toUpperCase())
    if (hit) return hit
  }
  const flat = (v: string) => v.replace(/\s/g, "")
  const low = s.toLowerCase()
  return (
    list.find(x => x.name === s) ??
    list.find(x => flat(x.name) === flat(s)) ??
    list.find(x => x.name.startsWith(s)) ??
    list.find(x => x.city === s) ??
    list.find(x => x.city.startsWith(s)) ??
    list.find(x => x.pinyin === low) ??
    list.find(x => x.pinyin.startsWith(low)) ??
    null
  )
}

/** 把站名解析成车站；支持直接写 3 位电报码 */
export function resolveStation(list: Station[], input: string): Station {
  const hit = findStation(list, input)
  if (!hit) throw new QueryError("station", T(currentLang(), "err.station", { name: String(input) }))
  return hit
}

const STATION_TTL = 24 * 3600 * 1000
let stationCache: { list: Station[]; at: number } | null = null

/** 取车站表（内存缓存 24h；传入 cached 可复用持久化的车站表） */
export async function loadStations(t: Transport = DEFAULT_TRANSPORT, cached?: Station[]): Promise<Station[]> {
  if (stationCache && t.now() - stationCache.at < STATION_TTL) return stationCache.list
  if (cached && cached.length >= 500) {
    stationCache = { list: cached, at: t.now() }
    return cached
  }
  let res: any
  try {
    res = await withTimeout(
      Promise.resolve(t.fetch(STATION_JS, { headers: { "User-Agent": UA, Accept: "text/javascript,*/*" }, timeout: 12 })),
      15000, T(currentLang(), "lbl.stationTable"),
    )
  } catch (e: any) {
    throw e instanceof QueryError ? e : new QueryError("network", T(currentLang(), "err.stationTableFail", { msg: String(e?.message ?? e) }))
  }
  if (res.status && res.status >= 400) throw new QueryError("network", T(currentLang(), "err.stationTableHttp", { status: res.status }))
  const text = await getText(res, T(currentLang(), "lbl.stationTable"))
  const list = parseStations(text)
  if (list.length < 50) throw new QueryError("blocked", T(currentLang(), "err.stationTableParse"))
  stationCache = { list, at: t.now() }
  return list
}

export function clearStationCache() {
  stationCache = null
}

/** 读取 CLeftTicketUrl（如 leftTicket/queryG），失败回退 queryZ */
async function resolveQueryPath(t: Transport): Promise<{ path: string }> {
  try {
    const res = await withTimeout(
      Promise.resolve(t.fetch(INIT_URL, { headers: { "User-Agent": UA, Accept: "text/html" }, timeout: 12 })),
      12000, T(currentLang(), "lbl.init"),
    )
    const html = res.status && res.status < 400 ? await getText(res, T(currentLang(), "lbl.init")) : ""
    const path = html.match(/CLeftTicketUrl\s*=\s*'([^'"]+)'/)?.[1] ?? "leftTicket/queryZ"
    return { path: path.replace(/^\/+|\/+$/g, "") }
  } catch (e) {
    // init 页失败不致命：使用默认路径 + 兜底 Cookie
    return { path: "leftTicket/queryZ" }
  }
}

const FALLBACK_COOKIE = "JSESSIONID=0A01TRAINBOARD_FALLBACK"

export interface QueryParams {
  from: string          // 站名或电报码
  to: string
  date: string          // yyyy-MM-dd
  transport?: Transport
  cachedStations?: Station[]
}

/** 查询余票（不登录）。任何失败都抛出 QueryError（带 code）。 */
export async function queryTickets(p: QueryParams): Promise<TrainQuery & { stations: Station[] }> {
  const t = p.transport ?? DEFAULT_TRANSPORT
  if (!isValidDate(p.date)) throw new QueryError("date", T(currentLang(), "err.dateFormat"))
  if (!p.from?.trim() || !p.to?.trim()) throw new QueryError("station", T(currentLang(), "err.stationEmpty"))
  const list = await loadStations(t, p.cachedStations)
  const a = resolveStation(list, p.from)
  const b = resolveStation(list, p.to)
  if (a.code === b.code) throw new QueryError("station", T(currentLang(), "err.sameStation"))
  const { path } = await resolveQueryPath(t)
  const buildUrl = (pth: string) => {
    const qs = [
      `leftTicketDTO.train_date=${encodeURIComponent(p.date)}`,
      `leftTicketDTO.from_station=${encodeURIComponent(a.code)}`,
      `leftTicketDTO.to_station=${encodeURIComponent(b.code)}`,
      "purpose_codes=ADULT",
    ].join("&")
    return `${API_BASE}/otn/${pth}?${qs}`
  }
  const headers = (withJc: boolean) => ({
    "User-Agent": UA,
    Accept: "*/*",
    Referer: `${API_BASE}/otn/leftTicket/init?linktypeid=dc`,
    "Accept-Language": "zh-CN,zh;q=0.9",
    "X-Requested-With": "XMLHttpRequest",
    // 实测：余票接口至少要带一个 Cookie，否则 302 到 error.html。值无关紧要。
    Cookie: withJc
      ? `${FALLBACK_COOKIE}; _jc_save_fromStation=${encodeURIComponent(a.name + "," + a.code)}; _jc_save_toStation=${encodeURIComponent(b.name + "," + b.code)}; _jc_save_fromDate=${p.date}`
      : FALLBACK_COOKIE,
    timeout: 15,
  })
  const attempt = async (pth: string): Promise<string> => {
    let res: any
    try {
      res = await withTimeout(Promise.resolve(t.fetch(buildUrl(pth), { headers: headers(true), redirect: "follow" })), 18000, T(currentLang(), "lbl.query"))
    } catch (e: any) {
      throw e instanceof QueryError ? e : new QueryError("network", T(currentLang(), "err.queryFail", { msg: String(e?.message ?? e) }))
    }
    const status = res.status ?? 0
    // 手动跟随跳转（某些实现 redirect: "follow" 不生效）
    if (status >= 300 && status < 400) {
      const loc = (res.headers?.get?.("location") ?? res.headers?.get?.("Location") ?? "") as string
      if (/error\.html/i.test(loc)) throw new QueryError("blocked", T(currentLang(), "err.redirectError"))
      if (loc) {
        try {
          res = await withTimeout(Promise.resolve(t.fetch(loc, { headers: headers(false), redirect: "follow" })), 18000, T(currentLang(), "lbl.query"))
        } catch (e: any) {
          throw e instanceof QueryError ? e : new QueryError("network", T(currentLang(), "err.redirectFail", { msg: String(e?.message ?? e) }))
        }
      }
    } else if (status === 404) {
      throw new QueryError("not_found", T(currentLang(), "err.notFound", { pth }))
    } else if (status !== 0 && status >= 400) {
      throw new QueryError("network", T(currentLang(), "err.http", { status }))
    }
    return await getText(res, T(currentLang(), "lbl.response"))
  }

  let text = ""
  try {
    text = await attempt(path)
  } catch (e) {
    // queryG 不存在（404）时回退 queryZ；被风控/302/网络错误不回退，直接报
    if (path !== "leftTicket/queryZ" && e instanceof QueryError && e.code === "not_found") text = await attempt("leftTicket/queryZ")
    else throw e
  }
  return parseTicketsText(text, { date: p.date, from: a, to: b, list })
}

/** 把余票接口的原始文本解析成 TrainQuery（导出便于测试） */
export function parseTicketsText(text: string, ctx: { date: string; from: Station; to: Station; list: Station[] }): TrainQuery & { stations: Station[] } {
  const trimmed = (text ?? "").trim()
  if (!trimmed.startsWith("{")) {
    if (/error\.html|net\.error|验证码|captcha|slide/i.test(trimmed) || (trimmed.startsWith("<") && trimmed.length > 0)) {
      throw new QueryError("blocked", T(currentLang(), "err.blockedHtml"))
    }
    throw new QueryError("bad_payload", T(currentLang(), "err.badContent"))
  }
  let json: any
  try {
    json = JSON.parse(trimmed)
  } catch {
    throw new QueryError("bad_payload", T(currentLang(), "err.badJson"))
  }
  if (json.status === false) {
    const msg = Array.isArray(json.messages) ? json.messages.join(" ") : String(json.messages ?? "")
    if (/频繁|稍后|限流|too many|busy/i.test(msg)) throw new QueryError("rate_limit", msg ? T(currentLang(), "err.rateLimitMsg", { msg }) : T(currentLang(), "err.rateLimit"))
    throw new QueryError("bad_payload", msg ? T(currentLang(), "err.statusFalseMsg", { msg }) : T(currentLang(), "err.statusFalse"))
  }
  if (json.data === null || json.data === undefined) {
    throw new QueryError("date", T(currentLang(), "err.notOnSale"))
  }
  const q = parseQueryResponse(json, {
    date: ctx.date,
    fromCode: ctx.from.code,
    toCode: ctx.to.code,
    fromName: ctx.from.name,
    toName: ctx.to.name,
  })
  return { ...q, stations: ctx.list }
}

/** 12306 当日可售范围：今天 ~ 今天+14 */
export function salesWindow(today: string): { start: string; end: string } {
  const [y, m, d] = today.split("-").map(Number)
  const start = new Date(Date.UTC(y, m - 1, d))
  const end = new Date(Date.UTC(y, m - 1, d + 14))
  const fmt = (x: Date) => x.toISOString().slice(0, 10)
  return { start: fmt(start), end: fmt(end) }
}
