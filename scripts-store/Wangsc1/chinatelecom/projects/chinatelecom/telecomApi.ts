// telecomApi.ts — 中国电信多账号登录鉴权（Keychain）、跨沙盒缓存与余量解析

import { fetch } from "scripting"
import JSEncrypt from "./module/jsencrypt"

import {
  LEGACY_API_CACHE_KEY,
  LEGACY_AUTH_KEY,
  LEGACY_DATA_CACHE_KEY,
  authKeyForAccount,
  computeEffectiveTtlMinutes,
  dataCacheKeyForAccount,
  defaultChinaTelecomSettings,
  invalidateAccountRequests,
  isCurrentAccount,
  saveVerifiedAccount,
  loadChinaTelecomSettings,
  loadTelecomAccounts,
  sanitizeMobile,
  type CacheConfig,
  type ChinaTelecomSettings,
  type TelecomAccount,
} from "./settings"

import {
  errToString,
  readSharedJsonFile,
  removeSharedJsonFile,
  safeGetObject,
  safeKeychainGetObject,
  safeKeychainRemove,
  safeKeychainSetObject,
  safeRemove,
  safeSetObject,
  writeCacheSlot,
  withCacheCommit,
} from "./storage"

type FlowMetric = {
  unavailable?: boolean
  remainingOnly?: number
  title: string
  balance: string
  unit: "MB" | "GB"
  used: number
  total: number
}

type VoiceMetric = {
  unavailable?: boolean
  remainingOnly?: number
  title: string
  balance: string
  unit: string
  used: number
  total: number
}

export type CarrierData = {
  accountId?: string
  fee: {
    title: string
    balance: string
    unit: string
    isArrear?: boolean
  }
  flow: FlowMetric
  otherFlow?: FlowMetric
  voice: VoiceMetric
  updateTime: string
  updatedAt?: number
  requestedAt?: number
  sequence?: number
  mobileMasked?: string
}

export type LoadCarrierResult = {
  data: CarrierData | null
  fromCache: boolean
  stale: boolean
  error: string | null
  unconfigured?: boolean
  retryable?: boolean
  retryAt?: number
  decision: string
}

type TelecomAuth = {
  authEpoch?: string
  secretId?: string
  mobile: string
  token: string
  provinceCode: string
  cityCode: string
  updatedAt: number
}

type AccountCacheEnvelope = {
  updatedAt: number
  mobile: string
  revision?: string
  manual?: boolean
  data: CarrierData
}

type PostJsonResult =
  | { kind: "ok"; data: any }
  | { kind: "http_error"; status: number }
  | { kind: "network_error"; error: string }

const EARLY_WAKE_MARGIN_MS = 90 * 1000
const REQUEST_TIMEOUT_MS = 5000
const MIN_STEP_BUDGET_MS = 1000

const TELECOM_RSA_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDBkLT15ThVgz6/NOl6s8GNPofd
WzWbCkWnkaAm7O2LjkM1H7dMvzkiqdxU02jamGRHLX/ZNMCXHnPcW/sDhiFCBN18
qFvy8g6VYb9QtroI09e176s+ZCtiv7hbin2cCTj99iUpnEloZm19lwHyo69u5UMi
PMpq0/XKBO8lYhN/gwIDAQAB
-----END PUBLIC KEY-----`

// 同一运行实例内的同账号请求去重表，防止多尺寸小组件同时唤醒触发并发重复重登
const inFlightAccountLoads = new Map<string, Promise<LoadCarrierResult>>()

// ==================== 通用工具 ====================

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  if (n < 0) return 0
  if (n > 1) return 1
  return n
}

export function formatPercent(ratio: number, decimals = 0): string {
  const pct = clamp01(ratio) * 100
  if (decimals <= 0) return `${Math.round(pct)}`
  return pct.toFixed(decimals)
}

function nowHHMM(ts?: number): string {
  const d = typeof ts === "number" && Number.isFinite(ts) ? new Date(ts) : new Date()
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

export function maskMobile(mobile?: string): string {
  const s = sanitizeMobile(mobile)
  if (s.length >= 11) return `${s.slice(0, 3)}****${s.slice(-4)}`
  if (s.length >= 7) return `${s.slice(0, 3)}***${s.slice(-2)}`
  return s
}

function safeNum(v: unknown, fallback = 0): number {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""))
  return Number.isFinite(n) ? n : fallback
}

export function buildUsageStat(total: unknown, used: unknown, showRemainRatio: boolean) {
  const t = Math.max(0, safeNum(total))
  const u = Math.max(0, safeNum(used))
  const remain = Math.max(0, t - u)
  const ratio = t > 0 ? clamp01(showRemainRatio ? remain / t : u / t) : 0
  const display = showRemainRatio ? remain : u
  return { total: t, used: u, remain, ratio, display }
}

export function formatFlowMB(mb: number): { balance: string; unit: "MB" | "GB" } {
  if (!Number.isFinite(mb) || mb <= 0) return { balance: "0", unit: "MB" }
  if (mb >= 1024) {
    const gb = mb / 1024
    return { balance: gb >= 100 ? gb.toFixed(1) : gb.toFixed(2), unit: "GB" }
  }
  return { balance: mb >= 100 ? Math.round(mb).toString() : mb.toFixed(1), unit: "MB" }
}

function isWithin(ms: number, now: number, ts: number): boolean {
  return now - ts <= ms
}

function computeTtlMs(cache: CacheConfig, refreshIntervalMinutes: number): number {
  const ttlMinutes = computeEffectiveTtlMinutes(cache, refreshIntervalMinutes)
  const rawMs = ttlMinutes * 60 * 1000
  // 留出 90 秒早唤醒余量，避免 iOS 在定时点附近提前唤醒小组件时误命中旧缓存导致整轮跳过刷新
  return rawMs > EARLY_WAKE_MARGIN_MS * 2 ? rawMs - EARLY_WAKE_MARGIN_MS : Math.max(60 * 1000, rawMs)
}

function withTimeout<T>(p: Promise<T>, ms: number, tag: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${tag} 请求超时（${ms}ms）`)), ms)
    p.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

