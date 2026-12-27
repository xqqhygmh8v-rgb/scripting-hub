// 数据层：出口 IP 检测（多源并发交叉验证）+ 综合判定 + 缓存。
// widget / index / app_intents 共用。
//
// 数据源（全部免费，2026-12-23 实抓核对字段）：
// - api.ipify.org / api6.ipify.org：IPv4 / IPv6 出口地址（双栈检测）
// - cloudflare.com/cdn-cgi/trace：出口 IP + Cloudflare 机房 colo + 国家
// - my.123169.xyz/v1/info（回退 my.ippure.com）：IPPure 权威源，无 key，
//   识别请求出口；前者 DNS 只有 A 记录，强制 IPv4，避免 IPv6 优先不评分，
//   fraudScore 纯净度风险分（0-100 越低越纯净）+ isResidential/isBroadcast；
//   IPv6 不评分。主分数与住宅/机房判定以它为准，与 ippure.com 网站一致。
// - proxycheck.io/v2/<ip>?vpn=1&asn=1&risk=1：proxy yes/no、type
//   （RESIDENTIAL/BUSINESS/WIRELESS/HOSTING/VPN/PROXY/TOR 等）、risk 0-100、
//   provider/asn/country/city。无 key 100 次/天（按来源 IP 计），
//   免费 key 1000 次/天。注意：无 key 额度是按出口 IP 算的，
//   热门节点 IP 可能已被别人用完（实测本机出口就已 exhausted），
//   所以填免费 key 更稳；不填也能用，只是该源可能返回 denied。
// - iplocate.io/api/lookup/<ip>：无 key 1000 次/天，privacy.is_vpn/
//   is_proxy/is_tor/is_hosting/is_abuser/is_bogon 标记 + asn.name/type、
//   company.name/type、位置（2026-12-23 实测 220.246.89.72 返回正常）。
// 省额度策略：每次刷新先用 ipify/trace 查出口 IP（不限量），IP 没变且
// 判定缓存未过期（6 小时）时复用判定、只更新时间；手动点刷新强制全源重查。

export const SCRIPT_VERSION = "v.1.1.1"
// 每次改检测逻辑必须升缓存版本：打开详情是非强制刷新，IP 没变会复用
// 旧判定（含失败源），不升版本用户导入新版仍看到旧结果（1.3.3 实锤）。
const CACHE_KEY = "ip-status-cache-v65"
const REFRESH_STATE_KEY = "ip-status-refresh-state-v1"
const LAST_REFRESH_KEY = "ip-status-last-refresh-v1"
const KEYS_KEY = "ip-status-api-keys-v1"
const IP_MASKED_KEY = "ip-status-ip-masked-v1"

/** 判定缓存有效期：IP 不变时 6 小时内复用，不消耗检测源额度。 */
export const VERDICT_CACHE_MS = 6 * 60 * 60 * 1000
/** 缓存判定里有源失败时，只复用 15 分钟，之后自动重查失败源，
 *  不让一次超时在详情页挂 6 小时（2026-12-23 旧源超时实锤）。 */
export const FAILED_SOURCE_RETRY_MS = 15 * 60 * 1000
export const REFRESH_FEEDBACK_MS = 2000
export const REFRESH_MIN_SPIN_MS = 900
export const STORAGE_FLUSH_MS = 350
export const REFRESHING_STALE_MS = 30000

export type RefreshPhase = "idle" | "refreshing" | "success" | "failed"

export interface RefreshState {
  phase: RefreshPhase
  at: number
  message?: string
  ipChanged?: boolean
}

export function normalizeRefreshState(raw: any, now: number = Date.now()): RefreshState {
  const phase = raw?.phase
  const at = typeof raw?.at === "number" && isFinite(raw.at) ? raw.at : 0
  if (at > now + 5000) return { phase: "idle", at: 0 }
  if (phase === "refreshing" && now - at < REFRESHING_STALE_MS) return { ...raw, phase, at }
  if ((phase === "success" || phase === "failed") && now - at < REFRESH_FEEDBACK_MS) return { ...raw, phase, at }
  return { phase: "idle", at: 0 }
}

export function getRefreshState(now: number = Date.now()): RefreshState {
  try {
    return normalizeRefreshState(Storage.get<RefreshState>(REFRESH_STATE_KEY), now)
  } catch (_) {
    return { phase: "idle", at: 0 }
  }
}

export function setRefreshState(
  phase: RefreshPhase,
  at: number = Date.now(),
  extra?: { message?: string; ipChanged?: boolean }
): RefreshState {
  const state: RefreshState = { phase, at, ...extra }
  try {
    Storage.set(REFRESH_STATE_KEY, state)
  } catch (_) {}
  return state
}

function getRawRefreshState(): RefreshState | null {
  try {
    const raw = Storage.get<RefreshState>(REFRESH_STATE_KEY)
    return raw && typeof raw.at === "number" ? raw : null
  } catch (_) {
    return null
  }
}

export interface LastRefresh {
  at: number
  ok: boolean
}

export function getLastRefresh(): LastRefresh | null {
  try {
    const raw = Storage.get<LastRefresh>(LAST_REFRESH_KEY)
    return raw && typeof raw.at === "number" ? raw : null
  } catch (_) {
    return null
  }
}

function setLastRefresh(value: LastRefresh): void {
  try {
    Storage.set(LAST_REFRESH_KEY, value)
  } catch (_) {}
}

/** IP 部分隐藏：IPv4 保留前两段、IPv6 保留前两组，后面打码。 */
export function maskIp(ip: string): string {
  if (!ip || ip === "—") return ip
  if (ip.includes(".")) {
    const parts = ip.split(".")
    return parts.length === 4 ? `${parts[0]}.${parts[1]}.***.***` : ip
  }
  if (ip.includes(":")) {
    const parts = ip.split(":").filter(Boolean)
    return parts.length >= 2 ? `${parts[0]}:${parts[1]}:****:****` : "****"
  }
  return ip
}
export function displayIp(ip: string, masked: boolean): string {
  return masked ? maskIp(ip) : ip
}
export function getIpMasked(): boolean {
  try { return Storage.get<boolean>(IP_MASKED_KEY) === true } catch (_) { return false }
}
export function toggleIpMasked(): boolean {
  const next = !getIpMasked()
  try { Storage.set(IP_MASKED_KEY, next) } catch (_) {}
  return next
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}

export function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

export function refreshStatusText(state: RefreshState): string {
  if (state.phase === "refreshing") return "检测中…"
  if (state.phase === "failed") return state.message || "检测失败"
  if (state.phase === "success") return state.message || (state.ipChanged ? "IP 已变化" : "已更新")
  return ""
}

// ---------- API key（可选，本地 Storage，不外传） ----------

export interface ApiKeys {
  proxycheck: string
}

export function getApiKeys(): ApiKeys {
  try {
    const raw = Storage.get<any>(KEYS_KEY)
    return {
      proxycheck: typeof raw?.proxycheck === "string" ? raw.proxycheck.trim() : "",
    }
  } catch (_) {
    return { proxycheck: "" }
  }
}

export function saveApiKeys(keys: ApiKeys): void {
  try {
    Storage.set(KEYS_KEY, { proxycheck: keys.proxycheck.trim() })
    // 填/改 key 后旧判定作废，下次打开全源重查，不复用无 key 时的结果。
    Storage.remove(CACHE_KEY)
  } catch (_) {}
}

// ---------- 类型 ----------

export type IpCategory =
  | "residential" // 家宽
  | "mobile" // 蜂窝网络（手机数据，与运营商中国移动无关）
  | "business" // 商业宽带
  | "hosting" // 机房
  | "vpn"
  | "proxy" // 代理
  | "tor"
  | "unknown"

export const CATEGORY_LABEL: Record<IpCategory, string> = {
  residential: "家宽",
  mobile: "手机数据",
  business: "商业宽带",
  hosting: "机房",
  vpn: "VPN",
  proxy: "代理",
  tor: "Tor",
  unknown: "未知类型",
}

export const CATEGORY_COLOR: Record<IpCategory, string> = {
  residential: "#10B981",
  mobile: "#14B8A6",
  business: "#3B82F6",
  hosting: "#F97316",
  vpn: "#8B5CF6",
  proxy: "#F59E0B",
  tor: "#EF4444",
  unknown: "#94A3B8",
}

/** 标记固定配色（写死，换节点同标记同色）：绿色=干净家宽，蓝色=商业，
 * 橙色=机房，紫/粉=VPN/代理，深红=Tor，红色=滥用，琥珀=广播，青色=原生。 */
export const TAG_COLORS: Record<string, string> = {
  "家宽特征": "#059669",
  "商业宽带": "#2563EB",
  "机房/托管": "#EA580C",
  VPN: "#7C3AED",
  "代理": "#DB2777",
  "Tor 出口": "#991B1B",
  "已知滥用 IP": "#DC2626",
  "保留地址段": "#64748B",
  "广播 IP": "#D97706",
  "原生 IP": "#0F766E",
}
export function tagColor(tag: string): string {
  return TAG_COLORS[tag] ?? "#334155"
}

export interface SourceResult {
  name: string
  ok: boolean
  /** 失败原因短文案 */
  error?: string
  /** 该源给出的信号标签（中文），详情页明细卡展示 */
  signals: string[]
}

