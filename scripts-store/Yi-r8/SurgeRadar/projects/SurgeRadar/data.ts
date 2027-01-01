// Surge Radar v2.5.0 数据层（Scripting App）
// 复刻 zinhan666/LoonRadar v8.3.6 的判定/评分逻辑，数据源换成本机 Surge HTTP API。
// widget.tsx / index.tsx 只 import 本文件，不直接发请求。
// Storage 是 Scripting 全局 API（不在 'scripting' 导出里，import 会拿到 undefined）。
import { fetch as sFetch, Widget } from "scripting"

const store: any = (globalThis as any).Storage
export const SURGE_BASE = "http://127.0.0.1:6170"
export const MEM_LIMIT = 50 * 1024 * 1024 // Surge 网络扩展内存上限约 50MB

const K_LATENCY = "surge-radar-v2-latency"
const K_SNAPSHOTS = "surge-radar-v2-snapshots"
const K_IP = "surge-radar-v2-ip3"
const K_SITES = "surge-radar-v2-sites"
const K_DNS = "surge-radar-v2-dns"
const K_SPEED = "surge-radar-v2-speed"
const K_SETTINGS = "surge-radar-v2-settings"
const K_KEY = "surge-radar-v2-key"

function sget(key: string): any {
  try { return store?.get(key) } catch { return undefined }
}
function sset(key: string, value: any) {
  try { store?.set(key, value) } catch {}
}

// ---------- 工具（照原包 widget.tsx / traffic.ts / radar.tsx） ----------
export function fmtBytes(n?: number): string {
  if (n === undefined || !Number.isFinite(n) || n < 0) return "—"
  if (n === 0) return "0 B"
  const u = ["B", "KB", "MB", "GB", "TB"]
  const i = Math.max(0, Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024))))
  const x = n / 1024 ** i
  const digits = i === 0 || x >= 999.95 ? 0 : i >= 3 && x < 9.995 ? 2 : 1
  return x.toFixed(digits) + " " + u[i]
}
export function flowBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—"
  const i = Math.min(4, Math.floor(Math.log2(Math.max(n, 1)) / 10)), v = n / 1024 ** i
  return v.toFixed(i === 0 || v >= 100 ? 0 : v >= 10 ? 1 : 2) + " " + ["B", "KB", "MB", "GB", "TB"][i]
}
export function trafficPercent(v: number, total: number): string {
  if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(v) || v < 0 || v > total) return "—"
  if (!v) return "0%"
  if (v === total) return "100%"
  const pct = 100 * v / total
  return pct < 0.1 ? "<0.1%" : pct >= 99.95 ? ">99.9%" : pct.toFixed(1) + "%"
}
export function cityLabel(city: string): string {
  if (!/^[A-Z]{2}( |$)/.test(city)) return city
  const code = city.slice(0, 2)
  const flag = Array.from(code).map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join("")
  const names: Record<string, string> = { HK: "香港", SG: "新加坡", TW: "台湾", JP: "日本", US: "美国", KR: "韩国", GB: "英国", DE: "德国", CN: "中国", CA: "加拿大", AU: "澳大利亚", FR: "法国", MO: "澳门", NL: "荷兰", MY: "马来西亚", TH: "泰国", VN: "越南", PH: "菲律宾", ID: "印度尼西亚", IN: "印度", CH: "瑞士", SE: "瑞典", ES: "西班牙", IT: "意大利", PL: "波兰", TR: "土耳其", AE: "阿联酋", BR: "巴西", MX: "墨西哥", NZ: "新西兰", IE: "爱尔兰", BE: "比利时", AT: "奥地利", DK: "丹麦", NO: "挪威", FI: "芬兰", CZ: "捷克", RU: "俄罗斯", UA: "乌克兰", IL: "以色列", ZA: "南非", AR: "阿根廷", CL: "智利", CO: "哥伦比亚" }
  const cities: Record<string, string> = {
    "tokyo": "东京", "osaka": "大阪", "nagoya": "名古屋", "fukuoka": "福冈", "sapporo": "札幌", "sendai": "仙台", "kyoto": "京都", "kobe": "神户", "yokohama": "横滨",
    "seoul": "首尔", "busan": "釜山", "incheon": "仁川", "daegu": "大邱",
    "taipei": "台北", "new taipei": "新北", "taichung": "台中", "kaohsiung": "高雄", "tainan": "台南", "hsinchu": "新竹", "taoyuan": "桃园",
    "los angeles": "洛杉矶", "san jose": "圣何塞", "san francisco": "旧金山", "seattle": "西雅图", "portland": "波特兰", "phoenix": "凤凰城", "las vegas": "拉斯维加斯", "denver": "丹佛", "dallas": "达拉斯", "houston": "休斯敦", "austin": "奥斯汀", "chicago": "芝加哥", "atlanta": "亚特兰大", "miami": "迈阿密", "new york": "纽约", "ashburn": "阿什本", "washington": "华盛顿", "boston": "波士顿", "detroit": "底特律", "minneapolis": "明尼阿波利斯", "salt lake city": "盐湖城", "sacramento": "萨克拉门托", "fremont": "弗里蒙特", "santa clara": "圣克拉拉", "irvine": "尔湾", "san diego": "圣地亚哥", "kansas city": "堪萨斯城", "charlotte": "夏洛特", "nashville": "纳什维尔", "columbus": "哥伦布", "pittsburgh": "匹兹堡", "philadelphia": "费城", "newark": "纽瓦克", "buffalo": "布法罗", "honolulu": "檀香山", "anchorage": "安克雷奇",
    "london": "伦敦", "manchester": "曼彻斯特", "edinburgh": "爱丁堡",
    "frankfurt": "法兰克福", "berlin": "柏林", "munich": "慕尼黑", "hamburg": "汉堡", "dusseldorf": "杜塞尔多夫", "nuremberg": "纽伦堡",
    "paris": "巴黎", "amsterdam": "阿姆斯特丹", "toronto": "多伦多", "vancouver": "温哥华", "montreal": "蒙特利尔",
    "sydney": "悉尼", "melbourne": "墨尔本", "brisbane": "布里斯班", "perth": "珀斯", "auckland": "奥克兰",
    "kuala lumpur": "吉隆坡", "bangkok": "曼谷", "ho chi minh": "胡志明市", "hanoi": "河内", "manila": "马尼拉", "jakarta": "雅加达",
    "mumbai": "孟买", "delhi": "德里", "new delhi": "新德里", "bangalore": "班加罗尔", "bengaluru": "班加罗尔", "chennai": "金奈", "hyderabad": "海得拉巴",
    "zurich": "苏黎世", "stockholm": "斯德哥尔摩", "madrid": "马德里", "milan": "米兰", "rome": "罗马", "warsaw": "华沙",
    "istanbul": "伊斯坦布尔", "dubai": "迪拜", "sao paulo": "圣保罗", "mexico": "墨西哥城",
    "dublin": "都柏林", "brussels": "布鲁塞尔", "vienna": "维也纳", "copenhagen": "哥本哈根", "oslo": "奥斯陆",
    "helsinki": "赫尔辛基", "prague": "布拉格", "moscow": "莫斯科", "kyiv": "基辅", "kiev": "基辅",
    "tel aviv": "特拉维夫", "johannesburg": "约翰内斯堡", "cape town": "开普敦",
    "buenos aires": "布宜诺斯艾利斯", "santiago": "圣地亚哥", "bogota": "波哥大",
  }
  const rawCity = city.slice(3).trim()
  const cityKey = rawCity.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[.,]/g, "").trim()
  const location = cities[cityKey] || cities[cityKey.replace(/\s+city$/, "")] || rawCity
  const label = names[code] || code
  return flag + " " + label + (location && location !== label && !/^(Hong Kong|Singapore|Macao)$/i.test(location) ? " · " + location : "")
}
export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "—"
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")
}
export function hhmm(ts: number): string {
  if (!ts) return "--:--"
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

// ---------- fetch 基础（超时 + 状态/头/正文，供审计记录成败） ----------
type Raw = { status: number; headers: Record<string, string>; body: string; error: string; timedOut: boolean }
async function fetchRaw(url: string, opts: any, timeoutMs: number): Promise<Raw> {
  const started = Date.now()
  let signal: any
  try { signal = (AbortSignal as any).timeout(timeoutMs) } catch {}
  const work = (async (): Promise<Raw> => {
    try {
      const res: any = await sFetch(url, { ...opts, ...(signal ? { signal } : {}) })
      const headers: Record<string, string> = {}
      for (const h of ["location", "cf-ipcountry", "x-vercel-ip-country", "cloudfront-viewer-country", "x-country-code", "cf-mitigated", "retry-after"]) {
        try { headers[h] = res.headers?.get?.(h) || "" } catch { headers[h] = "" }
      }
      let body = ""
      if (res.status !== 429 && !(res.status >= 300 && res.status < 400)) {
        try { body = await res.text() } catch { body = "" }
      }
      return { status: res.status || 0, headers, body, error: "", timedOut: false }
    } catch (e) {
      const timedOut = !!signal?.aborted || /timeout|timed out|abort|超时/i.test(String(e))
      return { status: 0, headers: {}, body: "", error: String(e), timedOut }
    }
  })()
  if (signal) return work
  const timeout = new Promise<Raw>((resolve) =>
    setTimeout(() => resolve({ status: 0, headers: {}, body: "", error: "timeout", timedOut: true }), timeoutMs))
  void started
  return Promise.race([work, timeout])
}
async function fetchJSON(url: string, headers: any, timeoutMs: number): Promise<any> {
  const r = await fetchRaw(url, { headers }, timeoutMs)
  if (r.status < 200 || r.status >= 300 || !r.body) return null
  try { return JSON.parse(r.body) } catch { return null }
}
async function fetchText(url: string, headers: any, timeoutMs: number): Promise<string | null> {
  const r = await fetchRaw(url, { headers }, timeoutMs)
  return r.status >= 200 && r.status < 300 ? r.body : null
}
async function fetchPostJSON(url: string, headers: any, body: any, timeoutMs: number): Promise<any> {
  const r = await fetchRaw(url, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }, timeoutMs)
  if (r.status < 200 || r.status >= 300 || !r.body) return null
  try { return JSON.parse(r.body) } catch { return null }
}
function metric(text: string, name: string): number {
  const re = new RegExp(`^${name}(?:\\{[^}]*\\})?\\s+([0-9.eE+-]+)`, "m")
  const m = text.match(re)
  return m ? parseFloat(m[1]) : NaN
}