// ==================== 按账号隔离的跨沙盒缓存 ====================

function cacheFileNames(accountId: string) {
  const safeId = accountId.replace(/[^a-zA-Z0-9_-]/g, "_")
  return {
    file: `ct_data_${safeId}.json`,
    bak: `ct_data_${safeId}.bak.json`,
    failure: `ct_data_${safeId}.failed.json`,
  }
}

export const RETRY_INTERVAL_MS = 15 * 60 * 1000

// AppIntent 和小组件不共享内存。只记录失败时间和账号版本，不存接口原文或凭据。
type RefreshFailure = { revision: string; at: number; retryable: boolean; networkOnly?: boolean; finished?: number }

export function noteRefreshFailure(account: TelecomAccount, at: number, retryable: boolean) {
  const { cache } = loadChinaTelecomSettings()
  if (!cache.enabled || cache.mode === "cache_only" || !isCurrentAccount(account)) return
  const now = Date.now()
  const latest = readAccountCache(account)
  if (latest && (latest.data.requestedAt ?? latest.updatedAt) > at) return
  const newer = lastFailure(account, 0, now)
  if (newer && newer.at > at) return
  const failure: RefreshFailure = { revision: account.revision || "", at, retryable,
    finished: now, networkOnly: cache.mode === "network_only" }
  writeCacheSlot(cacheFileNames(account.id).failure, failure)
  safeSetObject(`${dataCacheKeyForAccount(account.id)}:failed`, failure)
}

function clearFailure(id: string) {
  const file = removeSharedJsonFile(cacheFileNames(id).failure)
  return safeRemove(`${dataCacheKeyForAccount(id)}:failed`) && file
}

function lastFailure(account: TelecomAccount, updatedAt: number, now: number) {
  const candidates = [readSharedJsonFile(cacheFileNames(account.id).failure),
    safeGetObject(`${dataCacheKeyForAccount(account.id)}:failed`, null)]
  let latest: RefreshFailure | undefined
  for (const raw of candidates) {
    const item = raw as RefreshFailure | null
    if (!item || item.revision !== (account.revision || "") || typeof item.retryable !== "boolean") continue
    if (Number.isFinite(item.at) && item.at > updatedAt && item.at <= now && item.at > (latest?.at ?? 0)) latest = item
  }
  return latest
}

function parseCacheEnvelope(raw: any, account: TelecomAccount): AccountCacheEnvelope | null {
  const data = raw?.data
  if (!data || sanitizeMobile(raw.mobile) !== account.mobile || data.accountId !== account.id) return null
  if ((raw.revision || "") !== (account.revision || "")) return null
  const updatedAt = raw.updatedAt
  if (!Number.isFinite(updatedAt) || updatedAt <= 0 || updatedAt > Date.now()) return null
  if (data.requestedAt != null && (!Number.isFinite(data.requestedAt) || data.requestedAt <= 0 || data.requestedAt > updatedAt)) return null
  if (data.sequence != null && (!Number.isSafeInteger(data.sequence) || data.sequence < 0)) return null
  if (typeof data.fee?.balance !== "string" || !isNumeric(data.fee.balance)) return null
  const validMetric = (v: any) => Number.isFinite(v?.total) && Number.isFinite(v?.used) && v.total >= 0 && v.used >= 0 &&
    (v.remainingOnly == null || (Number.isFinite(v.remainingOnly) && v.remainingOnly >= 0))
  if (!validMetric(data.voice) || !validMetric(data.flow) || (data.otherFlow != null && !validMetric(data.otherFlow))) return null
  return {
    ...raw,
    data: { ...data, updatedAt, updateTime: nowHHMM(updatedAt), mobileMasked: maskMobile(account.mobile) },
  }
}

