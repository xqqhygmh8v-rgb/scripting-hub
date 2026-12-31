// Pure helpers. No I/O, no UI, no runtime access.

export const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : "加载失败，检查网络后重试"