// ---------- 1. 参数解析 ----------
// 格式：「密钥;测速组名;ip」，样式词 map/info/ip/media/classic/summary/tint
// 分号或空格分隔；密钥是第一段非样式词，其后非样式词拼测速组名（默认 Global）。
// 密钥留空时回退到应用内保存的密钥（loadKey）。
export type RadarStyle = "map" | "info" | "ip"
export type RadarParams = {
  key: string; group: string; style: RadarStyle
  media: boolean; classic: boolean; tint: boolean
}
const STYLE_WORDS = new Set(["map", "info", "ip", "media", "classic", "summary", "tint"])
export function parseParams(raw?: string): RadarParams {
  const text = String(raw ?? (Widget as any)?.parameter ?? "").trim()
  let style: RadarStyle = "map", media = false, classic = false, tint = false
  const rest: string[] = [] // 非样式词，按段保留（段内空格拼回组名）
  for (const seg of text.split(";")) {
    const kept: string[] = []
    for (const tok of seg.trim().split(/\s+/).filter(Boolean)) {
      const low = tok.toLowerCase()
      if (STYLE_WORDS.has(low)) {
        if (low === "map" || low === "info" || low === "ip") style = low
        else if (low === "media") media = true
        else if (low === "classic") classic = true
        else if (low === "summary") classic = false
        else if (low === "tint") tint = true
      } else kept.push(tok)
    }
    if (kept.length) rest.push(kept.join(" "))
  }
  // 空格分隔且无分号时，第一段里可能同时含密钥和组名：拆第一个词为密钥
  let key = "", group = ""
  if (rest.length === 1 && rest[0].includes(" ")) {
    const sp = rest[0].indexOf(" ")
    key = rest[0].slice(0, sp); group = rest[0].slice(sp + 1).trim()
  } else {
    key = rest[0] || ""; group = rest[1] || ""
  }
  if (!key) key = loadKey()
  if (!group) { const g = sget("surge-radar-group-v2"); if (typeof g === "string" && g) group = g }
  return { key, group: group || "Global", style, media, classic, tint }
}

// ---------- 8. 设置与密钥存取 ----------
export type Settings = {
  style: RadarStyle; skin: "auto" | "light" | "dark"
  regionOnly: boolean; masked: boolean
  placeDetail: boolean // 地区行下方城市 · ASN（照原版，默认开）
  showVersion: boolean; showClock: boolean
  includeDirect: boolean // 节点流量计入直连（默认关，照原版）
  classic: boolean; range: number // 0 当前隧道 / 1 今日 / 2 近24h
  // 外观（v2.5.0 跟进原版 v8.3.12/v8.3.17）：颜色为 #RRGGBB，null=默认配色不动
  bg: string | null; bgEnd: string | null // 小组件背景底色 / 渐变第二色
  pageLinked: boolean // 设置页背景跟随小组件
  page: string | null; pageEnd: string | null // 设置页单独背景
  modeRule: string | null; modeDirect: string | null; modeProxy: string | null
}
export const DEFAULT_SETTINGS: Settings = {
  style: "map", skin: "auto", regionOnly: false, masked: false, placeDetail: true,
  showVersion: true, showClock: true, classic: false, range: 0, includeDirect: false,
  bg: null, bgEnd: null, pageLinked: true, page: null, pageEnd: null,
  modeRule: null, modeDirect: null, modeProxy: null,
}
// 背景预设（照原版 swatches35，冰川为 v8.3.17 新增主题色）
export const BG_SWATCHES: [string, string][] = [
  ["冰川", "#5964CC"], ["淡紫", "#B39AEA"], ["暖橙", "#F58B29"], ["天空蓝", "#3585EA"],
  ["薄荷绿", "#24B78A"], ["葡萄紫", "#8652EE"], ["石墨灰", "#777687"],
]
export function normHex(v: any): string | null {
  if (typeof v !== "string") return null
  const s = v.trim()
  if (/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return s.slice(0, 7).toUpperCase()
  if (/^#[0-9a-f]{3}$/i.test(s)) return ("#" + [...s.slice(1)].map((c) => c + c).join("")).toUpperCase()
  const m = /^rgba?\(\s*([.\d]+)\s*,\s*([.\d]+)\s*,\s*([.\d]+)/i.exec(s)
  if (m) {
    const rgb = m.slice(1, 4).map(Number)
    if (rgb.every((n) => n >= 0 && n <= 255))
      return "#" + rgb.map((n) => Math.round(n).toString(16).padStart(2, "0")).join("").toUpperCase()
  }
  return null
}
function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}
export function mixHex(base: string, accent: string, amount: number): string {
  const c = channels(accent)
  return "#" + channels(base).map((v, i) =>
    Math.round(v + (c[i] - v) * amount).toString(16).padStart(2, "0")).join("").toUpperCase()
}
function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((x) => {
    const v = x / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// 模式文字色：把用户选色压到深浅背景都可读（照原版 modeInk35 思路）
export function modeInk(hex: string): { light: string; dark: string } {
  let light = hex, dark = hex
  for (let n = 0; n < 12 && luminance(light) > 0.112; n++) light = mixHex(light, "#120E1C", 0.12)
  for (let n = 0; n < 12 && luminance(dark) < 0.365; n++) dark = mixHex(dark, "#FFFFFF", 0.16)
  return { light, dark }
}
// 背景渐变：底色只轻染画布、保证文字对比度（照原版 canvas35 思路）；
// 冰川预设用原版三色渐变。skin 强制深浅时只回单份。
export function canvasStyle(
  first: string | null, last: string | null, skin: string,
): any {
  if (!first) return null
  const end = last || first
  const grad = (a: string, b: string) =>
    ({ colors: [a, b], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } })
  let light: any, dark: any
  if (first === "#5964CC" && end === first) {
    light = { colors: ["#D8E5F7", "#D7E9F4", "#D4ECEA"], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }
    dark = { colors: ["#14233D", "#102030", "#112C31"], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } }
  } else {
    const lightEnd = mixHex("#FBFBFF", end, 0.17)
    const darkStart = mixHex("#110E1B", first, 0.25)
    light = grad(mixHex("#FFFFFF", first, 0.065),
      luminance(lightEnd) < 0.69 ? mixHex("#FBFBFF", end, 0.13) : lightEnd)
    dark = grad(luminance(darkStart) > 0.04 ? mixHex("#110E1B", first, 0.155) : darkStart,
      mixHex("#0D0D13", end, 0.055))
  }
  return skin === "dark" ? dark : skin === "light" ? light : { light, dark }
}
export function loadSettings(): Settings {
  const v = sget(K_SETTINGS) || {}
  return {
    style: ["map", "info", "ip"].includes(v.style) ? v.style : DEFAULT_SETTINGS.style,
    skin: ["auto", "light", "dark"].includes(v.skin) ? v.skin : DEFAULT_SETTINGS.skin,
    regionOnly: v.regionOnly === true,
    placeDetail: v.placeDetail !== false,
    masked: v.masked === true,
    showVersion: v.showVersion !== false,
    showClock: v.showClock !== false,
    classic: v.classic === true,
    range: [0, 1, 2].includes(v.range) ? v.range : 0,
    includeDirect: v.includeDirect === true,
    bg: normHex(v.bg), bgEnd: normHex(v.bgEnd),
    pageLinked: v.pageLinked !== false,
    page: normHex(v.page), pageEnd: normHex(v.pageEnd),
    modeRule: normHex(v.modeRule), modeDirect: normHex(v.modeDirect),
    modeProxy: normHex(v.modeProxy),
  }
}
export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...loadSettings(), ...patch }
  sset(K_SETTINGS, next)
  return next
}
export function saveKey(key: string) { sset(K_KEY, String(key || "").trim()) }
export function loadKey(): string {
  const v = sget(K_KEY)
  return typeof v === "string" ? v : ""
}

