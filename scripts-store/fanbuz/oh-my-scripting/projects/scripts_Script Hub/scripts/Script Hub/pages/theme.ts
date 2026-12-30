import { Device } from "scripting"
import { sanitizeDisplayText, stripMarkdown } from "../safe"
import type { systemColorNames } from "../safe"
import type { Entry } from "../types"

type RGB = [number, number, number]
type Scheme = "light" | "dark"

export const SYSTEM_COLORS = {
  systemBlue: { light: [0, 122, 255], dark: [10, 132, 255] },
  systemIndigo: { light: [88, 86, 214], dark: [94, 92, 230] },
  systemPurple: { light: [175, 82, 222], dark: [191, 90, 242] },
  systemPink: { light: [255, 45, 85], dark: [255, 55, 95] },
  systemRed: { light: [255, 59, 48], dark: [255, 69, 58] },
  systemOrange: { light: [255, 149, 0], dark: [255, 159, 10] },
  systemYellow: { light: [255, 204, 0], dark: [255, 214, 10] },
  systemGreen: { light: [52, 199, 89], dark: [48, 209, 88] },
  systemTeal: { light: [48, 176, 199], dark: [64, 200, 224] },
  systemMint: { light: [0, 199, 190], dark: [102, 212, 207] },
  systemCyan: { light: [50, 173, 230], dark: [100, 210, 255] },
  systemBrown: { light: [162, 132, 94], dark: [172, 142, 104] },
  systemGray: { light: [142, 142, 147], dark: [142, 142, 147] },
} satisfies Record<(typeof systemColorNames)[number], Record<Scheme, RGB>>

const palette: RGB[] = [[45, 79, 132], [91, 65, 143], [32, 99, 103], [120, 56, 87], [54, 94, 72], [70, 83, 113]]
const localeOf = (chinese: boolean) => chinese ? "zh-CN" : "en-US"

function colorRgb(color: string, scheme: Scheme): RGB | undefined {
  if (Object.hasOwn(SYSTEM_COLORS, color)) return SYSTEM_COLORS[color as keyof typeof SYSTEM_COLORS][scheme]
  const hex = /^#([\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.exec(color)?.[1]
  if (hex) {
    const bytes = hex.length === 3 ? [...hex].map((digit) => digit.repeat(2)).join("") : hex
    return [0, 2, 4].map((start) => parseInt(bytes.slice(start, start + 2), 16)) as RGB
  }
  const channels = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+))?\s*\)$/i.exec(color)
  if (channels) {
    const rgb = channels.slice(1, 4).map(Number) as RGB
    if (rgb.every((channel) => channel <= 255)) return rgb
  }
}

