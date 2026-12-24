/**
 * DeepSeek 网络层与刷新编排。
 * 安全边界：
 * - 网页令牌 userToken 只发往固定官方域名 https://platform.deepseek.com
 * - sk- API Key 只发往固定官方域名 https://api.deepseek.com（官方公开 /user/balance）
 * - 两者都不允许自定义主机，杜绝凭证被导向第三方服务器。
 */

import {
  CN_TZ_SEC,
  type DeepSeekSummary,
  type UsageWindowParts,
  checkBizEnvelope,
  computeRunway,
  emptySummarySkeleton,
  isPlausibleApiKey,
  isPlausibleUserToken,
  normalizeApiKey,
  normalizeUserToken,
  parseOfficialBalance,
  parsePlatformUsageWindows,
  parsePlatformUserSummary,
  periodBounds,
} from "./model"
import {
  getApiKey,
  getWebToken,
  loadSnapshot,
  saveApiKey,
  saveSnapshot,
  saveState,
  saveWebToken,
} from "./store"

const PLATFORM_ORIGIN = "https://platform.deepseek.com"
const API_ORIGIN = "https://api.deepseek.com"

export class DeepSeekError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.name = "DeepSeekError"
    this.code = code
  }
}

export interface RefreshOutcome {
  summary: DeepSeekSummary | null
  error?: string
  fromCache: boolean
  authIssue?: "webToken" | "apiKey" | null
}

type HttpFetch = (url: string, init?: { method?: string; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>

function httpFetch(): HttpFetch {
  const g = globalThis as any
  const f = typeof g.fetch === "function" ? g.fetch : undefined
  if (typeof f !== "function") throw new DeepSeekError("NETWORK_ERROR", "当前运行环境不支持网络请求")
  return f as HttpFetch
}

async function withTimeout<T>(fn: () => Promise<T>, ms: number, label: string): Promise<T> {
  let timer: number | null = null
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new DeepSeekError("NETWORK_ERROR", `${label}超时，请检查网络连接`)), ms)
  })
  try {
    return await Promise.race([fn(), timeoutPromise])
  } finally {
    if (timer != null) clearTimeout(timer)
  }
}

async function requestJson(
  url: string,
  headers: Record<string, string>,
  timeoutMs: number,
  label: string,
): Promise<{ status: number; json: any }> {
  const f = httpFetch()
  try {
    return await withTimeout(
      async () => {
        const res = await f(url, { method: "GET", headers })
        const status = typeof res?.status === "number" ? res.status : res?.ok ? 200 : 0
        const text = await res.text()
        let json: any = null
        try {
          json = JSON.parse(text || "{}")
        } catch {
          throw new DeepSeekError("API_ERROR", `${label}返回非 JSON 内容（HTTP ${status}）`)
        }
        return { status, json }
      },
      Math.max(1500, timeoutMs),
      label,
    )
  } catch (err) {
    if (err instanceof DeepSeekError) throw err
    throw new DeepSeekError("NETWORK_ERROR", "网络连接失败，请检查网络或代理分流（需可访问 deepseek.com）")
  }
}

function platformHeaders(token: string): Record<string, string> {
  return {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
    "x-client-bundle-id": "com.deepseek.chat",
    "x-client-platform": "web",
    "x-client-version": "1.0.1",
    "x-client-locale": "zh_CN",
    "x-client-timezone-offset": String(CN_TZ_SEC),
    Referer: `${PLATFORM_ORIGIN}/usage`,
  }
}

/** 仅请求并校验网页令牌的账户概览（写入钥匙串前必先调用此方法验证） */
export async function fetchPlatformSummaryParts(token: string, timeoutMs = 10000) {
  const { status, json } = await requestJson(
    `${PLATFORM_ORIGIN}/api/v0/users/get_user_summary`,
    platformHeaders(token),
    timeoutMs,
    "余额概览",
  )
  const chk = checkBizEnvelope(json, status)
  if (!chk.ok) {
    throw new DeepSeekError(chk.kind === "auth" ? "TOKEN_INVALID" : "API_ERROR", chk.message)
  }
  return parsePlatformUserSummary(chk.bizData)
}

