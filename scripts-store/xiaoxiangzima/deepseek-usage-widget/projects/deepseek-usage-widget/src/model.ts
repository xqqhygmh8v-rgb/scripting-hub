/**
 * DeepSeek 余额与用量：纯数据模型、字段解析、时间窗口与格式化工具。
 * 本文件不依赖 "scripting" 与网络 API，便于独立测试和跨环境复用。
 *
 * 字段口径依据 DeepSeek 开放平台官方前端与官方公开 API 文档核对：
 * - GET https://api.deepseek.com/user/balance（Bearer API Key）：
 *     is_available, balance_infos[{ currency, total_balance, granted_balance, topped_up_balance }]
 * - GET https://platform.deepseek.com/api/v0/users/get_user_summary（Bearer userToken）：
 *     data.biz_data.normal_wallets[{ balance, currency, token_estimation }]（充值余额）
 *     data.biz_data.bonus_wallets[{ balance, currency, token_estimation }]（赠送余额）
 *     data.biz_data.total_costs[{ currency, amount }]（累计消费金额）
 * - GET https://platform.deepseek.com/api/v0/usage/by_api_key/cost?start&end&tz：
 *     data.biz_data.data[{ currency, series[], function_series[] }]，bucket 含 time(秒) 与 cost
 * - GET https://platform.deepseek.com/api/v0/usage/by_api_key/amount?start&end&tz：
 *     data.biz_data.series[{ model, buckets[{ time, usage: { PROMPT_CACHE_HIT_TOKEN, PROMPT_CACHE_MISS_TOKEN, RESPONSE_TOKEN, REQUEST } }] }]
 */

export const CN_TZ_SEC = 28800 // UTC+8（秒）

export function clampRatio(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min
  return Math.min(max, Math.max(min, v))
}

export interface CurrencyAmount {
  currency: string
  amount: number
}

export interface ModelUsageItem {
  model: string
  tokens: number
  requests: number
  cost: number | null
}

export type UsageScope = "platform" | "balanceOnly"
export type RunwayBasis = "last7d" | "monthAvg" | "noUsage" | "balanceOnly" | "unavailable"

export interface DeepSeekSummary {
  currency: string
  isAvailable: boolean
  totalBalance: number
  toppedUpBalance: number
  grantedBalance: number
  /** 累计消费金额；null 表示暂未取得，不伪造为 0 */
  totalCost: number | null
  totalCostByCurrency: CurrencyAmount[]
  /** 今日已消费（北京时间 00:00 起）；查询失败/仅余额模式时为 null */
  todayCost: number | null
  /** 本月已消费（北京时间当月 1 日起） */
  monthCost: number | null
  todayTokens: number | null
  monthTokens: number | null
  todayRequests: number | null
  monthRequests: number | null
  /** 官方按最新输出价格估算的可用 tokens（正常账户由钱包 token_estimation 汇总） */
  estimatedTokens: number | null
  /** 本月按消费金额排序的前 3 个模型 */
  topModels: ModelUsageItem[]
  /** 本月按 Token 消耗排序的前 3 个模型（与 Token 主题一致） */
  topTokenModels: ModelUsageItem[]
  /** 近 7 个完整自然日（昨天至 7 天前）总消费（主币种）；null 表示未获取 */
  last7dCost: number | null
  /** 近 7 个完整自然日总 Token 消耗 */
  last7dTokens: number | null
  /** 今日缓存命中率 0~1（无输入 Token 时为 null） */
  todayCacheHitRate: number | null
  /** 本月缓存命中率 0~1 */
  monthCacheHitRate: number | null
  /** 按当前使用速率估算的可支撑天数；无法估算为 null（绝不用 Infinity） */
  runwayDays: number | null
  /** 估算采用的日均消费金额（主币种） */
  dailyCostBurn: number | null
  /** 估算采用的日均 Token 消耗 */
  dailyTokensBurn: number | null
  runwayBasis: RunwayBasis
  usageScope: UsageScope
  extraCurrencyNote: string
  /** 温和提示（如令牌过期但 API Key 已更新余额、或用量明细暂未刷新） */
  authHint: string
  updatedAt: number
}

export interface BizCheck {
  ok: boolean
  kind: "ok" | "auth" | "biz"
  code: number
  message: string
  bizData?: any
}

