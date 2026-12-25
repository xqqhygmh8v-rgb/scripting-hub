// 家庭设备看板 2.4 · 共享数据层、纯渐变主题与常规 NAS 多端口探活逻辑
import { FileManager, Notification, Path, Storage, fetch } from "scripting"

export type ProbeMode = "nas-auto" | "http-reachable" | "health-json"
export type DeviceState = "ok" | "degraded" | "unreachable"
export type LatencyTier = "fast" | "normal" | "slow" | "none"
export type WidgetThemeId = "gemini" | "aurora" | "sunset" | "ocean"

export type DeviceConfig = {
  id: string
  name: string
  shortName: string
  subtitle: string
  hostLabel: string
  icon: string
  accent: string
  url: string
  mode: ProbeMode
  timeout?: number
}

export type ProbeSample = {
  ts: number
  state: DeviceState
  latency: number | null
}

export type DeviceResult = {
  config: DeviceConfig
  state: DeviceState
  latency: number | null
  statusCode: number | null
  tier: LatencyTier
  history: ProbeSample[]
  avgLatency: number | null
  minLatency: number | null
  uptimeRate: number | null
}

export type DashboardModel = {
  devices: DeviceResult[]
  checkedAt: number
  onlineCount: number
  totalCount: number
  avgLatency: number | null
  allOffline: boolean
  refreshMinutes: number
  fromCache: boolean
  themeId: WidgetThemeId
}

export type WidgetThemeSpec = {
  id: WidgetThemeId
  name: string
  description: string
  lightColors: string[]
  darkColors: string[]
  primaryTint: string
}

// 纯净平滑渐变色（无圆形装饰图案）
export const WIDGET_THEMES: Record<WidgetThemeId, WidgetThemeSpec> = {
  gemini: {
    id: "gemini",
    name: "星云渐变（默认）",
    description: "柔和蓝紫粉平滑渐变，纯净通透",
    lightColors: ["#D9EAFF", "#E4DDFF", "#F4E2F9"],
    darkColors: ["#0F1830", "#1E1A42", "#2C1D44"],
    primaryTint: "#5B8DEF",
  },
  aurora: {
    id: "aurora",
    name: "极光青蓝",
    description: "清透薄荷青到冰川蓝平滑渐变",
    lightColors: ["#D4F4F0", "#DBEFFF", "#E6E4FF"],
    darkColors: ["#0A212B", "#10283D", "#192042"],
    primaryTint: "#30C8B8",
  },
  sunset: {
    id: "sunset",
    name: "暮色霞光",
    description: "暖杏桃到薰衣草紫平滑渐变",
    lightColors: ["#FFE4D9", "#F7DDF4", "#E2E0FF"],
    darkColors: ["#2C1726", "#2B1B3D", "#191E3A"],
    primaryTint: "#F07878",
  },
  ocean: {
    id: "ocean",
    name: "深海琉璃",
    description: "沉稳钴蓝到靛青平滑渐变",
    lightColors: ["#D5E7FF", "#E0ECFF", "#D0E2FA"],
    darkColors: ["#0A152B", "#122647", "#0D1A35"],
    primaryTint: "#0A84FF",
  },
}

export const WIDGET_THEME_LIST: WidgetThemeSpec[] = [
  WIDGET_THEMES.gemini,
  WIDGET_THEMES.aurora,
  WIDGET_THEMES.sunset,
  WIDGET_THEMES.ocean,
]

export const ICON_PRESETS: { symbol: string; label: string }[] = [
  { symbol: "server.rack", label: "服务器 / NAS" },
  { symbol: "macmini.fill", label: "Mac mini" },
  { symbol: "desktopcomputer", label: "台式机" },
  { symbol: "laptopcomputer", label: "笔记本" },
  { symbol: "wifi.router", label: "路由器" },
  { symbol: "externaldrive.fill", label: "存储硬盘" },
  { symbol: "cpu", label: "开发板 / 软路由" },
  { symbol: "appletv.fill", label: "电视盒子" },
  { symbol: "homepod.fill", label: "智能家居" },
  { symbol: "network", label: "网络设备" },
]