// ---------- 2. Surge 数据 ----------
export type NodeTraffic = { name: string; down: number; up: number }
export type SurgeData = {
  ok: boolean; mode: string; down: number; up: number
  mem: number; memRatio: number; active: number; requests: number
  node: string; groupSelected: string; latency: number; latencyAt: number
  ranking: NodeTraffic[]; uptimeSec?: number; dnsCache: number; ts: number
}
type Snapshot = { ts: number; down: number; up: number; ranking: NodeTraffic[] }
// 非节点策略不进排行：REJECT 系永远排除；DIRECT 仅在「计入直连」打开时保留
export function isNonNodePolicy(name: string, includeDirect: boolean): boolean {
  const n = String(name || "").trim().toUpperCase()
  if (n === "DIRECT") return !includeDirect
  return n === "REJECT" || n.startsWith("REJECT-") || n.startsWith("REJECT_")
}
function filterRanking(rows: NodeTraffic[], includeDirect: boolean): NodeTraffic[] {
  return rows.filter((r) => !isNonNodePolicy(r.name, includeDirect))
}

function loadSnapshots(): Snapshot[] {
  const v = sget(K_SNAPSHOTS)
  return Array.isArray(v) ? v.filter((s) => s && Number.isFinite(s.ts)) : []
}
// 流量快照：最多保留 48h、每 >=10 分钟一条（计数器回退=隧道重启，立即补一条标新纪元）
function saveSnapshot(down: number, up: number, ranking: NodeTraffic[]) {
  const now = Date.now()
  const list = loadSnapshots().filter((s) => now - s.ts <= 48 * 3600_000)
  const last = list[list.length - 1]
  const reset = !!last && (down < last.down || up < last.up)
  if (!last || reset || now - last.ts >= 10 * 60_000) {
    list.push({ ts: now, down, up, ranking: ranking.slice(0, 40) })
    sset(K_SNAPSHOTS, list)
  }
}

export async function loadSurge(key: string, group: string, forceLatency = false): Promise<SurgeData> {
  const headers = { "X-Key": key }
  const empty: SurgeData = {
    ok: false, mode: "", down: NaN, up: NaN, mem: NaN, memRatio: NaN,
    active: NaN, requests: NaN, node: "--", groupSelected: "--",
    latency: NaN, latencyAt: 0, ranking: [], dnsCache: NaN, ts: Date.now(),
  }
  if (!key) return empty
  const [traffic, metricsText, outbound, sel] = await Promise.all([
    fetchJSON(`${SURGE_BASE}/v1/traffic`, headers, 4000),
    fetchText(`${SURGE_BASE}/v1/metrics`, headers, 4000),
    fetchJSON(`${SURGE_BASE}/v1/outbound`, headers, 4000),
    fetchJSON(`${SURGE_BASE}/v1/policy_groups/select?group_name=${encodeURIComponent(group)}`, headers, 4000),
  ])
  if (!traffic && !metricsText && !outbound) return empty

  let down = 0, up = 0, reqCount = 0, hasReq = false
  const ranking: NodeTraffic[] = []
  const connector = traffic?.connector ?? {}
  for (const name of Object.keys(connector)) {
    const dIn = Number(connector[name]?.in ?? 0)
    const dOut = Number(connector[name]?.out ?? 0)
    down += dIn; up += dOut
    ranking.push({ name, down: dIn, up: dOut })
    const c = Number(connector[name]?.count ?? connector[name]?.requests ?? NaN)
    if (Number.isFinite(c)) { reqCount += c; hasReq = true }
  }
  ranking.sort((a, b) => (b.down + b.up) - (a.down + a.up))

  // 选中项可能是子组（如 Global→HK→节点），递归解析到具体节点再测速
  const groupSelected = sel?.policy ?? "--"
  let node = groupSelected
  for (let i = 0; i < 5 && node !== "--"; i++) {
    const next = await fetchJSON(
      `${SURGE_BASE}/v1/policy_groups/select?group_name=${encodeURIComponent(node)}`, headers, 3000)
    if (!next?.policy || next.policy === node) break
    node = next.policy
  }

  // 延迟缓存 10 分钟（含节点名，节点变了重测）
  let latency = NaN, latencyAt = 0
  const cachedLat = sget(K_LATENCY)
  if (!forceLatency && node !== "--" && cachedLat?.node === node &&
      Number.isFinite(cachedLat.latency) && Date.now() - cachedLat.ts < 10 * 60_000) {
    latency = cachedLat.latency; latencyAt = cachedLat.ts
  } else if (node !== "--") {
    const t = await fetchPostJSON(`${SURGE_BASE}/v1/policies/test`, headers,
      { policy_names: [node], url: "http://www.gstatic.com/generate_204" }, 6000)
    const r = t?.[node] ?? (Array.isArray(t) ? t[0] : null)
    const tcp = Number(r?.tcp ?? NaN)
    latencyAt = Date.now()
    if (Number.isFinite(tcp) && tcp > 0) {
      latency = tcp
      sset(K_LATENCY, { node, latency, ts: latencyAt })
    }
  }

  const mt = metricsText ?? ""
  let requests = NaN
  for (const name of ["surge_requests_total", "surge_total_requests", "surge_request_total",
    "surge_requests", "surge_request_count", "surge_total_request_count",
    "surge_http_requests_total", "surge_connections_total"]) {
    requests = metric(mt, name)
    if (Number.isFinite(requests)) break
  }
  if (!Number.isFinite(requests) && hasReq) requests = reqCount

  let uptimeSec: number | undefined
  for (const name of ["surge_uptime_seconds", "surge_process_uptime_seconds", "process_uptime_seconds", "surge_uptime"]) {
    const v = metric(mt, name)
    if (Number.isFinite(v) && v >= 0) { uptimeSec = v; break }
  }
  if (uptimeSec === undefined) {
    const raw = Number(traffic?.uptime ?? outbound?.uptime ?? NaN)
    if (Number.isFinite(raw) && raw >= 0) uptimeSec = raw
  }
  if (uptimeSec === undefined) {
    const start = Number(traffic?.startTime ?? outbound?.startTime ?? NaN)
    if (Number.isFinite(start) && start > 0) {
      const startMs = start < 1e12 ? start * 1000 : start
      if (startMs <= Date.now()) uptimeSec = (Date.now() - startMs) / 1000
    }
  }

  const mem = metric(mt, "surge_memory_bytes")
  if (traffic) saveSnapshot(down, up, ranking)
  return {
    ok: true, mode: outbound?.mode ?? "", down, up,
    mem, memRatio: Number.isFinite(mem) ? mem / MEM_LIMIT : NaN,
    active: metric(mt, "surge_active_requests"),
    requests, node, groupSelected, latency, latencyAt, ranking,
    uptimeSec, dnsCache: metric(mt, "surge_dns_cache_entries"), ts: Date.now(),
  }
}

