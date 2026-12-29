import type { Color } from "scripting"

export type Family =
  | "systemSmall"
  | "systemMedium"
  | "systemLarge"
  | "accessoryCircular"
  | "accessoryRectangular"
  | "accessoryInline"

/** On most iPhones. The largest and smallest differ by about 10 points. */
export const WIDGET_SIZE: Record<Family, { width: number; height: number }> = {
  systemSmall: { width: 158, height: 158 },
  systemMedium: { width: 338, height: 158 },
  systemLarge: { width: 338, height: 354 },
  accessoryCircular: { width: 72, height: 72 },
  accessoryRectangular: { width: 184, height: 84 },
  accessoryInline: { width: 260, height: 36 },
}

export type Alerts = {
  usage: boolean
  runout: boolean
  expire: boolean
}

export type Prefs = {
  port: number
  main: string
  groups: string[]
  /** Whether widgets fill the places left with other groups. */
  fillGroups: boolean
  monitor: string
  refresh: 15 | 30 | 60 | 120
  confirmSwitch: boolean
  alerts: Alerts
}

export type Look = {
  background: "obsidian" | "system" | "color" | "photo"
  /** Used with the system background. The others are drawn in one ink. */
  accent: Color
  color: Color
  photo: string
  blur: number
  dim: number
}

export type WidgetDefaults = Record<Family, string>

export const DEFAULT_PREFS: Prefs = {
  port: 9270,
  main: "",
  groups: [],
  fillGroups: true,
  monitor: "",
  refresh: 30,
  confirmSwitch: true,
  alerts: { usage: true, runout: true, expire: false },
}

export const DEFAULT_LOOK: Look = {
  background: "obsidian",
  accent: "systemBlue",
  color: "#1F5FBF",
  photo: "",
  blur: 8,
  dim: 0.3,
}

export const DEFAULT_WIDGETS: WidgetDefaults = {
  systemSmall: "overview",
  systemMedium: "overview",
  systemLarge: "overview",
  accessoryCircular: "usage",
  accessoryRectangular: "usage",
  accessoryInline: "usage",
}

export const BACKGROUND_NAMES: Record<Look["background"], string> = { obsidian: "曜石", system: "跟随系统", color: "纯色", photo: "照片" }

export const ACCENTS: { color: Color; name: string }[] = [
  { color: "systemBlue", name: "蓝色" },
  { color: "systemIndigo", name: "靛蓝" },
  { color: "systemPurple", name: "紫色" },
  { color: "systemPink", name: "粉色" },
  { color: "systemOrange", name: "橙色" },
  { color: "systemGreen", name: "绿色" },
  { color: "systemTeal", name: "蓝绿" },
]

// Deep enough for white text to stay readable.
export const BACKGROUNDS: { color: Color; name: string }[] = [
  { color: "#1F5FBF", name: "蓝色" },
  { color: "#4B48B5", name: "靛蓝" },
  { color: "#8A3C8F", name: "紫色" },
  { color: "#A8443A", name: "红色" },
  { color: "#8F5A1E", name: "棕色" },
  { color: "#1F7048", name: "绿色" },
]

const PREFS_KEY = "loonplus.prefs"
const LOOK_KEY = "loonplus.look"
const DEFAULTS_KEY = "loonplus.defaults"
const SECRET_KEY = "loonplus.mcp"

const VALID_REFRESH = [15, 30, 60, 120] as const

function readRecord<T extends Record<string, unknown>>(key: string): Partial<T> | null {
  const raw = Storage.get<unknown>(key)
  if (!raw) return null
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === "object" ? (parsed as Partial<T>) : null
    } catch {
      return null
    }
  }
  return typeof raw === "object" ? (raw as Partial<T>) : null
}

export function getPrefs(): Prefs {
  const saved = readRecord<Prefs>(PREFS_KEY)
  if (!saved) return { ...DEFAULT_PREFS, alerts: { ...DEFAULT_PREFS.alerts } }
  const port = typeof saved.port === "number" && Number.isInteger(saved.port) && saved.port >= 1 && saved.port <= 65535 ? saved.port : DEFAULT_PREFS.port
  const refresh = VALID_REFRESH.includes(saved.refresh as 15 | 30 | 60 | 120) ? (saved.refresh as 15 | 30 | 60 | 120) : DEFAULT_PREFS.refresh
  const groups = Array.isArray(saved.groups) ? saved.groups.filter((g): g is string => typeof g === "string" && !!g.trim()) : []
  const alerts: Alerts = {
    usage: typeof saved.alerts?.usage === "boolean" ? saved.alerts.usage : DEFAULT_PREFS.alerts.usage,
    runout: typeof saved.alerts?.runout === "boolean" ? saved.alerts.runout : DEFAULT_PREFS.alerts.runout,
    expire: typeof saved.alerts?.expire === "boolean" ? saved.alerts.expire : DEFAULT_PREFS.alerts.expire,
  }
  return {
    port,
    main: typeof saved.main === "string" ? saved.main : "",
    groups,
    fillGroups: typeof saved.fillGroups === "boolean" ? saved.fillGroups : DEFAULT_PREFS.fillGroups,
    monitor: typeof saved.monitor === "string" ? saved.monitor : "",
    refresh,
    confirmSwitch: typeof saved.confirmSwitch === "boolean" ? saved.confirmSwitch : DEFAULT_PREFS.confirmSwitch,
    alerts,
  }
}

