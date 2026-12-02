// telecomApi.ts — 中国电信登录鉴权、余量查询、两层单文件缓存与数据聚合

import { fetch } from "scripting"
import JSEncrypt from "./module/jsencrypt"

import {
  API_CACHE_KEY,
  AUTH_KEY,
  DATA_CACHE_KEY,
  SETTINGS_KEY,
  defaultChinaTelecomSettings,
  loadChinaTelecomSettings,
  resolveRefreshInterval,
  type CacheConfig,
  type CacheMode,
  type ChinaTelecomSettings,
} from "./settings"

import {
  errToString,
  readJsonSingleFile,
  removeSingleFileCache,
  safeGetObject,
  safeRemove,
  safeSet,
  safeSetObject,
  writeJsonSingleFileAtomic,
} from "./storage"

export type FlowMetric = {
  title: string
  balance: string
  unit: "MB" | "GB"
  used: number
  total: number
}

export type VoiceMetric = {
  title: string
  balance: string
  unit: string
  used: number
  total: number
}

export type CarrierData = {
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
  sourceTag?: string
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
  token: string
  provinceCode: string
  cityCode: string
  updatedAt: number
}

type FileCacheMeta = {
  updatedAt: number
  keyFp: string
  dataFileName: string
  baseDir: "documents" | "library" | "temporary"
}

const CT_API_FILE = "ct_api.json"
const CT_API_BAK = "ct_api.bak.json"
const CT_DATA_FILE = "ct_data.json"
const CT_DATA_BAK = "ct_data.bak.json"

const MIN_CACHE_MS = 4 * 60 * 60 * 1000
const DEFAULT_MAX_STALE_MS = 24 * 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 7000

