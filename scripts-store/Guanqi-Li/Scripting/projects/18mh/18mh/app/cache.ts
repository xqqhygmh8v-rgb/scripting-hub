// App-layer shared caches: survive tab switches and re-renders,
// cleared selectively by the root controller (tag jump / settings).

import type {
  FilterOption, FilterRow, Item, Kind, TagGroup,
} from "../domain/types"

export type PageCacheEntry = {
  items: Item[]
  page: number
  total: number
  filters?: FilterRow[]
  selected?: Record<string, string>
  basePath?: string
  query?: Record<string, string>
  rowSel?: Record<string, FilterOption>
}

export const pageCache = new Map<string, PageCacheEntry>()
export const homeCache: { sections: { kind: Kind; items: Item[] }[] } = {
  sections: [],
}
export const tagCache = new Map<string, TagGroup[]>()

/** Tag jump requested from a detail page, consumed by the list tab. */
export const pendingTagRef: {
  current: { kind: string; label: string } | null
} = { current: null }