/** 将 number / 数字字符串转成有限 number，其余返回 null */
export function toNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null
  if (typeof v === "string") {
    const t = v.trim()
    if (!t) return null
    const n = Number(t)
    return Number.isFinite(n) ? n : null
  }
  return null
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6
}

export function currencySymbol(currency: string): string {
  if (currency === "USD") return "$"
  if (currency === "CNY") return "¥"
  return currency ? `${currency} ` : "¥"
}

function groupThousands(intStr: string): string {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
}

/** 四舍五入到 2 位小数并加千分位（规避 (1.005).toFixed(2) 二进制误差） */
function fixed2Grouped(v: number): string {
  const cents = Math.round((v + 1e-9) * 100)
  const whole = Math.floor(cents / 100)
  const frac = String(cents % 100).padStart(2, "0")
  return `${groupThousands(String(whole))}.${frac}`
}

/**
 * 与 DeepSeek 官方前端 uP() 一致的金额展示规则：
 * - 0 => ¥0.00
 * - 0 < v < 0.01 => <¥0.01（避免真实扣费被四舍五入成 ¥0.00 误导）
 * - 负数按绝对值两位小数（极小额负值显示 -¥0.01）
 */
export function formatCurrencyAmount(v: number | null | undefined, currency = "CNY"): string {
  if (v == null || !Number.isFinite(v)) return "--"
  const sym = currencySymbol(currency)
  if (v === 0) return `${sym}0.00`
  if (v < 0) {
    const abs = -v
    return `-${sym}${abs < 0.01 ? "0.01" : fixed2Grouped(abs)}`
  }
  if (v < 0.01) return `<${sym}0.01`
  return `${sym}${fixed2Grouped(v)}`
}

/** 不含币种符号的金额数字串（充值/赠金拆分等紧凑行使用） */
export function formatMoneyNumber(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "--"
  if (v === 0) return "0.00"
  if (v < 0) {
    const abs = -v
    return `-${abs < 0.01 ? "0.01" : fixed2Grouped(abs)}`
  }
  if (v < 0.01) return "<0.01"
  return fixed2Grouped(v)
}

/** 锁屏圆环中央紧凑数值（不带符号，控制在短字符宽度内） */
export function formatCircleNumber(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "--"
  const abs = Math.abs(v)
  const neg = v < 0 ? "-" : ""
  if (abs < 100) return `${neg}${trimDecimalZeros(floorTo2(abs))}`
  if (abs < 10000) return `${neg}${trimDecimalZeros(Math.floor(abs * 10 + 1e-9) / 10)}`
  return formatTokensCompact(v)
}

/** 千分位整数（与官方 mG 的 en-US 分组一致） */
export function formatIntGrouped(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "--"
  const r = Math.round(n)
  const neg = r < 0 ? "-" : ""
  return `${neg}${groupThousands(String(Math.abs(r)))}`
}

/** 向下截断到 0.01 步长但容忍浮点表达误差（与官方 roundDown 行为一致） */
function floorTo2(x: number): number {
  const scaled = x * 100
  const nearest = Math.round(scaled)
  const snapped = Math.abs(scaled - nearest) < 1e-7 ? nearest : scaled
  return Math.floor(snapped) / 100
}

function trimDecimalZeros(v: number): string {
  const s = v.toFixed(2)
  return s.replace(/\.?0+$/, "")
}

/** 中文小组件紧凑 Token 展示：1.25万 / 385.2万 / 1.2亿，万以下千分位整数 */
export function formatTokensCompact(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "--"
  const neg = n < 0 ? "-" : ""
  const abs = Math.abs(n)
  if (abs >= 1e8) return `${neg}${trimDecimalZeros(floorTo2(abs / 1e8))}亿`
  if (abs >= 1e4) return `${neg}${trimDecimalZeros(floorTo2(abs / 1e4))}万`
  return formatIntGrouped(n)
}

/** 官方紧凑 K/M/B 口径（备用） */
export function formatTokensCompactKM(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "--"
  const abs = Math.abs(n)
  const neg = n < 0 ? "-" : ""
  if (abs >= 1e9) return `${neg}${trimDecimalZeros(floorTo2(abs / 1e9))}B`
  if (abs >= 1e6) return `${neg}${trimDecimalZeros(floorTo2(abs / 1e6))}M`
  if (abs >= 1e3) return `${neg}${trimDecimalZeros(floorTo2(abs / 1e3))}K`
  return formatIntGrouped(n)
}

function pad2(n: number): string {
  return String(n).padStart(2, "0")
}