export interface IpStatus {
  /** 主出口 IP（优先 IPv4） */
  ip: string
  ipv4: string
  ipv6: string
  category: IpCategory
  /** 全部信号标签（家宽特征/VPN/机房/abuser 等），冲突也如实列出 */
  tags: string[]
  /** 质量分 0-100（风控视角，越高越干净）；无检测源成功时为 null */
  quality: number | null
  qualityLabel: string
  /** 判定置信度：高/中/低 */
  confidence: string
  country: string
  region: string
  city: string
  /** IP 归属地坐标（检测源返回，地图背景用）；无源返回时缺省，不猜 */
  latitude?: number
  longitude?: number
  coordsSource?: string
  /** 运营商原始名（API 原文，不翻译；中文译名由 ispZh 显示时生成） */
  isp: string
  ispSource?: string
  org: string
  orgSource?: string
  /** 线路归属显示名（如 DMIT/Google/中国联通），由真实源原文规范化；未知为空 */
  owner?: string
  /** 归属原文（API 原文，不规范化）与来源字段，详情页溯源 */
  ownerRaw?: string
  ownerSource?: string
  asn: string
  asnSource?: string
  /** 出口 IP 来源端点 */
  ipv4Source?: string
  ipv6Source?: string
  /** 主位置选了哪个源、为什么（推断说明） */
  locationSource?: string
  locationReason?: string
  /** 各源原始位置（原文，未翻译） */
  locationRaw?: Array<{ source: string; country: string; region: string; city: string; picked: boolean }>
  /** 主类型判定依据（哪源哪字段/哪条规则） */
  categoryBasis?: string
  /** 综合质量分推算过程（我们加权，非任何网站分数） */
  qualityFactors?: string[]
  /** Cloudflare 机房代码，如 HKG */
  colo: string
  /** colo 与出口国家矛盾时的说明（anycast/路由），无矛盾为空 */
  coloNote?: string
  /** 位置纠偏说明（多源不一致时），无矛盾为空 */
  locationNote?: string
  risk: number | null
  /** IPPure 权威源：fraudScore 纯净度风险分（0-100 越低越纯净）；失败/IPv6 为 null */
  ippure: IppureInfo | null
  sources: SourceResult[]
  /** 本次判定抓取时间 */
  fetchedAt: number
  /** 最近一次确认出口 IP 的时间（复用缓存时只更新这个） */
  checkedAt: number
  retryVerdict?: boolean
  source: "network" | "cache"
}

export function qualityColor(q: number | null): string {
  if (q === null) return "#94A3B8"
  if (q >= 85) return "#10B981"
  if (q >= 70) return "#84CC16"
  if (q >= 50) return "#F59E0B"
  if (q >= 30) return "#F97316"
  return "#EF4444"
}

export function qualityGrade(q: number | null): string {
  if (q === null) return "待检测"
  if (q >= 85) return "优秀"
  if (q >= 70) return "良好"
  if (q >= 50) return "一般"
  if (q >= 30) return "较差"
  return "高风险"
}

export interface IppureInfo {
  /** IPPure 看到的出口 IP（应与主出口一致，不一致时不采用其判定） */
  ip: string
  fraudScore: number | null
  isResidential: boolean | null
  isBroadcast: boolean | null
  country?: string
  region?: string
  city?: string
  asn?: string
  org?: string
}

/** IPPure fraudScore 等级（越低越纯净，按 ippure.com 网站刻度
 * 0-15 / 15-25 / 25-40 中性 / 40-50 / 50-70 / 70-100）。 */
export function fraudGrade(score: number | null): string {
  if (score === null) return "无评分"
  if (score < 15) return "极纯净"
  if (score < 25) return "纯净"
  if (score < 40) return "中性"
  if (score < 50) return "轻度风险"
  if (score < 70) return "中度风险"
  return "高风险"
}

export function fraudColor(score: number | null): string {
  if (score === null) return "#94A3B8"
  if (score < 15) return "#059669"
  if (score < 25) return "#10B981"
  if (score < 40) return "#84CC16"
  if (score < 50) return "#F59E0B"
  if (score < 70) return "#F97316"
  return "#EF4444"
}

// ---------- 各源解析（纯函数，字段以实抓/官方文档为准） ----------

export interface ProxycheckParsed {
  ok: boolean
  error?: string
  proxy: boolean | null
  type: string
  risk: number | null
  provider: string
  asn: string
  country: string
  city: string
  latitude: number | null
  longitude: number | null
}

export function parseProxycheck(json: any, ip: string): ProxycheckParsed {
  const empty: ProxycheckParsed = {
    ok: false, proxy: null, type: "", risk: null, provider: "", asn: "", country: "", city: "", latitude: null, longitude: null,
  }
  if (!json || typeof json !== "object") return { ...empty, error: "返回异常" }
  if (json.status === "denied" || json.status === "error") {
    const msg = String(json.message || "")
    return { ...empty, error: /exhausted|limit/i.test(msg) ? "免费额度已用完（填 key 可提升）" : msg || "查询被拒" }
  }
  const entry = json[ip] ?? (isIpv6(ip) ? json[Object.keys(json).find(k => sameIp(ip,k)) || ""] : undefined)
  if (!entry || typeof entry !== "object") return { ...empty, error: "无此 IP 数据" }
  return {
    ok: true,
    proxy: entry.proxy === "yes" ? true : entry.proxy === "no" ? false : null,
    type: typeof entry.type === "string" ? entry.type.toUpperCase() : "",
    risk: typeof entry.risk === "number" && isFinite(entry.risk) ? Math.min(100, Math.max(0, entry.risk)) : null,
    provider: typeof entry.provider === "string" ? entry.provider : "",
    asn: typeof entry.asn === "string" ? entry.asn : "",
    country: typeof entry.country === "string" ? entry.country : "",
    city: typeof entry.city === "string" ? entry.city : "",
    latitude: parseCoords(entry.latitude, entry.longitude)?.latitude ?? null,
    longitude: parseCoords(entry.latitude, entry.longitude)?.longitude ?? null,
  }
}

export interface IplocateParsed {
  ok: boolean
  error?: string
  /** 是否带 privacy 检测标记 */
  hasFlags: boolean
  isHosting: boolean | null
  isVpn: boolean | null
  isProxy: boolean | null
  isTor: boolean | null
  isAbuser: boolean | null
  isBogon: boolean | null
  company: string
  companyType: string
  asn: string
  asnName: string
  asnType: string
  country: string
  region: string
  city: string
  latitude: number | null
  longitude: number | null
}

export function parseIplocate(json: any): IplocateParsed {
  const empty: IplocateParsed = {
    ok: false, hasFlags: false,
    isHosting: null, isVpn: null, isProxy: null, isTor: null,
    isAbuser: null, isBogon: null,
    company: "", companyType: "", asn: "", asnName: "", asnType: "",
    country: "", region: "", city: "", latitude: null, longitude: null,
  }
  if (!json || typeof json !== "object") return { ...empty, error: "返回异常" }
  if (json.error) return { ...empty, error: String(json.error?.message || json.error).slice(0, 60) }
  if (typeof json.ip !== "string" || !json.ip) return { ...empty, error: "无 IP 数据" }
  const privacy = json.privacy && typeof json.privacy === "object" ? json.privacy : null
  const companyObj = json.company && typeof json.company === "object" ? json.company : null
  const asnObj = json.asn && typeof json.asn === "object" ? json.asn : null
  const flag = (v: any): boolean | null => (typeof v === "boolean" ? v : null)
  const asnName = asnObj ? String(asnObj.name || "") : ""
  const asnId = asnObj ? String(asnObj.asn || "") : ""
  return {
    ok: true,
    hasFlags: !!privacy,
    isHosting: flag(privacy?.is_hosting),
    isVpn: flag(privacy?.is_vpn),
    isProxy: flag(privacy?.is_proxy),
    isTor: flag(privacy?.is_tor),
    isAbuser: flag(privacy?.is_abuser),
    isBogon: flag(privacy?.is_bogon),
    company: companyObj ? String(companyObj.name || "") : "",
    companyType: companyObj ? String(companyObj.type || "").toLowerCase() : "",
    asn: asnId ? `${asnId}${asnName ? ` ${asnName}` : ""}` : asnName,
    asnName,
    asnType: asnObj ? String(asnObj.type || "").toLowerCase() : "",
    country: typeof json.country === "string" ? json.country : "",
    region: typeof json.subdivision === "string" ? json.subdivision : "",
    city: typeof json.city === "string" ? json.city : "",
    latitude: parseCoords(json.latitude, json.longitude)?.latitude ?? null,
    longitude: parseCoords(json.latitude, json.longitude)?.longitude ?? null,
  }
}

export interface IpApiParsed {
  ok: boolean
  error?: string
  mobile: boolean | null
  proxy: boolean | null
  hosting: boolean | null
  country: string
  region: string
  city: string
  latitude: number | null
  longitude: number | null
  isp: string
  org: string
  asname: string
  asn: string
}

export function parseIpApi(json: any): IpApiParsed {
  const empty: IpApiParsed = {
    ok: false, mobile: null, proxy: null, hosting: null,
    country: "", region: "", city: "", latitude: null, longitude: null, isp: "", org: "", asname: "", asn: "",
  }
  if (!json || typeof json !== "object") return { ...empty, error: "返回异常" }
  if (json.status !== "success") return { ...empty, error: String(json.message || "查询失败").slice(0, 60) }
  const flag = (v: any): boolean | null => (typeof v === "boolean" ? v : null)
  return {
    ok: true,
    mobile: flag(json.mobile),
    proxy: flag(json.proxy),
    hosting: flag(json.hosting),
    country: typeof json.country === "string" ? json.country : "",
    region: typeof json.regionName === "string" ? json.regionName : "",
    city: typeof json.city === "string" ? json.city : "",
    latitude: parseCoords(json.lat, json.lon)?.latitude ?? null,
    longitude: parseCoords(json.lat, json.lon)?.longitude ?? null,
    isp: typeof json.isp === "string" ? json.isp : "",
    org: typeof json.org === "string" ? json.org : "",
    asname: typeof json.asname === "string" ? json.asname : "",
    asn: typeof json.as === "string" ? json.as : "",
  }
}

