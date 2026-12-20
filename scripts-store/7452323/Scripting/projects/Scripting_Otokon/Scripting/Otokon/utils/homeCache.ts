// ============================================================
// homeCache — 按源缓存最近一次成功的首页布局（上卡片下列表）
// 避免 getHome 偶发失败/刷新时退回纯列表造成布局跳动
// ============================================================

const STORAGE_PREFIX = "aidoku_home_cache_v1_"
const MAX_CACHE_JSON = 400_000

const memory = new Map<string, any>()

function cacheKey(sourceId: string): string {
  return STORAGE_PREFIX + sourceId
}

export function getCachedHome(sourceId: string): any | null {
  if (!sourceId) return null
  if (memory.has(sourceId)) return memory.get(sourceId)
  try {
    const raw = Storage.get<string>(cacheKey(sourceId))
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && Array.isArray(parsed.components) && parsed.components.length > 0) {
      memory.set(sourceId, parsed)
      return parsed
    }
  } catch {
    // 缓存损坏时忽略
  }
  return null
}

export function saveCachedHome(sourceId: string, layout: any): void {
  if (!sourceId || !layout || !Array.isArray(layout.components) || layout.components.length === 0) {
    return
  }
  memory.set(sourceId, layout)
  try {
    const json = JSON.stringify(layout)
    if (json.length <= MAX_CACHE_JSON) Storage.set(cacheKey(sourceId), json)
  } catch {
    // 缓存写入失败不影响当前显示
  }
}

export function clearCachedHome(sourceId: string): void {
  if (!sourceId) return
  memory.delete(sourceId)
  try {
    const key = cacheKey(sourceId)
    if (typeof (Storage as any).remove === "function") (Storage as any).remove(key)
    else Storage.set(key, "")
  } catch {
    // ignore
  }
}
