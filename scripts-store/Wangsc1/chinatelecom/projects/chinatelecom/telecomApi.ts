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
} from "./storage"

type FlowMetric = {
  unavailable?: boolean
  title: string
  balance: string
  unit: "MB" | "GB"
  used: number
  total: number
}

type VoiceMetric = {
  unavailable?: boolean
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
  mobileMasked?: string
}

export type LoadCarrierResult = {
  data: CarrierData | null
  fromCache: boolean
  stale: boolean
  error: string | null
  unconfigured?: boolean
  retryable?: boolean
  decision: string
}

type TelecomAuth = {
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
  }
}

function parseCacheEnvelope(raw: any, account: TelecomAccount): AccountCacheEnvelope | null {
  const data = raw?.data
  if (!data || sanitizeMobile(raw.mobile) !== account.mobile || data.accountId !== account.id) return null
  if ((raw.revision || "") !== (account.revision || "")) return null
  const updatedAt = raw.updatedAt
  if (!Number.isFinite(updatedAt) || updatedAt <= 0 || updatedAt > Date.now()) return null
  if (typeof data.fee?.balance !== "string" || !isNumeric(data.fee.balance)) return null
  const validMetric = (v: any) => Number.isFinite(v?.total) && Number.isFinite(v?.used) && v.total >= 0 && v.used >= 0
  if (!validMetric(data.voice) || !validMetric(data.flow) || (data.otherFlow != null && !validMetric(data.otherFlow))) return null
  return {
    ...raw,
    data: { ...data, updatedAt, updateTime: nowHHMM(updatedAt), mobileMasked: maskMobile(account.mobile) },
  }
}

function readAccountCache(account: TelecomAccount): AccountCacheEnvelope | null {
  const { file, bak } = cacheFileNames(account.id)
  const snapshots = [readSharedJsonFile(file), readSharedJsonFile(bak), safeGetObject(dataCacheKeyForAccount(account.id), null)]
  let newest: AccountCacheEnvelope | null = null
  for (const raw of snapshots) {
    const hit = parseCacheEnvelope(raw, account)
    if (hit && (!newest || hit.updatedAt > newest.updatedAt)) newest = hit
  }
  return newest
}

// 设置页只展示可用快照，打开设置或清理缓存本身不应触发登录。
export function dashboardSnapshot(account: TelecomAccount, cache: CacheConfig, interval: number) {
  if (!cache.enabled || cache.mode === "network_only") return null
  const hit = readAccountCache(account)
  if (!hit) return null
  const now = Date.now()
  const stale = !isWithin(computeTtlMs(cache, interval), now, hit.updatedAt)
  if (stale && cache.mode !== "cache_only" &&
      (!cache.allowStaleOnError || !isWithin(cache.maxStaleMinutes * 60000, now, hit.updatedAt))) return null
  return { data: hit.data, stale }
}

function writeAccountCache(account: TelecomAccount, data: CarrierData, manual: boolean): boolean {
  if (!isCurrentAccount(account) || !loadChinaTelecomSettings().cache.enabled) return true
  const { file, bak } = cacheFileNames(account.id)
  const first = parseCacheEnvelope(readSharedJsonFile(file), account)
  const second = parseCacheEnvelope(readSharedJsonFile(bak), account)
  const target = !first || (second && first.updatedAt < second.updatedAt) ? file : bak
  const env: AccountCacheEnvelope = {
    updatedAt: data.updatedAt ?? Date.now(), mobile: account.mobile, revision: account.revision || "", manual, data,
  }
  const written = writeCacheSlot(target, env)
  return safeSetObject(dataCacheKeyForAccount(account.id), env) || written
}

export function clearAccountCache(accountId: string, includeAuth = false) {
  safeRemove(dataCacheKeyForAccount(accountId))
  const { file, bak } = cacheFileNames(accountId)
  removeSharedJsonFile(file, bak)
  if (includeAuth) {
    safeKeychainRemove(authKeyForAccount(accountId))
  }
}

