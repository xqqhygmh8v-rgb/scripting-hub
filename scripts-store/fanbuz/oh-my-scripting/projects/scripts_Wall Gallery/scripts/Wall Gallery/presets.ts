import type { CanvasPreset, Category, ExploreFilter, StoryLanguage } from "./types"

export const CANVASES: CanvasPreset[] = ["device", "phone", "desktop", "mac", "wide"]
export const LANGUAGES: StoryLanguage[] = ["zh-CN", "en-US", "ja-JP", "en-GB", "de-DE"]
export const PALETTE = ["000000", "ffffff", "abbcda", "0066cc", "333399", "663399", "66cccc", "336600", "e7d8b1", "cc6633", "996633"]
export const CATEGORIES: Category[] = [0, 1, 2]

export function defaultFilter(canvas: CanvasPreset): ExploreFilter {
  return { query: "", canvas, sort: "toplist", categories: "100", minimum: "" }
}

/** Curated natural scenery query used for Today picks and Deck so unprompted feeds stay gallery-grade. */
export function curatedFilter(canvas: CanvasPreset): ExploreFilter {
  return { query: "landscape nature", canvas, sort: "toplist", categories: "100", minimum: "" }
}

export function hexColor(value: unknown): string {
  return typeof value === "string" && /^#?[0-9a-f]{6}$/i.test(value) ? value.replace("#", "").toLowerCase() : ""
}

function rgb(hex: string) {
  return [0, 2, 4].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
}

export function nearestColor(value: string): string | undefined {
  const hex = hexColor(value)
  if (!hex) return undefined
  const target = rgb(hex)
  const distance = (color: string) => rgb(color).reduce((sum, channel, index) => sum + (channel - target[index]) ** 2, 0)
  return PALETTE.reduce((nearest, color) => distance(color) < distance(nearest) ? color : nearest)
}

export function safeCategories(value: string) {
  return /^[01]{3}$/.test(value) && value !== "000" ? value : "100"
}

export function toggleCategory(value: string, category: Category) {
  const flags = safeCategories(value).split("")
  flags[category] = flags[category] === "1" ? "0" : "1"
  const next = flags.join("")
  return next === "000" ? value : next
}

export function canvasQuery(preset: CanvasPreset, screen = Device.screen) {
  switch (preset) {
    case "phone": return { ratios: "portrait", atleast: "1080x1920" }
    case "desktop": return { ratios: "16x9", atleast: "1920x1080" }
    case "mac": return { ratios: "16x10", atleast: "1920x1200" }
    case "wide": return { ratios: "21x9,32x9", atleast: "2560x1080" }
    case "device": {
      const width = Math.round(screen.width * screen.scale)
      const height = Math.round(screen.height * screen.scale)
      return { ratios: height >= width ? "portrait" : "landscape", atleast: `${width}x${height}` }
    }
  }
}

export function wallhavenMinimum(canvas: CanvasPreset, minimum: ExploreFilter["minimum"]) {
  const { ratios, atleast } = canvasQuery(canvas)
  if (!minimum) return { ratios, atleast }
  const [width, height] = atleast.split("x").map(Number)
  const [long, short] = minimum.split("x").map(Number)
  const portrait = ratios === "portrait"
  return {
    ratios,
    atleast: `${Math.max(width, portrait ? short : long)}x${Math.max(height, portrait ? long : short)}`,
  }
}