// ---------- 3. 流量范围（快照差分） ----------
export const RANGES = ["当前隧道", "今日", "近24h"]
export type TrafficRange = {
  scope: number; rows: NodeTraffic[]; total: number; down: number; up: number
  at: number; from: number; note: string
}
// scope 0 当前隧道 / 1 今日 / 2 近24h。current 传入时作差分终点（最新实测），
// 否则用最新快照。逐段累加正增量，隧道重启计数器回退不会算出负数。
export function trafficRange(scope: number, current?: SurgeData): TrafficRange {
  const now = Date.now()
  const includeDirect = loadSettings().includeDirect
  const snaps = loadSnapshots()
  const endpoint: Snapshot | undefined = current?.ok
    ? { ts: current.ts || now, down: current.down, up: current.up, ranking: current.ranking }
    : snaps[snaps.length - 1]
  if (!endpoint) {
    return { scope, rows: [], total: NaN, down: NaN, up: NaN, at: 0, from: 0, note: "暂无流量快照，刷新几次后可算今日/近24h" }
  }
  if (scope === 0) {
    const rows = filterRanking([...endpoint.ranking], includeDirect)
      .sort((a, b) => (b.down + b.up) - (a.down + a.up))
    const down = rows.reduce((s, r) => s + r.down, 0)
    const up = rows.reduce((s, r) => s + r.up, 0)
    return { scope, rows, total: down + up, down, up, at: endpoint.ts, from: 0, note: "" }
  }
  const start = scope === 2
    ? endpoint.ts - 24 * 3600_000
    : (() => { const d = new Date(endpoint.ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() })()
  // 起点：start 之前最后一条作基线；没有则从 start 后第一条起算并注明
  const before = snaps.filter((s) => s.ts <= start)
  const inWindow = snaps.filter((s) => s.ts > start && s.ts < endpoint.ts)
  const points: Snapshot[] = []
  let note = ""
  if (before.length) points.push(before[before.length - 1])
  else if (inWindow.length) note = `自 ${hhmm(inWindow[0].ts)} 起（${scope === 1 ? "今日零点" : "24h 前"}无快照）`
  points.push(...inWindow, endpoint)
  if (points.length < 2) {
    return { scope, rows: [], total: NaN, down: NaN, up: NaN, at: endpoint.ts, from: start, note: "快照不足：需至少两条间隔的快照，继续使用后自动积累" }
  }
  const byName = new Map<string, NodeTraffic>()
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    const prev = new Map(a.ranking.map((r) => [r.name, r]))
    for (const r of b.ranking) {
      const p = prev.get(r.name)
      const dd = Math.max(0, r.down - (p?.down ?? 0))
      const du = Math.max(0, r.up - (p?.up ?? 0))
      if (!dd && !du) continue
      const cur = byName.get(r.name) || { name: r.name, down: 0, up: 0 }
      cur.down += dd; cur.up += du
      byName.set(r.name, cur)
    }
  }
  const rows = filterRanking([...byName.values()], includeDirect)
    .sort((x, y) => (y.down + y.up) - (x.down + x.up))
  const down = rows.reduce((s, r) => s + r.down, 0)
  const up = rows.reduce((s, r) => s + r.up, 0)
  return { scope, rows, total: down + up, down, up, at: endpoint.ts, from: points[0].ts, note }
}

// ---------- 4. 出口 IP 四源核对（地区多源投票）（照原包 exit.ts，缓存 1h） ----------
export type IpInfo = {
  ip: string; country: string; countryName: string; city: string
  asn: string; isp: string; kind: string
  score: number; risk: string; verification: string; source: string
  ts: number; audit: string[]; old?: boolean
}
const COUNTRY_NAMES: Record<string, string> = {
  HK: "香港", TW: "台湾", JP: "日本", KR: "韩国", SG: "新加坡", US: "美国",
  GB: "英国", DE: "德国", FR: "法国", CA: "加拿大", AU: "澳大利亚",
  IN: "印度", TH: "泰国", VN: "越南", PH: "菲律宾", MY: "马来西亚",
  ID: "印尼", CN: "中国", MO: "澳门",
}
type IpSample = {
  name: string; ip: string; country: string; city: string; asn: string; isp: string
  kind: string; score: number; risk: string; home: string // 住宅信号/非住宅信号/冲突/""
  dc: boolean | null; mobile: boolean | null
}
const cleanStr = (s: unknown): string =>
  typeof s === "string" && /^[\p{L}\p{N} .,&()'-]{1,100}$/u.test(s) && !/\d+\.\d+\.\d+\.\d+/.test(s) ? s.trim() : ""
const asnOf = (v: unknown): string => {
  const m = String(v ?? "").match(/^(?:AS)?(\d{1,10})$/i)
  return m ? "AS" + m[1] : ""
}
function orgKind(type: unknown): string {
  const map: Record<string, string> = {
    isp: "运营商", hosting: "托管服务商", business: "其他机构",
    government: "政务机构", banking: "金融机构", education: "教育机构",
  }
  return map[String(type || "").toLowerCase()] || ""
}
function validIp(v: unknown): string {
  const s = String(v || "").trim().toLowerCase()
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s) && s.split(".").every((n) => Number(n) <= 255) && s !== "0.0.0.0") return s
  if (/^[0-9a-f:]+$/.test(s) && s.includes(":") && s !== "::") return s
  return ""
}

// ipapi.is 五标记齐全才评分（照原包 classify 权重）
function scoreIpapi(v: any, kind: string): { score: number; risk: string } {
  if (!["is_tor", "is_abuser", "is_proxy", "is_vpn", "is_datacenter"].every((k) => typeof v[k] === "boolean"))
    return { score: NaN, risk: "未知" }
  const dc = v.is_datacenter === true
  const n = Number(v.is_proxy) + Number(v.is_vpn)
  let score = dc ? 78 : kind === "移动网络" ? 92 : 72
  score -= (dc ? 8 : 0) + (v.is_tor ? 55 : 0) + (v.is_abuser ? 35 : 0) + (n === 2 ? 30 : n === 1 ? 16 : 0)
  if (kind === "移动网络" && !n && !v.is_tor && !v.is_abuser) score += 3
  score = Math.max(0, score)
  const risk = v.is_tor || v.is_abuser || score < 45 || (n === 2 && score < 60) ? "高风险"
    : score < 75 || dc || n ? "中风险" : "低风险"
  return { score, risk }
}