export async function verifyUserToken(token: string): Promise<boolean> {
  const norm = normalizeUserToken(token)
  if (!isPlausibleUserToken(norm)) throw new DeepSeekError("BAD_INPUT", "网页令牌格式不正确")
  await fetchPlatformSummaryParts(norm, 10000)
  return true
}

/** 一次区间查询同时覆盖本月与近 7 个完整自然日，不增加额外请求次数 */
export function usageQueryBounds(nowMs = Date.now()): { start: number; end: number; tz: number } {
  const b = periodBounds(nowMs, CN_TZ_SEC)
  const start = Math.min(b.monthStart, b.todayStart - 7 * 86400)
  return { start, end: b.monthEnd, tz: b.tz }
}

async function fetchCostWindow(token: string, timeoutMs: number): Promise<any> {
  const q = usageQueryBounds()
  const qs = `start=${q.start}&end=${q.end}&tz=${q.tz}`
  const { status, json } = await requestJson(
    `${PLATFORM_ORIGIN}/api/v0/usage/by_api_key/cost?${qs}`,
    platformHeaders(token),
    timeoutMs,
    "消费金额用量",
  )
  const chk = checkBizEnvelope(json, status)
  if (!chk.ok) throw new DeepSeekError(chk.kind === "auth" ? "TOKEN_INVALID" : "API_ERROR", chk.message)
  return chk.bizData
}

async function fetchAmountWindow(token: string, timeoutMs: number): Promise<any> {
  const q = usageQueryBounds()
  const qs = `start=${q.start}&end=${q.end}&tz=${q.tz}`
  const { status, json } = await requestJson(
    `${PLATFORM_ORIGIN}/api/v0/usage/by_api_key/amount?${qs}`,
    platformHeaders(token),
    timeoutMs,
    "Token 用量",
  )
  const chk = checkBizEnvelope(json, status)
  if (!chk.ok) throw new DeepSeekError(chk.kind === "auth" ? "TOKEN_INVALID" : "API_ERROR", chk.message)
  return chk.bizData
}

/** 并发拉取消费金额与 Token 用量，支持单侧失败降级（失败的侧返回 null，绝不伪造为 0） */
export async function fetchPlatformUsageParts(
  token: string,
  currency: string,
  timeoutMs: number,
): Promise<{ usage: UsageWindowParts; partialFailure: boolean }> {
  const [costRes, amountRes] = await Promise.allSettled([
    fetchCostWindow(token, timeoutMs),
    fetchAmountWindow(token, timeoutMs),
  ])
  const costData = costRes.status === "fulfilled" ? costRes.value : null
  const amountData = amountRes.status === "fulfilled" ? amountRes.value : null
  const bothFailed = costRes.status === "rejected" && amountRes.status === "rejected"
  if (bothFailed) {
    const err = costRes.reason
    if (err instanceof DeepSeekError) throw err
    throw new DeepSeekError("API_ERROR", "用量明细查询失败")
  }
  return {
    usage: parsePlatformUsageWindows(costData, amountData, currency, Date.now()),
    partialFailure: costRes.status === "rejected" || amountRes.status === "rejected",
  }
}