export const ACCENT_PRESETS: { hex: string; label: string }[] = [
  { hex: "#4285F4", label: "星云蓝" },
  { hex: "#9B72CB", label: "极光紫" },
  { hex: "#30B0C7", label: "冰川青" },
  { hex: "#30D158", label: "翡翠绿" },
  { hex: "#FF9F0A", label: "琥珀橙" },
  { hex: "#E26B8A", label: "霞光粉" },
]

// 常规 NAS（绿联 UGOS/UGOS Pro、群晖、飞牛等）常用 HTTP 管理端口
const COMMON_NAS_PORTS = [9999, 80, 5000, 8080, 8000, 9000]

export const STORAGE_KEYS = {
  devices: "homelab_v2_devices",
  history: "homelab_v2_history",
  snapshot: "homelab_v2_snapshot",
  notifyEnabled: "homelab_v2_notify_enabled",
  lastStates: "homelab_v2_last_states",
  theme: "homelab_v2_theme",
  githubRepo: "homelab_v2_github_repo",
} as const

export const APP_VERSION = "2.5.2"
export const DEFAULT_GITHUB_REPO = "zpiz/scripting"
export const SCRIPT_SUBPATH = "scripts/family-device-dashboard"
export const MAX_HISTORY = 12
export const DEFAULT_REFRESH_MINUTES = 10

export const DEFAULT_DEVICES: DeviceConfig[] = [
  {
    id: "nas",
    name: "绿联 NAS",
    shortName: "绿联 NAS",
    subtitle: "NAS 探活",
    hostLabel: "192.168.1.15",
    icon: "server.rack",
    accent: "#4285F4",
    url: "http://192.168.1.15:9999/",
    mode: "nas-auto",
    timeout: 3,
  },
  {
    id: "mac",
    name: "Mac mini",
    shortName: "Mac mini",
    subtitle: "局域网探针",
    hostLabel: "192.168.1.66",
    icon: "macmini.fill",
    accent: "#9B72CB",
    url: "http://192.168.1.66:5000/",
    mode: "http-reachable",
    timeout: 3,
  },
]

function safeGet<T>(key: string, fallback: T): T {
  try {
    const raw = Storage.get<unknown>(key)
    if (raw === undefined || raw === null) return fallback
    if (typeof raw === "string") {
      if (typeof fallback === "string") return raw as unknown as T
      const trimmed = raw.trim()
      if (!trimmed) return fallback
      try {
        return JSON.parse(trimmed) as T
      } catch {
        if (typeof fallback === "boolean") {
          if (trimmed === "true") return true as unknown as T
          if (trimmed === "false") return false as unknown as T
        }
        if (typeof fallback === "number") {
          const num = Number(trimmed)
          if (Number.isFinite(num)) return num as unknown as T
        }
        return fallback
      }
    }
    return raw as T
  } catch {
    return fallback
  }
}

function safeSet<T>(key: string, value: T): void {
  try {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      Storage.set(key, value)
      return
    }
    // 复杂对象/数组先转为 JSON 字符串，避免小组件 Storage 无法直接持久化嵌套结构
    Storage.set(key, JSON.stringify(value))
  } catch {
    // 小组件上下文偶发受限时静默忽略持久化错误
  }
}

function getAppGroupHistoryPath(): string | null {
  try {
    const dir = (FileManager as any)?.appGroupDocumentsDirectory
    if (typeof dir === "string" && dir.length > 0 && typeof Path?.join === "function") {
      return Path.join(dir, "homelab_v2_history.json")
    }
  } catch {
    // 忽略路径解析失败
  }
  return null
}