export interface IppureParsed {
  ok: boolean
  error?: string
  info: IppureInfo | null
}

/** IPPure 我的 IP 信息 API（my.ippure.com/v1/info，无 key，识别请求出口）。
 * IPv6 不计算风险分（fraudScore 缺失）；字段以 2026-12-23 实抓+官方文档为准。 */
export function parseIppure(json: any): IppureParsed {
  if (!json || typeof json !== "object") return { ok: false, error: "返回异常", info: null }
  if (typeof json.ip !== "string" || !json.ip) return { ok: false, error: "无 IP 数据", info: null }
  const flag = (v: any): boolean | null => (typeof v === "boolean" ? v : null)
  return {
    ok: true,
    info: {
      ip: json.ip,
      fraudScore:
        typeof json.fraudScore === "number" && json.fraudScore >= 0 && json.fraudScore <= 100
          ? Math.min(100, Math.max(0, Math.round(json.fraudScore)))
          : null,
      isResidential: flag(json.isResidential),
      isBroadcast: flag(json.isBroadcast),
      country: typeof json.country === "string" ? json.country : "",
      region: typeof json.region === "string" ? json.region : "",
      city: typeof json.city === "string" ? json.city : "",
      asn: json.asn ? `AS${json.asn}${json.asOrganization ? ` ${json.asOrganization}` : ""}` : "",
      org: typeof json.asOrganization === "string" ? json.asOrganization : "",
    },
  }
}

export function parseTrace(text: string): { ip: string; colo: string; loc: string } {
  const out = { ip: "", colo: "", loc: "" }
  for (const line of String(text || "").split("\n")) {
    const i = line.indexOf("=")
    if (i <= 0) continue
    const k = line.slice(0, i).trim()
    const v = line.slice(i + 1).trim()
    if (k === "ip") out.ip = v
    else if (k === "colo") out.colo = v
    else if (k === "loc") out.loc = v
  }
  return out
}

export function isIpv4(s: string): boolean {
  return typeof s === "string" && s.split(".").length === 4 &&
    s.split(".").every(n => /^(0|[1-9][0-9]{0,2})$/.test(n) && Number(n) <= 255)
}

function v6Key(s: string): string {
  if (typeof s !== "string" || !s.includes(":")) return ""
  if (s.includes(".")) {
    const i = s.lastIndexOf(":") + 1
    const tail = s.slice(i)
    if (!isIpv4(tail)) return ""
    const [a,b,c,d] = tail.split(".").map(Number)
    s = s.slice(0,i) + (256*a+b).toString(16) + ":" + (256*c+d).toString(16)
  }
  const halves = s.split("::")
  if (halves.length > 2) return ""
  const left = halves[0] ? halves[0].split(":") : []
  const right = halves[1] ? halves[1].split(":") : []
  const gap = 8 - left.length - right.length
  if (halves.length === 2 ? gap < 1 : gap !== 0) return ""
  const words = [...left, ...Array(gap).fill("0"), ...right]
  return words.every(w => /^[a-f0-9]{1,4}$/i.test(w))
    ? words.map(w => parseInt(w,16).toString(16)).join(":") : ""
}

export function isIpv6(s: string): boolean {
  return !!v6Key(s)
}

function sameIp(a: string, b: string): boolean {
  return a === b || (isIpv6(a) && v6Key(a) === v6Key(b))
}

/** 坐标字段统一解析：源可能给数字或数字字符串；越界/0,0 视为无数据。 */
export function parseCoords(latRaw: any, lonRaw: any): { latitude: number; longitude: number } | null {
  const latitude = typeof latRaw === "number" ? latRaw : typeof latRaw === "string" ? parseFloat(latRaw) : NaN
  const longitude = typeof lonRaw === "number" ? lonRaw : typeof lonRaw === "string" ? parseFloat(lonRaw) : NaN
  if (!isFinite(latitude) || !isFinite(longitude)) return null
  if (latitude < -85 || latitude > 85 || longitude < -180 || longitude > 180) return null
  if (latitude === 0 && longitude === 0) return null
  return { latitude, longitude }
}

/** 地图瓦片 URL（组件右侧地图点缀背景）：按坐标算所在瓦片，
 *  zoom 11 约城市级。浅/深色用 Esri 灰阶画布底图（无 key、
 *  实测可直连；OSM 官方瓦片会拦无标识请求返回 Blocked 图、
 *  CARTO 已要求 API key，均不用）。无坐标返回 null，不渲染地图层。 */
export function mapTileUrl(
  latitude?: number,
  longitude?: number,
  zoom: number = 11
): { base: { light: string; dark: string }; overlay: { light: string; dark: string } } | null {
  const c = parseCoords(latitude, longitude)
  if (!c) return null
  const n = Math.pow(2, zoom)
  const x = Math.min(n - 1, Math.max(0, Math.floor(((c.longitude + 180) / 360) * n)))
  const latRad = (c.latitude * Math.PI) / 180
  const y = Math.min(
    n - 1,
    Math.max(0, Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n))
  )
  // 快照失败时的回退（1.5.1，用户明确不要卫星图）：灰阶底图（路网无文字）
  // + 参考层（只有地名、没有路名），接近参考图的浅色地图感觉。
  const root = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas"
  return {
    base: {
      light: `${root}/World_Light_Gray_Base/MapServer/tile/${zoom}/${y}/${x}`,
      dark: `${root}/World_Dark_Gray_Base/MapServer/tile/${zoom}/${y}/${x}`,
    },
    overlay: {
      light: `${root}/World_Light_Gray_Reference/MapServer/tile/${zoom}/${y}/${x}`,
      dark: `${root}/World_Dark_Gray_Reference/MapServer/tile/${zoom}/${y}/${x}`,
    },
  }
}

/** 回退瓦片的精确摆放：算出坐标在瓦片内的相对位置（0-1），
 *  UI 把瓦片放大后偏移，让坐标点落在地图区右侧中心偏上，
 *  城市地名不被底部文字挡住。无坐标返回 null。 */
export function mapTilePlacement(
  latitude?: number,
  longitude?: number,
  zoom: number = 11
): { fracX: number; fracY: number } | null {
  const c = parseCoords(latitude, longitude)
  if (!c) return null
  const n = Math.pow(2, zoom)
  const worldX = ((c.longitude + 180) / 360) * n
  const latRad = (c.latitude * Math.PI) / 180
  const worldY = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  return { fracX: worldX - Math.floor(worldX), fracY: worldY - Math.floor(worldY) }
}

/** 回退瓦片网格：主瓦片 + 相邻瓦片拼满地图区，避免偏移后露白边。
 *  dx/dy 为相对主瓦片的格子偏移，UI 按 tileSize 平移摆放。 */
export function mapTileGrid(
  latitude?: number,
  longitude?: number,
  zoom: number = 11
): Array<{ dx: number; dy: number; base: { light: string; dark: string }; overlay: { light: string; dark: string } }> {
  const c = parseCoords(latitude, longitude)
  if (!c) return []
  const n = Math.pow(2, zoom)
  const worldX = ((c.longitude + 180) / 360) * n
  const latRad = (c.latitude * Math.PI) / 180
  const worldY = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  const tx = Math.floor(worldX)
  const ty = Math.floor(worldY)
  const fracX = worldX - tx
  const fracY = worldY - ty
  const root = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas"
  const cell = (dx: number, dy: number) => {
    const x = Math.min(n - 1, Math.max(0, tx + dx))
    const y = Math.min(n - 1, Math.max(0, ty + dy))
    return {
      dx,
      dy,
      base: {
        light: `${root}/World_Light_Gray_Base/MapServer/tile/${zoom}/${y}/${x}`,
        dark: `${root}/World_Dark_Gray_Base/MapServer/tile/${zoom}/${y}/${x}`,
      },
      overlay: {
        light: `${root}/World_Light_Gray_Reference/MapServer/tile/${zoom}/${y}/${x}`,
        dark: `${root}/World_Dark_Gray_Reference/MapServer/tile/${zoom}/${y}/${x}`,
      },
    }
  }
  const dxs = fracX < 0.5 ? [-1, 0] : [0, 1]
  const dys = fracY < 0.5 ? [-1, 0] : [0, 1]
  const out: ReturnType<typeof cell>[] = []
  for (const dy of dys) for (const dx of dxs) out.push(cell(dx, dy))
  return out
}

/** Apple 地图快照区域（1.5.0，照用户给的参考图：右半边浅色街道图 +
 *  城市名大字 + 红色定位针）：以 IP 坐标为中心，纬度跨度约 0.3 度
 *  （城市级，路名基本不出现、只剩地名），经度跨度按地图区宽高比换算。
 *  无坐标返回 null。 */
