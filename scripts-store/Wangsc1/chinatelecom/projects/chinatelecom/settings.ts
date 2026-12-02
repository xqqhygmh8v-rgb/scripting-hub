// settings.ts — 中国电信配置读写、默认值与归一化

import { safeGetBoolean, safeGetObject, safeSet, safeSetBoolean } from "./storage"

export const APP_VERSION = "1.2.0"

export const SETTINGS_KEY = "china_telecom"
export const FULLSCREEN_KEY = `${SETTINGS_KEY}:ui:fullscreenPref`
export const DATA_CACHE_KEY = `${SETTINGS_KEY}:cache:data`
export const API_CACHE_KEY = `${SETTINGS_KEY}:cache:apiData`
export const AUTH_KEY = `${SETTINGS_KEY}:auth`

export type CacheMode = "auto" | "network_only" | "cache_only"

export type CacheConfig = {
  enabled: boolean
  mode: CacheMode
  ttlPolicy: "auto" | "fixed"
  ttlMinutesFixed: number
  allowStaleOnError: boolean
  maxStaleMinutes: number
  allowStaleOnKeyMismatch: boolean
}

export type SmallCardStyle =
  | "ProgressList"
  | "CompactList"
  | "BalanceFocus"
  | "DualGauges"
  | "TripleRows"
  | "IconCells"
  | "DualList"
  | "TextList"
  | "summary"

export type MediumStyleKey = "ModernCard" | "FullRing" | "DialRing"

export type UiSettings = {
  showRemainRatio: boolean
  mediumStyle: MediumStyleKey
  mediumUseThreeCard: boolean
  smallCardStyle: SmallCardStyle
  smallMiniBarUseTotalFlow: boolean
  includeDirectionalInTotal: boolean
}

export type ChinaTelecomSettings = UiSettings & {
  mobile: string
  password: string
  deviceID: string
  refreshInterval: number
  cacheScopeKey: string
  cache: CacheConfig
}

export const SMALL_STYLE_OPTIONS: Array<{ key: SmallCardStyle; label: string; desc: string }> = [
  { key: "ProgressList", label: "进度清单", desc: "话费大数字 + 流量/语音进度条（推荐）" },
  { key: "CompactList", label: "紧凑清单", desc: "话费主标题 + 简洁数据列表" },
  { key: "BalanceFocus", label: "余额主卡", desc: "顶部余额卡片 + 底部双指标格" },
  { key: "DualGauges", label: "双环仪表", desc: "顶部余额 + 流量/语音双圆环" },
  { key: "TripleRows", label: "三条信息卡", desc: "话费 / 流量 / 语音三张独立卡片" },
  { key: "IconCells", label: "圆标信息卡", desc: "彩色圆形图标 + 数值行" },
  { key: "DualList", label: "上余额下列表", desc: "余额卡与详细余量列表分区" },
  { key: "TextList", label: "极简清单", desc: "高信息密度清爽排版" },
  { key: "summary", label: "话费摘要", desc: "居中大字号话费与品牌卡片" },
]

export const MEDIUM_STYLE_OPTIONS: Array<{ key: MediumStyleKey; label: string; desc: string }> = [
  { key: "ModernCard", label: "现代仪表卡", desc: "左侧话费主卡 + 右侧进度条面板（推荐）" },
  { key: "FullRing", label: "全圆环", desc: "三/四格等宽环形容量仪表" },
  { key: "DialRing", label: "仪表盘", desc: "三/四格开口刻度仪表盘" },
]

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

const VALID_SMALL_STYLES = new Set<string>(SMALL_STYLE_OPTIONS.map((o) => o.key))
const VALID_MEDIUM_STYLES = new Set<string>(MEDIUM_STYLE_OPTIONS.map((o) => o.key))

export const DEFAULT_UI: UiSettings = {
  showRemainRatio: true,
  mediumStyle: "ModernCard",
  mediumUseThreeCard: false,
  smallCardStyle: "ProgressList",
  smallMiniBarUseTotalFlow: false,
  includeDirectionalInTotal: true,
}

export const defaultChinaTelecomSettings: ChinaTelecomSettings = {
  ...DEFAULT_UI,
  mobile: "",
  password: "",
  deviceID: "",
  refreshInterval: 180,
  cacheScopeKey: "",
  cache: {
    enabled: true,
    mode: "auto",
    ttlPolicy: "auto",
    ttlMinutesFixed: 360,
    allowStaleOnError: true,
    maxStaleMinutes: 1440,
    allowStaleOnKeyMismatch: true,
  },
}