function rgbToHsl(rgb: RGB) {
  const [r, g, b] = rgb.map((channel) => channel / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  const delta = max - min
  if (!delta) return { hue: 0, saturation: 0 }
  const turn = max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  return { hue: (turn * 60 + 360) % 360, saturation: delta / (1 - Math.abs(2 * lightness - 1)) }
}

function hslToRgb(hue: number, saturation: number, lightness: number): RGB {
  const amplitude = saturation * Math.min(lightness, 1 - lightness)
  return [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12
    return Math.round(255 * (lightness - amplitude * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }) as RGB
}

function whiteContrast(rgb: RGB) {
  const [r, g, b] = rgb.map((channel) => {
    const srgb = channel / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05)
}

export const VERIFIED_COLOR = { light: "#1B7F37", dark: "systemGreen" } as const
export const WARNING_INK = { light: "#994300", dark: "#FFBA74" } as const
export const WARNING_FILL = { light: "rgba(255,149,0,0.13)", dark: "rgba(255,159,10,0.16)" } as const
export const ICON_BORDER = { light: "rgba(0,0,0,0.08)", dark: "rgba(255,255,255,0.16)" } as const
export const CARD_SHADOW = { color: "rgba(0,0,0,0.14)", radius: 14, x: 0, y: 7 } as const
export const GLASS_SHADOW = { color: "rgba(0,0,0,0.08)", radius: 6, x: 0, y: 2 } as const

type GlassShape = "capsule" | { type: "rect"; cornerRadius: number; style: "continuous" }
type RuntimeGlass = { UIGlass?: { regular?: () => unknown } }
type RuntimeAnimation = {
  withAnimation?: (animation: unknown, body: () => void) => unknown
  Animation?: {
    spring?: (options: { response: number; dampingFraction: number }) => unknown
    easeOut?: (duration: number) => unknown
  }
}

export function supportsGlass(): boolean {
  return parseInt(Device.systemVersion, 10) >= 26 && typeof (globalThis as unknown as RuntimeGlass).UIGlass?.regular === "function"
}

export function glassOrMaterial(shape: GlassShape): Record<string, unknown> {
  if (supportsGlass()) {
    const glass = (globalThis as unknown as { UIGlass: { regular: () => unknown } }).UIGlass.regular()
    return { glassEffect: { glass, shape } }
  }
  return { background: { style: "ultraThinMaterial", shape } }
}

/** Translucent glass pill over dark Hero cards (matches App Store hero button on light & dark artwork). */
export function heroGlass(shape: GlassShape): Record<string, unknown> {
  if (supportsGlass()) {
    const glass = (globalThis as unknown as { UIGlass: { regular: () => unknown } }).UIGlass.regular()
    return { background: "rgba(255,255,255,0.22)", clipShape: shape, glassEffect: { glass, shape } }
  }
  return { background: "rgba(255,255,255,0.28)", clipShape: shape }
}

export function animate(body: () => void, spring = true) {
  const runtime = globalThis as unknown as RuntimeAnimation
  const curve = spring ? runtime.Animation?.spring?.({ response: 0.34, dampingFraction: 0.82 }) : runtime.Animation?.easeOut?.(0.24)
  if (typeof runtime.withAnimation === "function" && curve) void runtime.withAnimation(curve, body)
  else body()
}

export function springAnimation(value: unknown): Record<string, unknown> {
  const curve = (globalThis as unknown as RuntimeAnimation).Animation?.spring?.({ response: 0.34, dampingFraction: 0.82 })
  return curve ? { animation: { animation: curve, value } } : {}
}

export function easeAnimation(value: unknown): Record<string, unknown> {
  const curve = (globalThis as unknown as RuntimeAnimation).Animation?.easeOut?.(0.24)
  return curve ? { animation: { animation: curve, value } } : {}
}

function gradientStop(hue: number, saturation: number, lightness: number) {
  let rgb = hslToRgb(hue, saturation, lightness)
  // Reserve headroom so 84% white secondary copy on Hero cards also clears WCAG AA (>= 4.5:1).
  while (whiteContrast(rgb) < 5.8 && lightness > 0.05) {
    lightness -= 0.01
    rgb = hslToRgb(hue, saturation, lightness)
  }
  return "#" + rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")
}

function mixRgba(rgb: RGB, alpha: number) {
  return "rgba(" + rgb[0] + ", " + rgb[1] + ", " + rgb[2] + ", " + alpha.toFixed(3) + ")"
}

export function heroGradient(color?: string, seed = "") {
  let hash = 0
  for (const char of seed) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  const fallback = palette[hash % palette.length]
  const makeGradient = (scheme: Scheme) => {
    const { hue, saturation } = rgbToHsl(colorRgb(color ?? "", scheme) ?? fallback)
    const chroma = Math.min(saturation, scheme === "light" ? 0.64 : 0.58)
    // Three-stop lit diagonal surface: subtle top-left highlight falling into a deep base.
    return {
      gradient: [
        { color: gradientStop((hue + 354) % 360, chroma, scheme === "light" ? 0.42 : 0.33), location: 0 },
        { color: gradientStop(hue, chroma * 0.96, scheme === "light" ? 0.31 : 0.23), location: 0.46 },
        { color: gradientStop((hue + 18) % 360, chroma * 0.88, scheme === "light" ? 0.21 : 0.14), location: 1 },
      ],
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 0.92, y: 1 },
    }
  }
  return { light: makeGradient("light"), dark: makeGradient("dark") }
}

export function detailHeroTint(color?: string, seed = "") {
  let hash = 0
  for (const char of seed) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0
  const fallback = palette[hash % palette.length]
  const makeTint = (scheme: Scheme) => {
    const rgb = colorRgb(color ?? "", scheme) ?? fallback
    const { hue, saturation } = rgbToHsl(rgb)
    const tintRgb = hslToRgb(hue, Math.min(saturation, 0.72), scheme === "light" ? 0.56 : 0.48)
    return {
      gradient: [
        { color: mixRgba(tintRgb, scheme === "light" ? 0.13 : 0.22), location: 0 },
        { color: mixRgba(tintRgb, scheme === "light" ? 0.04 : 0.07), location: 0.52 },
        { color: scheme === "light" ? "#FFFFFF" : "#1C1C1E", location: 1 },
      ],
      startPoint: { x: 0, y: 0 },
      endPoint: { x: 0.85, y: 1 },
    }
  }
  return { light: makeTint("light"), dark: makeTint("dark") }
}

export function formatCount(count: number, isChinese: boolean): string {
  const units = isChinese ? [[1e8, "亿"], [1e4, "万"]] as const : [[1e9, "B"], [1e6, "M"], [1e3, "K"]] as const
  for (const [size, unit] of units) {
    if (count >= size) return (count / size).toLocaleString(localeOf(isChinese), { maximumFractionDigits: 1 }) + unit
  }
  return count.toLocaleString(localeOf(isChinese))
}

export function formatBytes(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes) || bytes < 0) return ""
  const units = ["B", "KB", "MB", "GB", "TB"]
  const unit = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(bytes) / Math.log(1024))))
  return (bytes / 1024 ** unit).toLocaleString(undefined, { maximumFractionDigits: 1 }) + " " + units[unit]
}