/** 固定北京时间 HH:mm */
export function formatHHMM(ts: number | null | undefined): string {
  if (ts == null || !Number.isFinite(ts)) return "--:--"
  const d = new Date(ts + CN_TZ_SEC * 1000)
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

/** 固定北京时间 MM-DD HH:mm */
export function formatDateTime(ts: number | null | undefined): string {
  if (ts == null || !Number.isFinite(ts)) return "--"
  const d = new Date(ts + CN_TZ_SEC * 1000)
  return `${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`
}

export function formatRelativeUpdate(ts: number | null | undefined, nowMs = Date.now()): string {
  if (ts == null || !Number.isFinite(ts)) return "未更新"
  const diff = nowMs - ts
  if (diff < 60_000) return "刚刚更新"
  if (diff < 3600_000) return `${Math.max(1, Math.floor(diff / 60_000))} 分钟前`
  return `${Math.floor(diff / 3600_000)} 小时前 · ${formatHHMM(ts)}`
}

/** 与官方 mQ 相同：按固定时区偏移秒计算本地年月日 */
export function localDateParts(nowSec: number, tzSec = CN_TZ_SEC): { year: number; month: number; day: number } {
  const d = new Date((nowSec + tzSec) * 1000)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() }
}

/** 与官方 mJ 相同：本地零点对应的 unix 秒 */
export function localMidnightSec(year: number, monthZeroBased: number, day: number, tzSec = CN_TZ_SEC): number {
  return Date.UTC(year, monthZeroBased, day) / 1000 - tzSec
}

export interface PeriodBounds {
  todayStart: number
  todayEnd: number
  monthStart: number
  monthEnd: number
  tz: number
}

/**
 * 与官方 m6("today") / m6("thisMonth") 一致的时间窗：
 * - end 为排他上界（次日零点秒），today/month 上界取明日零点
 * - 因此一次本月区间查询即可同时算出「今日」与「本月」
 */
export function periodBounds(nowMs = Date.now(), tzSec = CN_TZ_SEC): PeriodBounds {
  const nowSec = Math.floor(nowMs / 1000)
  const p = localDateParts(nowSec, tzSec)
  const todayStart = localMidnightSec(p.year, p.month, p.day, tzSec)
  const monthStart = localMidnightSec(p.year, p.month, 1, tzSec)
  const todayEnd = todayStart + 86400
  return { todayStart, todayEnd, monthStart, monthEnd: todayEnd, tz: tzSec }
}

/** 桶时间兼容秒或毫秒，统一输出秒 */
export function bucketTimeSec(raw: unknown): number {
  const n = toNum(raw) ?? 0
  return n > 1e11 ? Math.floor(n / 1000) : Math.floor(n)
}

/** 清洗用户粘贴的网页 userToken（去 Bearer / 首尾引号 / localStorage JSON 包装） */
export function normalizeUserToken(input: string): string {
  let s = String(input || "").trim()
  if (!s) return ""
  if (s[0] === "{" || s[0] === "'") {
    // 尝试 JSON 对象形式：{"userToken":"..."} / {"value":"..."} / {"token":"..."}
    try {
      const obj = JSON.parse(s.startsWith("'") ? s.replace(/'/g, '"') : s)
      if (obj && typeof obj === "object") {
        const cand = obj.userToken ?? obj.token ?? obj.value
        if (typeof cand === "string") s = cand.trim()
      }
    } catch {
      // 非 JSON 则继续按字符串清洗
    }
  }
  if (/^bearer\s+/i.test(s)) s = s.replace(/^bearer\s+/i, "").trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim()
  }
  if (/^bearer\s+/i.test(s)) s = s.replace(/^bearer\s+/i, "").trim()
  return s
}

export function isPlausibleUserToken(s: string): boolean {
  if (typeof s !== "string") return false
  const t = s.trim()
  return t.length >= 20 && t.length <= 8192 && /^[\x21-\x7e]+$/.test(t)
}

export function normalizeApiKey(input: string): string {
  let s = String(input || "").trim()
  if (/^bearer\s+/i.test(s)) s = s.replace(/^bearer\s+/i, "").trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1).trim()
  return s
}

export function isPlausibleApiKey(s: string): boolean {
  return typeof s === "string" && /^sk-\S{9,}$/.test(s.trim())
}