export function resolveRefreshInterval(v: unknown, fallback = 180): number {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return Math.max(5, Math.floor(n))
}

export function pickUiSettings(src?: Partial<UiSettings> & { smallCardStyle?: string; mediumStyle?: string }): UiSettings {
  const s = src || {}
  const smallRaw = typeof s.smallCardStyle === "string" ? s.smallCardStyle : ""
  const medRaw = typeof s.mediumStyle === "string" ? s.mediumStyle : ""
  return {
    showRemainRatio: typeof s.showRemainRatio === "boolean" ? s.showRemainRatio : DEFAULT_UI.showRemainRatio,
    mediumStyle: VALID_MEDIUM_STYLES.has(medRaw) ? (medRaw as MediumStyleKey) : DEFAULT_UI.mediumStyle,
    mediumUseThreeCard: typeof s.mediumUseThreeCard === "boolean" ? s.mediumUseThreeCard : DEFAULT_UI.mediumUseThreeCard,
    smallCardStyle: VALID_SMALL_STYLES.has(smallRaw) ? (smallRaw as SmallCardStyle) : DEFAULT_UI.smallCardStyle,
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

export function normalizeCacheConfig(cfg: any, refreshIntervalMinutes: number): CacheConfig {
  const d = defaultChinaTelecomSettings.cache
  const enabled = typeof cfg?.enabled === "boolean" ? cfg.enabled : d.enabled
  const modeRaw = String(cfg?.mode ?? d.mode)
  const mode: CacheMode =
    modeRaw === "auto" || modeRaw === "network_only" || modeRaw === "cache_only" ? modeRaw : d.mode
  const ttlPolicy: "auto" | "fixed" = cfg?.ttlPolicy === "fixed" ? "fixed" : "auto"
  const ttlFixed = Math.max(240, Number(cfg?.ttlMinutesFixed ?? d.ttlMinutesFixed) || d.ttlMinutesFixed)
  const ttlMinutes = Math.max(240, ttlPolicy === "fixed" ? ttlFixed : Number(refreshIntervalMinutes) || 0)
  const allowStaleOnError =
    typeof cfg?.allowStaleOnError === "boolean" ? cfg.allowStaleOnError : d.allowStaleOnError
  const allowStaleOnKeyMismatch =
    typeof cfg?.allowStaleOnKeyMismatch === "boolean"
      ? cfg.allowStaleOnKeyMismatch
      : d.allowStaleOnKeyMismatch
  const maxStaleRaw = Math.max(1, Number(cfg?.maxStaleMinutes ?? d.maxStaleMinutes) || d.maxStaleMinutes)
  const maxStaleMinutes = allowStaleOnError ? Math.max(ttlMinutes, maxStaleRaw) : maxStaleRaw

  return {
    enabled,
    mode,
    ttlPolicy,
    ttlMinutesFixed: ttlFixed,
    allowStaleOnError,
    maxStaleMinutes,
    allowStaleOnKeyMismatch,
  }
}

export function loadChinaTelecomSettings(): ChinaTelecomSettings {
  const raw = safeGetObject<Partial<ChinaTelecomSettings> | null>(SETTINGS_KEY, null)
  const base: ChinaTelecomSettings = {
    ...defaultChinaTelecomSettings,
    ...(raw || {}),
  }
  const refreshInterval = resolveRefreshInterval(raw?.refreshInterval, defaultChinaTelecomSettings.refreshInterval)
  const ui = pickUiSettings(base)
  const cache = normalizeCacheConfig(base.cache, refreshInterval)

  return {
    ...base,
    ...ui,
    mobile: String(base.mobile ?? "").trim(),
    password: String(base.password ?? "").trim(),
    deviceID: String(base.deviceID ?? "").trim(),
    refreshInterval,
    cacheScopeKey: String(base.cacheScopeKey ?? "").trim(),
    cache,
  }
}

export function saveChinaTelecomSettings(next: ChinaTelecomSettings) {
  safeSet(SETTINGS_KEY, next)
}

export function readFullscreenPref(defaultValue = true): boolean {
  return safeGetBoolean(FULLSCREEN_KEY, defaultValue)
}

export function saveFullscreenPref(value: boolean) {
  safeSetBoolean(FULLSCREEN_KEY, value)
}
