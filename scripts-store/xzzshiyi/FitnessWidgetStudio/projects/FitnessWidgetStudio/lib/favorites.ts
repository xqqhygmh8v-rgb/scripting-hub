import { swatches } from "./catalog"
import { current, selectStyle, selectSwatch, STYLES } from "./settings"
import type { Settings, StyleID } from "./settings"

// Bookmarks are independent of the applied widget settings and never store
// captions, thumbnails or health data. A palette edit creates a distinct look.
const KEY = "fitness-widget-studio.favorites.v1"
export type Favorite = { style: StyleID, palette: string, openRing: boolean }

export function favoriteOf(settings: Settings): Favorite {
  const {style,swatch,openRing} = current(settings)
  return {style:style.id, palette:swatch.id, openRing}
}

export function favoriteKey(item: Favorite) {
  return item.style + "-" + item.palette + (item.openRing ? "-open" : "")
}

export function restoreFavorite(draft: Settings, item: Favorite): Settings {
  const swatch = swatches.find(s => s.id === item.palette)
  if (!swatch) return draft
  const next = selectSwatch(selectStyle(draft, item.style), swatch)
  return item.style === "U2" ? { ...next, openRing: item.openRing } : next
}

export function normalizeFavorites(input: unknown): Favorite[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const valid: Favorite[] = []
  for (const entry of input) {
    if (!entry || typeof entry !== "object") continue
    const style = STYLES.find(s => s.id === entry.style)
    if (!style || !swatches.some(s => s.id === entry.palette)) continue
    const item = {style:style.id, palette:entry.palette, openRing:style.id === "U2" && entry.openRing === true}
    const id = favoriteKey(item)
    if (seen.has(id)) continue
    seen.add(id)
    valid.push(item)
  }
  return valid
}

export function loadFavorites(): Favorite[] {
  try {
    const data = Storage.get<unknown>(KEY)
    return normalizeFavorites(typeof data === "string" ? JSON.parse(data) : data)
  } catch {
    return []
  }
}

export function saveFavorites(items: Favorite[]): boolean {
  try {
    return Storage.set(KEY, JSON.stringify(items))
  } catch {
    return false
  }
}

export function toggleFavorite(list: Favorite[], item: Favorite): Favorite[] {
  const key = favoriteKey(item)
  const remaining = list.filter(f => favoriteKey(f) !== key)
  return remaining.length === list.length ? [item, ...list] : remaining
}
