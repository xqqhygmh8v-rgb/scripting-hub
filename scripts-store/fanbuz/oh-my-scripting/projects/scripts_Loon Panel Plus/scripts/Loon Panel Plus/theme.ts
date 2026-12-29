import type { Color, DynamicShapeStyle } from "scripting"
import type { NodeResult } from "./loon"
import type { PlanView } from "./plans"
import type { Look } from "./settings"

export type Paint = Color | DynamicShapeStyle

export type SkyState = "clear" | "slow" | "failed" | "idle"

export type Palette = {
  primary: Paint
  secondary: Paint
  /** Things that can be tapped, and the data being shown. */
  accent: Paint
  onAccent: Paint
  /** Behind buttons that are not selected. */
  control: Paint
  track: Paint
  divider: Paint
  /** Loon's purple, which stands for normal wherever its icon is shown. */
  brand: Paint
  brandFill: Paint
  /** Uploads, next to downloads in the brand color. Not orange or red, which mean trouble. */
  upload: Paint
  /** The large panel whose color tells the state from afar. */
  sky: Record<SkyState, Paint>
  skyInk: Paint
  skyInkSecondary: Paint
  warning: Paint
  critical: Paint
  /** `null` where the system draws the background. */
  background: Paint | null
  photo?: { path: string; blur: number; dim: number }
}

// The system orange and red are too light for small text on white.
export const WARNING: Paint = { light: "#B25000", dark: "systemOrange" }
export const CRITICAL: Paint = { light: "#D70015", dark: "systemRed" }

const vertical = (top: Color, bottom: Color) => ({
  gradient: [
    { color: top, location: 0 },
    { color: bottom, location: 1 },
  ],
  startPoint: { x: 0.2, y: 0 },
  endPoint: { x: 0.6, y: 1 },
})

const DAY: Record<SkyState, [Color, Color]> = { clear: ["#8259FF", "#4F22E0"], slow: ["#B56807", "#7F4200"], failed: ["#D6424B", "#96141F"], idle: ["#7A7A88", "#50505C"] }
const NIGHT: Record<SkyState, [Color, Color]> = { clear: ["#5F3BE0", "#2A1480"], slow: ["#A8620A", "#5C3000"], failed: ["#B02F39", "#5E0D15"], idle: ["#4C4C57", "#26262D"] }

const skies = (day: typeof DAY): Pick<Palette, "sky" | "skyInk" | "skyInkSecondary"> => ({
  sky: Object.fromEntries(Object.entries(NIGHT).map(([state, night]) => [state, { light: vertical(...day[state as SkyState]), dark: vertical(...night) }])) as Palette["sky"],
  skyInk: "#FFFFFF",
  skyInkSecondary: "rgba(255, 255, 255, 0.78)",
})

const flatSky = (paint: Paint, ink: Paint, secondary: Paint) => ({ sky: { clear: paint, slow: paint, failed: paint, idle: paint }, skyInk: ink, skyInkSecondary: secondary })

const LOON = {
  brand: { light: "#6236FF", dark: "#A78BFF" },
  brandFill: { light: "rgba(98, 54, 255, 0.12)", dark: "rgba(167, 139, 255, 0.2)" },
  upload: { light: "#008E9B", dark: "#3DD6D0" },
} as const

const SYSTEM: Palette = {
  ...LOON,
  ...skies(DAY),
  primary: "label",
  secondary: "secondaryLabel",
  accent: "systemBlue",
  onAccent: "#FFFFFF",
  control: "tertiarySystemFill",
  track: "tertiarySystemFill",
  divider: "separator",
  warning: WARNING,
  critical: CRITICAL,
  background: { light: "#FFFFFF", dark: "#1C1C1E" },
}