/** UI 状态仅展示尾号，不暴露完整令牌 */
export function maskSecret(s: string | null | undefined): string {
  if (!s) return "未配置"
  const t = s.trim()
  return t.length >= 4 ? `已配置（尾号 ${t.slice(-4)}）` : "已配置"
}

/** 平台接口统一响应信封校验（外层 code + 内层 biz_code） */
export function checkBizEnvelope(raw: any, httpStatus = 200): BizCheck {
  if (httpStatus === 401 || httpStatus === 403) {
    return { ok: false, kind: "auth", code: httpStatus, message: "登录信息已失效，请重新登录" }
  }
  if (!raw || typeof raw !== "object") {
    return { ok: false, kind: "biz", code: -1, message: "服务器返回了无法识别的数据格式" }
  }
  const code = toNum(raw.code)
  const msgRaw = raw.toast && typeof raw.toast.content === "string" ? raw.toast.content : raw.msg
  const message = (typeof msgRaw === "string" && msgRaw.trim() ? msgRaw : "请求未成功").slice(0, 120)
  if (code === 40002 || code === 40003 || code === 40001) {
    return { ok: false, kind: "auth", code: code ?? 40003, message: message === "Missing Token" || message === "Authorization Failed" ? "网页令牌无效或已过期" : message }
  }
  if (code !== 0) {
    return { ok: false, kind: "biz", code: code ?? -2, message }
  }
  const inner = raw.data
  if (!inner || typeof inner !== "object") {
    return { ok: false, kind: "biz", code: -3, message: "响应缺少 data 字段" }
  }
  if (toNum(inner.biz_code) !== 0) {
    const bmsg = inner.biz_toast && typeof inner.biz_toast.content === "string" ? inner.biz_toast.content : inner.biz_msg
    return {
      ok: false,
      kind: "biz",
      code: toNum(inner.biz_code) ?? -4,
      message: typeof bmsg === "string" && bmsg ? bmsg : "业务查询未成功",
    }
  }
  if (!inner.biz_data || typeof inner.biz_data !== "object") {
    return { ok: false, kind: "biz", code: -5, message: "响应缺少 biz_data 字段" }
  }
  return { ok: true, kind: "ok", code: 0, message: "OK", bizData: inner.biz_data }
}

export interface PlatformBalanceParts {
  currency: string
  isAvailable: boolean
  totalBalance: number
  toppedUpBalance: number
  grantedBalance: number
  totalCost: number | null
  totalCostByCurrency: CurrencyAmount[]
  estimatedTokens: number | null
  extraCurrencyNote: string
}

interface WalletAgg {
  toppedUp: number
  granted: number
  estTokens: number
  hasEst: boolean
}

/** 解析 get_user_summary 的 biz_data（按币种独立汇总，绝不跨币种直接相加） */
export function parsePlatformUserSummary(bizData: any): PlatformBalanceParts {
  const walletsByCurrency = new Map<string, WalletAgg>()
  const ensure = (curRaw: unknown): WalletAgg => {
    const cur = typeof curRaw === "string" && curRaw.trim() ? curRaw.trim() : "CNY"
    let w = walletsByCurrency.get(cur)
    if (!w) {
      w = { toppedUp: 0, granted: 0, estTokens: 0, hasEst: false }
      walletsByCurrency.set(cur, w)
    }
    return w
  }

  const normalList = Array.isArray(bizData?.normal_wallets) ? bizData.normal_wallets : []
  const bonusList = Array.isArray(bizData?.bonus_wallets) ? bizData.bonus_wallets : []

  for (const w of normalList) {
    const agg = ensure(w?.currency)
    agg.toppedUp += toNum(w?.balance) ?? 0
    const est = toNum(w?.token_estimation)
    if (est != null) {
      agg.estTokens += est
      agg.hasEst = true
    }
  }
  for (const w of bonusList) {
    const agg = ensure(w?.currency)
    agg.granted += toNum(w?.balance) ?? 0
    const est = toNum(w?.token_estimation)
    if (est != null) {
      agg.estTokens += est
      agg.hasEst = true
    }
  }

  // 主币种优先 CNY，其次按出现顺序的第一种
  let currency = "CNY"
  if (walletsByCurrency.size > 0) {
    currency = walletsByCurrency.has("CNY") ? "CNY" : (walletsByCurrency.keys().next().value as string)
  }
  const primary = walletsByCurrency.get(currency) || { toppedUp: 0, granted: 0, estTokens: 0, hasEst: false }
  const toppedUp = round6(primary.toppedUp)
  const granted = round6(primary.granted)
  const totalBalance = round6(toppedUp + granted)

  const totalCostByCurrency: CurrencyAmount[] = Array.isArray(bizData?.total_costs)
    ? bizData.total_costs.map((c: any) => ({ currency: String(c?.currency || "CNY"), amount: toNum(c?.amount) ?? 0 }))
    : []
  let totalCost: number | null = null
  if (totalCostByCurrency.length === 0) {
    totalCost = 0
  } else {
    const match = totalCostByCurrency.find(c => c.currency === currency)
    totalCost = match ? match.amount : null
  }

  const extraCurrencies = Array.from(walletsByCurrency.keys()).filter(c => c !== currency)
  return {
    currency,
    isAvailable: totalBalance > 0,
    totalBalance,
    toppedUpBalance: toppedUp,
    grantedBalance: granted,
    totalCost,
    totalCostByCurrency,
    estimatedTokens: primary.hasEst ? Math.round(primary.estTokens) : null,
    extraCurrencyNote: extraCurrencies.length > 0 ? `另含 ${extraCurrencies.join("、")} 余额` : "",
  }
}

