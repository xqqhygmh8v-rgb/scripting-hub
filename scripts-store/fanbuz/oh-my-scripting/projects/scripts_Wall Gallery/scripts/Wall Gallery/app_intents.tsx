import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { copyFavoritePreview } from "./media"
import {
  advanceQueue, FAV_THUMBS, findFavorite, findQueueEntry, markWidgetTapped,
  pathIfPresent, safeID, setFavorite, validScope, WIDGET,
} from "./store"

export const NextWallpaperIntent = AppIntentManager.register({
  name: "NextWallpaperIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ scope }: { scope: string }) => {
    if (!validScope(scope)) return
    markWidgetTapped(scope)
    advanceQueue(scope)
    Widget.reloadAll()
  },
})

export const ToggleFavoriteIntent = AppIntentManager.register({
  name: "ToggleFavoriteIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ id, on, scope }: { id: string; on: boolean; scope?: string }) => {
    if (!safeID(id) || typeof on !== "boolean") return
    markWidgetTapped(validScope(scope) ? scope : undefined)
    try {
      const current = findFavorite(id)
      if (!on) {
        if (current) setFavorite(current.wallpaper, false)
        return
      }
      const match = findQueueEntry(id, scope)
      const entry = match?.entry
      const path = entry && pathIfPresent(WIDGET, entry.file)
      if (entry && path) {
        const thumb = current?.variant === entry.variant && pathIfPresent(FAV_THUMBS, current?.thumb)
          ? current?.thumb : await copyFavoritePreview(path, entry.wallpaper, entry.variant)
        setFavorite(entry.wallpaper, true, thumb, entry.variant)
      }
    } finally { Widget.reloadAll() }
  },
})