function readHistoryFromAppGroup(): Record<string, ProbeSample[]> {
  const filePath = getAppGroupHistoryPath()
  if (!filePath) return {}
  try {
    const fm = FileManager as any
    if (typeof fm?.existsSync === "function" && !fm.existsSync(filePath)) return {}
    if (typeof fm?.readAsStringSync === "function") {
      const raw = fm.readAsStringSync(filePath)
      if (typeof raw === "string" && raw.trim()) {
        const parsed = JSON.parse(raw)
        return parsed && typeof parsed === "object" ? parsed : {}
      }
    }
  } catch {
    // 忽略文件读取异常
  }
  return {}
}

function writeHistoryToAppGroup(historyMap: Record<string, ProbeSample[]>): void {
  const filePath = getAppGroupHistoryPath()
  if (!filePath) return
  try {
    const fm = FileManager as any
    if (typeof fm?.writeAsStringSync === "function") {
      fm.writeAsStringSync(filePath, JSON.stringify(historyMap))
    }
  } catch {
    // 忽略文件写入异常
  }
}

function loadHistoryMap(): Record<string, ProbeSample[]> {
  const fromStorage = safeGet<Record<string, ProbeSample[]>>(STORAGE_KEYS.history, {})
  const fromFile = readHistoryFromAppGroup()
  const merged: Record<string, ProbeSample[]> = {}
  const keys = new Set([...Object.keys(fromStorage || {}), ...Object.keys(fromFile || {})])
  for (const key of keys) {
    const sList = Array.isArray(fromStorage?.[key]) ? fromStorage[key] : []
    const fList = Array.isArray(fromFile?.[key]) ? fromFile[key] : []
    // 合并并按时间戳去重排序，保留最近 MAX_HISTORY 条
    const byTs = new Map<number, ProbeSample>()
    for (const item of [...sList, ...fList]) {
      if (item && typeof item.ts === "number") {
        byTs.set(item.ts, item)
      }
    }
    merged[key] = Array.from(byTs.values())
      .sort((a, b) => a.ts - b.ts)
      .slice(-MAX_HISTORY)
  }
  return merged
}

function saveHistoryMap(historyMap: Record<string, ProbeSample[]>): void {
  safeSet(STORAGE_KEYS.history, historyMap)
  writeHistoryToAppGroup(historyMap)
}

export function extractHostFromUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ""
  const match = trimmed.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/:?#]+)/)
  if (match && match[1]) return match[1]
  return trimmed.replace(/^https?:\/\//i, "").split(/[/:?#]/)[0] || trimmed
}

export function ensureHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ""
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `http://${trimmed}`
}

export function normalizeDeviceConfig(input: Partial<DeviceConfig>, fallbackIndex = 0): DeviceConfig {
  const mode: ProbeMode =
    input.mode === "health-json"
      ? "health-json"
      : input.mode === "nas-auto"
        ? "nas-auto"
        : "http-reachable"

  let url = ensureHttpUrl(String(input.url ?? ""))
  let finalMode: ProbeMode = mode
  let subtitle = String(input.subtitle ?? "").trim()

  // 自动迁移旧版无法连通的默认绿联 NAS 健康接口配置
  if (input.id === "nas" && url === "http://192.168.1.15:8123/health" && mode === "health-json") {
    url = "http://192.168.1.15:9999/"
    finalMode = "nas-auto"
    if (!subtitle || subtitle === "健康接口") {
      subtitle = "NAS 探活"
    }
  }

  const name = String(input.name ?? "").trim() || `设备 ${fallbackIndex + 1}`
  const shortName = String(input.shortName ?? "").trim() || name
  const finalSubtitle =
    subtitle ||
    (finalMode === "nas-auto"
      ? "NAS 探活"
      : finalMode === "health-json"
        ? "健康接口"
        : "局域网探针")
  const hostLabel = String(input.hostLabel ?? "").trim() || extractHostFromUrl(url) || "局域网"
  const icon = String(input.icon ?? "").trim() || "server.rack"
  const accent = String(input.accent ?? "").trim() || "#4285F4"
  const parsedTimeout = Number(input.timeout)
  const timeout =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 1
      ? Math.min(30, Math.round(parsedTimeout))
      : 3
  const id =
    String(input.id ?? "").trim() ||
    `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`

  return {
    id,
    name,
    shortName,
    subtitle: finalSubtitle,
    hostLabel,
    icon,
    accent,
    url,
    mode: finalMode,
    timeout,
  }
}