export interface UsageWindowParts {
  todayCost: number | null
  monthCost: number | null
  todayTokens: number | null
  monthTokens: number | null
  todayRequests: number | null
  monthRequests: number | null
  topModels: ModelUsageItem[]
  topTokenModels: ModelUsageItem[]
  last7dCost: number | null
  last7dTokens: number | null
  todayCacheHitRate: number | null
  monthCacheHitRate: number | null
  multiCurrencyUsage: boolean
}

interface ModelAcc {
  tokens: number
  requests: number
  cost: number
  hasCost: boolean
}

/**
 * 从本月区间一次返回的 cost / amount biz_data 同时汇总今日与本月数值。
 * 若用量请求返回有效空数组，则为真实 0；若非目标币种或解析失败由调用方决定 null（不伪造 0）。
 */
export function parsePlatformUsageWindows(costBizData: any | null, amountBizData: any | null, currency: string, nowMs = Date.now()): UsageWindowParts {
  const b = periodBounds(nowMs, CN_TZ_SEC)
  const costFetched = costBizData !== null && costBizData !== undefined
  const amountFetched = amountBizData !== null && amountBizData !== undefined
  const costList = costFetched && Array.isArray(costBizData.data) ? costBizData.data : []
  const hasTargetCurrency = costList.length === 0 || costList.some((d: any) => String(d?.currency || "") === currency)
  const multiCurrencyUsage = new Set(costList.map((d: any) => String(d?.currency || ""))).size > 1

  let todayCostSum = 0
  let monthCostSum = 0
  let last7dCostSum = 0
  const models = new Map<string, ModelAcc>()
  const modelOf = (raw: unknown): string => {
    const s = typeof raw === "string" && raw.trim() ? raw.trim() : "其他"
    return s.length > 40 ? s.slice(0, 40) : s
  }
  const accModel = (m: string): ModelAcc => {
    let acc = models.get(m)
    if (!acc) {
      acc = { tokens: 0, requests: 0, cost: 0, hasCost: false }
      models.set(m, acc)
    }
    return acc
  }

  if (costFetched && hasTargetCurrency) {
    const targetBlocks = costList.filter((d: any) => String(d?.currency || "") === currency)
    for (const block of targetBlocks) {
      const sList = Array.isArray(block?.series) ? block.series : []
      const fList = Array.isArray(block?.function_series) ? block.function_series : []
      // 总消费金额按官方规则同时汇总 series 与 function_series
      for (const s of [...sList, ...fList]) {
        const buckets = Array.isArray(s?.buckets) ? s.buckets : []
        for (const bucket of buckets) {
          const sec = bucketTimeSec(bucket?.time)
          const cost = toNum(bucket?.cost) ?? 0
          if (sec >= b.todayStart - 7 * 86400 && sec < b.todayStart) last7dCostSum += cost
          if (sec >= b.todayStart && sec < b.todayEnd) todayCostSum += cost
          if (sec >= b.monthStart && sec < b.monthEnd) monthCostSum += cost
        }
      }
      // 模型排行只归属真实模型序列 series，不把 function_series 伪模型名混入 Top 模型
      for (const s of sList) {
        const mName = modelOf(s?.model)
        const buckets = Array.isArray(s?.buckets) ? s.buckets : []
        for (const bucket of buckets) {
          const sec = bucketTimeSec(bucket?.time)
          if (sec >= b.monthStart && sec < b.monthEnd) {
            const acc = accModel(mName)
            acc.cost += toNum(bucket?.cost) ?? 0
            acc.hasCost = true
          }
        }
      }
    }
  }

  const seriesList = amountFetched && Array.isArray(amountBizData.series) ? amountBizData.series : []
  const last7Start = b.todayStart - 7 * 86400 // 昨天往前推 7 个完整自然日的起点（不含今天未过完部分）
  let last7dTokensSum = 0
  let todayTokens = 0
  let monthTokens = 0
  let todayRequests = 0
  let monthRequests = 0
  let todayHit = 0
  let todayMiss = 0
  let monthHit = 0
  let monthMiss = 0
  for (const s of seriesList) {
    const mName = modelOf(s?.model)
    const buckets = Array.isArray(s?.buckets) ? s.buckets : []
    for (const bucket of buckets) {
      const sec = bucketTimeSec(bucket?.time)
      const u = bucket?.usage || {}
      const hit = toNum(u.PROMPT_CACHE_HIT_TOKEN) ?? 0
      const miss = toNum(u.PROMPT_CACHE_MISS_TOKEN) ?? 0
      const tok = hit + miss + (toNum(u.RESPONSE_TOKEN) ?? 0)
      const req = toNum(u.REQUEST) ?? 0
      if (sec >= last7Start && sec < b.todayStart) {
        last7dTokensSum += tok
      }
      if (sec >= b.todayStart && sec < b.todayEnd) {
        todayTokens += tok
        todayRequests += req
        todayHit += hit
        todayMiss += miss
      }
      if (sec >= b.monthStart && sec < b.monthEnd) {
        monthTokens += tok
        monthRequests += req
        monthHit += hit
        monthMiss += miss
        const acc = accModel(mName)
        acc.tokens += tok
        acc.requests += req
      }
    }
  }

  const topModels: ModelUsageItem[] = Array.from(models.entries())
    .filter(([, v]) => v.tokens > 0 || v.cost > 0)
    .map(([model, v]) => ({
      model,
      tokens: v.tokens,
      requests: v.requests,
      cost: v.hasCost ? round6(v.cost) : null,
    }))
    .sort((a, b2) => {
      const ac = a.cost ?? 0
      const bc = b2.cost ?? 0
      if (bc !== ac) return bc - ac
      return b2.tokens - a.tokens
    })
    .slice(0, 3)

  const topTokenModels: ModelUsageItem[] = Array.from(models.entries())
    .filter(([, v]) => v.tokens > 0)
    .map(([model, v]) => ({
      model,
      tokens: v.tokens,
      requests: v.requests,
      cost: v.hasCost ? round6(v.cost) : null,
    }))
    .sort((a, b2) => b2.tokens - a.tokens || (b2.cost ?? 0) - (a.cost ?? 0))
    .slice(0, 3)

  return {
    todayCost: costFetched && hasTargetCurrency ? round6(todayCostSum) : null,
    monthCost: costFetched && hasTargetCurrency ? round6(monthCostSum) : null,
    todayTokens: amountFetched ? todayTokens : null,
    monthTokens: amountFetched ? monthTokens : null,
    todayRequests: amountFetched ? todayRequests : null,
    monthRequests: amountFetched ? monthRequests : null,
    topModels,
    topTokenModels,
    last7dCost: costFetched && hasTargetCurrency ? round6(last7dCostSum) : null,
    last7dTokens: amountFetched ? last7dTokensSum : null,
    todayCacheHitRate: amountFetched && todayHit + todayMiss > 0 ? round6(todayHit / (todayHit + todayMiss)) : null,
    monthCacheHitRate: amountFetched && monthHit + monthMiss > 0 ? round6(monthHit / (monthHit + monthMiss)) : null,
    multiCurrencyUsage,
  }
}