// Dark cockpit: while all is well everything stays in one ink, and only trouble lights up.
const oneInk = (ink: string, backdrop: Color, warning: Color, critical: Color) => ({
  primary: `rgba(${ink}, 1)` as Color,
  secondary: `rgba(${ink}, 0.64)` as Color,
  accent: `rgba(${ink}, 1)` as Color,
  onAccent: backdrop,
  control: `rgba(${ink}, 0.12)` as Color,
  track: `rgba(${ink}, 0.24)` as Color,
  divider: `rgba(${ink}, 0.16)` as Color,
  brand: `rgba(${ink}, 1)` as Color,
  brandFill: `rgba(${ink}, 0.18)` as Color,
  upload: `rgba(${ink}, 0.72)` as Color,
  ...flatSky(`rgba(${ink}, 0.12)`, `rgba(${ink}, 1)`, `rgba(${ink}, 0.78)`),
  warning,
  critical,
})

const AMBER: Color = "#FFB340"
const RED: Color = "#FF6961"

// Volcanic glass: neutral black, with light catching one corner.
const STONE: Paint = diagonal(["#2A2A2D", 0], ["#151517", 0.42], ["#0A0A0B", 1])

const OBSIDIAN: Palette = {
  ...oneInk("245, 245, 247", "#0F0F11", AMBER, RED),
  brand: LOON.brand.dark,
  brandFill: LOON.brandFill.dark,
  upload: LOON.upload.dark,
  ...skies(NIGHT),
  background: STONE,
}

function diagonal(...stops: [Color, number][]): Paint {
  const gradient = { gradient: stops.map(([color, location]) => ({ color, location })), startPoint: { x: 0, y: 0 }, endPoint: { x: 0.9, y: 1 } }
  return { light: gradient, dark: gradient } as DynamicShapeStyle
}

function channels(color: string): [number, number, number] {
  const hex = color.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1]
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number]
  }
  const rgb = color.match(/[\d.]+/g)?.map(Number) ?? []
  return [rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0]
}

export function luminance(color: string): number {
  const [r, g, b] = channels(color).map((value) => {
    const v = value / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// The same light on any color.
function shade(color: Color): Paint {
  const deeper = channels(color).map((value) => Math.round(value * 0.78))
  return diagonal([color, 0], [`rgba(${deeper.join(", ")}, 1)`, 1])
}

/** `isClear` is for widgets where the wallpaper shows through instead of a background of ours. */
export function paletteOf(look: Look, isClear = false): Palette {
  if (isClear) return { ...SYSTEM, accent: "label", onAccent: "systemBackground", brand: "label", brandFill: "tertiarySystemFill", upload: "secondaryLabel", ...flatSky("quaternarySystemFill", "label", "secondaryLabel"), warning: "systemOrange", critical: "systemRed", background: null }
  if (look.background === "system") return { ...SYSTEM, accent: look.accent }
  if (look.background === "photo") {
    return { ...oneInk("255, 255, 255", "#1C1C1E", AMBER, RED), background: "#1C1C1E", photo: { path: look.photo, blur: look.blur, dim: look.dim } }
  }
  if (look.background === "color") {
    // Whichever ink has the higher contrast. Red doesn't show on every color, so both alerts are yellow or dark red.
    const isDark = luminance(look.color) < 0.18
    const ink = isDark ? oneInk("255, 255, 255", look.color, "#FFD60A", "#FFD60A") : oneInk("0, 0, 0", look.color, "#7A0010", "#7A0010")
    return { ...ink, secondary: isDark ? "rgba(255, 255, 255, 0.8)" : "rgba(0, 0, 0, 0.7)", background: shade(look.color) }
  }
  return OBSIDIAN
}

export const SLOW_MS = 300

/** Color only speaks up when something is wrong. */
export function latencyPaint(result: NodeResult | undefined, palette: Pick<Palette, "primary" | "warning" | "critical">): Paint {
  if (!result) return palette.primary
  if (!result.ok) return palette.critical
  return result.ms >= SLOW_MS ? palette.warning : palette.primary
}

/** The same limits as the notifications. */
export function remainPaint(plan: PlanView, palette: Pick<Palette, "accent" | "warning" | "critical">): Paint {
  if (plan.ratio >= 0.9) return palette.critical
  return plan.ratio >= 0.8 ? palette.warning : palette.accent
}

/** For pages in the app, which are always dark. */
export const APP_PALETTE: Palette = { ...OBSIDIAN, secondary: "secondaryLabel", track: "rgba(245, 245, 247, 0.2)" }