export function getDeviceConfigs(): DeviceConfig[] {
  const custom = safeGet<DeviceConfig[] | null>(STORAGE_KEYS.devices, null)
  if (Array.isArray(custom) && custom.length > 0) {
    return custom.map((item, idx) => normalizeDeviceConfig(item, idx))
  }
  return DEFAULT_DEVICES
}

export function saveDeviceConfigs(devices: DeviceConfig[]): DeviceConfig[] {
  const normalized = devices.map((item, idx) => normalizeDeviceConfig(item, idx))
  safeSet(STORAGE_KEYS.devices, normalized)
  return normalized
}

export function resetDeviceConfigs(): DeviceConfig[] {
  safeSet(STORAGE_KEYS.devices, DEFAULT_DEVICES)
  return DEFAULT_DEVICES
}

export function getWidgetThemeId(): WidgetThemeId {
  const stored = safeGet<string>(STORAGE_KEYS.theme, "gemini")
  if (stored === "gemini" || stored === "aurora" || stored === "sunset" || stored === "ocean") {
    return stored
  }
  return "gemini"
}

export function setWidgetThemeId(themeId: WidgetThemeId): void {
  safeSet(STORAGE_KEYS.theme, themeId)
}

export function getWidgetThemeSpec(themeId?: WidgetThemeId): WidgetThemeSpec {
  const id = themeId ?? getWidgetThemeId()
  return WIDGET_THEMES[id] ?? WIDGET_THEMES.gemini
}

export function getLatencyTier(latency: number | null): LatencyTier {
  if (latency === null) return "none"
  if (latency <= 35) return "fast"
  if (latency <= 120) return "normal"
  return "slow"
}

export function stateLabel(result: DeviceResult, compact: boolean): string {
  const isHealth = result.config.mode === "health-json"
  if (result.state === "ok") {
    if (compact) return isHealth ? "正常" : "在线"
    return isHealth ? "服务正常" : "设备在线"
  }
  if (result.state === "degraded") return compact ? "异常" : "服务异常"
  return "未响应"
}

export function stateHex(state: DeviceState): string {
  if (state === "ok") return "#30D158"
  if (state === "degraded") return "#FF9F0A"
  return "#FF453A"
}

export function latencyHex(tier: LatencyTier): string {
  if (tier === "fast") return "#30D158"
  if (tier === "normal") return "#32ADE6"
  if (tier === "slow") return "#FF9F0A"
  return "#8E8E93"
}

export function formatClock(ts: number): string {
  const d = new Date(ts)
  const h = String(d.getHours()).padStart(2, "0")
  const m = String(d.getMinutes()).padStart(2, "0")
  return `${h}:${m}`
}

export function parseRefreshMinutes(param: string | null | undefined): number {
  if (!param) return DEFAULT_REFRESH_MINUTES
  const matched = String(param).match(/\d+/)
  if (!matched) return DEFAULT_REFRESH_MINUTES
  const parsed = Number(matched[0])
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_REFRESH_MINUTES
  return Math.min(180, Math.round(parsed))
}

function raceFirstNonNull<T>(promises: Promise<T | null>[]): Promise<T | null> {
  return new Promise((resolve) => {
    if (promises.length === 0) {
      resolve(null)
      return
    }
    let settled = false
    let remaining = promises.length
    for (const promise of promises) {
      promise
        .then((value) => {
          if (!settled && value !== null) {
            settled = true
            resolve(value)
            return
          }
          remaining -= 1
          if (!settled && remaining === 0) {
            resolve(null)
          }
        })
        .catch(() => {
          remaining -= 1
          if (!settled && remaining === 0) {
            resolve(null)
          }
        })
    }
  })
}