export function mapRegion(
  latitude?: number,
  longitude?: number,
  aspect: number = 1,
  latitudeDelta: number = 0.25
): { center: { latitude: number; longitude: number }; span: { latitudeDelta: number; longitudeDelta: number } } | null {
  const c = parseCoords(latitude, longitude)
  if (!c) return null
  const cosLat = Math.max(0.2, Math.cos((c.latitude * Math.PI) / 180))
  const longitudeDelta = (latitudeDelta * Math.max(0.3, aspect)) / cosLat
  // 中心点往西南偏：城市地名落在地图右半边的中心偏上，不被底部文字挡住
  return {
    center: {
      latitude: c.latitude + latitudeDelta * 0.22,
      longitude: c.longitude - longitudeDelta * 0.18,
    },
    span: { latitudeDelta, longitudeDelta },
  }
}

// ---------- 综合判定（纯函数） ----------

export interface Verdict {
  category: IpCategory
  /** 主判定依据说明（溯源） */
  basis: string
  tags: string[]
  quality: number | null
  /** 综合分推算明细 */
  qualityFactors: string[]
  confidence: string
  /** 是否至少一个检测源成功（ProxyCheck / IPLocate 标记 / ip-api） */
  detected: boolean
}

export function judge(pc: ProxycheckParsed, il: IplocateParsed, ipapi: IpApiParsed, ippure?: IppureInfo | null): Verdict {
  const tags: string[] = []
  const pcType = pc.ok ? pc.type : ""

  const isTor = il.isTor === true || pcType === "TOR"
  const isVpn = il.isVpn === true || pcType === "VPN"
  const isProxy =
    il.isProxy === true || ipapi.proxy === true || pc.proxy === true || pcType === "PROXY" || pcType === "SOCKS" || pcType === "SOCKS5" || pcType === "HTTP" || pcType === "HTTPS"
  const isHosting =
    il.isHosting === true || ipapi.hosting === true || pcType === "HOSTING" || il.companyType === "hosting" || il.asnType === "hosting"
  const isMobile = ipapi.mobile === true || pcType === "WIRELESS"
  const isResidential = pcType === "RESIDENTIAL" || ((il.companyType === "isp" || il.asnType === "isp") && !isHosting && !isMobile)
  const isBusiness = pcType === "BUSINESS" || il.companyType === "business" || il.asnType === "business"

  if (isResidential) tags.push("家宽特征")
  if (isBusiness) tags.push("商业宽带")
  if (isHosting) tags.push("机房/托管")
  if (isVpn) tags.push("VPN")
  if (isProxy && !isVpn) tags.push("代理")
  if (isTor) tags.push("Tor 出口")
  if (il.isAbuser === true) tags.push("已知滥用 IP")
  if (il.isBogon === true) tags.push("保留地址段")

  // 主分类优先级：Tor > VPN > 代理 > 机房 > 蜂窝 > 家宽 > 商业。
  // 家宽代理（住宅代理）会同时带家宽特征标签，主分类按代理走，
  // 因为风控视角它就是代理出口。
  // IPPure 为权威源：其住宅/机房判定优先（与 ippure.com 网站口径一致），
  // VPN/代理等信号仍保留在标签里。Tor 除外，仍按 Tor 走。
  if (ippure && ippure.isResidential !== null) {
    if (!tags.includes("原生 IP") && !tags.includes("广播 IP") && ippure.isBroadcast !== null)
      tags.push(ippure.isBroadcast ? "广播 IP" : "原生 IP")
  }
  let category: IpCategory = "unknown"
  let basis = "各源均无可用标记，无法判定"
  if (isTor) { category = "tor"; basis = il.isTor === true ? "IPLocate privacy.is_tor=true" : "ProxyCheck type=TOR" }
  else if (ippure && ippure.isResidential !== null) {
    category = ippure.isResidential ? (isMobile ? "mobile" : "residential") : "hosting"
    basis = `IPPure isResidential=${ippure.isResidential}` +
      (ippure.isResidential && isMobile ? "，且有 mobile 标记（见各源明细），故细分为手机数据" : "")
  }
  else if (isVpn) { category = "vpn"; basis = il.isVpn === true ? "IPLocate privacy.is_vpn=true" : "ProxyCheck type=VPN" }
  else if (isProxy) {
    category = "proxy"
    basis = il.isProxy === true ? "IPLocate privacy.is_proxy=true"
      : ipapi.proxy === true ? "ip-api proxy=true"
      : pc.proxy === true ? "ProxyCheck proxy=yes" : `ProxyCheck type=${pcType}`
  }
  else if (isHosting) {
    category = "hosting"
    basis = il.isHosting === true ? "IPLocate privacy.is_hosting=true"
      : ipapi.hosting === true ? "ip-api hosting=true"
      : pcType === "HOSTING" ? "ProxyCheck type=HOSTING" : "IPLocate company.type/asn.type=hosting"
  }
  else if (isMobile) {
    category = "mobile"
    basis = ipapi.mobile === true ? "ip-api mobile=true" : "ProxyCheck type=WIRELESS"
  }
  else if (isResidential) {
    category = "residential"
    basis = pcType === "RESIDENTIAL" ? "ProxyCheck type=RESIDENTIAL" : "IPLocate company.type/asn.type=isp 且无机房/mobile 标记"
  }
  else if (isBusiness) {
    category = "business"
    basis = pcType === "BUSINESS" ? "ProxyCheck type=BUSINESS" : "IPLocate company.type/asn.type=business"
  }

  const detected = pc.ok || il.hasFlags || ipapi.ok || !!(ippure && ippure.fraudScore !== null)

  // 质量分（风控视角）：风险分打底扣，其余标记叠加，封顶避免一扣到底。
  let quality: number | null = null
  const qualityFactors: string[] = []
  if (detected) {
    let score = 100
    qualityFactors.push("起始 100")
    if (pc.ok && pc.risk !== null) { score -= pc.risk * 0.5; qualityFactors.push(`ProxyCheck risk=${pc.risk} ×0.5 → -${pc.risk * 0.5}`) }
    if (il.isAbuser === true) { score -= 30; qualityFactors.push("IPLocate privacy.is_abuser=true → -30") }
    if (isTor) { score -= 40; qualityFactors.push("Tor 标记 → -40") }
    if (isVpn) { score -= 20; qualityFactors.push("VPN 标记 → -20") }
    if (isProxy && !isVpn) { score -= 20; qualityFactors.push("代理标记 → -20") }
    if (isHosting) { score -= 15; qualityFactors.push("机房标记 → -15") }
    if (il.isBogon === true) { score -= 50; qualityFactors.push("IPLocate privacy.is_bogon=true → -50") }
    // 封顶合理化：综合分是三源加权估算，不是权威评分，干净也不给满分
    // 误导（2026-12-23 真机：联通手机数据 IPPure 无分时主位挂 100）。
    // 蜂窝 CGNAT 出口多人共用、风控天然更高，封顶更低。
    const cap =
      category === "mobile" ? 90
      : category === "business" ? 92
      : category === "residential" ? 95
      : category === "unknown" ? 85
      : 100
    if (score > cap) qualityFactors.push(`封顶 ${cap}（我们的推算上限，非源数据）`)
    quality = Math.round(Math.min(cap, Math.max(0, score)))
  }

  // 置信度：成功检测源数 + 信号是否一致
  const okSources = (pc.ok ? 1 : 0) + (il.hasFlags ? 1 : 0) + (ipapi.ok ? 1 : 0) + (ippure ? 1 : 0)
  let confidence = "低"
  if (okSources >= 2 && category !== "unknown") confidence = "高"
  else if (okSources >= 1 && category !== "unknown") confidence = "中"

  return { category, basis, tags, quality, qualityFactors, confidence, detected }
}

function sourceSignals(name: string, pc: ProxycheckParsed, il: IplocateParsed, ipapi: IpApiParsed, ippure?: IppureParsed): SourceResult {
  if (name === "ippure") {
    if (!ippure || !ippure.ok || !ippure.info)
      return { name: "IPPure", ok: false, error: ippure?.error || "失败", signals: [] }
    const i = ippure.info
    const s: string[] = []
    if (i.fraudScore !== null) s.push(`fraudScore=${i.fraudScore}`)
    if (i.isResidential !== null) s.push(i.isResidential ? "住宅" : "机房")
    if (i.isBroadcast !== null) s.push(i.isBroadcast ? "广播" : "原生")
    if (i.city || i.country) s.push([i.country, i.city].filter(Boolean).join(" · "))
    return { name: "IPPure", ok: true, signals: s }
  }
  if (name === "proxycheck") {
    if (!pc.ok) return { name: "ProxyCheck", ok: false, error: pc.error, signals: [] }
    const s: string[] = []
    if (pc.type) s.push(`type=${pc.type}`)
    if (pc.risk !== null) s.push(`risk=${pc.risk}`)
    if (pc.provider) s.push(pc.provider)
    if (pc.city || pc.country) s.push([pc.country, pc.city].filter(Boolean).join(" · "))
    return { name: "ProxyCheck", ok: true, signals: s }
  }
  if (name === "iplocate") {
    if (!il.ok) return { name: "IPLocate", ok: false, error: il.error, signals: [] }
    const s: string[] = []
    if (il.hasFlags) {
      // 原文标记逐项显示（含 false 不刷屏：只列 true，全 false 写无标记）
      if (il.isHosting) s.push("is_hosting=true")
      if (il.isVpn) s.push("is_vpn=true")
      if (il.isProxy) s.push("is_proxy=true")
      if (il.isTor) s.push("is_tor=true")
      if (il.isAbuser) s.push("is_abuser=true")
      if (il.isBogon) s.push("is_bogon=true")
      if (!s.length) s.push("无标记")
    }
    if (il.company) s.push(il.companyType ? `${il.company} (${il.companyType})` : il.company)
    if (il.asn) s.push(il.asnType ? `${il.asn} (${il.asnType})` : il.asn)
    if (il.city || il.country) s.push([il.country, il.region, il.city].filter(Boolean).join(" · "))
    return { name: "IPLocate", ok: true, signals: s }
  }
  if (!ipapi.ok) return { name: "ip-api", ok: false, error: ipapi.error, signals: [] }
  const s: string[] = []
  if (ipapi.hosting) s.push("hosting=true")
  if (ipapi.proxy) s.push("proxy=true")
  if (ipapi.mobile) s.push("mobile=true")
  if (!s.length) s.push("无标记")
  if (ipapi.isp) s.push(ipapi.isp)
  if (ipapi.city || ipapi.country) s.push([ipapi.country, ipapi.city].filter(Boolean).join(" · "))
  return { name: "ip-api", ok: true, signals: s }
}


