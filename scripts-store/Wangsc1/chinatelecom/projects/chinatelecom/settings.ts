// settings.ts — 多账号管理（密码存 Keychain）、UI 与缓存设置读写及旧版平滑迁移

import {
  safeGetBoolean,
  safeGetObject,
  safeKeychainGet,
  safeKeychainRemove,
  safeKeychainSet,
  safeRemove,
  safeSet,
  safeSetBoolean,
  safeSetObject,
} from "./storage"

export const APP_VERSION = "1.7.0"

export const SETTINGS_KEY = "china_telecom"
export const ACCOUNTS_KEY = `${SETTINGS_KEY}:accounts`
export const FULLSCREEN_KEY = `${SETTINGS_KEY}:ui:fullscreenPref`

// 旧版单账号遗留键（仅用于一次性迁移清理）
export const LEGACY_DATA_CACHE_KEY = `${SETTINGS_KEY}:cache:data`
export const LEGACY_API_CACHE_KEY = `${SETTINGS_KEY}:cache:apiData`
export const LEGACY_AUTH_KEY = `${SETTINGS_KEY}:auth`

export function passwordKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:pwd:${id}`
}

export function authKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:auth:${id}`
}

export function dataCacheKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:cache:data:${id}`
}

// ==================== 类型定义 ====================

export type TelecomAccountMeta = {
  id: string
  mobile: string
  name: string
  deviceID: string
}

export type TelecomAccount = TelecomAccountMeta & {
  password: string
}

export type CacheMode = "auto" | "network_only" | "cache_only"

export type CacheConfig = {
  enabled: boolean
  mode: CacheMode
  ttlPolicy: "auto" | "fixed"
  ttlMinutesFixed: number
  allowStaleOnError: boolean
  maxStaleMinutes: number
}

export type UiSettings = {
  showRemainRatio: boolean
  mediumUseThreeCard: boolean
  smallMiniBarUseTotalFlow: boolean
  includeDirectionalInTotal: boolean
}

export type ChinaTelecomSettings = UiSettings & {
  refreshInterval: number
  cache: CacheConfig
}

export const REFRESH_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "15 分钟", value: 15 },
  { label: "30 分钟", value: 30 },
  { label: "1 小时", value: 60 },
  { label: "2 小时", value: 120 },
  { label: "3 小时", value: 180 },
  { label: "6 小时", value: 360 },
  { label: "12 小时", value: 720 },
  { label: "24 小时", value: 1440 },
]

export const DEFAULT_UI: UiSettings = {
  showRemainRatio: true,
  mediumUseThreeCard: false,
  smallMiniBarUseTotalFlow: false,
  includeDirectionalInTotal: true,
}

export const defaultChinaTelecomSettings: ChinaTelecomSettings = {
  ...DEFAULT_UI,
  refreshInterval: 180,
  cache: {
    enabled: true,
    mode: "auto",
    ttlPolicy: "auto",
    ttlMinutesFixed: 60,
    allowStaleOnError: true,
    maxStaleMinutes: 1440,
  },
}

// ==================== 设置归一化与读写 ====================

export function resolveRefreshInterval(v: unknown, fallback = 180): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.max(5, Math.floor(n))
}

export function pickUiSettings(src?: Partial<UiSettings>): UiSettings {
  const s = src || {}
  return {
    showRemainRatio: typeof s.showRemainRatio === "boolean" ? s.showRemainRatio : DEFAULT_UI.showRemainRatio,
    mediumUseThreeCard: typeof s.mediumUseThreeCard === "boolean" ? s.mediumUseThreeCard : DEFAULT_UI.mediumUseThreeCard,
    smallMiniBarUseTotalFlow:
      typeof s.smallMiniBarUseTotalFlow === "boolean"
        ? s.smallMiniBarUseTotalFlow
        : DEFAULT_UI.smallMiniBarUseTotalFlow,
    includeDirectionalInTotal:
      typeof s.includeDirectionalInTotal === "boolean"
        ? s.includeDirectionalInTotal
        : DEFAULT_UI.includeDirectionalInTotal,
  }
}

export function computeEffectiveTtlMinutes(cache: CacheConfig, refreshIntervalMinutes: number): number {
  const refreshMin = resolveRefreshInterval(refreshIntervalMinutes, defaultChinaTelecomSettings.refreshInterval)
  const fixedMin = Math.max(5, Number(cache?.ttlMinutesFixed) || defaultChinaTelecomSettings.cache.ttlMinutesFixed)
  return cache?.ttlPolicy === "fixed" ? fixedMin : refreshMin
}

export function normalizeCacheConfig(cfg: any, refreshIntervalMinutes: number): CacheConfig {
  const d = defaultChinaTelecomSettings.cache
  const enabled = typeof cfg?.enabled === "boolean" ? cfg.enabled : d.enabled
  const modeRaw = String(cfg?.mode ?? d.mode)
  const mode: CacheMode =
    modeRaw === "auto" || modeRaw === "network_only" || modeRaw === "cache_only" ? modeRaw : d.mode
  const ttlPolicy: "auto" | "fixed" = cfg?.ttlPolicy === "fixed" ? "fixed" : "auto"
  const ttlFixed = Math.max(5, Number(cfg?.ttlMinutesFixed ?? d.ttlMinutesFixed) || d.ttlMinutesFixed)
  const ttlMinutes = Math.max(5, ttlPolicy === "fixed" ? ttlFixed : resolveRefreshInterval(refreshIntervalMinutes, d.ttlMinutesFixed))
  const allowStaleOnError =
    typeof cfg?.allowStaleOnError === "boolean" ? cfg.allowStaleOnError : d.allowStaleOnError
  const maxStaleRaw = Math.max(5, Number(cfg?.maxStaleMinutes ?? d.maxStaleMinutes) || d.maxStaleMinutes)
  const maxStaleMinutes = allowStaleOnError ? Math.max(ttlMinutes, maxStaleRaw) : maxStaleRaw

  return {
    enabled,
    mode,
    ttlPolicy,
    ttlMinutesFixed: ttlFixed,
    allowStaleOnError,
    maxStaleMinutes,
  }
}

export function loadChinaTelecomSettings(): ChinaTelecomSettings {
  const raw = safeGetObject<Record<string, any> | null>(SETTINGS_KEY, null)
  const refreshInterval = resolveRefreshInterval(raw?.refreshInterval, defaultChinaTelecomSettings.refreshInterval)
  const ui = pickUiSettings(raw ?? undefined)
  const cache = normalizeCacheConfig(raw?.cache, refreshInterval)

  return {
    ...ui,
    refreshInterval,
    cache,
  }
}

export function saveChinaTelecomSettings(next: ChinaTelecomSettings) {
  const normalized: ChinaTelecomSettings = {
    ...pickUiSettings(next),
    refreshInterval: resolveRefreshInterval(next.refreshInterval, defaultChinaTelecomSettings.refreshInterval),
    cache: normalizeCacheConfig(next.cache, next.refreshInterval),
  }
  safeSet(SETTINGS_KEY, normalized)
}

export function readFullscreenPref(defaultValue = true): boolean {
  return safeGetBoolean(FULLSCREEN_KEY, defaultValue)
}

export function saveFullscreenPref(value: boolean) {
  safeSetBoolean(FULLSCREEN_KEY, value)
}

// ==================== 多账号管理与旧版平滑迁移 ====================

function generateAccountId(): string {
  return `acct_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

