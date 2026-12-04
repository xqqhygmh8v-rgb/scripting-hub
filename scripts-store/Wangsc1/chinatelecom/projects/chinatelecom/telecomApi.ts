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
  loadChinaTelecomSettings,
  loadTelecomAccounts,
  resolveRefreshInterval,
  sanitizeMobile,
  type CacheConfig,
  type CacheMode,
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
  writeSharedJsonFileAtomic,
} from "./storage"

type FlowMetric = {
  title: string
  balance: string
  unit: "MB" | "GB"
  used: number
  total: number
}

type VoiceMetric = {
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
  decision: string
}

type TelecomAuth = {
  mobile: string
  token: string
  provinceCode: string
  cityCode: string
  updatedAt: number
}

type AccountCacheEnvelope = {
  updatedAt: number
  mobile: string
  data?: CarrierData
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

function parseCacheEnvelope(raw: any, account: TelecomAccount): { updatedAt: number; data: CarrierData } | null {
  if (!raw || typeof raw !== "object") return null
  // 兼容两种结构：带 updatedAt/mobile/data 的信封，或旧版直接落盘的 CarrierData
  const isEnvelope = "data" in raw && raw.data && typeof raw.data === "object"
  const payload: CarrierData | null = isEnvelope ? raw.data : raw.fee ? (raw as CarrierData) : null
  if (!payload || !payload.fee) return null

  const mobile = isEnvelope ? sanitizeMobile(raw.mobile) : ""
  const targetMobile = sanitizeMobile(account.mobile)
  if (mobile && mobile !== targetMobile) return null

  const updatedAt = Number(isEnvelope ? raw.updatedAt : payload.updatedAt)
  if (!Number.isFinite(updatedAt) || updatedAt <= 0) return null

  return {
    updatedAt,
    data: {
      ...payload,
      accountId: account.id,
      updateTime: nowHHMM(updatedAt),
      updatedAt,
      mobileMasked: maskMobile(targetMobile),
    },
  }
}

function readAccountCache(account: TelecomAccount): { updatedAt: number; data: CarrierData } | null {
  const { file, bak } = cacheFileNames(account.id)
  const fromFile = parseCacheEnvelope(readSharedJsonFile<any>(file, bak), account)
  const fromStorage = parseCacheEnvelope(safeGetObject<any>(dataCacheKeyForAccount(account.id), null), account)

  // FileManager 写入同步立即可见，Storage 为后台异步落盘；始终择新返回，避免读到未刷新的旧时间戳
  if (fromFile && fromStorage) {
    return fromFile.updatedAt >= fromStorage.updatedAt ? fromFile : fromStorage
  }
  return fromFile ?? fromStorage ?? null
}

function writeAccountCache(account: TelecomAccount, data: CarrierData): number {
  const now = Date.now()
  const cleanMobile = sanitizeMobile(account.mobile)
  const { file, bak } = cacheFileNames(account.id)
  const stamped: CarrierData = {
    ...data,
    accountId: account.id,
    updateTime: nowHHMM(now),
    updatedAt: now,
    mobileMasked: maskMobile(cleanMobile),
  }
  const env: AccountCacheEnvelope = {
    updatedAt: now,
    mobile: cleanMobile,
    data: stamped,
  }
  writeSharedJsonFileAtomic(file, env, bak)
  safeSetObject(dataCacheKeyForAccount(account.id), env)
  return now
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
  private accountId = ""
  private mobile = ""
  private password = ""
  private deviceID = ""
  private token = ""
  private provinceCode = ""
  private cityCode = ""
  public lastError = ""

  constructor(account: TelecomAccount) {
    this.accountId = account.id
    this.mobile = sanitizeMobile(account.mobile)
    this.password = String(account.password ?? "").trim()
    this.deviceID = String(account.deviceID ?? "").trim()

    const auth = safeKeychainGetObject<TelecomAuth | null>(authKeyForAccount(account.id), null)
    // 严格校验 Token 所属手机号一致，避免旧号残留凭证产生无效请求
    if (auth && sanitizeMobile(auth.mobile) === this.mobile && auth.token) {
      this.token = String(auth.token)
      this.provinceCode = String(auth.provinceCode ?? "")
      this.cityCode = String(auth.cityCode ?? "")
    }
  }

  private saveAuth() {
    const next: TelecomAuth = {
      mobile: this.mobile,
      token: this.token,
      provinceCode: this.provinceCode,
      cityCode: this.cityCode,
      updatedAt: Date.now(),
    }
    safeKeychainSetObject(authKeyForAccount(this.accountId), next)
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
      this.lastError = data?.responseData?.resultDesc || this.lastError || "电信账号登录失败"
      return false
    }

    const r = data?.responseData?.data?.loginSuccessResult
    this.token = String(r?.token ?? "")
    this.cityCode = String(r?.cityCode ?? "")
    this.provinceCode = String(r?.provinceCode ?? "")
    if (!this.token) {
      this.lastError = "登录成功但未返回有效凭证"
      return false
    }

    this.saveAuth()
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
        if (res1.data?.responseData?.resultCode === "0000" && res1.data?.responseData?.data) {
          return res1.data
        }
        // 服务端明确返回非 0000 业务码，说明登录态过期或失效，清除旧 Token 后重登
        safeKeychainRemove(authKeyForAccount(this.accountId))
        this.token = ""
      } else if (res1.kind === "http_error" && (res1.status === 401 || res1.status === 403)) {
        safeKeychainRemove(authKeyForAccount(this.accountId))
        this.token = ""
      } else {
        // 单纯网络超时 / 离线 / 5xx 网关波动：保留 Keychain 中原本有效的 Token，直接返回走缓存兜底
        return null
      }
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
  const d = raw?.responseData?.data ?? raw
  if (!d) throw new Error("中国电信接口返回数据为空")

  // 话费（若接口返回的 balance 本身已为负数，不重复扣减 arrear）
  const idx = d?.balanceInfo?.indexBalanceDataInfo
  const rawBalance = safeNum(idx?.balance)
  const arrear = Math.max(0, safeNum(idx?.arrear))
  const remainFee = rawBalance < 0 ? rawBalance : arrear > 0 ? rawBalance - arrear : rawBalance

  // 语音
  const v = d?.voiceInfo?.voiceDataInfo
  const voiceRemain = safeNum(v?.balance)
  const voiceUsed = safeNum(v?.used)
  const voiceTotalRaw = safeNum(v?.total)
  const voiceTotal = voiceTotalRaw > 0 ? voiceTotalRaw : voiceRemain + voiceUsed

  // 流量（通用 / 定向）
  const flowInfo = d?.flowInfo || {}
  const commonFlow = flowInfo?.commonFlow
  const specialAmount = flowInfo?.specialAmount

  let commonRemainMB = safeNum(commonFlow?.balance) / 1024
  let commonUsedMB = safeNum(commonFlow?.used) / 1024
  let dirRemainMB = safeNum(specialAmount?.balance) / 1024
  let dirUsedMB = safeNum(specialAmount?.used) / 1024

  const hasCommonFromBytes = commonRemainMB > 0 || commonUsedMB > 0
  const hasDirFromBytes = dirRemainMB > 0 || dirUsedMB > 0
  const flowList: any[] = Array.isArray(flowInfo?.flowList) ? flowInfo.flowList : []

  const COMMON_KEYWORDS = ["通用", "全国", "国内"]
  const DIR_KEYWORDS = ["专用", "定向", "专属"]

  if (flowList.length > 0) {
    for (const item of flowList) {
      const title = String(item?.title || "")
      const usedMB = parseFlowStrToMB(String(item?.leftTitleHh || ""))
      const remainMB = parseFlowStrToMB(String(item?.rightTitleHh || ""))
      if (usedMB <= 0 && remainMB <= 0) continue

      const isCommon = COMMON_KEYWORDS.some((k) => title.includes(k))
      const isDir = DIR_KEYWORDS.some((k) => title.includes(k))

      if (isCommon && hasCommonFromBytes) continue
      if (isDir && hasDirFromBytes) continue

      if (isCommon && !hasCommonFromBytes) {
        commonUsedMB += usedMB
        commonRemainMB += remainMB
      } else {
        dirUsedMB += usedMB
        dirRemainMB += remainMB
      }
    }
  }

  if (commonRemainMB === 0 && commonUsedMB === 0 && (dirRemainMB > 0 || dirUsedMB > 0)) {
    commonRemainMB = dirRemainMB
    commonUsedMB = dirUsedMB
    dirRemainMB = 0
    dirUsedMB = 0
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

export async function loadAccountCarrierData(
  account: TelecomAccount,
  options?: { forceRefresh?: boolean; budgetMs?: number },
): Promise<LoadCarrierResult> {
  const cleanMobile = sanitizeMobile(account?.mobile)
  if (!cleanMobile || !account?.password) {
    return {
      data: null,
      fromCache: false,
      stale: false,
      unconfigured: true,
      error: "账号缺少手机号码或服务密码，请在设置页补全",
      decision: "unconfigured",
    }
  }

  const settings = loadChinaTelecomSettings()
  const now = Date.now()
  const refreshInterval = resolveRefreshInterval(settings.refreshInterval, 180)
  const cacheCfg = settings.cache ?? defaultChinaTelecomSettings.cache
  const cacheEnabled = cacheCfg.enabled !== false
  const cacheMode: CacheMode = cacheCfg.mode ?? "auto"
  const allowStale = cacheCfg.allowStaleOnError !== false
  const forceRefresh = options?.forceRefresh === true || cacheMode === "network_only"

  const ttlMs = computeTtlMs(cacheCfg, refreshInterval)
  const maxStaleMs = Math.max(1, Number(cacheCfg.maxStaleMinutes) || 1440) * 60 * 1000

  const hit = cacheEnabled ? readAccountCache(account) : null
  const freshHit = !!hit && isWithin(ttlMs, now, hit.updatedAt)

  // 1) 仅缓存模式
  if (cacheEnabled && cacheMode === "cache_only") {
    if (hit) {
      return {
        data: hit.data,
        fromCache: true,
        stale: !freshHit,
        error: null,
        decision: "cache_only_hit",
      }
    }
    return {
      data: null,
      fromCache: false,
      stale: false,
      error: "当前为「仅缓存」模式，但该账号尚无本地缓存",
      decision: "cache_only_miss",
    }
  }

  // 2) 自动模式命中新鲜缓存
  if (cacheEnabled && !forceRefresh && hit && freshHit) {
    return {
      data: hit.data,
      fromCache: true,
      stale: false,
      error: null,
      decision: "auto_cache_fresh",
    }
  }

  // 3) 网络请求（同账号并发请求复用同一 Promise，避免并发重登互踢 Token）
  const inflightKey = `${account.id}:${cleanMobile}`
  const existingTask = inFlightAccountLoads.get(inflightKey)
  if (existingTask) {
    return await existingTask
  }

  const task = (async (): Promise<LoadCarrierResult> => {
    const client = new TelecomClient(account)
    const rawBody = await client.fetchImportantDataWithRelogin(options?.budgetMs)
    const ok = rawBody?.responseData?.resultCode === "0000" && !!rawBody?.responseData?.data

    if (ok) {
      const fetchedAt = Date.now()
      const carrier = convertToCarrierData(rawBody, cleanMobile, fetchedAt, account.id)
      try {
        writeAccountCache(account, carrier)
      } catch {}
      return {
        data: carrier,
        fromCache: false,
        stale: false,
        error: null,
        decision: "network_ok",
      }
    }

    // 4) 网络失败兜底旧缓存
    const fallbackNow = Date.now()
    const latestHit = cacheEnabled ? readAccountCache(account) ?? hit : null
    if (cacheEnabled && allowStale && latestHit && isWithin(maxStaleMs, fallbackNow, latestHit.updatedAt)) {
      return {
        data: latestHit.data,
        fromCache: true,
        stale: true,
        error: client.lastError || "网络刷新失败，已显示本地缓存",
        decision: "stale_fallback",
      }
    }

    return {
      data: null,
      fromCache: false,
      stale: false,
      error: client.lastError || "获取数据失败，请检查账号、密码或网络连接",
      decision: "network_fail",
    }
  })()

  inFlightAccountLoads.set(inflightKey, task)
  try {
    return await task
  } finally {
    inFlightAccountLoads.delete(inflightKey)
  }
}

export async function refreshAllAccounts(options?: { perAccountTimeoutMs?: number }): Promise<{
  total: number
  okCount: number
  staleCount: number
  errors: string[]
}> {
  const accounts = loadTelecomAccounts()
  const budgetMs = options?.perAccountTimeoutMs
  let okCount = 0
  let staleCount = 0
  const errors: string[] = []

  // 并发刷新所有账号，避免串行等待导致后续账号被 iOS 扩展超时中断
  const settled = await Promise.all(
    accounts.map(async (acc) => {
      try {
        const loadPromise = loadAccountCarrierData(acc, { forceRefresh: true, budgetMs })
        const res =
          budgetMs && budgetMs > 0
            ? await withTimeout(loadPromise, budgetMs + 300, "accountRefresh").catch(() => readFallbackCachedData(acc))
            : await loadPromise
        return { acc, res, err: null as string | null }
      } catch (e) {
        return { acc, res: null as LoadCarrierResult | null, err: errToString(e) }
      }
    }),
  )

  for (const item of settled) {
    if (item.err) {
      errors.push(`${maskMobile(item.acc.mobile)}：${item.err}`)
      continue
    }
    const res = item.res
    if (res?.data && !res.stale) {
      okCount++
    } else if (res?.data && res.stale) {
      staleCount++
      if (res.error) errors.push(`${maskMobile(item.acc.mobile)}：${res.error}`)
    } else {
      errors.push(`${maskMobile(item.acc.mobile)}：${res?.error || "刷新失败"}`)
    }
  }

  return { total: accounts.length, okCount, staleCount, errors }
}
