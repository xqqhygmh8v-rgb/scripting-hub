/** Decoded RGBA estimates, not process RSS or WidgetKit budgets. */
export const THUMBNAIL_SCALE = 2
export const THUMBNAIL_CACHE_ENTRIES = 18
export const PREVIEW_SCALE = 2

// Keep the fast A/B switch in the default single-surface comparison.
// Three surfaces at once should retain only the current batch per surface.
export function previewCacheEntries(showAll: boolean): number {
  return showAll ? 1 : 2
}