function sanitizeAccountMetaList(raw: unknown): TelecomAccountMeta[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: TelecomAccountMeta[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const id = String((item as any).id ?? "").trim()
    const mobile = String((item as any).mobile ?? "").trim()
    if (!id || !mobile || seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      mobile,
      name: String((item as any).name ?? "").trim(),
      deviceID: String((item as any).deviceID ?? "").trim(),
    })
  }
  return out
}

/** 自动将 v1.0～v1.5 存在 Storage 里的单账号平滑迁移至多账号 + Keychain，清除明文密码残留 */
function ensureMigratedAccounts(): TelecomAccountMeta[] {
  const stored = safeGetObject<unknown>(ACCOUNTS_KEY, null)
  if (Array.isArray(stored)) {
    return sanitizeAccountMetaList(stored)
  }

  const rawSettings = safeGetObject<Record<string, any> | null>(SETTINGS_KEY, null)
  const legacyMobile = String(rawSettings?.mobile ?? "").trim()
  const legacyPassword = String(rawSettings?.password ?? "").trim()
  const legacyDeviceID = String(rawSettings?.deviceID ?? "").trim()

  const migrated: TelecomAccountMeta[] = []
  if (legacyMobile) {
    const id = "acct_1"
    migrated.push({
      id,
      mobile: legacyMobile,
      name: "",
      deviceID: legacyDeviceID,
    })
    if (legacyPassword) {
      safeKeychainSet(passwordKeyForAccount(id), legacyPassword)
    }
  }

  safeSetObject(ACCOUNTS_KEY, migrated)

  // 清除旧版 Storage 明文账号字段与未绑定账号的登录态
  if (rawSettings && ("mobile" in rawSettings || "password" in rawSettings || "deviceID" in rawSettings || "cacheScopeKey" in rawSettings)) {
    saveChinaTelecomSettings(loadChinaTelecomSettings())
  }
  safeRemove(LEGACY_AUTH_KEY)

  return migrated
}