// 用发起时间而非响应到达时间排序；同毫秒内连续提交以已读版本递增。
export function compareReadings(a: CarrierData, b: CarrierData) {
  return (a.requestedAt ?? a.updatedAt ?? 0) - (b.requestedAt ?? b.updatedAt ?? 0) ||
    (a.sequence ?? 0) - (b.sequence ?? 0)
}

function readingValues(data: CarrierData) {
  const values = [data.flow, data.otherFlow, data.voice].map(v =>
    v && [!!v.unavailable, v.remainingOnly, v.total, v.used, v.balance, v.unit])
  return JSON.stringify([data.fee.balance, !!data.fee.isArrear, values])
}

function readAccountCache(account: TelecomAccount): AccountCacheEnvelope | null {
  const { file, bak } = cacheFileNames(account.id)
  const snapshots = [readSharedJsonFile(file), readSharedJsonFile(bak), safeGetObject(dataCacheKeyForAccount(account.id), null)]
  let newest: AccountCacheEnvelope | null = null
  let conflict = false
  for (const raw of snapshots) {
    const hit = parseCacheEnvelope(raw, account)
    if (!hit) continue
    if (!newest || compareReadings(hit.data, newest.data) > 0) {
      newest = hit
      conflict = false
    } else if (compareReadings(hit.data, newest.data) === 0 && readingValues(hit.data) !== readingValues(newest.data)) {
      conflict = true
    }
  }
  return conflict ? null : newest
}

export function dashboardReading(data: CarrierData, cache: CacheConfig, interval: number, failed = false) {
  const now = Date.now()
  const ts = data.updatedAt ?? 0
  const stale = failed || !isWithin(computeTtlMs(cache, interval), now, ts)
  if (stale && cache.enabled && cache.mode !== "cache_only" &&
      (!cache.allowStaleOnError || !isWithin(cache.maxStaleMinutes * 60000, now, ts))) return null
  return { data, stale }
}

// 设置页只展示可用快照，打开设置或清理缓存本身不应触发登录。
export function dashboardSnapshot(account: TelecomAccount, cache: CacheConfig, interval: number) {
  if (account.deleting || !cache.enabled || cache.mode === "network_only") return null
  const hit = readAccountCache(account)
  return hit ? dashboardReading(hit.data, cache, interval) : null
}

function writeAccountCache(account: TelecomAccount, data: CarrierData, manual: boolean): boolean {
  const settings = loadChinaTelecomSettings()
  if (!isCurrentAccount(account) || settings.unreadable || (settings.cache.enabled && settings.cache.mode === "cache_only")) return false
  if (!settings.cache.enabled) return true
  const { file, bak } = cacheFileNames(account.id)
  const first = parseCacheEnvelope(readSharedJsonFile(file), account)
  const second = parseCacheEnvelope(readSharedJsonFile(bak), account)
  const target = !first || (second && compareReadings(first.data, second.data) < 0) ? file : bak
  const env: AccountCacheEnvelope = {
    updatedAt: data.updatedAt ?? Date.now(), mobile: account.mobile, revision: account.revision || "", manual, data,
  }
  const written = writeCacheSlot(target, env)
  const saved = safeSetObject(dataCacheKeyForAccount(account.id), env) || written
  if (saved && !lastFailure(account, data.requestedAt ?? env.updatedAt, Date.now())) clearFailure(account.id)
  return saved
}

export function clearAccountCache(accountId: string, includeAuth = false) {
  const { file, bak } = cacheFileNames(accountId)
  const results = [clearFailure(accountId), safeRemove(dataCacheKeyForAccount(accountId)),
    removeSharedJsonFile(file, bak), !includeAuth || safeKeychainRemove(authKeyForAccount(accountId))]
  return results.every(Boolean)
}

export function clearAllTelecomCache(includeAuth = false) {
  const accounts = loadTelecomAccounts()
  invalidateAccountRequests(includeAuth)
  const results = accounts.map(acc => clearAccountCache(acc.id, includeAuth))
  results.push(safeRemove(LEGACY_DATA_CACHE_KEY), safeRemove(LEGACY_API_CACHE_KEY),
    !includeAuth || safeRemove(LEGACY_AUTH_KEY), removeSharedJsonFile("ct_data.json", "ct_data.bak.json"),
    removeSharedJsonFile("ct_api.json", "ct_api.bak.json"))
  if (!results.every(Boolean)) throw new Error("部分存储未能清除，旧快照已停用。请解锁设备后再次执行清理")
}