/** 请求官方公开 API Key 余额接口（固定 api.deepseek.com） */
export async function fetchOfficialApiKeyBalance(apiKey: string, timeoutMs = 10000) {
  const { status, json } = await requestJson(
    `${API_ORIGIN}/user/balance`,
    {
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    timeoutMs,
    "API Key 余额",
  )
  if (status === 401 || status === 403 || json?.error?.type === "authentication_error") {
    throw new DeepSeekError("API_KEY_INVALID", "API Key 无效或已停用，请在开放平台核对")
  }
  if (status < 200 || status >= 300) {
    throw new DeepSeekError("API_ERROR", `余额接口返回 HTTP ${status}`)
  }
  if (!json || typeof json !== "object" || !Array.isArray(json.balance_infos)) {
    throw new DeepSeekError("API_ERROR", "余额接口返回格式异常")
  }
  return parseOfficialBalance(json)
}

function applyUsageToSummary(base: DeepSeekSummary, u: UsageWindowParts): void {
  base.todayCost = u.todayCost
  base.monthCost = u.monthCost
  base.todayTokens = u.todayTokens
  base.monthTokens = u.monthTokens
  base.todayRequests = u.todayRequests
  base.monthRequests = u.monthRequests
  base.topModels = u.topModels
  base.topTokenModels = u.topTokenModels
  base.last7dCost = u.last7dCost
  base.last7dTokens = u.last7dTokens
  base.todayCacheHitRate = u.todayCacheHitRate
  base.monthCacheHitRate = u.monthCacheHitRate
}

function makePlatformSummary(
  parts: Awaited<ReturnType<typeof fetchPlatformSummaryParts>>,
  usage: UsageWindowParts | null,
  partialFailure: boolean,
  authHint: string,
  nowMs: number,
): DeepSeekSummary {
  const s = emptySummarySkeleton(parts.currency, "platform", nowMs)
  s.isAvailable = parts.isAvailable
  s.totalBalance = parts.totalBalance
  s.toppedUpBalance = parts.toppedUpBalance
  s.grantedBalance = parts.grantedBalance
  s.totalCost = parts.totalCost
  s.totalCostByCurrency = parts.totalCostByCurrency
  s.estimatedTokens = parts.estimatedTokens
  s.extraCurrencyNote = parts.extraCurrencyNote
  if (usage) applyUsageToSummary(s, usage)
  const rw = computeRunway({
    usageScope: "platform",
    totalBalance: s.totalBalance,
    monthCost: s.monthCost,
    last7dCost: s.last7dCost,
    last7dTokens: s.last7dTokens,
    monthTokens: s.monthTokens,
    nowMs,
  })
  s.runwayDays = rw.runwayDays
  s.dailyCostBurn = rw.dailyCostBurn
  s.dailyTokensBurn = rw.dailyTokensBurn
  s.runwayBasis = rw.runwayBasis
  const hints: string[] = []
  if (authHint) hints.push(authHint)
  if (partialFailure) hints.push("部分用量暂未刷新")
  if (usage && usage.todayCost === null && usage.todayTokens !== null) hints.push("部分币种未并入主币种")
  s.authHint = hints.join(" · ")
  return s
}

export async function refreshDeepSeekSummary(options?: { budgetMs?: number }): Promise<RefreshOutcome> {
  const budgetMs = options?.budgetMs && options.budgetMs > 0 ? options.budgetMs : 15000
  const deadline = Date.now() + budgetMs
  const remainingMs = () => Math.max(1800, Math.min(12000, deadline - Date.now()))

  const nowMs = Date.now()
  const webToken = getWebToken()
  const apiKey = getApiKey()
  const prev = loadSnapshot()
  saveState({ lastAttemptAt: nowMs })

  // 模式 A：已有网页令牌 -> 拉全量余额 + 用量
  if (webToken) {
    try {
      const parts = await fetchPlatformSummaryParts(webToken, remainingMs())
      let usage: UsageWindowParts | null = null
      let partialFailure = false
      let hint = ""
      try {
        const r = await fetchPlatformUsageParts(webToken, parts.currency, remainingMs())
        usage = r.usage
        partialFailure = r.partialFailure
      } catch (uErr) {
        if (uErr instanceof DeepSeekError && uErr.code === "TOKEN_INVALID") throw uErr
        partialFailure = true
        hint = "余额已更新，用量明细暂未刷新"
      }
      const summary = makePlatformSummary(parts, usage, partialFailure, hint, nowMs)
      saveSnapshot(summary)
      saveState({ lastSuccessAt: nowMs, lastError: summary.authHint, webTokenStatus: "valid" })
      return { summary, fromCache: false, authIssue: null }
    } catch (err) {
      const tokenInvalid = err instanceof DeepSeekError && err.code === "TOKEN_INVALID"
      const errMsg = err instanceof Error ? err.message : "网页令牌查询失败"
      saveState({
        webTokenStatus: tokenInvalid ? "expired" : "error",
        lastError: errMsg,
      })

      // 若用户配置了 sk- API Key：用官方公开接口兜底更新余额（用量留空为 --，不混用陈旧数据）
      if (apiKey) {
        try {
          const bal = await fetchOfficialApiKeyBalance(apiKey, remainingMs())
          const s = emptySummarySkeleton(bal.currency, "platform", nowMs)
          s.currency = bal.currency
          s.isAvailable = bal.isAvailable
          s.totalBalance = bal.totalBalance
          s.toppedUpBalance = bal.toppedUpBalance
          s.grantedBalance = bal.grantedBalance
          s.extraCurrencyNote = bal.extraCurrencyNote
          s.totalCost = prev && prev.usageScope === "platform" ? prev.totalCost : null
          s.estimatedTokens = null
          s.runwayBasis = "balanceOnly"
          s.runwayDays = s.totalBalance <= 0 ? 0 : null
          s.authHint = tokenInvalid
            ? "网页令牌已过期，当前余额由 API Key 更新，用量请更新令牌后恢复"
            : "网页令牌查询受阻，当前余额由 API Key 更新"
          saveSnapshot(s)
          saveState({ lastSuccessAt: nowMs })
          return {
            summary: s,
            fromCache: false,
            authIssue: tokenInvalid ? "webToken" : null,
            error: s.authHint,
          }
        } catch {
          // API Key 兜底也失败 -> 继续走下方缓存快照降级，绝不覆盖旧快照
        }
      }

      return {
        summary: prev,
        fromCache: true,
        authIssue: tokenInvalid ? "webToken" : null,
        error: tokenInvalid ? "网页令牌已过期，请点按卡片更新令牌" : errMsg,
      }
    }
  }

  // 模式 B：仅配置了 sk- API Key -> 官方余额模式（usageScope = balanceOnly，用量显示 -- 而非假 0）
  if (apiKey) {
    try {
      const bal = await fetchOfficialApiKeyBalance(apiKey, remainingMs())
      const s = emptySummarySkeleton(bal.currency, "balanceOnly", nowMs)
      s.currency = bal.currency
      s.isAvailable = bal.isAvailable
      s.totalBalance = bal.totalBalance
      s.toppedUpBalance = bal.toppedUpBalance
      s.grantedBalance = bal.grantedBalance
      s.extraCurrencyNote = bal.extraCurrencyNote
      s.totalCost = prev && prev.usageScope === "platform" ? prev.totalCost : null
      s.runwayBasis = "balanceOnly"
      s.runwayDays = s.totalBalance <= 0 ? 0 : null
      s.authHint = ""
      saveSnapshot(s)
      saveState({ lastSuccessAt: nowMs, lastError: "" })
      return { summary: s, fromCache: false, authIssue: null }
    } catch (err) {
      const invalid = err instanceof DeepSeekError && err.code === "API_KEY_INVALID"
      const msg = err instanceof Error ? err.message : "余额查询失败"
      saveState({ lastError: msg })
      return {
        summary: prev,
        fromCache: true,
        authIssue: invalid ? "apiKey" : null,
        error: msg,
      }
    }
  }

  return { summary: prev, fromCache: true }
}

/** 手动粘贴网页令牌：先在线验证，验证通过才写入钥匙串 */
export async function saveAndTestWebToken(rawInput: string): Promise<DeepSeekSummary> {
  const token = normalizeUserToken(rawInput)
  if (!isPlausibleUserToken(token)) {
    throw new DeepSeekError("BAD_INPUT", "网页令牌格式不正确，请完整复制 userToken 的值")
  }
  const parts = await fetchPlatformSummaryParts(token, 12000)
  saveWebToken(token)
  saveState({ webTokenStatus: "valid" })

  let usage: UsageWindowParts | null = null
  let partial = false
  try {
    const r = await fetchPlatformUsageParts(token, parts.currency, 12000)
    usage = r.usage
    partial = r.partialFailure
  } catch {
    partial = true
  }
  const summary = makePlatformSummary(parts, usage, partial, "", Date.now())
  saveSnapshot(summary)
  saveState({ lastSuccessAt: summary.updatedAt, lastError: summary.authHint })
  return summary
}

/** 保存并在线验证 sk- API Key（验证通过才写入钥匙串） */
export async function saveAndTestApiKey(rawInput: string): Promise<boolean> {
  const key = normalizeApiKey(rawInput)
  if (!isPlausibleApiKey(key)) {
    throw new DeepSeekError("BAD_INPUT", "API Key 格式不正确，应以 sk- 开头")
  }
  await fetchOfficialApiKeyBalance(key, 12000)
  saveApiKey(key)
  return true
}

/** 仅当 WebView 自动登录拿到 token 时使用：与手动粘贴同样先验证再入钥匙串 */
export async function commitVerifiedWebToken(rawToken: string): Promise<DeepSeekSummary> {
  return saveAndTestWebToken(rawToken)
}
