// ============================================================
// Network utilities
// 对应官方 URLSession wrapper
// ============================================================

let requestId = 0

/**
 * 简单 JSON fetch
 */
export async function jsonFetch<T = any>(url: string, options?: any): Promise<T> {
  const resp = await fetch(url, {
    method: "GET",
    ...options,
  })
  if (!resp.ok) throw new Error(`HTTP ${resp.status}: ${resp.statusText}`)
  return resp.json()
}

/**
 * 生成请求 ID
 */
export function nextRequestId(): number {
  return ++requestId
}

/**
 * 延迟工具函数
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