/** 供小组件或刷新意图超时预算触发时同步读取本地兜底缓存 */
export function readFallbackCachedData(account: TelecomAccount): LoadCarrierResult {
  const settings = loadChinaTelecomSettings()
  const cacheCfg = settings.cache ?? defaultChinaTelecomSettings.cache
  if (cacheCfg.enabled === false) {
    return { data: null, fromCache: false, stale: false, error: "请求超时且已关闭缓存", decision: "timeout_no_cache" }
  }
  const hit = readAccountCache(account)
  const maxStaleMs = Math.max(1, Number(cacheCfg.maxStaleMinutes) || 1440) * 60 * 1000
  if (hit && cacheCfg.allowStaleOnError !== false && isWithin(maxStaleMs, Date.now(), hit.updatedAt)) {
    return {
      data: hit.data,
      fromCache: true,
      stale: true,
      error: "请求超时，已回退本地缓存",
      decision: "timeout_stale_fallback",
    }
  }
  return {
    data: null,
    fromCache: false,
    stale: false,
    error: "网络请求超时，请稍后轻点刷新重试",
    decision: "timeout_miss",
  }
}

// ==================== 电信 API 客户端（Token 存 Keychain 并绑定手机号） ====================

class TelecomClient {
  private clientType = "#12.2.0#channel50#iPhone 14 Pro#"
  private headers = { "Content-Type": "application/json; charset=UTF-8" }
  private mobile = ""
  private password = ""
  private deviceID = ""
  private token = ""
  private provinceCode = ""
  private cityCode = ""
  public lastError = ""

  public retryable = true
  private loggedIn = false

  constructor(account: TelecomAccount, private readonly mayRequest: () => boolean, verify = false) {
    this.mobile = sanitizeMobile(account.mobile)
    this.password = String(account.password ?? "").trim()
    this.deviceID = String(account.deviceID ?? "").trim()

    if (verify) return
    const auth = safeKeychainGetObject<TelecomAuth | null>(authKeyForAccount(account.id), null)
    // 严格校验 Token 所属手机号一致，避免旧号残留凭证产生无效请求
    if (auth && (auth.authEpoch || "") === (account.authEpoch || "") && (auth.secretId || account.id) === (account.secretId || account.id) &&
        sanitizeMobile(auth.mobile) === this.mobile && typeof auth.token === "string" && auth.token) {
      this.token = String(auth.token)
      this.provinceCode = String(auth.provinceCode ?? "")
      this.cityCode = String(auth.cityCode ?? "")
    }
  }

  saveAuth(account: TelecomAccount): boolean {
    if (!this.loggedIn) return true
    if (!isCurrentAccount(account)) return false
    const next: TelecomAuth = {
      secretId: account.secretId || account.id,
      authEpoch: account.authEpoch || "",
      mobile: this.mobile,
      token: this.token,
      provinceCode: this.provinceCode,
      cityCode: this.cityCode,
      updatedAt: Date.now(),
    }
    return safeKeychainSetObject(authKeyForAccount(account.id), next)
  }

  private getBeijingTimestamp(): string {
    const bj = new Date(Date.now() + 8 * 3600 * 1000)
    const yyyy = String(bj.getUTCFullYear())
    const MM = String(bj.getUTCMonth() + 1).padStart(2, "0")
    const dd = String(bj.getUTCDate()).padStart(2, "0")
    const HH = String(bj.getUTCHours()).padStart(2, "0")
    const mm = String(bj.getUTCMinutes()).padStart(2, "0")
    const ss = String(bj.getUTCSeconds()).padStart(2, "0")
    return `${yyyy}${MM}${dd}${HH}${mm}${ss}`
  }

  private transNumber(str: string, encode = true): string {
    return [...String(str ?? "")]
      .map((c) => String.fromCharCode((c.charCodeAt(0) + (encode ? 2 : -2)) & 0xffff))
      .join("")
  }

  private encrypt(str: string): string {
    const encryptor = new JSEncrypt()
    encryptor.setPublicKey(TELECOM_RSA_PUBLIC_KEY)
    return String(encryptor.encrypt(str) || "")
  }

