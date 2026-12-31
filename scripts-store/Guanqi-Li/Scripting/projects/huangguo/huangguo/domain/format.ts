// Pure helpers shared by app and ui. No I/O, no runtime access.

export const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "加载失败，检查网络后重试"

export function pagePath(base: string, page: number): string {
  return page > 1 ? base + page + "/" : base
}

export const formatPlayerTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) seconds = 0
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m)
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(s).padStart(2, "0")}`
}
