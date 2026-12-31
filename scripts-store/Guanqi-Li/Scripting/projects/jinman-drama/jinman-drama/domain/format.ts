// Pure helpers. No I/O, no UI, no runtime access.

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "加载失败，检查网络后重试"
}