// ---------- 位置纠偏 ----------

export interface LocationCandidate {
  source: string
  country: string
  region: string
  city: string
  /** 基础权重：IPPure/IPLocate 归属数据较稳，ip-api 对国内蜂窝 IPv6 常飘，权重低 */
  weight: number
}

// 省份英文/拼音 -> 中文（ASN org 里常带省份，如 "China169 Guangdong province"）
const CN_PROVINCE: Array<[string, string]> = [
  ["guangdong", "广东"], ["beijing", "北京"], ["shanghai", "上海"], ["tianjin", "天津"],
  ["chongqing", "重庆"], ["jiangsu", "江苏"], ["zhejiang", "浙江"], ["shandong", "山东"],
  ["sichuan", "四川"], ["hubei", "湖北"], ["hunan", "湖南"], ["henan", "河南"],
  ["hebei", "河北"], ["fujian", "福建"], ["anhui", "安徽"], ["liaoning", "辽宁"],
  ["shaanxi", "陕西"], ["jiangxi", "江西"], ["yunnan", "云南"], ["guangxi", "广西"],
  ["guizhou", "贵州"], ["shanxi", "山西"], ["jilin", "吉林"], ["heilongjiang", "黑龙江"],
  ["gansu", "甘肃"], ["hainan", "海南"], ["xinjiang", "新疆"], ["tibet", "西藏"],
  ["ningxia", "宁夏"], ["qinghai", "青海"], ["inner mongolia", "内蒙古"],
]
const CN_CITY: Array<[string, string]> = [
  ["guangzhou", "广州"], ["shenzhen", "深圳"], ["beijing", "北京"], ["shanghai", "上海"],
  ["hangzhou", "杭州"], ["nanjing", "南京"], ["chengdu", "成都"], ["wuhan", "武汉"],
  ["xian", "西安"], ["xian", "西安"], ["chongqing", "重庆"], ["tianjin", "天津"],
  ["suzhou", "苏州"], ["dongguan", "东莞"], ["foshan", "佛山"], ["zhengzhou", "郑州"],
  ["changsha", "长沙"], ["qingdao", "青岛"], ["shenyang", "沈阳"], ["dalian", "大连"],
]

function zhPlace(v: string): string {
  const low = (v || "").trim().toLowerCase()
  if (!low) return ""
  if (low === "china") return "中国"
  const COMMON: Record<string, string> = {
    "hong kong": "香港", "singapore": "新加坡", "japan": "日本", "tokyo": "东京",
    "united states": "美国", "taiwan": "台湾", "taipei": "台北", "south korea": "韩国",
    "seoul": "首尔", "thailand": "泰国", "bangkok": "曼谷", "malaysia": "马来西亚",
    "kuala lumpur": "吉隆坡", "vietnam": "越南", "philippines": "菲律宾", "manila": "马尼拉",
    // 常见节点地区（IPPure/IPLocate 给英文，词典缺失会英文上屏并截断，2026-12-23 真机实锤）
    "california": "加州", "los angeles": "洛杉矶", "san jose": "圣何塞", "san francisco": "旧金山",
    "new york": "纽约", "manhattan": "曼哈顿", "texas": "德州", "dallas": "达拉斯", "houston": "休斯敦",
    "washington": "华盛顿州", "seattle": "西雅图", "oregon": "俄勒冈", "portland": "波特兰",
    "illinois": "伊利诺伊", "chicago": "芝加哥", "virginia": "弗吉尼亚", "ashburn": "阿什本",
    "arizona": "亚利桑那", "phoenix": "凤凰城", "nevada": "内华达", "las vegas": "拉斯维加斯",
    "florida": "佛罗里达", "miami": "迈阿密", "georgia": "佐治亚", "atlanta": "亚特兰大",
    "colorado": "科罗拉多", "denver": "丹佛", "utah": "犹他", "salt lake city": "盐湖城",
    "new jersey": "新泽西", "pennsylvania": "宾夕法尼亚", "ohio": "俄亥俄", "michigan": "密歇根",
    "massachusetts": "马萨诸塞", "boston": "波士顿", "north carolina": "北卡罗来纳", "charlotte": "夏洛特",
    "canada": "加拿大", "toronto": "多伦多", "vancouver": "温哥华", "montreal": "蒙特利尔",
    "ontario": "安大略", "british columbia": "卑诗省", "quebec": "魁北克",
    "united kingdom": "英国", "london": "伦敦", "germany": "德国", "frankfurt": "法兰克福",
    "netherlands": "荷兰", "amsterdam": "阿姆斯特丹", "france": "法国", "paris": "巴黎",
    "sweden": "瑞典", "stockholm": "斯德哥尔摩", "switzerland": "瑞士", "zurich": "苏黎世",
    "australia": "澳大利亚", "sydney": "悉尼", "melbourne": "墨尔本",
    "india": "印度", "mumbai": "孟买", "delhi": "德里", "indonesia": "印度尼西亚", "jakarta": "雅加达",
    "korea": "韩国", "macau": "澳门", "macao": "澳门",
  }
  if (COMMON[low]) return COMMON[low]
  for (const [en, zh] of [...CN_PROVINCE, ...CN_CITY]) if (low === en) return zh
  return v.trim()
}

/** 从 ASN/org 文本里提取省份提示（中文），无则空。 */
export function asnProvinceHint(asnText: string): string {
  const low = (asnText || "").toLowerCase()
  for (const [en, zh] of CN_PROVINCE) if (low.includes(en)) return zh
  for (const [, zh] of CN_PROVINCE) if ((asnText || "").includes(zh)) return zh
  return ""
}

export interface PickedLocation {
  country: string
  region: string
  city: string
  note: string
  /** 选中的源名（无可用位置为空） */
  source: string
  /** 选择理由（推断说明） */
  reason: string
  /** 各源原始位置 */
  raw: Array<{ source: string; country: string; region: string; city: string; picked: boolean }>
}

/**
 * 多源位置纠偏：与 ASN 省份提示一致的源加分、矛盾的源重罚，
 * 避免把明显矛盾的位置放主位（2026-12-23 真机：人在广州、ASN 写
 * Guangdong，ip-api 却给北京西城并被放主位）。
 */
export function pickLocation(candidates: LocationCandidate[], asnText: string): PickedLocation {
  const hint = asnProvinceHint(asnText)
  const usable = candidates.filter((c) => c.country || c.region || c.city)
  if (!usable.length) return { country: "", region: "", city: "", note: "", source: "", reason: "各源均未返回位置", raw: [] }
  const scored = usable.map((c) => {
    const regionZh = zhPlace(c.region)
    const cityZh = zhPlace(c.city)
    let score = c.weight
    // 中文位置更易读，同等可信时优先（ip-api 中文 vs IPLocate 英文同城）
    if (/[\u4e00-\u9fff]/.test(c.country + c.region + c.city)) score += 8
    if (hint) {
      if (regionZh.includes(hint) || cityZh.includes(hint)) score += 50
      else if (regionZh || cityZh) score -= 50
    }
    return { c, score, regionZh, cityZh }
  })
  scored.sort((a, b) => b.score - a.score)
  const best = scored[0]
  // 国家优先中文写法：任一源给「中国」且最优源是 China 时用中文
  let country = zhPlace(best.c.country)
  const conflict = scored.length > 1 && scored.some((x) => x !== best && (x.regionZh || x.cityZh) && x.regionZh !== best.regionZh && x.cityZh !== best.cityZh)
  const reason = hint
    ? `各源位置按可信权重排序，与 ASN 省份提示「${hint}」（从 ASN/org 原文提取）一致的加分、矛盾的扣分，选中 ${best.c.source}；中文地名是翻译，原文见各源明细`
    : `各源位置按可信权重排序（IPPure>IPLocate>ProxyCheck>ip-api，中文位置优先），选中 ${best.c.source}；中文地名是翻译，原文见各源明细`
  return {
    country,
    region: best.regionZh,
    city: best.cityZh,
    note: conflict
      ? `多源位置不一致，已按与 ASN${hint ? `（${hint}）` : ""}一致的 ${best.c.source} 为准`
      : "",
    source: best.c.source,
    reason,
    raw: usable.map((c) => ({ source: c.source, country: c.country, region: c.region, city: c.city, picked: c === best.c })),
  }
}