  private async postJson(
    url: string,
    body: unknown,
    tag: string,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<PostJsonResult> {
    try {
      // 同时包裹响应头与 resp.text() 读取全过程，防止流式响应体半途卡死
      const rawText = await withTimeout(
        (async () => {
          if (!this.mayRequest()) throw new Error("账号或联网设置已变更，已停止请求")
          const resp = await fetch(url, {
            method: "POST",
            headers: this.headers,
            body: JSON.stringify(body),
          })
          if (!resp || !resp.ok) {
            const status = Number((resp as any)?.status) || 0
            const httpErr: any = new Error(`接口响应异常（HTTP ${status || "未知"}）`)
            httpErr.__httpStatus = status
            throw httpErr
          }
          return await resp.text()
        })(),
        timeoutMs,
        tag,
      )
      const parsed = JSON.parse(rawText || "{}")
      return { kind: "ok", data: parsed }
    } catch (e: any) {
      if (e && typeof e.__httpStatus === "number") {
        this.lastError = e.message
        return { kind: "http_error", status: e.__httpStatus }
      }
      this.lastError = errToString(e)
      return { kind: "network_error", error: this.lastError }
    }
  }

  private async login(timeoutMs = REQUEST_TIMEOUT_MS): Promise<boolean> {
    const uuid = String(Math.floor(Math.random() * 9e15 + 1e15))
    const ts = this.getBeijingTimestamp()
    const devicePart = this.deviceID ? this.deviceID : uuid.slice(0, 12)
    const cipher = this.encrypt(
      `iPhone 14 15.4.0${devicePart}${this.mobile}${ts}${this.password}0$$$0.`,
    )
    if (!cipher) {
      this.retryable = false
      this.lastError = "登录凭据加密失败，请检查服务密码或设备 ID 长度是否正确"
      return false
    }

    const loginBody = {
      content: {
        fieldData: {
          accountType: "",
          authentication: this.transNumber(this.password),
          deviceUid: uuid.slice(0, 16),
          androidId: this.deviceID ? this.transNumber(this.deviceID) : "",
          isChinatelecom: "",
          loginAuthCipherAsymmertric: cipher,
          loginType: "4",
          phoneNum: this.transNumber(this.mobile),
          systemVersion: "15.4.0",
        },
        attach: "iPhone",
      },
      headerInfos: {
        code: "userLoginNormal",
        clientType: this.clientType,
        timestamp: ts,
        shopId: "20002",
        source: "110003",
        sourcePassword: "Sid98s",
        userLoginName: this.transNumber(this.mobile),
      },
    }

    const res = await this.postJson(
      "https://appgologin.189.cn:9031/login/client/userLoginNormal",
      loginBody,
      "login",
      timeoutMs,
    )
    if (res.kind !== "ok") return false

    const data = res.data
    const code = data?.responseData?.resultCode
    if (code !== "0000") {
      this.lastError = String(data?.responseData?.resultDesc || "电信账号登录失败")
      this.retryable = !/密码|账号锁定|验证码|认证失败|凭据|次数超限/.test(this.lastError)
      return false
    }

    const r = data?.responseData?.data?.loginSuccessResult
    this.token = typeof r?.token === "string" ? r.token.trim() : ""
    this.cityCode = String(r?.cityCode ?? "")
    this.provinceCode = String(r?.provinceCode ?? "")
    if (!this.token) {
      this.lastError = "登录成功但未返回有效凭证"
      return false
    }

    this.loggedIn = true
    return true
  }

  private async fetchImportantData(timeoutMs = REQUEST_TIMEOUT_MS): Promise<PostJsonResult> {
    const ts = this.getBeijingTimestamp()
    const queryBody = {
      content: {
        fieldData: {
          provinceCode: this.provinceCode,
          cityCode: this.cityCode,
          shopId: "20002",
          isChinatelecom: "0",
          account: this.transNumber(this.mobile),
        },
        attach: "test",
      },
      headerInfos: {
        code: "qryImportantData",
        clientType: this.clientType,
        timestamp: ts,
        shopId: "20002",
        source: "110003",
        sourcePassword: "Sid98s",
        userLoginName: this.transNumber(this.mobile),
        token: this.token,
      },
    }

    return await this.postJson(
      "https://appfuwu.189.cn:9021/query/qryImportantData",
      queryBody,
      "qryImportantData",
      timeoutMs,
    )
  }

  async fetchImportantDataWithRelogin(budgetMs?: number): Promise<any | null> {
    const deadlineAt = budgetMs && budgetMs > 0 ? Date.now() + budgetMs : 0
    const nextStepTimeout = (): number | null => {
      if (!deadlineAt) return REQUEST_TIMEOUT_MS
      const remain = deadlineAt - Date.now()
      if (remain < MIN_STEP_BUDGET_MS) return null
      return Math.min(REQUEST_TIMEOUT_MS, remain)
    }

    if (this.token) {
      const t1 = nextStepTimeout()
      if (t1 == null) {
        this.lastError = "刷新时间预算不足"
        return null
      }
      const res1 = await this.fetchImportantData(t1)
      if (res1.kind === "ok") {
        const response = res1.data?.responseData
        if (response?.resultCode === "0000") return res1.data
        const message = String(response?.resultDesc || "查询响应缺少有效业务数据")
        if (!/(登录|登陆|会话|令牌|token).{0,8}(失效|过期|超时|无效)|未登录|重新登录|重新登陆/i.test(message)) {
          this.lastError = message
          return null
        }
      } else if (res1.kind !== "http_error" || res1.status !== 401) {
        return null
      }
      // 只在本次请求内重登；查询有效且账号版本仍匹配后才替换旧凭据。
      this.token = ""
    }

    const tLogin = nextStepTimeout()
    if (tLogin == null) {
      this.lastError = this.lastError || "登录剩余时间预算不足"
      return null
    }
    const loggedIn = await this.login(tLogin)
    if (!loggedIn) return null

    const tQuery = nextStepTimeout()
    if (tQuery == null) {
      this.lastError = "登录后查询剩余时间预算不足"
      return null
    }
    const res2 = await this.fetchImportantData(tQuery)
    if (res2.kind === "ok" && res2.data?.responseData?.resultCode === "0000" && res2.data?.responseData?.data) {
      return res2.data
    }
    if (res2.kind === "ok") {
      this.lastError = res2.data?.responseData?.resultDesc || this.lastError || "查询套餐余量失败"
    }
    return null
  }
}

// ==================== 数据解析 ====================

function isNumeric(value: unknown): boolean {
  return (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
    Number.isFinite(Number(value))
}

function quantity(value: unknown): number | undefined {
  if (typeof value !== "number" && typeof value !== "string") return undefined
  const text = String(value).trim()
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?$/.test(text)) return undefined
  const amount = Number(text.replace(/,/g, ""))
  return Number.isFinite(amount) ? amount : undefined
}

function parseFlowStrToMB(value: unknown): number | undefined {
  const match = /^([\d,.]+)\s*(KB|MB|GB|TB)?$/i.exec(String(value ?? "").trim())
  if (!match) return undefined
  const amount = quantity(match[1])
  const unit = match[2]?.toUpperCase()
  if (amount == null || (!unit && amount !== 0)) return undefined
  const mb = amount * (unit === "TB" ? 1048576 : unit === "GB" ? 1024 : unit === "KB" ? 1 / 1024 : 1)
  return Number.isFinite(mb) ? mb : undefined
}

// 余额可独立展示；只有足够的有效字段才能推算已用和总量。
function quotaValues(balance: unknown, used: unknown, total: unknown, divisor = 1) {
  const left = quantity(balance)
  const u = quantity(used)
  const t = quantity(total)
  if (left == null) {
    const missing = balance == null || (typeof balance === "string" && ["", "--", "—"].includes(balance.trim()))
    if (!missing || t == null || u == null || t < u) return null
    return { left: (t - u) / divisor, used: u / divisor }
  }
  if (t != null && (left > t || (u != null && Math.abs(t - u - left) > 1e-6))) {
    return { left: left / divisor, used: undefined }
  }
  const knownUsed = u ?? (t == null ? undefined : t - left)
  return { left: left / divisor, used: knownUsed == null || !Number.isFinite(left + knownUsed) ? undefined : knownUsed / divisor }
}

export function convertToCarrierData(raw: any, mobile?: string, updatedAt = Date.now(), accountId?: string): CarrierData {
  const d = raw?.responseData ? raw.responseData.data : raw
  if (!d) throw new Error("中国电信接口返回数据为空")

  // 话费（若接口返回的 balance 本身已为负数，不重复扣减 arrear）
  const idx = d?.balanceInfo?.indexBalanceDataInfo
  if (!isNumeric(idx?.balance) || (idx.arrear != null && idx.arrear !== "" && !isNumeric(idx.arrear))) {
    throw new Error("余额数据不完整，未覆盖原有快照")
  }
  const rawBalance = Number(idx.balance)
  const arrear = Math.max(0, safeNum(idx?.arrear))
  const remainFee = rawBalance < 0 ? rawBalance : arrear > 0 ? rawBalance - arrear : rawBalance

  // 语音
  const v = d?.voiceInfo?.voiceDataInfo
  const voice = v == null ? null : quotaValues(v.balance, v.used, v.total)
  const info = d?.flowInfo || {}
  const details: any[] = Array.isArray(info.flowList) ? info.flowList : []
  function flowMetric(directional: boolean): FlowMetric {
    const summary = directional ? info.specialAmount : info.commonFlow
    let left = 0, used = 0, known = true, found = false
    const values = summary == null ? null : quotaValues(summary.balance, summary.used, summary.total, 1024)
    if (values) {
      left = values.left
      used = values.used ?? 0
      known = values.used != null
      found = true
    } else {
      for (const item of details) {
        const title = String(item?.title || "")
        const special = /专用|定向|专属/.test(title)
        if (special !== directional || (!special && !/通用|全国|国内/.test(title))) continue
        const remaining = parseFlowStrToMB(item.rightTitleHh)
        // 同类明细缺了一项就不能把部分合计当成全部余量。
        if (remaining == null) {
          found = false
          break
        }
        left += remaining
        const consumed = parseFlowStrToMB(item.leftTitleHh)
        if (consumed == null) known = false
        else used += consumed
        found = true
      }
    }
    if (!found || !Number.isFinite(left + used)) {
      return { title: directional ? "定向流量" : "通用流量", unavailable: true, balance: "—", unit: "MB", used: 0, total: 0 }
    }
    return {
      title: directional ? "定向流量" : "通用流量", unavailable: false,
      ...formatFlowMB(left), used: known ? used : 0, total: known ? left + used : 0,
      remainingOnly: known ? undefined : left,
    }
  }
  const flow = flowMetric(false)
  const directional = flowMetric(true)

  return {
    accountId,
    fee: {
      title: arrear > 0 || remainFee < 0 ? "账户余额" : "剩余话费",
      balance: remainFee.toFixed(2),
      unit: "元",
      isArrear: remainFee < 0 || arrear > 0,
    },
    flow,
    otherFlow: directional.unavailable ? undefined : directional,
    voice: {
      unavailable: !voice, title: "剩余语音", balance: voice ? voice.left.toFixed(0) : "—", unit: "分钟",
      used: voice?.used ?? 0, total: voice?.used == null ? 0 : voice.left + voice.used,
      remainingOnly: voice?.used == null ? voice?.left : undefined,
    },
    updateTime: nowHHMM(updatedAt),
    updatedAt,
    mobileMasked: maskMobile(mobile),
  }
}

// ==================== 按指定账号加载余量 ====================

function persistResult(account: TelecomAccount, client: TelecomClient, data: CarrierData, manual: boolean) {
  const warnings: string[] = []
  if (!client.saveAuth(account)) warnings.push("登录态未能保存，下次可能需要重新登录")
  const saved = writeAccountCache(account, data, manual)
  if (!saved) warnings.push("余量缓存写入失败，桌面可能仍显示旧数据")
  return { saved, error: warnings.join("；") || null }
}

function networkAllowed() {
  const { cache, unreadable } = loadChinaTelecomSettings()
  return !unreadable && (!cache.enabled || cache.mode !== "cache_only")
}

export async function verifyAndSaveAccount(input: TelecomAccount, active: () => boolean) {
  const { cache } = loadChinaTelecomSettings()
  if (cache.enabled && cache.mode === "cache_only") throw new Error("测试连接需要联网，请先退出「仅缓存」模式")
  const allowed = () => active() && networkAllowed() && (!input.id || loadTelecomAccounts().some(a =>
    !a.deleting && a.id === input.id && (a.revision || "") === (input.revision || "")))
  const client = new TelecomClient(input, allowed, true)
  const raw = await client.fetchImportantDataWithRelogin()
  if (!raw) throw new Error(client.lastError || "测试连接失败")
  const data = convertToCarrierData(raw, input.mobile)
  if (!allowed()) throw new Error("已退出编辑或设置已变更，未保存")
  const account = saveVerifiedAccount(input)
  data.accountId = account.id
  const cleared = clearAccountCache(account.id, true)
  const { error: warning } = persistResult(account, client, data, true)
  return [cleared ? null : "部分旧缓存或登录态未清除，请重置缓存与登录态", warning].filter(Boolean).join("；") || null
}

export async function loadAccountCarrierData(
  account: TelecomAccount,
  options?: { forceRefresh?: boolean; budgetMs?: number; settings?: ChinaTelecomSettings },
): Promise<LoadCarrierResult> {
  const settings = options?.settings ?? loadChinaTelecomSettings()
  const miss = { data: null, fromCache: false, stale: false }
  if (settings.unreadable) return { ...miss, error: "暂时无法读取设置，未联网", decision: "settings_unavailable" }
  const invalidated = { ...miss, retryable: false, error: "账号或缓存状态已变更", decision: "invalidated" }
  if (!isCurrentAccount(account)) return invalidated
  const cfg = settings.cache
  const now = Date.now()
  const hit = cfg.enabled ? readAccountCache(account) : null
  const fresh = !!hit && isWithin(computeTtlMs(cfg, settings.refreshInterval), now, hit.updatedAt)
  if (cfg.enabled && cfg.mode === "cache_only") {
    if (!hit) return { ...miss, error: "当前为「仅缓存」模式，但该账号尚无本地缓存", decision: "cache_only_miss" }
    return { data: hit.data, fromCache: true, stale: !fresh, error: null, decision: "cache_only_hit" }
  }
  const marker = cfg.enabled && !options?.forceRefresh ? lastFailure(account, hit?.data.requestedAt ?? hit?.updatedAt ?? 0, now) : undefined
  const failure = marker && (cfg.mode === "network_only"
    ? marker.networkOnly && isWithin(10000, now, marker.finished ?? marker.at)
    : !marker.networkOnly) ? marker : undefined
  if (failure) {
    const retryAt = failure.at + (failure.retryable ? RETRY_INTERVAL_MS : settings.refreshInterval * 60000)
    if (now < retryAt) {
      const fallback = cfg.allowStaleOnError && hit && isWithin(cfg.maxStaleMinutes * 60000, now, hit.updatedAt)
      return {
        data: fallback ? hit.data : null, fromCache: !!fallback, stale: !!fallback,
        error: failure.retryable ? "上次刷新未成功，请点右下角重试" : "请检查账号或服务密码后重试",
        retryable: failure.retryable, retryAt, decision: "manual_failed",
      }
    }
  }
  // 仅网络模式紧随手动刷新产生的重绘使用刚刚取得的同一份结果，避免二次请求。
  const handoff = cfg.mode === "network_only" && hit?.manual && isWithin(10000, now, hit.updatedAt)
  if (!failure && !options?.forceRefresh && hit && ((cfg.mode === "auto" && fresh) || handoff)) {
    return { data: hit.data, fromCache: true, stale: false, error: null, decision: handoff ? "manual_result" : "auto_cache_fresh" }
  }
  if (!account.password) {
    const fallback = cfg.allowStaleOnError && hit && isWithin(cfg.maxStaleMinutes * 60000, now, hit.updatedAt)
    return { data: fallback ? hit.data : null, fromCache: !!fallback, stale: !!fallback,
      error: "未能读取服务密码，请解锁设备后重试或检查账号", decision: "credential_unavailable" }
  }
  const allowed = () => isCurrentAccount(account) && networkAllowed()
  const key = `${account.id}:${account.revision || ""}`
  const pending = inFlightAccountLoads.get(key)
  if (pending) return pending

  const task = (async (): Promise<LoadCarrierResult> => {
    const client = new TelecomClient(account, allowed)
    const raw = await client.fetchImportantDataWithRelogin(options?.budgetMs)
    if (!allowed()) return invalidated
    const latest = loadChinaTelecomSettings().cache
    if (latest.enabled && latest.mode === "cache_only") return invalidated
    if (raw) {
      try {
        const data = convertToCarrierData(raw, account.mobile, Date.now(), account.id)
        data.requestedAt = now
        data.sequence = hit && (hit.data.requestedAt ?? hit.updatedAt) === now ? (hit.data.sequence ?? 0) + 1 : 0
        const commit = (): LoadCarrierResult => {
          if (!allowed()) return invalidated
          const current = latest.enabled ? readAccountCache(account) : null
          if (current && compareReadings(current.data, data) >= 0) {
            return { data: current.data, fromCache: true, stale: false, error: null, decision: "superseded" }
          }
          if (current && latest.allowStaleOnError && isWithin(latest.maxStaleMinutes * 60000, Date.now(), current.updatedAt) &&
              ((!current.data.voice.unavailable && data.voice.unavailable) ||
               (!current.data.flow.unavailable && data.flow.unavailable) || (current.data.otherFlow && !data.otherFlow))) {
            throw new Error("套餐字段缺失，未覆盖原有快照")
          }
          const { saved, error } = persistResult(account, client, data, options?.forceRefresh === true)
          return { data, fromCache: false, stale: false, error, decision: saved ? "network_ok" : "delivery_failed" }
        }
        return latest.enabled ? withCacheCommit(cacheFileNames(account.id).file, commit) : commit()
      } catch (e) {
        client.lastError = errToString(e)
      }
    }
    const previous = latest.enabled ? readAccountCache(account) : null
    if (previous && (previous.data.requestedAt ?? previous.updatedAt) > now) {
      return { data: previous.data, fromCache: true, stale: false, error: null, decision: "superseded" }
    }
    const error = client.lastError || "获取数据失败，请检查账号、密码或网络连接"
    if (previous && latest.allowStaleOnError && isWithin(latest.maxStaleMinutes * 60000, Date.now(), previous.updatedAt)) {
      return { data: previous.data, fromCache: true, stale: true, error, retryable: client.retryable, decision: "stale_fallback" }
    }
    return { ...miss, error, retryable: client.retryable, decision: "network_fail" }
  })()
  inFlightAccountLoads.set(key, task)
  try {
    return await task
  } finally {
    inFlightAccountLoads.delete(key)
  }
}

export async function refreshAllAccounts(accounts = loadTelecomAccounts(), deadline?: number, settings = loadChinaTelecomSettings()) {
  const summary = { total: accounts.length, okCount: 0, cachedCount: 0, staleCount: 0, failedCount: 0, errors: [] as string[], snapshots: [] as string[] }
  const results = await Promise.all(accounts.map(async (account): Promise<LoadCarrierResult> => {
    const started = Date.now()
    let result: LoadCarrierResult
    try {
      const budgetMs = deadline === undefined ? undefined : Math.max(1, deadline - Date.now())
      result = await loadAccountCarrierData(account, { forceRefresh: true, budgetMs, settings })
    } catch (e) {
      result = { data: null, fromCache: false, stale: false, error: errToString(e), decision: "exception" }
    }
    if (["network_fail", "stale_fallback", "delivery_failed", "exception"].includes(result.decision)) {
      noteRefreshFailure(account, started, result.retryable !== false)
    }
    return result
  }))
  results.forEach((result, i) => {
    const name = maskMobile(accounts[i].mobile)
    if (!result.data) summary.failedCount++
    else if (!result.fromCache) summary.okCount++
    else {
      if (result.stale) summary.staleCount++
      else summary.cachedCount++
      const age = Math.max(0, Math.floor((Date.now() - (result.data.updatedAt ?? Date.now())) / 60000))
      summary.snapshots.push(`${name}：${result.data.updateTime}（${age} 分钟前）`)
    }
    if (result.error) summary.errors.push(`${name}：${result.error}`)
  })
  return { ...summary, results }
}
