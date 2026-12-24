// settings.ts — 多账号管理（密码存 Keychain）、UI 与缓存设置读写及旧版平滑迁移

import {
  readStoredObject,
  migrateKeychainValue,
  safeGetBoolean,
  safeGetObject,
  safeKeychainGet,
  safeKeychainRemove,
  safeKeychainSet,
  safeRemove,
  safeSetBoolean,
  safeSetObject,
} from "./storage"

export const APP_VERSION = "1.11.4"

const SETTINGS_KEY = "china_telecom"
const ACCOUNTS_KEY = `${SETTINGS_KEY}:accounts`
const FULLSCREEN_KEY = `${SETTINGS_KEY}:ui:fullscreenPref`

// 旧版单账号遗留键（仅用于一次性迁移清理）
export const LEGACY_DATA_CACHE_KEY = `${SETTINGS_KEY}:cache:data`
export const LEGACY_API_CACHE_KEY = `${SETTINGS_KEY}:cache:apiData`
export const LEGACY_AUTH_KEY = `${SETTINGS_KEY}:auth`

function passwordKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:pwd:${id}`
}

export function authKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:auth:${id}`
}

export function dataCacheKeyForAccount(id: string): string {
  return `${SETTINGS_KEY}:cache:data:${id}`
}

/** 清洗手机号：转换全角数字，剥离空格、短横线、括号、通讯录双向控制符及 +86/0086 前缀 */
export function sanitizeMobile(raw: unknown): string {
  let s = String(raw ?? "")
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s\-()\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, "")
  if (/^(\+86|0086)1\d{10}$/.test(s)) {
    s = s.replace(/^(\+86|0086)/, "")
  }
  return s
}

// ==================== 类型定义 ====================

type TelecomAccountMeta = {
  secretId?: string
  authEpoch?: string
  deleting?: boolean
  retiredSecret?: string
  revision?: string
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
}

export type ChinaTelecomSettings = UiSettings & {
  unreadable?: boolean
  refreshInterval: number
  cache: CacheConfig
}

export const REFRESH_OPTIONS: Array<{ label: string; value: number }> = [
  { label: "1 小时", value: 60 },
  { label: "2 小时", value: 120 },
  { label: "3 小时", value: 180 },
]

const DEFAULT_UI: UiSettings = {
  showRemainRatio: true,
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
  if (n <= 90) return 60
  if (n <= 150) return 120
  return 180
}

export function pickUiSettings(src?: Partial<UiSettings>): UiSettings {
  const s = src || {}
  return {
    showRemainRatio: typeof s.showRemainRatio === "boolean" ? s.showRemainRatio : DEFAULT_UI.showRemainRatio,
  }
}

export function computeEffectiveTtlMinutes(cache: CacheConfig, refreshIntervalMinutes: number): number {
  const refreshMin = resolveRefreshInterval(refreshIntervalMinutes, defaultChinaTelecomSettings.refreshInterval)
  const fixedMin = Math.max(5, Number(cache?.ttlMinutesFixed) || defaultChinaTelecomSettings.cache.ttlMinutesFixed)
  return cache?.ttlPolicy === "fixed" ? fixedMin : refreshMin
}

export function normalizeCacheConfig(cfg: any, refreshIntervalMinutes: number): CacheConfig {
  const d = defaultChinaTelecomSettings.cache
  const resolvedRefresh = resolveRefreshInterval(refreshIntervalMinutes, defaultChinaTelecomSettings.refreshInterval)
  const enabled = typeof cfg?.enabled === "boolean" ? cfg.enabled : d.enabled
  const modeRaw = String(cfg?.mode ?? d.mode)
  const mode: CacheMode =
    modeRaw === "auto" || modeRaw === "network_only" || modeRaw === "cache_only" ? modeRaw : d.mode
  const ttlPolicy: "auto" | "fixed" = cfg?.ttlPolicy === "fixed" ? "fixed" : "auto"
  const ttlFixed = Math.max(5, Number(cfg?.ttlMinutesFixed ?? d.ttlMinutesFixed) || d.ttlMinutesFixed)
  const ttlMinutes = Math.max(5, ttlPolicy === "fixed" ? ttlFixed : resolvedRefresh)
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
  let raw: Record<string, any> | null
  try {
    raw = readStoredObject(SETTINGS_KEY) as Record<string, any> | null
    const cache = raw?.cache
    if ((raw != null && (typeof raw !== "object" || Array.isArray(raw))) ||
        (cache != null && (typeof cache !== "object" || Array.isArray(cache))) ||
        (cache?.enabled != null && typeof cache.enabled !== "boolean") ||
        (cache?.mode != null && !["auto", "network_only", "cache_only"].includes(cache.mode))) throw new Error()
  } catch {
    return { ...defaultChinaTelecomSettings, unreadable: true,
      cache: { ...defaultChinaTelecomSettings.cache, mode: "cache_only" } }
  }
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
  if (next.unreadable) throw new Error("暂时无法读取设置，请重新打开脚本")
  const refreshInterval = resolveRefreshInterval(next.refreshInterval, defaultChinaTelecomSettings.refreshInterval)
  const normalized: ChinaTelecomSettings = {
    ...pickUiSettings(next),
    refreshInterval,
    cache: normalizeCacheConfig(next.cache, refreshInterval),
  }
  if (!safeSetObject(SETTINGS_KEY, normalized)) throw new Error("设置保存失败，请重试")
}