export function loadTelecomAccounts(): TelecomAccount[] {
  const list = ensureMigratedAccounts()
  return list.map((meta) => ({
    ...meta,
    password: safeKeychainGet(passwordKeyForAccount(meta.id)),
  }))
}

export function upsertTelecomAccount(input: {
  id?: string
  mobile: string
  password: string
  name?: string
  deviceID?: string
}): { account: TelecomAccount; credentialChanged: boolean } {
  const list = ensureMigratedAccounts()
  const mobile = String(input.mobile ?? "").trim()
  const password = String(input.password ?? "").trim()
  const name = String(input.name ?? "").trim()
  const deviceID = String(input.deviceID ?? "").trim()

  const existingIdx = input.id ? list.findIndex((a) => a.id === input.id) : -1
  const existing = existingIdx >= 0 ? list[existingIdx] : undefined
  const id = existing ? existing.id : generateAccountId()
  const prevPassword = existing ? safeKeychainGet(passwordKeyForAccount(id)) : ""

  const credentialChanged =
    !existing ||
    existing.mobile !== mobile ||
    existing.deviceID !== deviceID ||
    prevPassword !== password

  const nextMeta: TelecomAccountMeta = { id, mobile, name, deviceID }
  const nextList = existingIdx >= 0 ? list.map((a, i) => (i === existingIdx ? nextMeta : a)) : [...list, nextMeta]

  safeKeychainSet(passwordKeyForAccount(id), password)
  safeSetObject(ACCOUNTS_KEY, nextList)

  return {
    account: { ...nextMeta, password },
    credentialChanged,
  }
}

export function removeTelecomAccount(id: string) {
  const list = ensureMigratedAccounts().filter((a) => a.id !== id)
  safeSetObject(ACCOUNTS_KEY, list)
  safeKeychainRemove(passwordKeyForAccount(id))
  safeKeychainRemove(authKeyForAccount(id))
  safeRemove(dataCacheKeyForAccount(id))
}

/**
 * 解析桌面小组件「参数」对应的账号：
 * - 留空：默认第 1 个账号
 * - 阿拉伯数字序号（1 起算，如 "1"、"2"）：返回对应序号账号
 * - 完整手机号 / 后四位尾号 / 账号备注名：返回匹配账号
 */
export function resolveAccountForWidget(
  accounts: TelecomAccount[],
  rawParam?: string | null,
): { account: TelecomAccount | null; reason: "ok" | "empty" | "not_found" } {
  if (!accounts.length) {
    return { account: null, reason: "empty" }
  }
  const normalized = String(rawParam ?? "")
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .trim()

  if (!normalized) {
    return { account: accounts[0], reason: "ok" }
  }

  // 1) 纯数字且长度 <= 3：按 1 基序号匹配
  if (/^\d{1,3}$/.test(normalized)) {
    const idx = parseInt(normalized, 10)
    if (idx >= 1 && idx <= accounts.length) {
      return { account: accounts[idx - 1], reason: "ok" }
    }
    return { account: null, reason: "not_found" }
  }

  // 2) 精确手机号匹配
  const exactMobile = accounts.find((a) => a.mobile === normalized)
  if (exactMobile) return { account: exactMobile, reason: "ok" }

  // 3) 备注名匹配（不区分大小写）
  const lower = normalized.toLowerCase()
  const byName = accounts.find((a) => a.name && a.name.toLowerCase() === lower)
  if (byName) return { account: byName, reason: "ok" }

  // 4) 手机号后 4 位尾号匹配（唯一命中时生效）
  if (/^\d{4}$/.test(normalized)) {
    const tailMatches = accounts.filter((a) => a.mobile.endsWith(normalized))
    if (tailMatches.length === 1) return { account: tailMatches[0], reason: "ok" }
  }

  return { account: null, reason: "not_found" }
}