/** Cloudflare colo 与出口国家矛盾时给说明，避免裸显示误导。 */
export function coloNoteFor(colo: string, loc: string, country: string): string {
  if (!colo) return ""
  const isCn = loc === "CN" || country === "中国" || /china/i.test(country || "")
  const nearCn = ["HKG", "TPE", "KHH", "SIN", "NRT", "KIX", "ICN", "PVG", "PEK", "CAN", "SZX", "CTU", "XIY", "CKG", "WUH", "HGH", "NKG", "TAO", "DLC", "SHE", "HRB", "URC", "KMG", "FOC", "XMN", "CGO", "CSX", "HFE", "TYN", "SJW", "TSN", "KHN", "NNG", "HAK", "SYX", "LXA", "INC", "XNN", "HET", "CGQ", "YNJ"]
  if (isCn && !nearCn.includes(colo.toUpperCase()))
    return "与出口地不一致，可能是 anycast 就近机房/路由绕行，仅供参考"
  return ""
}

/** 主分数（组件/详情主位）：只认 IPPure 风险分；无分显示 —，
 * 不拿综合质量分冒充（方向与口径都不同，满分更误导）。 */
export function mainScore(data: IpStatus): number | null {
  return data.ippure && data.ippure.fraudScore !== null ? data.ippure.fraudScore : null
}

export function stackLabel(data: IpStatus): string {
  if (data.ipv4 && data.ipv6) return "双栈"
  if (data.ipv6) return "仅 IPv6"
  return "仅 IPv4"
}

/** 运营商英文名 -> 中文名（常见中港台运营商）。具体名在前，避免
 * "China Mobile Hong Kong" 被 "China Mobile" 先截胡。无匹配原样返回。 */
const ISP_ZH: Array<[string, string]> = [
  ["china mobile hong kong", "中国移动香港"],
  ["china mobile", "中国移动"],
  ["china unicom", "中国联通"],
  ["china telecom", "中国电信"],
  ["china broadnet", "中国广电"],
  ["china tietong", "中国铁通"],
  ["china169", "中国联通"],
  ["chinanet", "中国电信"],
  ["cmnet", "中国移动"],
  ["cernet", "中国教育网"],
  ["hkbn", "香港宽频"],
  ["hong kong broadband", "香港宽频"],
  ["pccw", "香港电讯"],
  ["hkt", "香港电讯"],
  ["smartone", "数码通"],
  ["hutchison", "和记电讯"],
  ["chunghwa telecom", "中华电信"],
  ["taiwan mobile", "台湾大哥大"],
  ["fareastone", "远传电信"],
]

export function ispZh(name: string): string {
  const raw = (name || "").trim()
  if (!raw) return ""
  const low = raw.toLowerCase()
  for (const [en, zh] of ISP_ZH) if (low.includes(en)) return zh
  return raw
}

/** 常见机房/云厂商规范化显示名。只做显示名归一，原文在详情页保留溯源；
 * 顺序具体在前，避免子串误配。 */
const OWNER_KNOWN: Array<[RegExp, string]> = [
  [/\bdmit\b/i, "DMIT"],
  [/google/i, "Google"],
  [/amazon|\baws\b/i, "Amazon"],
  [/microsoft|azure/i, "Microsoft"],
  [/cloudflare/i, "Cloudflare"],
  [/oracle/i, "Oracle"],
  [/hetzner/i, "Hetzner"],
  [/vultr|constant company/i, "Vultr"],
  [/digitalocean/i, "DigitalOcean"],
  [/linode|akamai/i, "Akamai"],
  [/\bovh\b/i, "OVH"],
  [/alibaba|aliyun/i, "阿里云"],
  [/tencent/i, "腾讯云"],
  [/leaseweb/i, "LeaseWeb"],
  [/contabo/i, "Contabo"],
  [/racknerd/i, "RackNerd"],
  [/frantech|buyvm/i, "BuyVM"],
  [/bandwagon|it7 networks/i, "BandwagonHost"],
  [/hostinger/i, "Hostinger"],
  [/godaddy/i, "GoDaddy"],
  [/apple/i, "Apple"],
  [/facebook|meta platforms/i, "Meta"],
  [/netflix/i, "Netflix"],
  [/choopa/i, "Choopa"],
  [/psychz/i, "Psychz"],
  [/quadranet/i, "QuadraNet"],
  [/colocrossing/i, "ColoCrossing"],
  [/sharktech/i, "Sharktech"],
  [/m247/i, "M247"],
  [/datacamp|packethub/i, "DataCamp"],
]

/** WHOIS 隐私/占位名，不是厂商：Private Customer 是 DMIT 等厂商
 * 在 IPPure/IPLocate 组织字段里的隐私占位（2026-12-23 真机：
 * 徽章显「机房 · Private Customer」，ASN 实际 AS906 DMIT）。
 * 命中一律视为无归属，选源继续下一候选。 */
const OWNER_PLACEHOLDERS = new Set([
  "private customer", "private", "unknown", "n/a", "na", "none", "null",
  "-", "--", "not available", "unassigned", "reserved", "redacted",
  "privacy", "whois privacy", "data protected", "protected", "customer",
  "end user", "end-user", "no data", "not disclosed", "hidden",
])
export function isPlaceholderOwner(raw: string): boolean {
  const norm = (raw || "").trim().toLowerCase().replace(/[._]+/g, " ").replace(/\s+/g, " ").trim()
  if (!norm) return true
  if (OWNER_PLACEHOLDERS.has(norm)) return true
  return /^(private customer|whois privacy|privacy protect|redacted for privacy)\b/.test(norm)
}

/** ASN 原文（如「AS906 DMIT Cloud Services」）-> 组织名部分。 */
export function asnOrgName(raw: string): string {
  return (raw || "").trim().replace(/^AS\d+\s*/i, "").trim()
}

/** 归属原文 -> 徽章显示名：中文运营商走 ispZh，常见厂商规范化，
 * 其余去掉公司后缀截短。原文为空/占位名返回空（不编）。 */
