import { swatches } from "./catalog"
import type { Swatch } from "./types"
import { FAMILIES } from "./designs"

export { FAMILIES }
type Family = typeof FAMILIES[number]
type Item = Family["items"][number]
export type StyleID = Item["id"]
export type Style = Item & {
  family: Family["key"]
  index: number
  badge: "rings" | "tracks" | "icons" | "vector"
  summary: "stack" | "rows" | "art"
  timeline: "bars" | "caps" | "art"
  smallTimeline: boolean
}

// Single-letter A…F and numbered A1…F6 have different series. Always use
// the explicit series key, never a prefix match on a design ID.
export const STYLES: Style[] = []
for (const family of FAMILIES) {
  family.items.forEach((item, index) => {
    const { id } = item
    const stacked = id === "U2" || id === "U6"
    STYLES.push({
      ...item, family: family.key, index,
      badge: id === "U2" ? "rings" : id === "U6" ? "tracks" : id === "F2" ? "icons" : "vector",
      summary: stacked ? "stack" : id === "F2" ? "rows" : "art",
      timeline: stacked ? "bars" : id === "F2" ? "caps" : "art",
      smallTimeline: family.key === "H" || family.key === "V" || id === "X6",
    })
  })
}
const styles = new Map<string, Style>(STYLES.map(s => [s.id, s]))
export type Settings = {
  style: StyleID
  palettes: Partial<Record<StyleID, string>>
  selected: Partial<Record<Family["key"], StyleID>>
  openRing: boolean
}
export const DEFAULTS: Settings = { style: "U2", palettes: {}, selected: {}, openRing: false }
const PREFS = "fitness-widget-studio.appearance.v1"
export const groups = [...new Set(swatches.map(s => s.group))]
const byID = new Map(swatches.map(s => [s.id, s]))
export function current(settings: Settings) {
  const style = styles.get(settings.style) ?? styles.get(DEFAULTS.style)!
  const swatch = byID.get(settings.palettes[style.id] ?? "") ?? byID.get(style.palette)!
  return { style, swatch, openRing: style.badge === "rings" && settings.openRing }
}

export function selectStyle(value: Settings, id: string): Settings {
  const next = styles.get(id)
  if (!next) return value
  const previous = current(value).style
  const selected = { ...value.selected, [previous.family]: previous.id, [next.family]: next.id }
  return { ...value, style: next.id, selected }
}

export function selectFamily(value: Settings, key: string): Settings {
  const family = FAMILIES.find(f => f.key === key)
  if (!family || current(value).style.family === key) return value
  return selectStyle(value, value.selected[family.key] ?? family.items[0].id)
}

export function selectSwatch(settings: Settings, swatch: Swatch): Settings {
  return { ...settings, palettes: { ...settings.palettes, [settings.style]: swatch.id } }
}

export function normalize(raw: unknown): Settings {
  if (raw === null || typeof raw !== "object") return DEFAULTS
  const input = raw as Partial<Settings>
  const palettes: Settings["palettes"] = {}
  for (const {id} of STYLES) {
    const value = input.palettes?.[id]
    if (typeof value === "string" && byID.has(value)) palettes[id] = value
  }
  const selected: Settings["selected"] = {}
  for (const {key} of FAMILIES) {
    const id = input.selected?.[key]
    if (id && styles.get(id)?.family === key) selected[key] = id
  }
  const style = styles.get(input.style ?? "")?.id ?? DEFAULTS.style
  return { style, palettes, selected, openRing: input.openRing === true }
}

// Same script's private storage in app and widget. Never use the original cache.
export function loadSettings(): Settings {
  try {
    const raw = Storage.get<unknown>(PREFS)
    return normalize(typeof raw === "string" ? JSON.parse(raw) : raw)
  } catch {
    return DEFAULTS
  }
}

export function saveSettings(value: Settings): boolean {
  try {
    return Storage.set(PREFS, JSON.stringify(normalize(value)))
  } catch {
    return false
  }
}
