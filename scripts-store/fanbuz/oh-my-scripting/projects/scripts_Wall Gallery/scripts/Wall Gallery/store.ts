import { Path } from "scripting"
import { CANVASES, LANGUAGES } from "./presets"
import type { Favorite, Settings, Wallpaper, WidgetQueue, Variant, StoryLanguage } from "./types"

export const ROOT = Path.join(FileManager.appGroupDocumentsDirectory, "wall-gallery")
export const CACHE = Path.join(ROOT, "cache")
export const FAV_THUMBS = Path.join(ROOT, "fav-thumbs")
export const WIDGET = Path.join(ROOT, "widget")
export const OUTBOX = Path.join(ROOT, "outbox")
const FAVORITE = "wall-gallery.favorite."
const QUEUE = "wall-gallery.queue."
const CURSOR = "wall-gallery.cursor."
const TAPPED = "wall-gallery.tapped."
const SETTINGS = "wall-gallery.settings"

export function loadSettings(): Settings {
  const stored = Storage.get<Settings>(SETTINGS)
  return {
    canvas: stored && CANVASES.includes(stored.canvas) ? stored.canvas : "device",
    story: stored && LANGUAGES.includes(stored.story) ? stored.story : Device.systemLanguageCode === "zh" ? "zh-CN" : "en-US",
    widgetMode: stored?.widgetMode === "favorites" ? "favorites" : "bing",
    cleanFrame: stored?.cleanFrame === true,
    widgetButtons: stored?.widgetButtons !== false,
  }
}

export function saveSettings(patch: Partial<Settings>) {
  const next = { ...loadSettings(), ...patch }
  if (!Storage.set(SETTINGS, next)) throw new Error("Settings storage unavailable")
  return next
}

export const safeID = (id: unknown): id is string => typeof id === "string" && /^(?:bing-[a-z\d_-]{1,101}|wallhaven-[a-z\d]{6})$/.test(id)
export const isFileName = (name: unknown): name is string =>
  typeof name === "string" && /^[a-z0-9][a-z0-9._-]{0,235}$/i.test(name) && !name.endsWith(".part")

export function pathIfPresent(directory: string, file?: string) {
  if (!isFileName(file)) return
  const path = Path.join(directory, file)
  if (FileManager.existsSync(path)) return path
}

export function findFavorite(id: string) {
  return safeID(id) ? Storage.get<Favorite>(FAVORITE + id) ?? undefined : undefined
}

export function loadFavorites() {
  return Storage.keys().filter((key) => key.startsWith(FAVORITE)).flatMap((key) => {
    const favorite = findFavorite(key.slice(FAVORITE.length))
    return favorite ? [favorite] : []
  }).sort((a, b) => b.addedAt - a.addedAt)
}

export function setFavorite(wallpaper: Wallpaper, on: boolean, thumb?: string, variant?: Variant) {
  if (!safeID(wallpaper.id)) return
  const current = findFavorite(wallpaper.id)
  const key = FAVORITE + wallpaper.id
  if (!on) {
    if (current) Storage.remove(key)
    return
  }
  const next: Favorite = {
    wallpaper: current?.wallpaper ?? wallpaper,
    addedAt: current?.addedAt ?? Date.now(),
    thumb: isFileName(thumb) ? thumb : variant && variant !== current?.variant ? undefined : current?.thumb,
    variant: variant ?? current?.variant,
  }
  // A write touches only this image's key, so another process can update a different favorite.
  if (!Storage.set(key, next)) throw new Error("Favorite storage unavailable")
  return next
}

export function rememberFavoriteThumb(id: string, addedAt: number, variant: Variant, thumb: string) {
  const current = findFavorite(id)
  if (current?.addedAt === addedAt && current.variant === variant && !pathIfPresent(FAV_THUMBS, current.thumb)) {
    setFavorite(current.wallpaper, true, thumb)
  }
}

export function undoAddedFavorite(id: string, addedAt: number) {
  const current = findFavorite(id)
  if (current?.addedAt === addedAt) setFavorite(current.wallpaper, false)
}

export function widgetScope(family: string, parameter: string) {
  return JSON.stringify([family, parameter.slice(0, 120)])
}

export function validScope(scope: unknown): scope is string {
  if (typeof scope !== "string" || scope.length > 768) return false
  try {
    const value: unknown = JSON.parse(scope)
    return Array.isArray(value) && value.length === 2 && typeof value[0] === "string" &&
      /^[a-zA-Z]{1,35}$/.test(value[0]) && typeof value[1] === "string" && value[1].length <= 120
  } catch { return false }
}

export const readQueue = (scope: string) => Storage.get<WidgetQueue>(QUEUE + scope) ?? undefined
export const allQueues = () => Storage.keys().filter((key) => key.startsWith(QUEUE)).flatMap((key) => {
  const queue = readQueue(key.slice(QUEUE.length))
  return queue ? [queue] : []
})

export function findQueueEntry(id: string, preferredScope?: string) {
  if (validScope(preferredScope)) {
    const queue = readQueue(preferredScope)
    const entry = queue?.entries.find((item) => item.wallpaper.id === id)
    if (queue && entry) return { queue, entry }
  }
  const all = allQueues().sort((a, b) => b.updatedAt - a.updatedAt)
  for (const queue of all) {
    const entry = queue.entries.find((item) => item.wallpaper.id === id)
    if (entry) return { queue, entry }
  }
}

export function publishQueue(scope: string, next: WidgetQueue) {
  if (!Storage.set(QUEUE + scope, next)) throw new Error("Widget cache unavailable")
}

export function currentEntry(scope: string, queue?: WidgetQueue) {
  const id = Storage.get<string>(CURSOR + scope)
  return queue?.entries.find((entry) => entry.wallpaper.id === id) ?? queue?.entries[0]
}

export function advanceQueue(scope: string) {
  const entries = readQueue(scope)?.entries.filter((entry) => pathIfPresent(WIDGET, entry.file)) ?? []
  if (!entries.length) return
  const id = Storage.get<string>(CURSOR + scope)
  const index = Math.max(0, entries.findIndex((entry) => entry.wallpaper.id === id))
  Storage.set(CURSOR + scope, entries[(index + 1) % entries.length].wallpaper.id)
}

export function markWidgetTapped(scope?: string) {
  Storage.set(TAPPED + (scope ?? "all"), Date.now())
}

export function recentlyTapped(scope: string, now = Date.now()) {
  return [scope, "all"].some((key) => now - (Storage.get<number>(TAPPED + key) ?? 0) < 60_000)
}

export const cachedBing = (language: StoryLanguage) => Storage.get<Wallpaper[]>(`wall-gallery.bing.${language}`) ?? []
export const rememberBing = (language: StoryLanguage, items: Wallpaper[]) => Storage.set(`wall-gallery.bing.${language}`, items)

export function consumeViewerHint() {
  const key = "wall-gallery.viewer-hint"
  if (Storage.get<boolean>(key)) return false
  Storage.set(key, true)
  return true
}
