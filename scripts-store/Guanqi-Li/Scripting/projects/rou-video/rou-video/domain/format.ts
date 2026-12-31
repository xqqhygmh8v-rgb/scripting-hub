// Domain layer: pure formatting / list rules. No layer imports.

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "加载失败，检查网络后重试"

export const fmtTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m)
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`
}

/** 首页板块只显示能铺满整行的数量：向下取列数的倍数（10→9、11→9、
 * 12→12，3 列；11→10、12→12，2 列）；总数不足一整行时全显示。 */
export function fullRows<T>(items: T[], cols: number): T[] {
  const count = Math.floor(items.length / cols) * cols
  return count > 0 ? items.slice(0, count) : items
}