async function ipSource(name: string, url: string): Promise<{ sample?: IpSample; note: string }> {
  const r = await fetchRaw(url, { credentials: "omit", headers: { Accept: "application/json", "Cache-Control": "no-cache" } }, 6000)
  if (r.status !== 200) {
    return { note: `${name} ${r.timedOut ? "超时" : r.status ? "HTTP " + r.status : /tls|ssl|证书/i.test(r.error) ? "TLS 失败" : "未响应"}` }
  }
  let v: any
  try { v = JSON.parse(r.body) } catch { return { note: `${name} 字段不足` } }
  const ip = validIp(v?.ip)
  if (!ip || v.error || v.success === false) return { note: `${name} 字段不足` }

  if (name === "ippure") {
    // country 可能是代码也可能是英文名，防御式归一
    const NAME2CODE: Record<string, string> = {
      "hong kong": "HK", taiwan: "TW", japan: "JP", "south korea": "KR", korea: "KR",
      singapore: "SG", "united states": "US", "united kingdom": "GB", germany: "DE",
      france: "FR", canada: "CA", australia: "AU", india: "IN", thailand: "TH",
      vietnam: "VN", philippines: "PH", malaysia: "MY", indonesia: "ID",
      china: "CN", macao: "MO", macau: "MO",
    }
    const raw = String(v.countryCode || v.country_code || v.country || "").trim()
    const country = /^[A-Za-z]{2}$/.test(raw) ? raw.toUpperCase() : NAME2CODE[raw.toLowerCase()] || ""
    if (!country) return { note: `${name} 字段不足` }
    const fraud = Number(v.fraudScore)
    const scored = Number.isFinite(fraud) && fraud >= 0 && fraud <= 100
    const score = scored ? 100 - fraud : NaN
    const res = typeof v.isResidential === "boolean" ? v.isResidential : null
    return {
      note: `${name} ${scored ? "已评分" : "无评分"}`,
      sample: {
        name, ip, country, city: cleanStr(v.city),
        asn: asnOf(v.asn), isp: cleanStr(v.asOrganization) || "未知",
        kind: res === true ? "疑似住宅" : res === false ? "商业机房" : "未知",
        score, risk: !scored ? "未知" : score < 45 ? "高风险" : score < 75 ? "中风险" : "低风险",
        home: res === true ? "住宅信号" : res === false ? "非住宅信号" : "",
        dc: res === false ? true : null, mobile: null,
      },
    }
  }
  if (name === "IPQuery") {
    const country = String(v.location?.country_code || "").toUpperCase()
    if (!/^[A-Z]{2}$/.test(country)) return { note: `${name} 字段不足` }
    const f = v.risk || {}
    const dc = f.is_datacenter === true, mobile = f.is_mobile === true
    const kind = dc ? "商业机房" : mobile ? "移动网络" : orgKind(v.isp?.type) || "未知"
    const riskScore = Number(f.risk_score)
    const scored = Number.isInteger(riskScore) && riskScore >= 0 && riskScore <= 100
    const score = scored ? 100 - riskScore : NaN
    return {
      note: `${name} ${scored ? "已评分" : "无评分"}`,
      sample: {
        name, ip, country, city: cleanStr(v.location?.city),
        asn: asnOf(v.isp?.asn), isp: cleanStr(v.isp?.org) || cleanStr(v.isp?.isp) || "未知",
        kind, score, risk: !scored ? "未知" : score < 45 ? "高风险" : score < 75 ? "中风险" : "低风险",
        home: "", dc: typeof f.is_datacenter === "boolean" ? f.is_datacenter : null,
        mobile: typeof f.is_mobile === "boolean" ? f.is_mobile : null,
      },
    }
  }
  if (name === "ipapi.is") {
    const country = String(v.location?.country_code || v.country_code || v.country || "").toUpperCase()
    if (!/^[A-Z]{2}$/.test(country)) return { note: `${name} 字段不足` }
    const flags = { ...v, is_vpn: v.is_vpn && typeof v.is_vpn === "object" ? true : v.is_vpn }
    const dc = v.is_datacenter === true, mobile = v.is_mobile === true
    const asnObj = typeof v.asn === "object" && v.asn ? v.asn : {}
    const kind = dc ? "商业机房" : mobile ? "移动网络"
      : orgKind(v.company?.type) || orgKind(asnObj.type) || "未知"
    const { score, risk } = scoreIpapi(flags, kind)
    return {
      note: `${name} ${Number.isFinite(score) ? "已评分" : "无评分"}`,
      sample: {
        name, ip, country, city: cleanStr(v.location?.city || v.city),
        asn: asnOf(asnObj.asn ?? v.asn),
        isp: cleanStr(asnObj.org) || cleanStr(v.company?.name) || "未知",
        kind, score, risk, home: "",
        dc: typeof v.is_datacenter === "boolean" ? v.is_datacenter : null,
        mobile: typeof v.is_mobile === "boolean" ? v.is_mobile : null,
      },
    }
  }
  // IPScope：住宅信号
  const geo = v.geo || v.geography || {}
  const country = String(geo.country_code || geo.country_iso_code || geo.country || "").toUpperCase()
  if (!/^[A-Z]{2}$/.test(country)) return { note: `${name} 字段不足` }
  const conn = v.connection || {}
  const dc = conn.is_hosting === true || v.security?.is_hosting === true
  const mobile = conn.is_mobile === true
  let home = ""
  if (conn.is_residential === true) {
    home = (mobile || dc || conn.is_business === true ||
      !["residential", "isp"].includes(conn.connection_type)) ? "冲突" : "住宅信号"
  } else if (conn.is_residential === false) home = "非住宅信号"
  return {
    note: `${name} ${home || "无住宅信号"}`,
    sample: {
      name, ip, country, city: cleanStr(geo.city),
      asn: asnOf(v.network?.asn), isp: cleanStr(v.network?.organization) || "未知",
      kind: dc ? "商业机房" : mobile ? "移动网络" : home === "住宅信号" ? "疑似住宅" : "未知",
      score: NaN, risk: "未知", home,
      dc: typeof conn.is_hosting === "boolean" ? conn.is_hosting : null,
      mobile: typeof conn.is_mobile === "boolean" ? conn.is_mobile : null,
    },
  }
}

export async function loadIp(force = false): Promise<IpInfo> {
  const now = Date.now()
  const cached: IpInfo | undefined = sget(K_IP)
  if (!force && cached?.ip && cached.ip !== "--" && now - cached.ts < 3600_000) return cached

  // Surge 出口下各源应同出口，单源多半是某源失败：超时放宽 6000ms，逐源记录成败
  const results = await Promise.all([
    ipSource("ippure", "https://my.ippure.com/v1/info"),
    ipSource("IPQuery", "https://api.ipquery.io/?format=json"),
    ipSource("ipapi.is", "https://api.ipapi.is/"),
    ipSource("IPScope", "https://api.ipscope.io/v1/ip/me"),
  ])
  const audit = results.map((r) => r.note)
  const samples = results.map((r) => r.sample).filter(Boolean) as IpSample[]
  if (!samples.length) {
    if (cached?.ip && cached.ip !== "--") return { ...cached, old: true, audit: [...audit, "各源均失败，沿用缓存"] }
    return {
      ip: "--", country: "", countryName: "未知地区", city: "", asn: "--", isp: "未知",
      kind: "未知", score: NaN, risk: "未知", verification: "待检测", source: "",
      ts: now, audit,
    }
  }
  // 出口地址：同地址样本最多的一组为准（防某源走偏出口）
  const byIp = new Map<string, IpSample[]>()
  for (const s of samples) byIp.set(s.ip, [...(byIp.get(s.ip) || []), s])
  const sameIp = [...byIp.values()].sort((a, b) => b.length - a.length)[0]
  // 地区多源投票：多数一致定地区；平票按来源可信序（IPQuery 曾把阿里香港误标 SG，排最后）
  const SRC_ORDER = ["ippure", "IPScope", "ipapi.is", "IPQuery"]
  const votes = new Map<string, IpSample[]>()
  for (const s of sameIp) votes.set(s.country, [...(votes.get(s.country) || []), s])
  const ranked = [...votes.entries()].sort((a, b) =>
    b[1].length - a[1].length ||
    Math.min(...a[1].map((s) => SRC_ORDER.indexOf(s.name))) -
    Math.min(...b[1].map((s) => SRC_ORDER.indexOf(s.name))))
  const [winCountry, winSamples] = ranked[0]
  const unanimous = ranked.length === 1
  const majority = winSamples.length > sameIp.length / 2
  audit.push(
    `地区投票 · ${sameIp.map((s) => `${s.name} ${s.country}`).join("、")} → ${winCountry}（${winSamples.length}/${sameIp.length}）` +
    (sameIp.length === 1 ? "，单源未核实，地区仅供参考" : unanimous ? "" : majority ? "，少数源分歧已隔离" : "，无多数，按来源可信序取"))
  // 主来源：胜出地区样本里按可信序取，字段与城市以它为准
  const primary = [...winSamples].sort((a, b) =>
    SRC_ORDER.indexOf(a.name) - SRC_ORDER.indexOf(b.name))[0]
  // 可比：同地址、胜出地区、ASN 不冲突
  const comparable = winSamples.filter((s) =>
    !primary.asn || !s.asn || s.asn === primary.asn)
  const isolated = samples.filter((s) => !comparable.includes(s))
  if (isolated.length) audit.push("地址、地区或 ASN 不一致的样本已隔离")

  let { asn, isp, kind, score, risk } = primary
  let city = primary.city
  for (const s of comparable) {
    if (s === primary) continue
    const filled: string[] = []
    if (!asn && s.asn) { asn = s.asn; filled.push("ASN") }
    if (isp === "未知" && s.isp !== "未知") { isp = s.isp; filled.push("ISP") }
    if (!city && s.city) { city = s.city; filled.push("城市") }
    if (kind === "未知" && s.kind !== "未知") { kind = s.kind; filled.push("属性") }
    if (!Number.isFinite(score) && Number.isFinite(s.score)) { score = s.score; risk = s.risk; filled.push("评分") }
    if (filled.length) audit.push(`${s.name} 补全${filled.join("、")}`)
  }
  // 纯净度公式不变：评分仍优先已评分 IPQuery，其次 ipapi.is，再其余同地址样本
  const scoredSrc = sameIp.find((s) => s.name === "IPQuery" && Number.isFinite(s.score))
    || sameIp.find((s) => s.name === "ipapi.is" && Number.isFinite(s.score))
    || sameIp.find((s) => Number.isFinite(s.score))
  if (scoredSrc) { score = scoredSrc.score; risk = scoredSrc.risk }
  // 住宅判定：有住宅信号且无机房/移动标记与冲突才算疑似住宅
  const homes = comparable.map((s) => s.home).filter(Boolean)
  const positive = homes.includes("住宅信号")
  const homeConflict = homes.includes("冲突") ||
    (positive && (homes.includes("非住宅信号") ||
      comparable.some((s) => s.dc === true || s.mobile === true || s.kind === "托管服务商")))
  if (positive && !homeConflict) kind = "疑似住宅"
  if (homes.length) audit.push(`住宅属性 · ${homeConflict ? "属性冲突" : positive ? "疑似住宅" : "非住宅信号"}`)
  const kindConflict = new Set(comparable.map((s) => s.kind)
    .filter((k) => k === "商业机房" || k === "移动网络")).size > 1
  const disagrees = isolated.length > 0 || homeConflict || kindConflict
  const verification = disagrees ? "有分歧"
    : comparable.length >= 3 ? "多源核对" : comparable.length === 2 ? "双源核对" : "单源"
  audit.unshift(verification, `主来源 · ${primary.name} · 同地址可比来源 ${comparable.length} 个`)

  const info: IpInfo = {
    ip: primary.ip, country: primary.country,
    countryName: COUNTRY_NAMES[primary.country] || primary.country,
    city: city ? `${primary.country} ${city}` : primary.country,
    asn: asn || "--", isp, kind, score, risk, verification,
    source: primary.name, ts: now, audit,
  }
  sset(K_IP, info)
  return info
}