export function formatRelativeDate(iso: string | number | undefined, isChinese: boolean): string {
  if (iso === undefined) return ""
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ""
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate())
  const days = Math.round((day(date) - day(new Date())) / 86400000)
  const formatter = new Intl.RelativeTimeFormat(localeOf(isChinese), { numeric: "auto" })
  const distance = Math.abs(days)
  if (distance < 7) return formatter.format(days, "day")
  if (distance < 30) return formatter.format(Math.trunc(days / 7), "week")
  if (distance < 365) return formatter.format(Math.trunc(days / 30), "month")
  return formatter.format(Math.trunc(days / 365), "year")
}

export function formatShortDate(iso: string | undefined, _isChinese: boolean): string {
  if (!iso || !Number.isFinite(Date.parse(iso))) return ""
  const date = new Date(iso)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return month + "/" + day
}

const shortcuts = { en: "Shortcuts", zh: "快捷指令", icon: "square.stack.3d.up" }
const capabilityNames: Record<string, { en: string; zh: string; icon: string }> = {
  widget: { en: "Widget", zh: "小组件", icon: "square.grid.2x2" },
  control_widget: { en: "Controls", zh: "控制中心", icon: "switch.2" },
  live_activity: { en: "Live Activity", zh: "实时活动", icon: "waveform.path" },
  app_intents: shortcuts,
  intent: shortcuts,
  keyboard: { en: "Keyboard", zh: "键盘", icon: "keyboard" },
  home_screen: { en: "Home Tab", zh: "首页标签", icon: "house" },
  notification: { en: "Notifications", zh: "通知", icon: "bell" },
  alarm_live_activity: { en: "Alarm Activity", zh: "闹钟实时活动", icon: "alarm" },
  translation_ui_provider: { en: "Translation", zh: "翻译", icon: "character.bubble" },
}

export function capabilityMeta(key: string) {
  return Object.hasOwn(capabilityNames, key) ? capabilityNames[key] : { en: key, zh: key, icon: "puzzlepiece" }
}

export const versionLabel = (version?: string) => version ? (/^v/i.test(version) ? version : "v" + version) : ""

export function buildCommitNoiseSet(entries: Entry[]): Set<string> {
  const scripts = new Map<string, Set<string>>()
  for (const entry of entries) {
    if (!entry.lastCommitMessage) continue
    const ids = scripts.get(entry.lastCommitMessage) ?? new Set<string>()
    ids.add(entry.canonicalId)
    scripts.set(entry.lastCommitMessage, ids)
  }
  return new Set([...scripts].filter(([, ids]) => ids.size >= 3).map(([message]) => message))
}

function firstChangelogSection(changelog: string): string {
  const heading = /^ {0,3}(#{1,6})[ \t]+(.+)$/gm
  const headings = [...changelog.matchAll(heading)]
  const first = headings[0]
  if (!first) return changelog
  const start = first[1].length === 1 && headings[1] && /change\s*log|更新[日志记录]+|版本记录/i.test(first[2]) ? 1 : 0
  const section = headings[start]
  const end = headings.slice(start + 1).find((next) => next[1].length <= section[1].length)?.index
  return changelog.slice(section.index + section[0].length, end)
}

export function pickUpdateSummary(entry: Entry, noiseCommits: ReadonlySet<string>): string | undefined {
  const changelog = stripMarkdown(firstChangelogSection(entry.changelog ?? ""), 600)
  if (changelog) return changelog
  const releaseNotes = stripMarkdown(entry.releaseNotes ?? "", 600)
  if (releaseNotes) return releaseNotes
  const commit = entry.lastCommitMessage
  if (commit && !noiseCommits.has(commit) && !/^Packed from /i.test(commit)) return sanitizeDisplayText(commit, 220) || undefined
}