export function savePrefs(next: Prefs): Prefs {
  Storage.set(PREFS_KEY, next)
  return next
}

export function patchPrefs(patch: Partial<Prefs>): Prefs {
  const current = getPrefs()
  const next: Prefs = {
    ...current,
    ...patch,
    alerts: patch.alerts ? { ...current.alerts, ...patch.alerts } : current.alerts,
  }
  return savePrefs(next)
}

// Looks saved before the redesign had a theme instead. Only a color or photo of the user's own is worth keeping.
function upgradeLook(saved: Record<string, unknown>): Record<string, unknown> {
  if (saved.background || saved.theme !== "custom") return saved
  const { bgType, image, color, blur, dim } = saved
  return bgType === "image" && image ? { background: "photo", photo: image, blur, dim } : { background: "color", color }
}

const clamp = (value: unknown, max: number, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, value)) : fallback

const isHex = (value: unknown): value is Color => typeof value === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)
// The color picker may return either format.
const isColor = (value: unknown): value is Color => isHex(value) || (typeof value === "string" && /^rgba?\([\d\s.,]+\)$/i.test(value))

function toLook(raw: Record<string, unknown>): Look {
  const saved = upgradeLook(raw)
  const photo = typeof saved.photo === "string" ? saved.photo : ""
  const isValid = saved.background === "system" || saved.background === "color" || (saved.background === "photo" && photo)
  return {
    background: isValid ? (saved.background as Look["background"]) : "obsidian",
    accent: ACCENTS.find((option) => option.color === saved.accent)?.color ?? DEFAULT_LOOK.accent,
    color: isColor(saved.color) ? saved.color : DEFAULT_LOOK.color,
    photo,
    blur: clamp(saved.blur, 24, DEFAULT_LOOK.blur),
    dim: clamp(saved.dim, 0.7, DEFAULT_LOOK.dim),
  }
}

export function getLook(): Look {
  return toLook(readRecord<Record<string, unknown>>(LOOK_KEY) ?? {})
}

export function saveLook(next: Look): Look {
  Storage.set(LOOK_KEY, next)
  return next
}

export function patchLook(patch: Partial<Look>): Look {
  return saveLook({ ...getLook(), ...patch })
}

export function getWidgetDefaults(): WidgetDefaults {
  const saved = readRecord<WidgetDefaults>(DEFAULTS_KEY)
  return { ...DEFAULT_WIDGETS, ...(saved ?? {}) }
}

export function setWidgetDefault(family: Family, styleId: string): WidgetDefaults {
  const next = { ...getWidgetDefaults(), [family]: styleId }
  Storage.set(DEFAULTS_KEY, next)
  return next
}

export function getApiUrl(): string {
  return `http://127.0.0.1:${getPrefs().port}/mcp`
}

export function getApiSecret(): string {
  return Keychain.get(SECRET_KEY) || ""
}

export function saveSecret(value: string): void {
  const trimmed = value.trim()
  if (!trimmed) {
    if (getApiSecret() && !Keychain.remove(SECRET_KEY)) throw new Error("无法从钥匙串移除密钥")
    return
  }
  if (!Keychain.set(SECRET_KEY, trimmed)) throw new Error("无法将密钥保存到钥匙串")
}

// ────────────────────────────────────────────────────────────
// Secret-free configuration profile export / import
// ────────────────────────────────────────────────────────────
type ExportedProfile = {
  schema: 1
  app: "loon-panel-plus"
  prefs: Prefs
  look: Omit<Look, "photo">
  defaults: WidgetDefaults
}

export function exportConfigProfile(): string {
  const { photo: _localPhoto, ...look } = getLook()
  const profile: ExportedProfile = {
    schema: 1,
    app: "loon-panel-plus",
    prefs: getPrefs(),
    look,
    defaults: getWidgetDefaults(),
  }
  return JSON.stringify(profile, null, 2)
}