export function clearAllTelecomCache(includeAuth = false) {
  const accounts = loadTelecomAccounts()
  invalidateAccountRequests()
  for (const acc of accounts) {
    clearAccountCache(acc.id, includeAuth)
  }
  // 顺带清理旧版遗留缓存文件与键
  safeRemove(LEGACY_DATA_CACHE_KEY)
  safeRemove(LEGACY_API_CACHE_KEY)
  if (includeAuth) safeRemove(LEGACY_AUTH_KEY)
  removeSharedJsonFile("ct_data.json", "ct_data.bak.json")
  removeSharedJsonFile("ct_api.json", "ct_api.bak.json")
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

  constructor(account: TelecomAccount, verify = false) {
    this.mobile = sanitizeMobile(account.mobile)
    this.password = String(account.password ?? "").trim()
    this.deviceID = String(account.deviceID ?? "").trim()

    if (verify) return
    const auth = safeKeychainGetObject<TelecomAuth | null>(authKeyForAccount(account.id), null)
    // 严格校验 Token 所属手机号一致，避免旧号残留凭证产生无效请求
    if (auth && (auth.secretId || account.id) === (account.secretId || account.id) &&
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

function parseFlowStrToMB(str?: string | null): number {
  if (!str) return 0
  const s = String(str).trim()
  if (!s) return 0
  const num = parseFloat(s)
  if (!Number.isFinite(num)) return 0
  if (/gb/i.test(s)) return num * 1024
  if (/mb/i.test(s)) return num
  if (/kb/i.test(s)) return num / 1024
  return num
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
  if (v != null && ((!isNumeric(v.balance) && !(isNumeric(v.used) && isNumeric(v.total))) ||
      (v.used != null && !isNumeric(v.used)) || (v.total != null && !isNumeric(v.total)))) {
    throw new Error("语音数据不完整，未覆盖原有快照")
  }
  const voiceTotalRaw = safeNum(v?.total)
  const voiceUsed = isNumeric(v?.used) ? Number(v.used) : Math.max(0, voiceTotalRaw - safeNum(v?.balance))
  const voiceRemain = isNumeric(v?.balance) ? Number(v.balance) : Math.max(0, voiceTotalRaw - voiceUsed)
  const voiceTotal = voiceTotalRaw > 0 ? voiceTotalRaw : voiceRemain + voiceUsed

  // 流量（通用 / 定向）
  const flowInfo = d?.flowInfo || {}
  const commonFlow = flowInfo?.commonFlow
  const specialAmount = flowInfo?.specialAmount

  let commonRemainMB = safeNum(commonFlow?.balance) / 1024
  let commonUsedMB = safeNum(commonFlow?.used) / 1024
  let dirRemainMB = safeNum(specialAmount?.balance) / 1024
  let dirUsedMB = safeNum(specialAmount?.used) / 1024

  for (const metric of [commonFlow, specialAmount]) {
    if (metric != null && (!isNumeric(metric.balance) || (metric.used != null && !isNumeric(metric.used)))) {
      throw new Error("流量数据不完整，未覆盖原有快照")
    }
  }
  const hasCommonFromBytes = commonFlow != null
  const hasDirFromBytes = specialAmount != null
  let hasCommon = hasCommonFromBytes
  const flowList: any[] = Array.isArray(flowInfo?.flowList) ? flowInfo.flowList : []

  const COMMON_KEYWORDS = ["通用", "全国", "国内"]
  const DIR_KEYWORDS = ["专用", "定向", "专属"]

  if (flowList.length > 0) {
    for (const item of flowList) {
      const title = String(item?.title || "")
      const usedMB = parseFlowStrToMB(String(item?.leftTitleHh || ""))
      const remainMB = parseFlowStrToMB(String(item?.rightTitleHh || ""))
      if (usedMB <= 0 && remainMB <= 0 && !/^0(?:\.0+)?\s*(?:[KMG]B)?$/i.test(String(item?.rightTitleHh ?? "").trim())) continue

      const isDir = DIR_KEYWORDS.some((k) => title.includes(k))
      const isCommon = !isDir && COMMON_KEYWORDS.some((k) => title.includes(k))
      if (isCommon && !hasCommonFromBytes) {
        hasCommon = true
        commonUsedMB += usedMB
        commonRemainMB += remainMB
      } else if (isDir && !hasDirFromBytes) {
        dirUsedMB += usedMB
        dirRemainMB += remainMB
      }
    }
  }

  const commonTotalMB = commonRemainMB + commonUsedMB
  const dirTotalMB = dirRemainMB + dirUsedMB

  const commonFmt = formatFlowMB(commonRemainMB)
  const dirFmt = formatFlowMB(dirRemainMB)

  return {
    accountId,
    fee: {
      title: arrear > 0 || remainFee < 0 ? "账户余额" : "剩余话费",
      balance: remainFee.toFixed(2),
      unit: "元",
      isArrear: remainFee < 0 || arrear > 0,
    },
    flow: {
      unavailable: !hasCommon,
      title: "通用流量",
      balance: commonFmt.balance,
      unit: commonFmt.unit,
      used: commonUsedMB,
      total: commonTotalMB,
    },
    otherFlow:
      dirTotalMB > 0
        ? {
            title: "定向流量",
            balance: dirFmt.balance,
            unit: dirFmt.unit,
            used: dirUsedMB,
            total: dirTotalMB,
          }
        : undefined,
    voice: {
      unavailable: v == null,
      title: "剩余语音",
      balance: voiceRemain.toFixed(0),
      unit: "分钟",
      used: voiceUsed,
      total: voiceTotal,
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
  if (!writeAccountCache(account, data, manual)) warnings.push("余量缓存写入失败")
  return warnings.join("；") || null
}

export async function verifyAndSaveAccount(input: TelecomAccount, active: () => boolean) {
  const { cache } = loadChinaTelecomSettings()
  if (cache.enabled && cache.mode === "cache_only") throw new Error("测试连接需要联网，请先退出「仅缓存」模式")
  const client = new TelecomClient(input, true)
  const raw = await client.fetchImportantDataWithRelogin()
  if (!raw) throw new Error(client.lastError || "测试连接失败")
  const data = convertToCarrierData(raw, input.mobile)
  if (!active()) throw new Error("已退出编辑，未保存")
  const account = saveVerifiedAccount(input)
  data.accountId = account.id
  clearAccountCache(account.id, true)
  return persistResult(account, client, data, true)
}

export async function loadAccountCarrierData(
  account: TelecomAccount,
  options?: { forceRefresh?: boolean; budgetMs?: number },
): Promise<LoadCarrierResult> {
  const settings = loadChinaTelecomSettings()
  const cfg = settings.cache
  const now = Date.now()
  const hit = cfg.enabled ? readAccountCache(account) : null
  const fresh = !!hit && isWithin(computeTtlMs(cfg, settings.refreshInterval), now, hit.updatedAt)
  const miss = { data: null, fromCache: false, stale: false }
  if (cfg.enabled && cfg.mode === "cache_only") {
    if (!hit) return { ...miss, error: "当前为「仅缓存」模式，但该账号尚无本地缓存", decision: "cache_only_miss" }
    return { data: hit.data, fromCache: true, stale: !fresh, error: null, decision: "cache_only_hit" }
  }
  // 仅网络模式紧随手动刷新产生的重绘使用刚刚取得的同一份结果，避免二次请求。
  const handoff = cfg.mode === "network_only" && hit?.manual && isWithin(10000, now, hit.updatedAt)
  if (!options?.forceRefresh && hit && ((cfg.mode === "auto" && fresh) || handoff)) {
    return { data: hit.data, fromCache: true, stale: false, error: null, decision: handoff ? "manual_result" : "auto_cache_fresh" }
  }
  if (!account.mobile || !account.password) {
    return { ...miss, unconfigured: true, error: "请解锁设备或检查手机号码与服务密码", decision: "unconfigured" }
  }
  const invalidated = { ...miss, retryable: false, error: "账号或缓存状态已变更", decision: "invalidated" }
  if (!isCurrentAccount(account)) return invalidated
  const key = `${account.id}:${account.revision || ""}`
  const pending = inFlightAccountLoads.get(key)
  if (pending) return pending

  const task = (async (): Promise<LoadCarrierResult> => {
    const client = new TelecomClient(account)
    const raw = await client.fetchImportantDataWithRelogin(options?.budgetMs)
    if (!isCurrentAccount(account)) return invalidated
    const latest = loadChinaTelecomSettings().cache
    const previous = latest.enabled ? readAccountCache(account) : null
    if (raw) {
      try {
        const data = convertToCarrierData(raw, account.mobile, Date.now(), account.id)
        if (previous && ((!previous.data.voice.unavailable && data.voice.unavailable) ||
            (!previous.data.flow.unavailable && data.flow.unavailable && !data.otherFlow))) {
          throw new Error("套餐字段缺失，未覆盖原有快照")
        }
        const error = persistResult(account, client, data, options?.forceRefresh === true)
        return { data, fromCache: false, stale: false, error, decision: "network_ok" }
      } catch (e) {
        client.lastError = errToString(e)
      }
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

export async function refreshAllAccounts(accounts = loadTelecomAccounts(), deadline?: number) {
  const summary = { total: accounts.length, okCount: 0, cachedCount: 0, staleCount: 0, failedCount: 0, errors: [] as string[], snapshots: [] as string[] }
  const results = await Promise.all(accounts.map(async (account) => {
    try {
      const budgetMs = deadline === undefined ? undefined : Math.max(1, deadline - Date.now())
      return await loadAccountCarrierData(account, { forceRefresh: true, budgetMs })
    } catch (e) {
      return { data: null, fromCache: false, stale: false, error: errToString(e), decision: "exception" }
    }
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
