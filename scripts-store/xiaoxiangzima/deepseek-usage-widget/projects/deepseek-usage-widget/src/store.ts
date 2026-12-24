/**
 * 本机持久化封装：
 * - 网页令牌 userToken 与 API Key 只存 iOS Keychain（synchronizable:false + first_unlock_this_device），
 *   供解锁后后台小组件刷新读取，且不开启 iCloud 同步、其他脚本无法读取。
 * - 非敏感偏好、上次成功快照与运行状态存脚本私有 Storage。
 */

import { emptySummarySkeleton, type DeepSeekSummary } from "./model"

const PREFS_KEY = "ds.prefs.v1"
const SNAPSHOT_KEY = "ds.snapshot.v1"
const STATE_KEY = "ds.state.v1"

const WEB_TOKEN_KC = "ds.platform.userToken"
const API_KEY_KC = "ds.platform.apiKey"

const KC_OPTS = { synchronizable: false, accessibility: "first_unlock_this_device" as const }

export type WidgetBgTheme = "day" | "auto" | "light" | "warm" | "dark"

export const BG_THEME_OPTIONS: ReadonlyArray<{ value: WidgetBgTheme; label: string }> = [
  { value: "day", label: "时段焕彩" },
  { value: "auto", label: "跟随系统" },
  { value: "light", label: "晨雾蓝白" },
  { value: "warm", label: "蜜桃暖白" },
  { value: "dark", label: "深海蓝黑" },
]

export function isWidgetBgTheme(v: unknown): v is WidgetBgTheme {
  return v === "day" || v === "auto" || v === "light" || v === "warm" || v === "dark"
}

export interface WidgetPrefs {
  /** 请求系统再次刷新的间隔（分钟），实际触发由 iOS WidgetKit 调度决定 */
  refreshMinutes: number
  /** 大号组件是否展示本月 Top 模型明细 */
  showTopModels: boolean
  /** 是否在余额下方展示充值/赠金比例条 */
  showWalletBar: boolean
  /** 小组件背景风格：时段焕彩（默认）/ 跟随系统 / 晨雾蓝白 / 蜜桃暖白 / 深海蓝黑 */
  bgTheme: WidgetBgTheme
}

export interface RuntimeState {
  lastAttemptAt: number
  lastSuccessAt: number
  lastError: string
  webTokenStatus: "unset" | "valid" | "expired" | "error"
}

function storage(): typeof Storage | null {
  return typeof Storage !== "undefined" ? Storage : null
}

function keychain(): typeof Keychain | null {
  return typeof Keychain !== "undefined" ? Keychain : null
}

export function readJson<T>(key: string): T | null {
  try {
    const st = storage()
    if (!st || typeof st.get !== "function") return null
    const raw = st.get<T>(key)
    if (raw == null) return null
    if (typeof raw === "string") {
      const t = raw.trim()
      return t ? (JSON.parse(t) as T) : null
    }
    if (typeof raw === "object") return raw
    return null
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    const st = storage()
    if (!st || typeof st.set !== "function") return false
    st.set(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function removeStorageKey(key: string) {
  try {
    const st = storage()
    if (st && typeof st.remove === "function") st.remove(key)
  } catch {
    // 忽略清理异常
  }
}

export function loadPrefs(): WidgetPrefs {
  const raw = readJson<Partial<WidgetPrefs>>(PREFS_KEY) || {}
  const minutes = [30, 60, 120, 180].includes(Number(raw.refreshMinutes)) ? Number(raw.refreshMinutes) : 60
  return {
    refreshMinutes: minutes,
    showTopModels: raw.showTopModels !== false,
    showWalletBar: raw.showWalletBar !== false,
    bgTheme: isWidgetBgTheme(raw.bgTheme) ? raw.bgTheme : "day",
  }
}

export function savePrefs(prefs: WidgetPrefs): void {
  writeJson(PREFS_KEY, prefs)
}

export function loadSnapshot(): DeepSeekSummary | null {
  const raw = readJson<DeepSeekSummary>(SNAPSHOT_KEY)
  if (!raw || typeof raw !== "object" || typeof raw.totalBalance !== "number" || !Number.isFinite(raw.totalBalance)) return null
  const scope = raw.usageScope === "balanceOnly" ? "balanceOnly" : "platform"
  const base = emptySummarySkeleton(String(raw.currency || "CNY"), scope, Number(raw.updatedAt) || Date.now())
  const merged: DeepSeekSummary = { ...base, ...raw, usageScope: scope }
  const bases: DeepSeekSummary["runwayBasis"][] = ["last7d", "monthAvg", "noUsage", "balanceOnly", "unavailable"]
  if (!bases.includes(merged.runwayBasis)) merged.runwayBasis = scope === "balanceOnly" ? "balanceOnly" : "unavailable"
  return merged
}

export function saveSnapshot(summary: DeepSeekSummary): void {
  writeJson(SNAPSHOT_KEY, summary)
}

export function loadState(): RuntimeState {
  const s = readJson<Partial<RuntimeState>>(STATE_KEY) || {}
  return {
    lastAttemptAt: Number(s.lastAttemptAt) || 0,
    lastSuccessAt: Number(s.lastSuccessAt) || 0,
    lastError: typeof s.lastError === "string" ? s.lastError : "",
    webTokenStatus: s.webTokenStatus === "valid" || s.webTokenStatus === "expired" || s.webTokenStatus === "error" ? s.webTokenStatus : (getWebToken() ? "valid" : "unset"),
  }
}

export function saveState(patch: Partial<RuntimeState>): void {
  const next = { ...loadState(), ...patch }
  writeJson(STATE_KEY, next)
}

function kcGet(key: string): string {
  try {
    const kc = keychain()
    if (!kc || typeof kc.get !== "function") return ""
    const v = kc.get(key, { synchronizable: false })
    return typeof v === "string" ? v : ""
  } catch {
    return ""
  }
}

function kcSet(key: string, value: string): boolean {
  try {
    const kc = keychain()
    if (!kc || typeof kc.set !== "function") return false
    return kc.set(key, value, KC_OPTS) === true
  } catch {
    return false
  }
}

function kcRemove(key: string) {
  try {
    const kc = keychain()
    if (kc && typeof kc.remove === "function") kc.remove(key, { synchronizable: false })
  } catch {
    // 忽略删除异常
  }
}

export function getWebToken(): string {
  return kcGet(WEB_TOKEN_KC)
}

export function saveWebToken(token: string): void {
  if (!token) throw new Error("网页令牌为空，未写入")
  if (!kcSet(WEB_TOKEN_KC, token)) throw new Error("钥匙串写入失败，请检查系统钥匙串权限后重试")
}

export function getApiKey(): string {
  return kcGet(API_KEY_KC)
}

export function saveApiKey(key: string): void {
  if (!key) throw new Error("API Key 为空，未写入")
  if (!kcSet(API_KEY_KC, key)) throw new Error("钥匙串写入失败，请检查系统钥匙串权限后重试")
}

export function removeWebToken(): void {
  kcRemove(WEB_TOKEN_KC)
}

export function removeApiKey(): void {
  kcRemove(API_KEY_KC)
}

/** 清除全部凭证、快照与状态（需调用方先通过 Dialog.confirm 二次确认） */
export function clearAllData(): void {
  kcRemove(WEB_TOKEN_KC)
  kcRemove(API_KEY_KC)
  removeStorageKey(SNAPSHOT_KEY)
  removeStorageKey(STATE_KEY)
  removeStorageKey(PREFS_KEY)
}