async function probeHttpReachable(
  url: string,
  timeout: number,
): Promise<{ state: DeviceState; latency: number; statusCode: number | null } | null> {
  const started = Date.now()
  try {
    const response = await fetch(url, { timeout })
    const latency = Date.now() - started
    const statusCode = typeof response.status === "number" ? response.status : null
    return { state: "ok", latency, statusCode }
  } catch {
    return null
  }
}

function buildNasCandidateUrls(config: DeviceConfig): string[] {
  const candidates: string[] = []
  const seen = new Set<string>()
  const add = (u: string) => {
    const normalized = u.trim()
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized)
      candidates.push(normalized)
    }
  }

  if (config.url) {
    add(ensureHttpUrl(config.url))
  }

  const host = extractHostFromUrl(config.url) || config.hostLabel.trim()
  if (host) {
    for (const port of COMMON_NAS_PORTS) {
      add(port === 80 ? `http://${host}/` : `http://${host}:${port}/`)
    }
  }

  return candidates
}

export async function probeSingle(
  config: DeviceConfig,
): Promise<{ state: DeviceState; latency: number | null; statusCode: number | null }> {
  const timeout = config.timeout ?? 3

  // 常规 NAS 探活：并发探测配置的端口及常见 NAS Web 端口（9999/80/5000/8080/8000/9000），任一响应即在线
  if (config.mode === "nas-auto") {
    const urls = buildNasCandidateUrls(config)
    const hit = await raceFirstNonNull(urls.map((u) => probeHttpReachable(u, timeout)))
    if (hit) return hit
    return { state: "unreachable", latency: null, statusCode: null }
  }

  const targetUrl = ensureHttpUrl(config.url)
  const started = Date.now()
  try {
    const response = await fetch(targetUrl, { timeout })
    const latency = Date.now() - started
    const statusCode = typeof response.status === "number" ? response.status : null

    if (config.mode === "http-reachable") {
      return { state: "ok", latency, statusCode }
    }

    if (!response.ok) return { state: "degraded", latency, statusCode }
    const body = await response.json()
    const healthy = body?.code === 0 && body?.data?.ok === true
    return { state: healthy ? "ok" : "degraded", latency, statusCode }
  } catch {
    return { state: "unreachable", latency: null, statusCode: null }
  }
}

function summarizeHistory(history: ProbeSample[]): {
  avgLatency: number | null
  minLatency: number | null
  uptimeRate: number | null
} {
  if (history.length === 0) {
    return { avgLatency: null, minLatency: null, uptimeRate: null }
  }
  const latencies = history
    .map((item) => item.latency)
    .filter((value): value is number => typeof value === "number")
  const okCount = history.filter((item) => item.state === "ok").length
  const avgLatency =
    latencies.length > 0
      ? Math.round(latencies.reduce((sum, n) => sum + n, 0) / latencies.length)
      : null
  const minLatency = latencies.length > 0 ? Math.min(...latencies) : null
  const uptimeRate = Math.round((okCount / history.length) * 100)
  return { avgLatency, minLatency, uptimeRate }
}

async function maybeNotifyStateChange(results: DeviceResult[]): Promise<void> {
  const enabled = safeGet<boolean>(STORAGE_KEYS.notifyEnabled, false)
  const prevMap = safeGet<Record<string, DeviceState>>(STORAGE_KEYS.lastStates, {})
  const nextMap: Record<string, DeviceState> = {}
  const changedAlerts: string[] = []

  for (const item of results) {
    const prev = prevMap[item.config.id]
    nextMap[item.config.id] = item.state
    if (prev && prev !== item.state) {
      if (item.state === "ok") {
        changedAlerts.push(`${item.config.name}已恢复在线`)
      } else {
        changedAlerts.push(`${item.config.name}${stateLabel(item, true)}`)
      }
    }
  }

  safeSet(STORAGE_KEYS.lastStates, nextMap)

  if (!enabled || changedAlerts.length === 0) return
  try {
    await Notification.schedule({
      title: "家庭设备状态变更",
      body: changedAlerts.join(" · "),
      triggerTime: Date.now() + 1000,
    })
  } catch {
    // 若用户未授权通知权限则静默跳过
  }
}