// ---------- 5. 平台检测（照原包 probes.ts / platforms.ts） ----------
export type SiteDef = { name: string; icon: string; color: string; host: string }
export const SITES: SiteDef[] = [
  { name: "Netflix", icon: "netflix.jpg", color: "#E50914", host: "www.netflix.com" },
  { name: "Disney+", icon: "disneyplus.jpg", color: "#1D3FAE", host: "www.disneyplus.com" },
  { name: "Spotify", icon: "spotify.jpg", color: "#1DB954", host: "open.spotify.com" },
  { name: "TikTok", icon: "tiktok.jpg", color: "#161823", host: "www.tiktok.com" },
  { name: "YouTube", icon: "youtube.jpg", color: "#FF0033", host: "www.youtube.com" },
  { name: "Prime", icon: "prime.jpg", color: "#00A8E1", host: "www.primevideo.com" },
  { name: "ChatGPT", icon: "chatgpt.jpg", color: "#10A37F", host: "chatgpt.com" },
  { name: "Claude", icon: "claude.jpg", color: "#D97757", host: "claude.ai" },
  { name: "Gemini", icon: "gemini.jpg", color: "#4796E3", host: "gemini.google.com" },
  { name: "DeepSeek", icon: "deepseek.jpg", color: "#4D6BFE", host: "chat.deepseek.com" },
  { name: "Grok", icon: "grok.jpg", color: "#16181D", host: "grok.com" },
  { name: "Perplexity", icon: "perplexity.jpg", color: "#20808D", host: "www.perplexity.ai" },
]
const TARGETS = [
  "https://www.netflix.com/title/81215567",
  "https://www.disneyplus.com/",
  "https://open.spotify.com/",
  "https://www.tiktok.com/",
  "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
  "https://www.primevideo.com/",
  "https://chatgpt.com/",
  "https://claude.ai/",
  "https://gemini.google.com/",
  "https://chat.deepseek.com/",
  "https://grok.com/",
  "https://www.perplexity.ai/",
  "https://www.netflix.com/title/80018499",
  "https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT",
  "https://www.youtube.com/",
  "https://chatgpt.com/cdn-cgi/trace",
]
const sampleIndices = (i: number) => i === 0 ? [0, 12] : i === 2 ? [2, 13] : i === 4 ? [4, 14] : [i]
const isSuccess = (s: string) => s === "解锁" || s === "可用"
const BRAND = [/Netflix/i, /Disney\+/i, /Spotify/i, /TikTok/i, /YouTube/i, /Prime Video/i, /ChatGPT/i, /Claude/i, /Gemini/i, /DeepSeek/i, /\bGrok\b/i, /Perplexity/i]
const RESTRICTED = [
  /netflix is not available|unblocker or proxy/i, /disney\+ is (currently )?unavailable in your/i,
  /spotify (?:isn't|is not) available in your/i, /tiktok is not available in your/i,
  /uploader has not made this video available in your country/i, /video is currently unavailable to watch in your location/i,
  /unsupported_country_region_territory|openai.s services are not available in your country/i,
  /claude (?:isn't|is not) available in your (country|region)/i, /gemini (?:isn't|is not) (?:yet )?available in your/i,
  /deepseek is unavailable in your/i, /grok is not available in your/i, /perplexity is unavailable in your/i,
]
const AI_DENIED = [
  /(?:openai|chatgpt).{0,50}(?:not supported|unavailable) in your (?:country|region)/i,
  /(?:anthropic|claude).{0,50}(?:does not support|not supported in) your (?:country|region)/i,
  /(?:gemini|bard).{0,50}(?:isn.t|is not) (?:currently )?supported in your/i,
  /(?:deepseek|深度求索).{0,36}(?:暂不支持您所在|不支持当前地区)/i,
  /(?:grok|xai).{0,48}not (?:yet )?available in (?:your location|this region)/i,
  /perplexity.{0,50}(?:not supported|not available) in (?:your location|this region)/i,
]
function allowedRedirect(k: number, location: string): string {
  const u = TARGETS[k]
  if ((k === 0 || k === 12) && /^https:\/\/www\.netflix\.com\/[a-z]{2}(?:-[a-z]{2})?\/title\/\d+$/i.test(location) && location.endsWith(u.slice(-9))) return location
  if ((k === 4 || k === 14) && location === u.replace("www.", "m.")) return location
  if (k === 5 && ["/offers/nonprimehomepage", "https://www.primevideo.com/offers/nonprimehomepage"].includes(location)) return "https://www.primevideo.com/offers/nonprimehomepage"
  return ""
}

type Evidence = { state: string; reason: string; cc: string; origin: string; status: number }
function classify(k: number, status: number, headers: Record<string, string>, body: string, url: string): Evidence {
  const i = k === 15 ? 6 : k === 12 ? 0 : k === 13 ? 2 : k === 14 ? 4 : k
  const header = (name: string) => headers[name] || ""
  const loc = header("location")
  const b = body.slice(0, 3000000)
  const visible = b.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]{0,1500}>/g, " ").replace(/\s+/g, " ").slice(0, 16000)
  let obj: any
  if (/^\s*\{/.test(b)) { try { obj = JSON.parse(b) } catch {} }
  const field = (re: RegExp) => re.exec(b)?.[1]?.toUpperCase() || ""
  let cc = "", origin = ""
  const area = (v: string, label: string) => {
    if (!/^[A-Z]{2}$/.test(v) || ["XX", "ZZ", "EU", "UN"].includes(v) || origin === "地区冲突") return
    if (cc && cc !== v) { cc = ""; origin = "地区冲突"; return }
    if (!cc) { cc = v; origin = label }
  }
  for (const h of ["cf-ipcountry", "x-vercel-ip-country", "cloudfront-viewer-country", "x-country-code"])
    area(header(h).trim().toUpperCase(), "平台响应头")
  for (const v of [obj?.clientCountryCode, obj?.viewerCountryCode, obj?.geo?.countryCode])
    if (typeof v === "string") area(v.toUpperCase(), "访问地区字段")
  if (i === 6 || i === 4) {
    for (const m of b.matchAll(/"(?:clientCountryCode|viewerCountryCode)"\s*:\s*"([A-Z]{2})"/g))
      area(m[1], "客户端地区")
  }
  const markets = i === 4 ? [...new Set(Array.from(b.matchAll(/"(?:contentRegion|GL)"\s*:\s*"([A-Z]{2})"/g), (m) => m[1]))].slice(0, 3) : []
  const result = (state: string, reason: string): Evidence =>
    ({ state, reason: markets.length ? reason + " · 内容市场 " + markets.join("/") : reason, cc, origin, status })
  if (!status) return result("连接失败", "未收到响应")
  if (status === 429) return result("限流", "请求频率受限")
  if (header("cf-mitigated") === "challenge" || /<title[^>]*>\s*(just a moment|attention required|verify you are human)/i.test(b) ||
      /sign in to confirm you.re not a bot|verify you are human to continue|请完成人机验证|确认您是真人/i.test(visible) ||
      ([403, 503].includes(status) && /cf-chl-|challenge-platform|captcha-container/i.test(b)))
    return result("验证", "请求遇到人机验证")
  if (status >= 500) return result("异常", "服务暂时异常")
  if (status === 451 || (i >= 6 && AI_DENIED[i - 6].test(visible)) || obj?.isRegionSupported === false ||
      obj?.isCountrySupported === false || RESTRICTED[i].test(visible) ||
      /not available in your (country|region)|您所在的(国家或)?地区暂不支持|当前地区不可用/i.test(visible) ||
      /unsupported_country_region_territory/.test(loc) ||
      (/^\s*\{/.test(b) && /"code"\s*:\s*"(unsupported_country_region_territory|unsupported_region|region_not_supported)"/i.test(b)))
    return result("受限", "明确的访问或地区限制")
  if (i >= 6 && status >= 300 && status < 400 &&
      /^https:\/\/(?:auth\.openai\.com|accounts\.google\.com|accounts\.x\.ai|auth\.anthropic\.com)\//i.test(loc))
    return result("待登录", "转入身份验证入口，未确认账号能力")
  if (status === 403) return result("拒绝", "访问被拒，地区原因未确认")
  if (status === 401 || (status >= 300 && status < 400 &&
      /\/(sign[-_]?in|login|auth\/login|sso)([/?#]|$)|accounts\.google\.com/i.test(loc)))
    return result("待登录", "需要登录")
  if (status >= 300 && status < 400) return result("跳转", "未确认目标页")
  if (status >= 400 || status === 204 || !b.trim()) return result("未知", "无有效平台内容")
  if (k === 15) { // ChatGPT trace：只取边缘地区
    const country = /^loc=([A-Z]{2})\s*$/m.exec(b)?.[1]
    if (country && /^colo=/m.test(b)) { area(country, "ChatGPT 边缘地区"); return result("可达", "边缘地区响应，未测试模型") }
    return result("未知", "地区端点未确认")
  }
  if (i === 3 || i === 5) {
    const clean = b.replace(/\\"/g, '"')
    const re = i === 3 ? /"storeCountry"\s*:\s*"([a-z]{2})"/gi : /"currentTerritory"\s*:\s*"([a-z]{2})"/gi
    if (BRAND[i].test(b)) for (const m of clean.matchAll(re)) area(m[1].toUpperCase(), i === 3 ? "TikTok 页面地区" : "Prime 内容市场")
  }
  if (i === 0) {
    const m = /"metaData"\s*:\s*\{\s*"isIndexable"\s*:\s*(?:true|false),\s*"isAvailable"\s*:\s*(true|false)/.exec(b)
    if (m && new Set(Array.from(b.matchAll(/"metaData"\s*:\s*\{\s*"isIndexable"\s*:\s*(?:true|false),\s*"isAvailable"\s*:\s*(true|false)/g), (x) => x[1])).size === 1 &&
        b.includes(url.slice(-8)) && /"@type":\s*"(Movie|TVSeries)"/.test(b)) {
      area(url.match(/netflix\.com\/([a-z]{2})(?:-[a-z]{2})?\/title/i)?.[1]?.toUpperCase() || "", "片库区域")
      return m[1] === "true" ? result("解锁", "样本片名可用") : result("不可用", "样本片名不可用")
    }
  }
  if (i === 1 && typeof obj?.inSupportedLocation === "boolean")
    return obj.inSupportedLocation ? result("可用", "明确支持当前地区") : result("受限", "明确不支持当前地区")
  if (i === 1) area(field(/"akamaiRegion":"([A-Z]{2})"/), "Disney+ 边缘地区")
  if (k === 13) {
    const data = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(b)?.[1]
    try {
      const entity = JSON.parse(data || "null")?.props?.pageProps?.state?.data?.entity
      const id = "4cOdK2wGLETKBW3PvgPWqT"
      if (entity?.id === id && (!entity.uri || entity.uri === "spotify:track:" + id) && typeof entity.isPlayable === "boolean")
        return entity.isPlayable ? result("可用", "目标曲目标记可播放") : result("不可用", "目标曲目标记不可播放")
    } catch {}
  }
  if (i === 4 && k === 4) {
    const player = /"playabilityStatus":\s*\{\s*"status":\s*"([A-Z_]+)"([^}]{0,400})/.exec(b)
    if (player) {
      if (/confirm you.re not a bot|验证您不是/i.test(player[2])) return result("验证", "播放器要求验证")
      if (/not available in your country|in your country is blocked/i.test(player[2])) return result("受限", "样本视频地区限制")
      if (player[1] === "LOGIN_REQUIRED") return result("待登录", "播放器要求登录")
      if (player[1] === "OK" && /"videoDetails"\s*:\s*\{\s*"videoId"\s*:\s*"aqz-KE-bpKQ"/.test(b))
        return result("解锁", "样本播放器允许播放")
      return result("未知", "播放器未确认可用")
    }
  }
  if (/<title[^>]*>\s*(sign in|log in|login|登录)|<input\b[^>]*type=["']password["']/i.test(
      b.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")))
    return result("待登录", "登录页面，账号功能未验证")
  if (status === 200 && BRAND[i].test(visible) && /sign in to (?:use|access|continue to)|log in to (?:use|continue to)|登录后才能使用/i.test(visible))
    return result("待登录", "入口要求登录")
  if (BRAND[i].test(visible) || BRAND[i].test(b.slice(0, 5000))) {
    if (obj?.isRegionSupported === true || obj?.isCountrySupported === true) return result("可用", "地区支持字段")
    if (i >= 6 && /\b(sign in|log in|sign up)\b|登录|注册/i.test(visible))
      return result("可达", "页面提供登录入口，未要求强制登录")
    return result("可达", "公开页面正常，功能未确认")
  }
  return result("未知", "未识别页面")
}

function combine(i: number, parts: Evidence[]): Evidence & { samples: number } {
  const primary = parts[i === 2 ? 1 : 0] || parts[0]
  const titles = i === 0 ? ["片名 A", "片名 B"] : i === 2 ? ["网页", "曲目"] : i === 4 ? ["播放器", "网页"] : ["入口"]
  const countries = [...new Set(parts.map((p) => p.cc).filter(Boolean))]
  const conflict = countries.length > 1 || parts.some((p) => p.origin === "地区冲突")
  let state = primary.state
  if (i === 0) {
    const yes = parts.filter((p) => p.state === "解锁").length
    const no = parts.filter((p) => p.state === "不可用").length
    state = yes === 2 ? "解锁" : yes && no ? "部分" : no === 2 ? "不可用"
      : parts.find((p) => !["解锁", "不可用"].includes(p.state))?.state || "未知"
  }
  const limited = parts.find((p) => ["限流", "验证"].includes(p.state))
  const failure = parts.find((p) => ["连接失败", "超时", "异常"].includes(p.state))
  if (limited) state = limited.state
  else if (failure) state = failure.state
  else if (parts.some((p) => p.state === "受限")) state = isSuccess(state) ? "部分" : "受限"
  else if (isSuccess(state) && parts.some((p) => p.state === "待登录")) state = "待登录"
  if (isSuccess(state) && parts.some((p) => p.state === "拒绝")) state = "部分"
  return {
    state, samples: i === 0 ? parts.filter((p) => p.state === "解锁").length : 0,
    cc: conflict ? "" : countries[0] || "",
    origin: conflict ? "地区冲突" : parts.find((p) => p.cc)?.origin || "",
    reason: parts.map((p, j) => titles[j] + " " + (p.status || "—") + " " + p.reason).join(" · "),
    status: primary.status,
  }
}

export type PlatformResult = {
  index: number; name: string; state: string; area: string
  reason: string; ts: number; origin: string; old: boolean
}
export async function probePlatform(i: number): Promise<PlatformResult> {
  const parts: Evidence[] = []
  for (const k of sampleIndices(i)) {
    let url = TARGETS[k]
    for (let hop = 0; hop < 2; hop++) {
      const started = Date.now()
      const r = await fetchRaw(url, {
        method: "GET", credentials: "omit", redirect: "manual",
        headers: { "Cache-Control": "no-cache" },
      }, 8000)
      const next = !hop && r.status >= 300 && r.status < 400 && allowedRedirect(k, r.headers.location || "")
      if (next) { url = next; continue }
      if (!r.status) {
        parts.push({
          state: r.timedOut ? "超时" : "连接失败", cc: "", origin: "", status: 0,
          reason: r.timedOut ? `等待响应超时 · ${Date.now() - started} ms`
            : /tls|ssl|certificate|证书/i.test(r.error) ? "TLS 连接失败" : "未收到响应",
        })
      } else {
        parts.push(classify(k, r.status, r.headers, r.body, url))
      }
      break
    }
    if (["限流", "验证", "超时", "连接失败", "异常"].includes(parts[parts.length - 1].state)) break
  }
  const combined = combine(i, parts)
  // ChatGPT 主页拿不到地区时补 trace loc（只补地区，不改状态）
  if (i === 6 && !combined.cc && !["限流", "验证", "超时", "连接失败", "异常"].includes(combined.state)) {
    const r = await fetchRaw(TARGETS[15], {
      method: "GET", credentials: "omit", redirect: "manual",
      headers: { "Cache-Control": "no-cache" },
    }, 4000)
    if (r.status) {
      const t = classify(15, r.status, r.headers, r.body, TARGETS[15])
      if (t.cc) { combined.cc = t.cc; combined.origin = t.origin; combined.reason += " · 地区 " + t.reason }
    }
  }
  return {
    index: i, name: SITES[i]?.name || String(i), state: combined.state,
    area: combined.cc, reason: combined.reason, ts: Date.now(),
    origin: combined.origin, old: false,
  }
}

function platformTtl(state: string): number {
  if (isSuccess(state)) return 6 * 3600_000
  if (["超时", "连接失败"].includes(state)) return 30 * 60_000
  if (["限流", "验证", "异常"].includes(state)) return 3600_000
  return 3 * 3600_000 // 可达/受限/不可用/拒绝/部分/跳转/待登录/未知
}
// 每轮最多测 6 项（force 全测），其余用缓存（过期标 old）或待测。返回与 indices 对齐。
export async function loadPlatforms(indices: number[], force = false): Promise<PlatformResult[]> {
  const now = Date.now()
  const raw = sget(K_SITES)
  const cache: Record<string, PlatformResult> = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}
  const due = indices.filter((i) => {
    const c = cache[i]
    return force || !c || now - c.ts >= platformTtl(c.state)
  }).sort((a, b) => (cache[a]?.ts || 0) - (cache[b]?.ts || 0))
  const toTest = force ? due : due.slice(0, 6)
  const fresh = await Promise.all(toTest.map((i) => probePlatform(i)))
  fresh.forEach((r) => { cache[r.index] = r })
  if (fresh.length) sset(K_SITES, cache)
  return indices.map((i) => {
    const c = cache[i]
    if (!c) return { index: i, name: SITES[i]?.name || String(i), state: "待测", area: "", reason: "排队待测", ts: 0, origin: "", old: false }
    return { ...c, old: now - c.ts >= platformTtl(c.state) }
  })
}

// ---------- 6. DNS 检测（Surge 无 Loon dns_query，用 DoH JSON，缓存 30min） ----------
export type DnsResult = {
  a: string[]; aaaa: string[]; aOk: boolean; aaaaOk: boolean
  ts: number; old?: boolean
}
async function doh(type: "A" | "AAAA"): Promise<string[] | null> {
  const v = await fetchJSON(`https://dns.google/resolve?name=example.net&type=${type}`,
    { Accept: "application/dns-json" }, 4000)
  if (!v || v.Status !== 0 || !Array.isArray(v.Answer)) return null
  const want = type === "A" ? 1 : 28
  return v.Answer.filter((x: any) => x.type === want).map((x: any) => String(x.data))
}
export async function loadDns(force = false): Promise<DnsResult> {
  const now = Date.now()
  const cached: DnsResult | undefined = sget(K_DNS)
  if (!force && cached?.ts && now - cached.ts < 30 * 60_000) return cached
  const [a, aaaa] = await Promise.all([doh("A"), doh("AAAA")])
  if (a === null && aaaa === null && cached?.ts) return { ...cached, old: true }
  const result: DnsResult = {
    a: a || [], aaaa: aaaa || [],
    aOk: !!a?.length, aaaaOk: !!aaaa?.length, ts: now,
  }
  sset(K_DNS, result)
  return result
}

// ---------- 7. 下载测速（Cloudflare __down 分块，照原包 client.ts summarize） ----------
export type SpeedResult = {
  ok: boolean; mbps: number; peak: number; perSecond: number[]
  bytes: number; seconds: number; at: number; mib: number; error?: string
}
export function loadSpeed(): SpeedResult | null {
  const v = sget(K_SPEED)
  return v && Number.isFinite(v.mbps) ? v : null
}
// 轻测 speedTest(4, 4)；深测 speedTest(32|64|128, 10)。mib 为流量预算上限，seconds 为时间预算。
export async function speedTest(
  mib = 4, seconds = mib <= 4 ? 4 : 10,
  onProgress?: (p: { mbps: number; bytes: number; elapsed: number; perSecond: number[] }) => void,
): Promise<SpeedResult> {
  const chunk = 1024 * 1024
  const budgetBytes = Math.max(1, mib) * chunk
  const budgetMs = Math.max(1, seconds) * 1000
  const start = Date.now()
  const ends: { t: number; bytes: number }[] = [] // 每块完成时刻与实际字节
  let bytes = 0, error = ""
  while (bytes < budgetBytes) {
    const elapsed = Date.now() - start
    if (ends.length && elapsed >= budgetMs) break
    const want = Math.min(chunk, budgetBytes - bytes)
    const left = budgetMs - elapsed
    let signal: any
    try { signal = (AbortSignal as any).timeout(Math.min(Math.max(left, 1000) + 2000, 8000)) } catch {}
    try {
      const res: any = await sFetch(
        `https://speed.cloudflare.com/__down?bytes=${want}&r=${start}-${ends.length}`,
        { credentials: "omit", headers: { "Cache-Control": "no-store", "Accept-Encoding": "identity" }, ...(signal ? { signal } : {}) })
      if (res.status !== 200) { error = "HTTP " + res.status; break }
      let got = 0
      if (typeof res.arrayBuffer === "function") got = (await res.arrayBuffer()).byteLength
      else got = (await res.text()).length
      if (!got) { error = "空响应"; break }
      bytes += got
      ends.push({ t: Date.now() - start, bytes: got })
    } catch (e) {
      error = /timeout|abort|超时/i.test(String(e)) ? "测速超时" : "连接失败"
      break
    }
    const el = Date.now() - start
    onProgress?.({
      mbps: el > 0 ? bytes * 8 / el * 1000 / 1e6 : 0,
      bytes, elapsed: el, perSecond: perSecondBins(ends, el, seconds),
    })
  }
  const elapsed = Date.now() - start
  const perSecond = perSecondBins(ends, elapsed, seconds)
  const result: SpeedResult = {
    ok: bytes > 0 && elapsed > 0,
    mbps: bytes > 0 && elapsed > 0 ? bytes * 8 / elapsed * 1000 / 1e6 : NaN,
    peak: Math.max(0, ...perSecond.filter((x) => Number.isFinite(x))),
    perSecond, bytes, seconds: elapsed / 1000, at: Date.now(), mib,
    ...(error && !bytes ? { error } : {}),
  }
  if (result.ok) sset(K_SPEED, result)
  return result
}
// 把每块字节按时间跨度摊到逐秒桶（照原包 summarize）
function perSecondBins(ends: { t: number; bytes: number }[], elapsed: number, seconds: number): number[] {
  const n = Math.max(1, Math.ceil(seconds))
  const bins = Array(n).fill(0) as number[]
  let prev = 0
  for (const { t: end, bytes } of ends) {
    if (end <= prev) continue
    for (let i = 0; i < n; i++) {
      const overlap = Math.max(0, Math.min(end, (i + 1) * 1000) - Math.max(prev, i * 1000))
      bins[i] += bytes * 8 / 1e6 * overlap / (end - prev) // 该块字节摊到该秒的 Mbps 贡献
    }
    prev = end
  }
  return bins.map((mb, i) => elapsed <= i * 1000 ? 0 : mb * 1000 / Math.min(1000, elapsed - i * 1000))
}