const TELECOM_RSA_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDBkLT15ThVgz6/NOl6s8GNPofd
WzWbCkWnkaAm7O2LjkM1H7dMvzkiqdxU02jamGRHLX/ZNMCXHnPcW/sDhiFCBN18
qFvy8g6VYb9QtroI09e176s+ZCtiv7hbin2cCTj99iUpnEloZm19lwHyo69u5UMi
PMpq0/XKBO8lYhN/gwIDAQAB
-----END PUBLIC KEY-----`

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

export function nowHHMM(ts?: number): string {
  const d = typeof ts === "number" && Number.isFinite(ts) ? new Date(ts) : new Date()
  const hh = String(d.getHours()).padStart(2, "0")
  const mm = String(d.getMinutes()).padStart(2, "0")
  return `${hh}:${mm}`
}

export function maskMobile(mobile?: string): string {
  const s = String(mobile ?? "").trim()
  if (s.length >= 11) return `${s.slice(0, 3)}****${s.slice(-4)}`
  if (s.length >= 7) return `${s.slice(0, 3)}***${s.slice(-2)}`
  return s
}

export function safeNum(v: unknown, fallback = 0): number {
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

function fingerprint(raw: string): string {
  const s = String(raw ?? "")
  let hash = 5381
  for (let i = 0; i < s.length; i++) hash = ((hash << 5) + hash) ^ s.charCodeAt(i)
  return `djb2:${(hash >>> 0).toString(36)}`
}

function isWithin(ms: number, now: number, ts: number): boolean {
  return now - ts <= ms
}

function computeTtlMs(cache: CacheConfig, refreshIntervalMinutes: number): number {
  const refreshMs = Math.max(0, refreshIntervalMinutes || 0) * 60 * 1000
  const fixedMs = Math.max(0, Number(cache.ttlMinutesFixed) || 0) * 60 * 1000
  const base = cache.ttlPolicy === "fixed" ? fixedMs : refreshMs
  return Math.max(MIN_CACHE_MS, base)
}

function boundKeyFromSettings(settings: ChinaTelecomSettings): string {
  const scope = String(settings.cacheScopeKey || "").trim()
  if (scope) return scope
  const mobile = String(settings.mobile || "").trim()
  return mobile ? `${SETTINGS_KEY}:${mobile}` : SETTINGS_KEY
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

// ==================== 缓存读写 ====================

function readBoxCache<T>(
  metaKey: string,
  backupFileName: string,
  boundKey: string,
  allowKeyMismatch: boolean,
): { meta: FileCacheMeta; data: T; keyMatched: boolean } | null {
  const meta = safeGetObject<FileCacheMeta | null>(metaKey, null)
  if (!meta) return null
  if (typeof meta.updatedAt !== "number" || !Number.isFinite(meta.updatedAt)) return null
  if (typeof meta.dataFileName !== "string" || !meta.dataFileName) return null
  if (meta.baseDir !== "documents" && meta.baseDir !== "library" && meta.baseDir !== "temporary") return null
  if (typeof meta.keyFp !== "string" || !meta.keyFp) return null

  const keyMatched = meta.keyFp === fingerprint(boundKey)
  if (!keyMatched && !allowKeyMismatch) return null

  const data = readJsonSingleFile<T>({
    fileName: meta.dataFileName,
    backupFileName,
    baseDir: meta.baseDir,
  })
  if (!data) return null
  return { meta, data, keyMatched }
}

function writeBoxCache(
  metaKey: string,
  fileName: string,
  backupFileName: string,
  boundKey: string,
  data: unknown,
): number {
  const ok = writeJsonSingleFileAtomic({
    fileName,
    backupFileName,
    baseDir: "documents",
    data,
  })
  if (!ok) throw new Error(`写入缓存文件失败：${fileName}`)
  const now = Date.now()
  const meta: FileCacheMeta = {
    updatedAt: now,
    keyFp: fingerprint(boundKey),
    dataFileName: fileName,
    baseDir: "documents",
  }
  safeSetObject(metaKey, meta)
  return now
}

export function clearTelecomCache(includeAuth = false) {
  safeRemove(DATA_CACHE_KEY)
  safeRemove(API_CACHE_KEY)
  removeSingleFileCache({ fileName: CT_DATA_FILE, backupFileName: CT_DATA_BAK, baseDir: "documents" })
  removeSingleFileCache({ fileName: CT_API_FILE, backupFileName: CT_API_BAK, baseDir: "documents" })
  if (includeAuth) safeRemove(AUTH_KEY)
}

export function readCachedCarrierData(): { data: CarrierData; updatedAt: number } | null {
  const settings = loadChinaTelecomSettings()
  const boundKey = boundKeyFromSettings(settings)
  const hit = readBoxCache<CarrierData>(
    DATA_CACHE_KEY,
    CT_DATA_BAK,
    boundKey,
    settings.cache.allowStaleOnKeyMismatch !== false,
  )
  if (!hit) return null
  return {
    data: {
      ...hit.data,
      updatedAt: hit.meta.updatedAt,
      mobileMasked: maskMobile(settings.mobile) || hit.data.mobileMasked,
    },
    updatedAt: hit.meta.updatedAt,
  }
}

// ==================== 电信 API 客户端 ====================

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

  constructor(settings: ChinaTelecomSettings) {
    this.mobile = String(settings.mobile ?? "").trim()
    this.password = String(settings.password ?? "").trim()
    this.deviceID = String(settings.deviceID ?? "").trim()

    const auth = safeGetObject<TelecomAuth | null>(AUTH_KEY, null)
    if (auth) {
      this.token = String(auth.token ?? "")
      this.provinceCode = String(auth.provinceCode ?? "")
      this.cityCode = String(auth.cityCode ?? "")
    }
  }

  private saveAuth() {
    const next: TelecomAuth = {
      token: this.token,
      provinceCode: this.provinceCode,
      cityCode: this.cityCode,
      updatedAt: Date.now(),
    }
    safeSet(AUTH_KEY, next)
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

  private async postJson(url: string, body: unknown, tag: string): Promise<any | null> {
    try {
      const resp = await withTimeout(
        fetch(url, {
          method: "POST",
          headers: this.headers,
          body: JSON.stringify(body),
        }),
        REQUEST_TIMEOUT_MS,
        tag,
      )
      if (!resp || !resp.ok) {
        this.lastError = `接口响应异常（HTTP ${(resp as any)?.status ?? "未知"}）`
        return null
      }
      const text = await resp.text()
      return JSON.parse(text || "{}")
    } catch (e) {
      this.lastError = errToString(e)
      return null
    }
  }

  private async login(): Promise<boolean> {
    const uuid = String(Math.floor(Math.random() * 9e15 + 1e15))
    const ts = this.getBeijingTimestamp()
    const devicePart = this.deviceID ? this.deviceID : uuid.slice(0, 12)

    const loginBody = {
      content: {
        fieldData: {
          accountType: "",
          authentication: this.transNumber(this.password),
          deviceUid: uuid.slice(0, 16),
          androidId: this.deviceID ? this.transNumber(this.deviceID) : "",
          isChinatelecom: "",
          loginAuthCipherAsymmertric: this.encrypt(
            `iPhone 14 15.4.0${devicePart}${this.mobile}${ts}${this.password}0$$$0.`,
          ),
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

    const data = await this.postJson(
      "https://appgologin.189.cn:9031/login/client/userLoginNormal",
      loginBody,
      "login",
    )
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

  private async fetchImportantData(): Promise<any | null> {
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
    )
  }

  async fetchImportantDataWithRelogin(): Promise<any | null> {
    if (this.token) {
      const body1 = await this.fetchImportantData()
      if (body1?.responseData?.resultCode === "0000" && body1?.responseData?.data) {
        return body1
      }
    }

    const loggedIn = await this.login()
    if (!loggedIn) return null

    const body2 = await this.fetchImportantData()
    if (body2?.responseData?.resultCode === "0000" && body2?.responseData?.data) {
      return body2
    }
    this.lastError = body2?.responseData?.resultDesc || this.lastError || "查询套餐余量失败"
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

export function convertToCarrierData(raw: any, mobile?: string, updatedAt = Date.now()): CarrierData {
  const d = raw?.responseData?.data ?? raw
  if (!d) throw new Error("中国电信接口返回数据为空")

  // 话费
  const idx = d?.balanceInfo?.indexBalanceDataInfo
  const rawBalance = safeNum(idx?.balance)
  const arrear = safeNum(idx?.arrear)
  const remainFee = arrear > 0 ? rawBalance - arrear : rawBalance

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
    fee: {
      title: arrear > 0 ? "账户余额" : "剩余话费",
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

// ==================== 统一数据加载（Widget & App 共用） ====================

export async function loadCarrierData(options?: { forceRefresh?: boolean }): Promise<LoadCarrierResult> {
  const settings = loadChinaTelecomSettings()
  const now = Date.now()

  if (!settings.mobile || !settings.password) {
    return {
      data: null,
      fromCache: false,
      stale: false,
      unconfigured: true,
      error: "请先在脚本设置页填写中国电信手机号与服务密码",
      decision: "unconfigured",
    }
  }

  const refreshInterval = resolveRefreshInterval(settings.refreshInterval, 180)
  const cacheCfg = settings.cache ?? defaultChinaTelecomSettings.cache
  const cacheEnabled = cacheCfg.enabled !== false
  const cacheMode: CacheMode = cacheCfg.mode ?? "auto"
  const allowStale = cacheCfg.allowStaleOnError !== false
  const allowKeyMismatch = cacheCfg.allowStaleOnKeyMismatch !== false
  const forceRefresh = options?.forceRefresh === true || cacheMode === "network_only"

  const ttlMs = computeTtlMs(cacheCfg, refreshInterval)
  const maxStaleMs = Math.max(1, Number(cacheCfg.maxStaleMinutes) || 1440) * 60 * 1000
  const boundKey = boundKeyFromSettings(settings)

  const dataHit = cacheEnabled
    ? readBoxCache<CarrierData>(DATA_CACHE_KEY, CT_DATA_BAK, boundKey, allowKeyMismatch)
    : null
  const freshDataHit = !!dataHit && isWithin(ttlMs, now, dataHit.meta.updatedAt)

  // 1) 仅缓存模式
  if (cacheEnabled && cacheMode === "cache_only") {
    if (dataHit) {
      const ts = dataHit.meta.updatedAt
      return {
        data: {
          ...dataHit.data,
          updateTime: nowHHMM(ts),
          updatedAt: ts,
          sourceTag: freshDataHit ? "缓存" : "旧缓存",
          mobileMasked: maskMobile(settings.mobile),
        },
        fromCache: true,
        stale: !freshDataHit,
        error: null,
        decision: "cache_only_hit",
      }
    }
    return {
      data: null,
      fromCache: false,
      stale: false,
      error: "当前为「仅用缓存」模式，但本地尚无缓存数据",
      decision: "cache_only_miss",
    }
  }

  // 2) 自动模式命中新鲜缓存
  if (cacheEnabled && !forceRefresh && dataHit && freshDataHit) {
    const ts = dataHit.meta.updatedAt
    return {
      data: {
        ...dataHit.data,
        updateTime: nowHHMM(ts),
        updatedAt: ts,
        sourceTag: "缓存",
        mobileMasked: maskMobile(settings.mobile),
      },
      fromCache: true,
      stale: false,
      error: null,
      decision: "auto_cache_fresh",
    }
  }

  // 3) 网络请求（支持自动重登）
  const client = new TelecomClient(settings)
  const rawBody = await client.fetchImportantDataWithRelogin()
  const ok = rawBody?.responseData?.resultCode === "0000" && !!rawBody?.responseData?.data

  if (ok) {
    const fetchedAt = Date.now()
    try {
      writeBoxCache(API_CACHE_KEY, CT_API_FILE, CT_API_BAK, boundKey, rawBody)
    } catch {}
    const carrier = convertToCarrierData(rawBody, settings.mobile, fetchedAt)
    try {
      writeBoxCache(DATA_CACHE_KEY, CT_DATA_FILE, CT_DATA_BAK, boundKey, carrier)
    } catch {}
    return {
      data: { ...carrier, sourceTag: "实时" },
      fromCache: false,
      stale: false,
      error: null,
      decision: "network_ok",
    }
  }

  // 4) 网络失败兜底旧缓存
  if (cacheEnabled && allowStale && dataHit && isWithin(maxStaleMs, now, dataHit.meta.updatedAt)) {
    const ts = dataHit.meta.updatedAt
    return {
      data: {
        ...dataHit.data,
        updateTime: nowHHMM(ts),
        updatedAt: ts,
        sourceTag: "兜底",
        mobileMasked: maskMobile(settings.mobile),
      },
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
}