export async function loadDashboard(options?: {
  refreshMinutes?: number
  notify?: boolean
}): Promise<DashboardModel> {
  const configs = getDeviceConfigs()
  const now = Date.now()
  const historyMap = loadHistoryMap()
  const probed = await Promise.all(configs.map((cfg) => probeSingle(cfg)))

  const devices: DeviceResult[] = configs.map((config, index) => {
    const p = probed[index]
    const prevHistory = Array.isArray(historyMap[config.id]) ? historyMap[config.id] : []
    const nextHistory = [...prevHistory, { ts: now, state: p.state, latency: p.latency }].slice(-MAX_HISTORY)
    historyMap[config.id] = nextHistory
    const stats = summarizeHistory(nextHistory)

    return {
      config,
      state: p.state,
      latency: p.latency,
      statusCode: p.statusCode,
      tier: getLatencyTier(p.latency),
      history: nextHistory,
      avgLatency: stats.avgLatency,
      minLatency: stats.minLatency,
      uptimeRate: stats.uptimeRate,
    }
  })

  saveHistoryMap(historyMap)

  const onlineCount = devices.filter((d) => d.state === "ok").length
  const onlineLatencies = devices
    .map((d) => d.latency)
    .filter((value): value is number => typeof value === "number")
  const avgLatency =
    onlineLatencies.length > 0
      ? Math.round(onlineLatencies.reduce((sum, n) => sum + n, 0) / onlineLatencies.length)
      : null

  const model: DashboardModel = {
    devices,
    checkedAt: now,
    onlineCount,
    totalCount: devices.length,
    avgLatency,
    allOffline: onlineCount === 0,
    refreshMinutes: options?.refreshMinutes ?? DEFAULT_REFRESH_MINUTES,
    fromCache: false,
    themeId: getWidgetThemeId(),
  }

  safeSet(STORAGE_KEYS.snapshot, model)
  if (options?.notify !== false) {
    await maybeNotifyStateChange(devices)
  }
  return model
}

export function getCachedDashboard(): DashboardModel | null {
  const cached = safeGet<DashboardModel | null>(STORAGE_KEYS.snapshot, null)
  if (!cached || !Array.isArray(cached.devices)) return null
  return { ...cached, fromCache: true, themeId: getWidgetThemeId() }
}

export function isAlertNotificationEnabled(): boolean {
  return safeGet<boolean>(STORAGE_KEYS.notifyEnabled, false)
}

export function setAlertNotificationEnabled(enabled: boolean): void {
  safeSet(STORAGE_KEYS.notifyEnabled, enabled)
}

export function clearProbeHistory(): void {
  saveHistoryMap({})
}

export type UpdateCheckResult =
  | {
      ok: true
      hasUpdate: boolean
      currentVersion: string
      latestVersion: string
      releaseNotes: string
      downloadUrl: string
      isDirectPackage: boolean
      sourceLabel: string
    }
  | {
      ok: false
      error: string
    }

export function getGitHubRepo(): string {
  return safeGet<string>(STORAGE_KEYS.githubRepo, DEFAULT_GITHUB_REPO).trim()
}

export function setGitHubRepo(repo: string): string {
  const normalized = normalizeGitHubRepo(repo)
  safeSet(STORAGE_KEYS.githubRepo, normalized)
  return normalized
}

export function normalizeGitHubRepo(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ""
  const urlMatch = trimmed.match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i)
  const raw = urlMatch ? urlMatch[1] : trimmed
  return raw.replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "")
}

