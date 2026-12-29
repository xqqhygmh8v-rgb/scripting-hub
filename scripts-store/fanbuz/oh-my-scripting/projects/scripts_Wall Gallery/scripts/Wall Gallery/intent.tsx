import { Intent, Script } from "scripting"
import { naturalVariant, originalFile, trimOutbox } from "./media"
import { defaultFilter } from "./presets"
import { cleanText } from "./safe"
import { loadBing, searchWallhaven, wallpaperIDFromText } from "./sources"
import { loadFavorites, loadSettings, OUTBOX, safeID } from "./store"
import type { Variant, Wallpaper } from "./types"

const MODES = ["bing", "bing-uhd", "bing-portrait", "wallhaven", "wallhaven-portrait", "wallhaven-desktop", "favorites"]

async function exportFirst(items: { wallpaper: Wallpaper; variant?: Variant }[]) {
  for (const { wallpaper, variant = naturalVariant(wallpaper) } of items.slice(0, 3)) {
    const path = await originalFile(wallpaper, variant, OUTBOX, true).catch(() => undefined)
    if (path) {
      await trimOutbox(path).catch(() => {})
      return path
    }
  }
}

async function automation(mode: string) {
  const previous = await trimOutbox().catch(() => undefined)
  const settings = loadSettings()
  let path: string | undefined
  if (mode === "favorites") {
    const favorites = loadFavorites().map((item) => ({ ...item, order: Math.random() }))
    path = await exportFirst(favorites.sort((a, b) => a.order - b.order))
  } else if (mode.startsWith("wallhaven")) {
    const canvas = mode === "wallhaven-portrait" ? "phone" : mode === "wallhaven-desktop" ? "desktop" : settings.canvas
    const result = await searchWallhaven({ ...defaultFilter(canvas), sort: "random" }).catch(() => undefined)
    path = await exportFirst((result?.items ?? []).map((wallpaper) => ({ wallpaper })))
  }
  if (!path) {
    const items = await loadBing(settings.story, { singlePage: true, story: false }).catch(() => [])
    const variant: Variant = mode.endsWith("-portrait") ? "portrait" : "landscape"
    path = await exportFirst(items.map((wallpaper) => ({ wallpaper, variant })))
  }
  const result = path ?? await trimOutbox().catch(() => previous)
  Script.exit(result ? Intent.file(result) : undefined)
}

async function main() {
  const input = Intent.shortcutParameter
  if (!input) {
    const text = Intent.textsParameter?.[0]?.trim() ?? ""
    const id = safeID(text) ? text : wallpaperIDFromText(text)
    const { presentGallery } = await import("./index")
    await presentGallery({ tab: "explore", id, query: id ? "" : cleanText(text, 120) })
    return
  }
  const mode = input.type === "text" ? input.value.trim().toLowerCase() : ""
  if (MODES.includes(mode)) await automation(mode)
  else Script.exit()
}

void main().catch(() => Script.exit())