export function computeRunway(input: {
  usageScope: UsageScope
  totalBalance: number
  monthCost: number | null
  last7dCost: number | null
  last7dTokens: number | null
  monthTokens: number | null
  nowMs?: number
}): { runwayDays: number | null; dailyCostBurn: number | null; dailyTokensBurn: number | null; runwayBasis: RunwayBasis } {
  const bal = Number.isFinite(input.totalBalance) ? input.totalBalance : 0
  if (input.usageScope === "balanceOnly") {
    return {
      runwayDays: bal <= 0 ? 0 : null,
      dailyCostBurn: null,
      dailyTokensBurn: null,
      runwayBasis: "balanceOnly",
    }
  }

  let dailyCostBurn: number | null = null
  let dailyTokensBurn: number | null = null
  let runwayBasis: RunwayBasis = "unavailable"

  if (input.last7dCost != null && Number.isFinite(input.last7dCost)) {
    if (input.last7dCost > 0) {
      dailyCostBurn = input.last7dCost / 7
      dailyTokensBurn = input.last7dTokens != null ? input.last7dTokens / 7 : null
      runwayBasis = "last7d"
    } else {
      // 近 7 个完整日明确为 0 消费：若本月早些时候有消费则给本月日均参考，否则判为近期无消耗
      if (input.monthCost != null && input.monthCost > 0) {
        const b = periodBounds(input.nowMs ?? Date.now(), CN_TZ_SEC)
        const denom = Math.max(1, (Math.floor((input.nowMs ?? Date.now()) / 1000) - b.monthStart) / 86400)
        dailyCostBurn = input.monthCost / denom
        dailyTokensBurn = input.monthTokens != null ? input.monthTokens / denom : null
        runwayBasis = "monthAvg"
      } else {
        dailyCostBurn = 0
        dailyTokensBurn = input.last7dTokens != null ? input.last7dTokens / 7 : 0
        runwayBasis = "noUsage"
      }
    }
  } else if (input.monthCost != null && input.monthCost > 0) {
    // 近 7 日查询失败但本月金额已拿到时，用本月日均兜底
    const b = periodBounds(input.nowMs ?? Date.now(), CN_TZ_SEC)
    const denom = Math.max(1, (Math.floor((input.nowMs ?? Date.now()) / 1000) - b.monthStart) / 86400)
    dailyCostBurn = input.monthCost / denom
    dailyTokensBurn = input.monthTokens != null ? input.monthTokens / denom : null
    runwayBasis = "monthAvg"
  }

  let runwayDays: number | null = null
  if (bal <= 0) {
    runwayDays = 0
  } else if (dailyCostBurn != null && dailyCostBurn > 0) {
    runwayDays = bal / dailyCostBurn
  }

  return { runwayDays, dailyCostBurn, dailyTokensBurn, runwayBasis }
}