export function compareSemver(localVer: string, remoteVer: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, "")
      .split("-")[0]
      .split(".")
      .map((n) => {
        const num = Number(n.replace(/[^\d]/g, ""))
        return Number.isFinite(num) ? num : 0
      })

  const a = parse(localVer)
  const b = parse(remoteVer)
  const len = Math.max(a.length, b.length, 3)
  for (let i = 0; i < len; i += 1) {
    const av = a[i] ?? 0
    const bv = b[i] ?? 0
    if (av < bv) return -1
    if (av > bv) return 1
  }
  return 0
}

export async function checkGitHubUpdate(repoInput?: string): Promise<UpdateCheckResult> {
  const repo = normalizeGitHubRepo(repoInput || DEFAULT_GITHUB_REPO)
  if (!repo || !repo.includes("/")) {
    return {
      ok: false,
      error: "请先填写 GitHub 仓库（格式：用户名/仓库名）",
    }
  }

  try {
    const releaseRes = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      timeout: 8,
      headers: { Accept: "application/vnd.github+json" },
    })

    if (releaseRes.ok) {
      const release = await releaseRes.json()
      const latestVersion = String(release?.tag_name || release?.name || "").replace(/^v/i, "").trim()
      if (!latestVersion) {
        return { ok: false, error: "未在 Release 中识别到版本号" }
      }
      const assets = Array.isArray(release?.assets) ? release.assets : []
      const pkgAsset = assets.find((item: any) => {
        const lower = String(item?.name || "").toLowerCase()
        return lower.endsWith(".scripting") && (lower.includes("family") || lower.includes("家庭设备") || assets.length === 1)
      }) || assets.find((item: any) => String(item?.name || "").toLowerCase().endsWith(".scripting"))
      const downloadUrl = String(
        pkgAsset?.browser_download_url || release?.html_url || `https://github.com/${repo}/releases`,
      )
      const releaseNotes = String(release?.body || "").trim().slice(0, 200)
      return {
        ok: true,
        hasUpdate: compareSemver(APP_VERSION, latestVersion) < 0,
        currentVersion: APP_VERSION,
        latestVersion,
        releaseNotes,
        downloadUrl,
        isDirectPackage: Boolean(pkgAsset?.browser_download_url),
        sourceLabel: "GitHub Release",
      }
    }

    // 若仓库尚未发布 Release，回退读取仓库内对应子目录或根目录的 script.json
    const candidatePaths = [
      `https://raw.githubusercontent.com/${repo}/main/${SCRIPT_SUBPATH}/script.json`,
      `https://raw.githubusercontent.com/${repo}/master/${SCRIPT_SUBPATH}/script.json`,
      `https://raw.githubusercontent.com/${repo}/main/script.json`,
      `https://raw.githubusercontent.com/${repo}/master/script.json`,
    ]
    for (const rawUrl of candidatePaths) {
      const rawRes = await fetch(rawUrl, { timeout: 8 })
      if (rawRes.ok) {
        const meta = await rawRes.json()
        const latestVersion = String(meta?.version || "").replace(/^v/i, "").trim()
        if (!latestVersion) continue
        const branchName = rawUrl.includes("/master/") ? "master" : "main"
        return {
          ok: true,
          hasUpdate: compareSemver(APP_VERSION, latestVersion) < 0,
          currentVersion: APP_VERSION,
          latestVersion,
          releaseNotes: String(meta?.description || "").trim(),
          downloadUrl: rawUrl.includes(SCRIPT_SUBPATH)
            ? `https://github.com/${repo}/tree/${branchName}/${SCRIPT_SUBPATH}`
            : `https://github.com/${repo}`,
          isDirectPackage: false,
          sourceLabel: `${branchName} 分支 script.json`,
        }
      }
    }

    return {
      ok: false,
      error: `检查失败（HTTP ${releaseRes.status}），请确认仓库为公开仓库或地址正确`,
    }
  } catch {
    return {
      ok: false,
      error: "无法连接 GitHub，请检查网络环境",
    }
  }
}