export function readFullscreenPref(defaultValue = true): boolean {
  return safeGetBoolean(FULLSCREEN_KEY, defaultValue)
}

export function saveFullscreenPref(value: boolean) {
  return safeSetBoolean(FULLSCREEN_KEY, value)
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
    const mobile = sanitizeMobile((item as any).mobile)
    if (!id || !mobile || seen.has(id)) continue
    seen.add(id)
    out.push({
      id,
      secretId: String(item.secretId || id),
      authEpoch: String(item.authEpoch || ""),
      deleting: item.deleting === true,
      retiredSecret: String(item.retiredSecret || ""),
      revision: String(item.revision || ""),
      mobile,
      name: String((item as any).name ?? "").trim(),
      deviceID: String((item as any).deviceID ?? "").trim(),
    })
  }
  return out
}

function writeAccounts(list: TelecomAccountMeta[]) {
  if (!safeSetObject(ACCOUNTS_KEY, list)) throw new Error("账号列表写入失败，请重试")
  let stored: unknown
  try { stored = readStoredObject(ACCOUNTS_KEY) } catch { stored = readStoredObject(ACCOUNTS_KEY) }
  if (!Array.isArray(stored) || stored.length !== list.length || list.some((a, i) => {
    const b = stored[i]
    return !b || b.id !== a.id || b.mobile !== a.mobile || b.name !== a.name || b.deviceID !== a.deviceID ||
      b.secretId !== a.secretId || b.revision !== a.revision || b.authEpoch !== a.authEpoch ||
      b.deleting !== a.deleting || b.retiredSecret !== a.retiredSecret
  })) throw new Error("无法确认账号已保存，请重新打开设置检查")
}

function ensureMigratedAccounts(): TelecomAccountMeta[] {
  const stored = readStoredObject(ACCOUNTS_KEY)
  if (stored != null && !Array.isArray(stored)) throw new Error("账号列表异常，未覆盖原有数据")
  const list = sanitizeAccountMetaList(stored)
  if (Array.isArray(stored) && list.length !== stored.length) throw new Error("账号列表不完整，未覆盖原有数据")
  const raw = readStoredObject(SETTINGS_KEY) as Record<string, unknown> | null
  const mobile = sanitizeMobile(raw?.mobile)
  const password = String(raw?.password ?? "").trim()
  if (!mobile && !password) return list
  if (!mobile) throw new Error("旧版账号缺少手机号码，已保留原配置")

  const existing = list.find((a) => a.mobile === mobile)
  const id = existing?.id ?? (list.some((a) => a.id === "acct_1") ? generateAccountId() : "acct_1")
  const key = passwordKeyForAccount(existing?.secretId || id)
  const savedPassword = safeKeychainGet(key)
  if (password && savedPassword && savedPassword !== password) {
    throw new Error("新旧凭据不一致，已保留原配置，请先核对账号")
  }
  if (password && !savedPassword && !migrateKeychainValue(key, password)) {
    throw new Error("Keychain 暂不可用，旧版账号已保留，请解锁后重试")
  }
  if (!existing) {
    list.push({ id, mobile, name: "", deviceID: String(raw?.deviceID ?? "").trim() })
    writeAccounts(list)
  }
  if (password && safeKeychainGet(key) !== password) throw new Error("凭据核验失败，已保留原配置")
  const migrated = loadChinaTelecomSettings()
  if (migrated.unreadable || !safeSetObject(SETTINGS_KEY, migrated)) throw new Error("旧版账号迁移未完成，请重试")
  safeRemove(LEGACY_AUTH_KEY)
  return list
}

export function loadTelecomAccounts(): TelecomAccount[] {
  const list = ensureMigratedAccounts()
  for (const meta of list) {
    if (meta.retiredSecret && !meta.deleting) retirePassword(meta.retiredSecret, list)
  }
  return list.map((meta) => ({
    ...meta,
    password: meta.deleting ? "" : safeKeychainGet(passwordKeyForAccount(meta.secretId || meta.id)),
  }))
}

