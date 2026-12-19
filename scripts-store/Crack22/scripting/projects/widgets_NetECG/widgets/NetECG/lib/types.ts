// NetECG · 类型与常量

export const VERSION = "0.1.2"
export const APP_NAME = "NetECG"

export const K_SNAPSHOT = "netecg.snapshot.v1"
export const K_PREFS = "netecg.prefs.v1"
export const K_LOON = "netecg.loon.v1"

export const MAX_SAMPLES = 90
export const DEFAULT_PORT = 18960

/** 组件与主页面显示窗口（秒） */
export const HERO_WINDOW_SEC = 16
export const WIDGET_WINDOW_SEC = { small: 10, medium: 18, large: 26 }
export const DEMO_MODE = "demo" as const

export type LinkKind = "wifi" | "cellular" | "other" | "none"
export type SourceKind = "live" | "demo"

/** 一次采样：t 毫秒时间戳；d / u 为字节/秒 */
export interface Sample {
  t: number
  d: number
  u: number
}

export interface LoonGroup {
  name: string
  selected: string
}

/** Loon 插件上报的状态 */
export interface LoonInfo {
  at: number
  runningModel?: number
  finalPolicy?: string
  globalProxy?: boolean
  groups?: LoonGroup[]
  version?: string
  /** Scripting 指定的「显示策略组」，Loon 脚本按这个名字回传当前选中项 */
  focusGroup?: string
  focusSelected?: string
  /** 诊断用：Loon getConfig() 的键名 / 原始策略组 */
  debug?: { keys?: string[]; groupsRaw?: string; final?: string }
}

export interface Snapshot {
  v: number
  updatedAt: number
  startedAt: number
  running: boolean
  source: SourceKind
  iface: string
  ifaceLabel: string
  link: LinkKind
  /** 当前速度（字节/秒） */
  down: number
  up: number
  downPeak: number
  upPeak: number
  /** 本次监测累计（字节） */
  totalDown: number
  totalUp: number
  intervalMs: number
  samples: Sample[]
  loon?: LoonInfo | null
  error?: string
}

export interface Prefs {
  /** auto | wifi | cellular | all */
  iface: string
  intervalMs: number
  demo: boolean
  keepAlive: boolean
  liveActivity: boolean
  bridge: boolean
  port: number
  reloadSec: number
  /** Loon 联动显示哪个策略组（"" = 自动） */
  loonGroup: string
}

export const DEFAULT_PREFS: Prefs = {
  iface: "auto",
  intervalMs: 1000,
  demo: false,
  keepAlive: false,
  liveActivity: false,
  bridge: true,
  port: DEFAULT_PORT,
  reloadSec: 30,
  loonGroup: "",
}

export const IFACE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "auto", label: "自动" },
  { value: "wifi", label: "Wi-Fi" },
  { value: "cellular", label: "蜂窝" },
  { value: "all", label: "全部" },
]

export const INTERVAL_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 500, label: "0.5 秒" },
  { value: 1000, label: "1 秒" },
  { value: 2000, label: "2 秒" },
]

export function normalizePrefs(p: any): Prefs {
  const out: Prefs = { ...DEFAULT_PREFS }
  if (p && typeof p === "object") {
    if (typeof p.iface === "string" && ["auto", "wifi", "cellular", "all"].includes(p.iface)) out.iface = p.iface
    if (typeof p.intervalMs === "number" && [500, 1000, 2000].includes(p.intervalMs)) out.intervalMs = p.intervalMs
    if (typeof p.demo === "boolean") out.demo = p.demo
    if (typeof p.keepAlive === "boolean") out.keepAlive = p.keepAlive
    if (typeof p.liveActivity === "boolean") out.liveActivity = p.liveActivity
    if (typeof p.bridge === "boolean") out.bridge = p.bridge
    if (typeof p.port === "number" && p.port >= 1024 && p.port <= 65535) out.port = Math.round(p.port)
    if (typeof p.reloadSec === "number" && p.reloadSec >= 5 && p.reloadSec <= 300) out.reloadSec = Math.round(p.reloadSec)
    if (typeof p.loonGroup === "string") out.loonGroup = p.loonGroup.trim().slice(0, 60)
  }
  return out
}

export function emptySnapshot(prefs: Prefs, now = Date.now()): Snapshot {
  return {
    v: 1,
    updatedAt: now,
    startedAt: now,
    running: false,
    source: prefs.demo ? "demo" : "live",
    iface: prefs.iface,
    ifaceLabel: "",
    link: "none",
    down: 0,
    up: 0,
    downPeak: 0,
    upPeak: 0,
    totalDown: 0,
    totalUp: 0,
    intervalMs: prefs.intervalMs,
    samples: [],
    loon: null,
  }
}