export function importConfigProfile(raw: string): { prefs: Prefs; look: Look; defaults: WidgetDefaults } {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    throw new Error("剪贴板里没有 Loon 面板 Plus 的设置")
  }
  if (!parsed || typeof parsed !== "object") throw new Error("剪贴板里没有 Loon 面板 Plus 的设置")
  const obj = parsed as Record<string, unknown>
  if (obj.app !== "loon-panel-plus" || obj.schema !== 1) throw new Error("剪贴板里没有 Loon 面板 Plus 的设置")

  const pIn = (obj.prefs && typeof obj.prefs === "object" ? obj.prefs : {}) as Partial<Prefs>
  if (pIn.port !== undefined && (!Number.isInteger(pIn.port) || pIn.port < 1 || pIn.port > 65535)) {
    throw new Error("配置中的端口无效")
  }
  const nextPrefs = patchPrefs({
    port: pIn.port ?? DEFAULT_PREFS.port,
    main: typeof pIn.main === "string" ? pIn.main.trim() : "",
    groups: Array.isArray(pIn.groups) ? pIn.groups.filter((g): g is string => typeof g === "string" && !!g.trim()).slice(0, 40) : [],
    fillGroups: typeof pIn.fillGroups === "boolean" ? pIn.fillGroups : DEFAULT_PREFS.fillGroups,
    monitor: typeof pIn.monitor === "string" ? pIn.monitor.trim() : "",
    refresh: VALID_REFRESH.includes(pIn.refresh as 15 | 30 | 60 | 120) ? (pIn.refresh as 15 | 30 | 60 | 120) : DEFAULT_PREFS.refresh,
    confirmSwitch: typeof pIn.confirmSwitch === "boolean" ? pIn.confirmSwitch : DEFAULT_PREFS.confirmSwitch,
    alerts: {
      usage: typeof pIn.alerts?.usage === "boolean" ? pIn.alerts.usage : DEFAULT_PREFS.alerts.usage,
      runout: typeof pIn.alerts?.runout === "boolean" ? pIn.alerts.runout : DEFAULT_PREFS.alerts.runout,
      expire: typeof pIn.alerts?.expire === "boolean" ? pIn.alerts.expire : DEFAULT_PREFS.alerts.expire,
    },
  })

  // Photos stay on this device, so an imported look never has one.
  const lIn = (obj.look && typeof obj.look === "object" ? obj.look : {}) as Record<string, unknown>
  const nextLook = saveLook(toLook({ ...lIn, photo: "", image: "" }))

  const dIn = (obj.defaults && typeof obj.defaults === "object" ? obj.defaults : {}) as Partial<WidgetDefaults>
  const currentDefaults = getWidgetDefaults()
  const nextDefaults: WidgetDefaults = { ...currentDefaults }
  for (const fam of Object.keys(DEFAULT_WIDGETS) as Family[]) {
    if (typeof dIn[fam] === "string" && dIn[fam]!.trim()) nextDefaults[fam] = dIn[fam]!.trim()
  }
  Storage.set(DEFAULTS_KEY, nextDefaults)
  return { prefs: nextPrefs, look: nextLook, defaults: nextDefaults }
}

// ────────────────────────────────────────────────────────────
// Formatting helpers
// ────────────────────────────────────────────────────────────
export function fmtBytes(value?: number, compact = false): string {
  if (value === undefined || !Number.isFinite(value) || value < 0) return "—"
  if (value === 0) return compact ? "0B" : "0 B"
  const units = compact ? ["B", "K", "M", "G", "T", "P"] : ["B", "KB", "MB", "GB", "TB", "PB"]
  let n = value
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  const digits = i === 0 ? 0 : n >= 100 ? 0 : n >= 10 ? 1 : 2
  const text = digits ? n.toFixed(digits).replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1") : String(Math.round(n))
  return compact ? `${text}${units[i]}` : `${text} ${units[i]}`
}

export function fmtTime(t: number, withDate = false): string {
  const d = new Date(t)
  const pad = (v: number) => String(v).padStart(2, "0")
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return withDate ? `${d.getMonth() + 1}月${d.getDate()}日 ${clock}` : clock
}

export function fmtAgo(t: number): string {
  const diffMin = Math.max(0, Math.round((Date.now() - t) / 60_000))
  if (diffMin < 1) return "刚刚"
  if (diffMin < 60) return `${diffMin} 分钟前`
  if (diffMin < 60 * 24) return `${Math.round(diffMin / 60)} 小时前`
  const d = new Date(t)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function cleanNodeName(name: string): string {
  if (!name || name === "—") return "—"
  const stripped = name
    .replace(/^\[[^\]]*\]\s*/, "")
    .replace(/\s*[|｜丨│]\s*.*$/, "")
    .trim()
  return stripped || name
}

export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