export function isCurrentAccount(account: TelecomAccount): boolean {
  const list = sanitizeAccountMetaList(safeGetObject(ACCOUNTS_KEY, null))
  return list.some((a) => !a.deleting && a.id === account.id && a.mobile === account.mobile &&
    (a.revision || "") === (account.revision || ""))
}

export function invalidateAccountRequests(includeAuth: boolean) {
  const list = ensureMigratedAccounts()
  writeAccounts(list.map((a) => ({ ...a, revision: generateAccountId(),
    authEpoch: includeAuth ? generateAccountId() : a.authEpoch })))
}

export function saveVerifiedAccount(input: TelecomAccount): TelecomAccount {
  const list = ensureMigratedAccounts()
  const existing = list.find((a) => a.id === input.id)
  if (input.id && (!existing || existing.deleting || (existing.revision || "") !== (input.revision || ""))) {
    throw new Error("账号已经变更，请返回列表重试")
  }
  if (list.some((a) => a.mobile === input.mobile && a.id !== input.id)) throw new Error("该手机号码已存在")
  const id = existing?.id || generateAccountId()
  const previous = existing?.secretId || id
  if (existing?.retiredSecret && !retirePassword(existing.retiredSecret, list)) {
    throw new Error("上次凭据清理未完成，请解锁后重试")
  }
  // 先写入独立凭据，索引保存成功前不修改旧密码。
  const secretId = existing ? generateAccountId() : id
  if (!safeKeychainSet(passwordKeyForAccount(secretId), input.password)) {
    throw new Error("无法安全保存服务密码，请解锁设备后重试")
  }
  const meta = { id, secretId, retiredSecret: existing ? previous : "", revision: generateAccountId(), mobile: input.mobile, name: input.name, deviceID: input.deviceID }
  const next = existing ? list.map((a) => a.id === id ? meta : a) : [...list, meta]
  try {
    writeAccounts(next)
  } catch (e) {
    const stored = safeGetObject<TelecomAccountMeta[] | null>(ACCOUNTS_KEY, null)
    if (!Array.isArray(stored)) throw new Error("无法确认保存结果，请重新打开设置核对")
    const committed = stored.find((a) => a?.id === id && a.secretId === secretId && a.revision === meta.revision)
    if (!committed) {
      retirePassword(secretId, stored)
      throw e
    }
    if (committed.mobile !== meta.mobile || committed.deviceID !== meta.deviceID || committed.name !== meta.name) throw e
  }
  if (existing) retirePassword(previous, next)
  return { ...meta, password: input.password }
}

function retirePassword(id: string, accounts: TelecomAccountMeta[]) {
  return !accounts.some(a => (a.secretId || a.id) === id) && safeKeychainRemove(passwordKeyForAccount(id))
}

export function removeTelecomAccount(account: TelecomAccount, cleanup?: () => boolean) {
  const list = ensureMigratedAccounts()
  const current = list.find(a => a.id === account.id)
  if (!current || current.mobile !== account.mobile || (current.secretId || current.id) !== (account.secretId || account.id) ||
      (!current.deleting && !isCurrentAccount(account))) throw new Error("账号已经变更，请重新打开设置")
  if (!current.deleting) {
    current.deleting = true
    current.revision = generateAccountId()
    writeAccounts(list)
  }
  const rest = list.filter(a => a.id !== current.id)
  const cleared = cleanup?.() ?? true
  const removed = retirePassword(current.secretId || current.id, rest)
  const retired = !current.retiredSecret || retirePassword(current.retiredSecret, list)
  if (!cleared || !removed || !retired) throw new Error("部分数据未能清除，账号已停用。请解锁设备后再次删除此账号")
  writeAccounts(rest)
}

/**
 * 解析桌面小组件「参数」对应的账号：
 * - 留空：默认第 1 个账号
 * - 阿拉伯数字序号（1 起算，如 "1"、"2"）：返回对应序号账号
 * - 完整手机号（支持带空格/+86）/ 后四位尾号 / 账号备注名：返回匹配账号
 */
export function resolveAccountForWidget(
  accounts: TelecomAccount[],
  rawParam?: string | null,
): { account: TelecomAccount | null; reason: "ok" | "empty" | "not_found" | "ambiguous" } {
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

  // 同一输入同时命中不同账号的备注与号码时，不隐式切换账号。
  const cleanedMobile = sanitizeMobile(normalized)
  const tail = /^\d{4}$/.test(cleanedMobile)
  const lower = normalized.toLowerCase()
  const matches = accounts.filter(a => {
    const mobile = sanitizeMobile(a.mobile)
    return (a.name && a.name.toLowerCase() === lower) || (tail && mobile.endsWith(cleanedMobile)) ||
      (cleanedMobile.length >= 7 && mobile === cleanedMobile)
  })
  if (matches.length === 1) return { account: matches[0], reason: "ok" }
  return { account: null, reason: matches.length ? "ambiguous" : "not_found" }
}
