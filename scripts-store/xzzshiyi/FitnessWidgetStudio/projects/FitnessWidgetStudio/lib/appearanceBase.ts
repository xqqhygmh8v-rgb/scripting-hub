import type { Color, LinearGradient } from "scripting"
import type { Hex, Pigments } from "./types"
import type { Style } from "./settings"
import type { Swatch } from "./types"

export type Tone = "light" | "dark"
export type Surface = "standard" | "transparent" | "blur"

export function mix(a: Hex, b: Hex, t: number): Hex {
  return `#${[1, 3, 5].map(k => {
    const channel = parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t
    return Math.round(channel).toString(16).padStart(2, "0")
  }).join("")}`
}

// The same gradient is used by the real widget and the standard in-app preview.
export function paletteResolved(selection: {style: Style, swatch: Swatch, openRing: boolean}, scheme: Tone, strong = false) {
  const { style, swatch, openRing } = selection
  const dark = scheme === "dark"
  const p: Pigments = swatch[scheme]
  const veil = style.family === "U" || style.family === "E"
  const wash = (i: number, t: number) => mix(p.bg, p.acc[i], dark ? t * 0.91 : t)
  const background: LinearGradient = veil ? {
    colors: [wash(1, 0.099), mix(p.bg, dark ? p.end : "#fff6ed", dark ? 0.55 : 0.81), wash(2, 0.119)],
    startPoint: { x: 0.04, y: 0.31 }, endPoint: { x: 0.99, y: 0.77 },
  } : {
    colors: [p.bg, p.end], startPoint: { x: 0.03, y: 0.01 }, endPoint: { x: 0.94, y: 0.97 },
  }
  const halo: Color = dark ? "rgba(0,0,0,0.70)" : "rgba(255,255,255,0.84)"
  return {
    ...p, style, openRing, dark, strong, background, halo,
    muted: strong ? p.ink : p.muted, acc: strong ? p.read : p.acc,
    id: [style.id, swatch.id, openRing, scheme, strong].join("-"),
  }
}
export type Palette = ReturnType<typeof paletteResolved>

export function needsSystemBackground(w: {
  isTransparentMode: boolean; isBlurMode: boolean; isTransparentBackground: boolean
}) {
  // Includes Scripting's separately configured screenshot-based transparency.
  return w.isTransparentMode || w.isBlurMode || w.isTransparentBackground
}