export function runwayBasisLabel(basis: RunwayBasis | undefined): string {
  switch (basis) {
    case "last7d":
      return "按近7日日均消耗"
    case "monthAvg":
      return "按本月日均参考（近7日无消耗或区间不全）"
    case "noUsage":
      return "近期无消耗，暂无需估算"
    case "balanceOnly":
      return "纯余额模式（配网页令牌可估算）"
    default:
      return "暂无足够消耗数据估算"
  }
}

export function runwayBasisShort(basis: RunwayBasis | undefined): string {
  switch (basis) {
    case "last7d":
      return "近7日均耗"
    case "monthAvg":
      return "本月日均参考"
    case "noUsage":
      return "近期未消耗"
    case "balanceOnly":
      return "纯余额模式"
    default:
      return "待统计消耗"
  }
}

/** 小组件一行可读续航文字（向下保守取整，不夸大可支撑时长） */
export function formatRunwayShort(days: number | null | undefined): string {
  if (days == null || !Number.isFinite(days)) return "--"
  if (days <= 0) return "0 天"
  if (days * 24 < 1) return "<1小时"
  if (days < 1) return `约 ${Math.max(1, Math.floor(days * 24))} 小时`
  if (days < 10) {
    const v = Math.floor(days * 10) / 10
    return `约 ${v.toFixed(1).replace(/\.0$/, "")} 天`
  }
  if (days < 30) return `约 ${Math.floor(days)} 天`
  if (days < 365) return `约 ${Math.round(days)} 天`
  return "超 1 年"
}

/** 锁屏圆环等极小空间纯值（不含“约”字） */
export function formatRunwayTiny(days: number | null | undefined): string {
  if (days == null || !Number.isFinite(days)) return "--"
  if (days <= 0) return "0天"
  if (days < 1) return `${Math.max(1, Math.floor(days * 24))}时`
  if (days < 100) return `${Math.floor(days)}天`
  return "99天+"
}

