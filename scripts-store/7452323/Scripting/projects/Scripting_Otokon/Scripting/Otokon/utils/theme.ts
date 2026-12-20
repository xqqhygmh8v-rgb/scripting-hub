// ============================================================
// 主题与液态玻璃工具
// ============================================================

import type { Color } from "scripting"

export const ACCENT: Color = "#EE5C62"
export const ACCENT_SOFT: Color = "#F7D6D8"
export const HAS_LIQUID_GLASS = typeof UIGlass !== "undefined"
export const HIDDEN_NAV_BAR_BG = HAS_LIQUID_GLASS
  ? { visibility: "hidden" as const, bars: ["navigationBar"] as "navigationBar"[] }
  : undefined
export const HIDDEN_TOP_SCROLL_EDGE = HAS_LIQUID_GLASS
  ? { edges: ["top"] as "top"[], hidden: true }
  : undefined

export type GlassShapeKind = "card" | "capsule" | "circle"

export function glassEffectFor(shape: GlassShapeKind = "card", cornerRadius: number = 20) {
  if (!HAS_LIQUID_GLASS) return undefined
  const shapeVal =
    shape === "circle"
      ? ({ type: "circle" } as const)
      : shape === "capsule"
        ? ({ type: "capsule", style: "continuous" } as const)
        : ({ type: "rect", cornerRadius, style: "continuous" } as const)
  return { glass: UIGlass.regular().interactive(true), shape: shapeVal }
}

export function glassClip(shape: GlassShapeKind = "card", cornerRadius: number = 20) {
  if (shape === "circle") return { type: "circle" } as const
  if (shape === "capsule") return { type: "capsule", style: "continuous" } as const
  return { type: "rect", cornerRadius, style: "continuous" } as const
}