export function ownerName(raw: string): string {
  const text = (raw || "").trim()
  if (!text || isPlaceholderOwner(text)) return ""
  const zh = ispZh(text)
  if (zh !== text) return zh
  for (const [re, name] of OWNER_KNOWN) if (re.test(text)) return name
  const cleaned = text
    .replace(/[,，]/g, " ")
    .replace(/\b(inc|llc|ltd|limited|corp|corporation|company|co|gmbh|s\.a\.|b\.v\.|pte|plc|llp)\.?\b/gi, " ")
    .replace(/\b(cloud services|technologies|technology|networks?|internet|communications?|hosting|datacenter|data center|solutions?|systems?)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
  const out = cleaned || text
  return out.length > 16 ? out.slice(0, 16).trim() : out
}

/** 从各源候选里选线路归属：候选按可信顺序传入，第一个非空原文胜出，
 * 返回显示名+原文+来源。VPN 场景调用方把服务名排前面。 */
export function pickOwner(candidates: Array<[string, string]>): { owner: string; ownerRaw: string; ownerSource: string } {
  for (const [raw, source] of candidates) {
    const name = ownerName(raw)
    if (name) return { owner: name, ownerRaw: (raw || "").trim(), ownerSource: source }
  }
  return { owner: "", ownerRaw: "", ownerSource: "" }
}

/** 实际显示的线路归属：存量 owner 若是占位名（旧缓存 Private Customer）
 * 直接丢弃，依次从 org/asn/isp 原文规范化兜底；都没有返回空。 */
export function displayOwner(data: { category: IpCategory; isp: string; org?: string; asn?: string; owner?: string }): string {
  if (data.category === "unknown") return ""
  const stored = (data.owner || "").trim()
  if (stored && !isPlaceholderOwner(stored)) return stored
  return ownerName(data.org || "") || ownerName(asnOrgName(data.asn || "")) || ownerName(data.isp || "")
}

/** 徽章拆分：类型与厂商是两个独立胶囊（用户 2026-12-23 要求，
 * 不同颜色）。手机数据只显运营商一个胶囊；归属未知只显类型。 */
export function badgeParts(data: { category: IpCategory; isp: string; org?: string; asn?: string; owner?: string }): { type: string; owner: string } {
  if (data.category === "mobile") {
    const op = ispZh(data.isp)
    return { type: op && !isPlaceholderOwner(op) ? op : CATEGORY_LABEL.mobile, owner: "" }
  }
  const label = CATEGORY_LABEL[data.category]
  const owner = displayOwner(data)
  return { type: label, owner: owner && owner !== label ? owner : "" }
}

/** 徽章单行文案（锁屏配件用）：类型 · 厂商。 */
export function badgeLabel(data: { category: IpCategory; isp: string; org?: string; asn?: string; owner?: string }): string {
  const parts = badgeParts(data)
  return parts.owner ? `${parts.type} · ${parts.owner}` : parts.type
}

// ---------- 网络抓取 ----------

async function fetchJson(url: string, timeoutSeconds: number, headers?: Record<string, string>): Promise<any> {
  const res = await fetch(url, { timeout: timeoutSeconds, headers })
  if (!res.ok) {
    // 带上服务端错误原文（如 HTTP 403），
    // 详情页能区分鉴权失败与真超时，不一律报超时。
    let detail = ""
    try {
      const body = await res.json()
      detail = String(body?.error || body?.message || "").slice(0, 60)
    } catch (_) {}
    throw new Error(detail ? `HTTP ${res.status} ${detail}` : `HTTP ${res.status}`)
  }
  return res.json()
}

/** 把 fetch 异常分类成真实原因文案：超时 / HTTP 状态 / 网络错误原文。 */
export function classifyFetchError(e: any, elapsedMs: number): string {
  const msg = String(e?.message || e || "未知错误")
  const secs = Math.max(1, Math.round(elapsedMs / 1000))
  if (/timeout|timed out|超时/i.test(msg)) return `请求超时（${secs} 秒无响应）`
  if (/^HTTP \d+/.test(msg)) return msg
  return `网络错误：${msg.slice(0, 60)}`
}

async function fetchText(url: string, timeoutSeconds: number): Promise<string> {
  const res = await fetch(url, { timeout: timeoutSeconds })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

export interface Egress {
  ipv4: string
  ipv6: string
  colo: string
  loc: string
  ipv4Source?: string
  ipv6Source?: string
}

/** 查出口 IP：IPv4 多端点并发兜底 + IPv6 + Cloudflare trace。
 * 关代理开手机数据时常只有 IPv6（联通 5G），api.ipify.org 双栈域名
 * 请求走 IPv6 拿不到 v4（2026-12-23 真机 IPv4 出口显示「无」）。
 * api4/ipv4.* 是 IPv4-only 域名，NAT64/464XLAT 下经 DNS64 合成
 * 也能连通并拿到 NAT64 的 IPv4 出口。端点 2026-12-23 实测可用：
 * api4.ipify.org(JSON)、ipv4.icanhazip.com(文本)、api-ipv4.ip.sb/ip(文本)、
 * v4.ident.me(文本)；4.ipw.cn 本机实测空响应，不用。 */
export async function fetchEgress(timeoutSeconds: number = 8): Promise<Egress> {
  const v4Json = (url: string) =>
    fetchJson(url, timeoutSeconds)
      .then((j: any) => (typeof j?.ip === "string" && isIpv4(j.ip) ? j.ip : ""))
      .catch(() => "")
  const v4Text = (url: string) =>
    fetchText(url, timeoutSeconds)
      .then((t: string) => {
        const ip = t.trim().split(/\s+/)[0] || ""
        return isIpv4(ip) ? ip : ""
      })
      .catch(() => "")
  // 主站失败或响应慢才启动备用站，首个有效响应结束等待。
  const primary = v4Json("https://api4.ipify.org?format=json")
  const probe4 = async (): Promise<[string, string]> => {
    const delay = Math.min(1200, timeoutSeconds * 250)
    const first = await Promise.race([primary, sleep(delay).then(() => "")])
    if (first) return [first, "api4.ipify.org"]
    return new Promise(resolve => {
      let pending = 5
      const accept = (request: Promise<string>, host: string) => {
        request.then(ip => {
          if (ip) resolve([ip, host])
          else if (--pending === 0) resolve(["", ""])
        })
      }
      accept(primary, "api4.ipify.org")
      accept(v4Json("https://api.ipify.org?format=json"), "api.ipify.org")
      accept(v4Text("https://ipv4.icanhazip.com"), "ipv4.icanhazip.com")
      accept(v4Text("https://api-ipv4.ip.sb/ip"), "api-ipv4.ip.sb")
      accept(v4Text("https://v4.ident.me"), "v4.ident.me")
    })
  }
  const [pair, v6, trace] = await Promise.all([
    probe4(),
    fetchJson("https://api6.ipify.org?format=json", timeoutSeconds).catch(() => null),
    fetchText("https://www.cloudflare.com/cdn-cgi/trace", timeoutSeconds)
      .then(parseTrace)
      .catch(() => ({ ip: "", colo: "", loc: "" })),
  ])
  let [ipv4, ipv4Source] = pair
  let ipv6 = typeof v6?.ip === "string" && isIpv6(v6.ip) ? v6.ip : ""
  let ipv6Source = ipv6 ? "api6.ipify.org" : ""
  if (!ipv4 && isIpv4(trace.ip)) { ipv4 = trace.ip; ipv4Source = "Cloudflare trace" }
  if (!ipv6 && isIpv6(trace.ip)) { ipv6 = trace.ip; ipv6Source = "Cloudflare trace" }
  return { ipv4, ipv6, colo: trace.colo, loc: sameIp(ipv4 || ipv6, trace.ip) ? trace.loc : "", ipv4Source, ipv6Source }
}

/** 全源检测一个 IP（并发，任一失败不拖垮）。 */
export async function detectIp(
  egress: Egress,
  keys: ApiKeys = getApiKeys(),
  timeoutSeconds: number = 8
): Promise<IpStatus | null> {
  const ip = egress.ipv4 || egress.ipv6
  if (!ip) return null
  const enc = encodeURIComponent(ip)
  const pcUrl =
    `https://proxycheck.io/v2/${enc}?vpn=1&asn=1&risk=1` +
    (keys.proxycheck ? `&key=${encodeURIComponent(keys.proxycheck)}` : "")
  const ilUrl = `https://iplocate.io/api/lookup/${enc}`

  // IPLocate 无 key、单次请求；错误按真实原因分类显示（超时/HTTP/网络），
  // 与其余源并发，失败只丢这一源。
  const ilStarted = Date.now()
  const ilFetch = fetchJson(ilUrl, timeoutSeconds).catch((e: any) => ({
    __error: classifyFetchError(e, Date.now() - ilStarted),
  }))
  const [pcJson, ilJson, ippureJson] = await Promise.all([
    fetchJson(pcUrl, timeoutSeconds).catch((e: any) => ({ __error: String(e?.message || e) })),
    ilFetch,
    // IPv6 主地址直接走双栈接口。
    (egress.ipv4
      ? fetchJson("https://my.123169.xyz/v1/info", timeoutSeconds)
          .catch(() => fetchJson("https://my.ippure.com/v1/info", timeoutSeconds))
      : fetchJson("https://my.ippure.com/v1/info", timeoutSeconds))
      .catch((e: any) => ({ __error: String(e?.message || e) })),
  ])

  const pc: ProxycheckParsed = pcJson?.__error
    ? { ok: false, error: pcJson.__error, proxy: null, type: "", risk: null, provider: "", asn: "", country: "", city: "", latitude: null, longitude: null }
    : parseProxycheck(pcJson, ip)
  const il: IplocateParsed = ilJson?.__error
    ? { ...parseIplocate(null), error: ilJson.__error }
    : ilJson?.ip && !sameIp(ip, ilJson.ip)
      ? { ...parseIplocate(null), error: "IPLocate 返回地址不一致" }
      : parseIplocate(ilJson)
  // ip-api 已移除（2026-12-25 用户决定，经常超时）：不再请求，
  // 判定签名保留空结果，中文位置靠本地词典翻译。
  const ipapi: IpApiParsed = parseIpApi(null)

  let ippure: IppureParsed = ippureJson?.__error
    ? { ok: false, error: ippureJson.__error, info: null }
    : parseIppure(ippureJson)
  if (ippure.info && !sameIp(ip, ippure.info.ip)) {
    ippure = { ok: false, error: "IPPure 出口与主 IP 不一致", info: null }
  }
  const verdict = judge(pc, il, ipapi, ippure.info)
  const now = Date.now()
  const asnText = [ipapi.asn, il.asn, pc.asn, ipapi.org, il.company, pc.provider, ippure.info?.asn || "", ippure.info?.org || ""].join(" ")
  const loc = pickLocation(
    [
      { source: "IPPure", country: ippure.info?.country || "", region: ippure.info?.region || "", city: ippure.info?.city || "", weight: 30 },
      { source: "IPLocate", country: il.country, region: il.region, city: il.city, weight: 20 },
      { source: "ProxyCheck", country: pc.country, region: "", city: pc.city, weight: 10 },
      // ip-api 中文位置方便读，但对国内移动 IPv6 定位常飘，权重最低
      { source: "ip-api", country: ipapi.country, region: ipapi.region, city: ipapi.city, weight: 5 },
    ],
    asnText
  )
  const country = loc.country || egress.loc
  // 地图坐标：IPLocate 优先，其次 ip-api、ProxyCheck；都是源返回的
  // IP 归属地坐标，无源返回就不显示地图，不按城市名猜坐标。
  const coordsPick: Array<[{ latitude: number; longitude: number } | null, string]> = [
    [parseCoords(il.latitude, il.longitude), "IPLocate latitude/longitude"],
    [parseCoords(ipapi.latitude, ipapi.longitude), "ip-api lat/lon"],
    [parseCoords(pc.latitude, pc.longitude), "ProxyCheck latitude/longitude"],
  ]
  const [coords, coordsSource] = coordsPick.find(([c]) => !!c) || [null, ""]
  const ispPick: Array<[string, string]> = [[ipapi.isp, "ip-api isp"], [il.company, "IPLocate company.name"], [pc.provider, "ProxyCheck provider"]]
  const orgPick: Array<[string, string]> = [[ipapi.org, "ip-api org"], [il.company, "IPLocate company.name"], [ippure.info?.org || "", "IPPure asOrganization"]]
  const asnPick: Array<[string, string]> = [[ipapi.asn, "ip-api as"], [il.asn, "IPLocate asn"], [pc.asn, "ProxyCheck asn"], [ippure.info?.asn || "", "IPPure asn/asOrganization"]]
  const firstOf = (arr: Array<[string, string]>): [string, string] => arr.find(([v]) => !!v && !isPlaceholderOwner(v)) || ["", ""]
  const [ispRaw, ispSource] = firstOf(ispPick)
  const [orgRaw, orgSource] = firstOf(orgPick)
  const [asnRaw, asnSource] = firstOf(asnPick)
  // 线路归属：VPN 优先 ProxyCheck provider，机房优先 IPPure 组织/
  // IPLocate company/asn、ip-api org/asname、ProxyCheck provider 依次兜底，
  // 全部真实源原文，详情页标来源；家宽/手机数据归属即运营商。
  const ownerCandidates: Array<[string, string]> =
    verdict.category === "vpn"
      ? [[pc.provider, "ProxyCheck provider"], [ippure.info?.org || "", "IPPure asOrganization"], [il.asnName, "IPLocate asn.name"], [il.company, "IPLocate company.name"], [ipapi.org, "ip-api org"], [ipapi.asname, "ip-api asname"], [asnOrgName(asnRaw), "ASN 组织名"]]
      : verdict.category === "residential" || verdict.category === "mobile"
        ? [[ispRaw, ispSource], [il.company, "IPLocate company.name"], [pc.provider, "ProxyCheck provider"]]
        : [[ippure.info?.org || "", "IPPure asOrganization"], [il.asnName, "IPLocate asn.name"], [il.company, "IPLocate company.name"], [ipapi.org, "ip-api org"], [ipapi.asname, "ip-api asname"], [asnOrgName(asnRaw), "ASN 组织名"], [pc.provider, "ProxyCheck provider"], [ipapi.isp, "ip-api isp"]]
  const ownerPick = verdict.category === "unknown" ? { owner: "", ownerRaw: "", ownerSource: "" } : pickOwner(ownerCandidates)
  return {
    ip,
    ipv4: egress.ipv4,
    ipv6: egress.ipv6,
    ipv4Source: egress.ipv4Source,
    ipv6Source: egress.ipv6 ? egress.ipv6Source : undefined,
    category: verdict.category,
    tags: verdict.tags,
    quality: verdict.quality,
    qualityLabel: qualityGrade(verdict.quality),
    confidence: verdict.confidence,
    country,
    region: loc.region,
    city: loc.city,
    latitude: coords?.latitude,
    longitude: coords?.longitude,
    coordsSource: coords ? coordsSource : undefined,
    locationNote: loc.note || undefined,
    locationSource: loc.source || (egress.loc ? "Cloudflare trace loc（国家代码）" : undefined),
    locationReason: loc.source ? loc.reason : egress.loc ? "各检测源未返回位置，仅 Cloudflare trace 给了国家代码" : loc.reason,
    locationRaw: loc.raw,
    categoryBasis: verdict.basis,
    qualityFactors: verdict.qualityFactors,
    isp: ispRaw,
    ispSource: ispSource || undefined,
    org: orgRaw,
    orgSource: orgSource || undefined,
    owner: ownerPick.owner || undefined,
    ownerRaw: ownerPick.ownerRaw || undefined,
    ownerSource: ownerPick.ownerSource || undefined,
    asn: asnRaw,
    asnSource: asnSource || undefined,
    colo: egress.colo,
    coloNote: coloNoteFor(egress.colo, egress.loc, country) || undefined,
    risk: pc.ok ? pc.risk : null,
    ippure: ippure.info,
    sources: [
      sourceSignals("ippure", pc, il, ipapi, ippure),
      sourceSignals("proxycheck", pc, il, ipapi),
      sourceSignals("iplocate", pc, il, ipapi),
    ],
    fetchedAt: now,
    checkedAt: now,
    source: "network",
  }
}

// ---------- 缓存与刷新 ----------

/**
 * 读判定缓存。注意：source 保留写入时的值（成功联网写入的是 "network"），
 * 不能一律标 "cache"——小组件刷新后靠读缓存渲染（转圈/对勾窗口、刚查完
 * 60 秒内），旧版强制标 cache 会让刚刷新成功也显示「离线缓存」，
 * 且下次时间线重渲染要等 15 分钟，假离线能挂很久（2026-12-23 真机）。
 * 真联网失败时由 loadStatus 显式标 "cache"。
 */
export function loadCachedStatus(): IpStatus | null {
  try {
    const raw = Storage.get<any>(CACHE_KEY)
    if (!raw || typeof raw.ip !== "string" || !raw.ip) return null
    return { ...raw, source: raw.source === "cache" ? "cache" : "network" } as IpStatus
  } catch (_) {
    return null
  }
}

/** 底部状态文案：正常显示检测时间；本轮联网失败才标离线缓存（带上次时间）。 */
export function statusTimeText(data: IpStatus): string {
  return data.source === "cache"
    ? `缓存 · ${formatTime(data.checkedAt)}`
    : `${formatTime(data.checkedAt)} 检测`
}

function saveCache(status: IpStatus): void {
  try {
    Storage.set(CACHE_KEY, status)
  } catch (_) {}
}

/**
 * 加载 IP 状态：先查出口 IP，IP 没变且判定未过期（且非强制）时复用缓存判定。
 * 全失败时回退缓存（source=cache），无缓存返回 null。
 */
function currentNetwork(data: IpStatus, e: Egress): IpStatus {
  return {
    ...data, ipv4: e.ipv4, ipv6: e.ipv6,
    ipv4Source: e.ipv4Source || "", ipv6Source: e.ipv6Source || "",
    colo: e.colo, coloNote: coloNoteFor(e.colo, e.loc, data.country) || undefined,
    checkedAt: Date.now(), source: "network",
  }
}

export async function loadStatus(force = false, timeoutSeconds = 8, owner?: number): Promise<IpStatus | null> {
  const cached = loadCachedStatus()
  const offline = cached ? { ...cached, source: "cache" as const } : null
  const initial = getRawRefreshState()?.at
  const commit = (value: IpStatus | null) => {
    const state = getRawRefreshState()
    if (state && (owner !== undefined
      ? state.at !== owner || state.phase !== "refreshing"
      : state.at !== initial || getRefreshState().phase === "refreshing")) return loadCachedStatus()
    if (value) saveCache(value)
    return value
  }
  const e = await fetchEgress(timeoutSeconds).catch(() => null)
  if (!e) return commit(offline)
  const ip = e.ipv4 || e.ipv6
  if (!ip) return commit(offline)
  const prior = cached && sameIp(ip, cached.ip) && cached.sources.some(s => s.ok) ? cached : null
  if (!force && prior && !prior.retryVerdict) {
    const age = Date.now() - prior.fetchedAt
    const ttl = prior.sources.every(s => s.ok) ? VERDICT_CACHE_MS : FAILED_SOURCE_RETRY_MS
    if (age >= 0 && age < ttl) return commit(currentNetwork(prior, e))
  }
  const fresh = await detectIp(e, getApiKeys(), timeoutSeconds)
  if (!fresh) return commit(offline)
  if (!fresh.sources.some(s => s.ok) && prior) {
    return commit({ ...currentNetwork(prior, e), source: "cache", retryVerdict: true })
  }
  return commit(fresh)
}

/**
 * 刷新流程（沿用额度脚本 1.0.13 已验证架构）：写 refreshing -> 等落盘 ->
 * 手动 reload 一次显示小菊花 -> 抓取 -> 写 success/failed -> 等落盘后
 * return，靠 perform 返回后系统自动重载显示对勾/感叹号。
 * 每轮手动 reloadAll 最多 1 次（notify 回调）。
 */
export async function refreshStatus(
  notify: () => void,
  opts?: { force?: boolean; minSpinMs?: number; flushMs?: number }
): Promise<IpStatus | null> {
  const minSpinMs = opts?.minSpinMs ?? REFRESH_MIN_SPIN_MS
  const flushMs = opts?.flushMs ?? STORAGE_FLUSH_MS
  const prevAt = getRefreshState().at
  const startedAt = Math.max(Date.now(), prevAt + 1)
  let notified = false
  const notifyOnce = () => {
    if (notified) return
    notified = true
    try {
      notify()
    } catch (_) {}
  }
  try {
    const prevIp = loadCachedStatus()?.ip ?? ""
    setRefreshState("refreshing", startedAt)
    await sleep(flushMs)
    const active = getRawRefreshState()
    if (active && active.at !== startedAt) return loadCachedStatus()
    notifyOnce()
    const data = await loadStatus(opts?.force ?? false, 8, startedAt)
    const elapsed = Date.now() - startedAt
    if (elapsed < minSpinMs) await sleep(minSpinMs - elapsed)
    const current = getRawRefreshState()
    if (current && (current.phase !== "refreshing" || current.at !== startedAt)) return loadCachedStatus()
    const ok = !!data && data.source !== "cache" && data.sources.some(s => s.ok)
    const feedbackAt = Math.max(Date.now(), startedAt + 1)
    setLastRefresh({ at: feedbackAt, ok })
    setRefreshState(ok ? "success" : "failed", feedbackAt, {
      ipChanged: ok && !!prevIp && !sameIp(data!.ip, prevIp),
      message: ok ? (data?.sources.some(s => !s.ok) ? "部分源可用" : undefined)
        : data?.source === "cache" ? "使用缓存" : data ? "仅获取出口" : "检测失败",
    })
    await sleep(flushMs)
    return data
  } catch (_) {
    try {
      const state = getRawRefreshState()
      if (state && state.at !== startedAt) return loadCachedStatus()
      const feedbackAt = Math.max(Date.now(), startedAt + 1)
      setLastRefresh({ at: feedbackAt, ok: false })
      setRefreshState("failed", feedbackAt, { message: "检测失败" })
      await sleep(flushMs)
      notifyOnce()
    } catch (_) {}
    return loadCachedStatus()
  }
}