export function runwayMood(basis: RunwayBasis | undefined, days: number | null | undefined): "happy" | "normal" | "tight" | "idle" {
  if (basis === "balanceOnly") return "idle"
  if (days == null || !Number.isFinite(days)) return basis === "noUsage" ? "idle" : "normal"
  if (days < 3) return "tight"
  if (days < 14) return "normal"
  return "happy"
}

/** 鲸鱼娘治愈短气泡（严格控制在短字符宽度内，不制造焦虑） */
export function whaleBubbleText(basis: RunwayBasis | undefined, days: number | null | undefined): string {
  const mood = runwayMood(basis, days)
  if (mood === "happy") return "余粮满满，吃大碗白饭～"
  if (mood === "normal") return "认真记账，再试一次！"
  if (mood === "tight") return "大白饭……省着点吃哦！"
  return basis === "balanceOnly" ? "绑令牌看 Token 用量" : "今天也在攒大白饭～"
}

/** 突出展示 Token 用量：10万以内精确千分位，10万～1亿用“万”，1亿以上用“亿” */
export function formatTokenSmart(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "--"
  const abs = Math.abs(n)
  const sign = n < 0 ? "-" : ""
  if (abs < 100000) return sign + formatIntGrouped(Math.round(abs))
  if (abs < 1e8) {
    if (abs >= 1e7) return `${sign}${formatIntGrouped(Math.round(abs / 10000))}万`
    const v = Math.floor(abs / 1000) / 10 // 向下截断到 0.1 万，不夸大
    const s = Number.isInteger(v) ? String(v) : v.toFixed(1)
    return `${sign}${s}万`
  }
  const yi = Math.floor(abs / 1000000) / 100
  return `${sign}${yi.toFixed(2).replace(/\.?0+$/, "")}亿`
}

/** 进位友好的进度比例：可支撑天数占 30 天比例（0~1） */
export function runwayProgressRatio(days: number | null | undefined): number {
  if (days == null || !Number.isFinite(days) || days <= 0) return 0
  return clampRatio(days / 30, 0, 1)
}

export interface OfficialBalanceParts {
  currency: string
  isAvailable: boolean
  totalBalance: number
  toppedUpBalance: number
  grantedBalance: number
  extraCurrencyNote: string
}

/** 解析官方公开 GET /user/balance（Bearer sk-...） */
export function parseOfficialBalance(raw: any): OfficialBalanceParts {
  const infos = Array.isArray(raw?.balance_infos) ? raw.balance_infos : []
  let chosen: any = null
  for (const it of infos) {
    if (String(it?.currency || "") === "CNY") {
      chosen = it
      break
    }
  }
  if (!chosen && infos.length > 0) chosen = infos[0]
  const currency = chosen ? String(chosen.currency || "CNY") : "CNY"
  const others: string[] = infos.map((i: { currency?: string | null }) => String(i?.currency || "")).filter((c: string) => !!c && c !== currency)
  const uniqOthers: string[] = Array.from(new Set<string>(others))
  return {
    currency,
    isAvailable: Boolean(raw?.is_available),
    totalBalance: toNum(chosen?.total_balance) ?? 0,
    toppedUpBalance: toNum(chosen?.topped_up_balance) ?? 0,
    grantedBalance: toNum(chosen?.granted_balance) ?? 0,
    extraCurrencyNote: uniqOthers.length > 0 ? `另含 ${uniqOthers.join("、")} 余额` : "",
  }
}

export function emptySummarySkeleton(currency = "CNY", usageScope: UsageScope = "platform", nowMs = Date.now()): DeepSeekSummary {
  return {
    currency,
    isAvailable: false,
    totalBalance: 0,
    toppedUpBalance: 0,
    grantedBalance: 0,
    totalCost: usageScope === "platform" ? 0 : null,
    totalCostByCurrency: [],
    todayCost: null,
    monthCost: null,
    todayTokens: null,
    monthTokens: null,
    todayRequests: null,
    monthRequests: null,
    estimatedTokens: null,
    topModels: [],
    topTokenModels: [],
    last7dCost: null,
    last7dTokens: null,
    todayCacheHitRate: null,
    monthCacheHitRate: null,
    runwayDays: null,
    dailyCostBurn: null,
    dailyTokensBurn: null,
    runwayBasis: usageScope === "balanceOnly" ? "balanceOnly" : "unavailable",
    usageScope,
    extraCurrencyNote: "",
    authHint: "",
    updatedAt: nowMs,
  }
}
