// ============================================================
// savedSearch — 源内保存的搜索条件（关键字 + 动态过滤器）
// ============================================================

export interface SavedSearch {
  id: string
  name: string
  query: string
  filters: Record<string, any>
}

function keyOf(sourceId: string): string {
  return `aidoku_saved_searches_${sourceId}`
}

export function getSavedSearches(sourceId: string): SavedSearch[] {
  try {
    const raw = Storage.get<string>(keyOf(sourceId))
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeSavedSearches(sourceId: string, list: SavedSearch[]): void {
  try {
    Storage.set(keyOf(sourceId), JSON.stringify(list))
  } catch {
    // ignore
  }
}

export function addSavedSearch(
  sourceId: string,
  name: string,
  query: string,
  filters: Record<string, any>,
): SavedSearch {
  const item: SavedSearch = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: name.trim() || "未命名搜索",
    query,
    filters: { ...filters },
  }
  const list = getSavedSearches(sourceId)
  list.unshift(item)
  writeSavedSearches(sourceId, list.slice(0, 100))
  return item
}

export function deleteSavedSearch(sourceId: string, id: string): void {
  writeSavedSearches(
    sourceId,
    getSavedSearches(sourceId).filter((s) => s.id !== id),
  )
}
