// ============================================================
// Type declarations for Scripting app globals
// ============================================================

// fetch API
declare function fetch(
  url: string,
  options?: {
    method?: string
    headers?: Record<string, string>
    body?: string
  }
): Promise<{
  ok: boolean
  status: number
  statusText: string
  json(): Promise<any>
  text(): Promise<string>
  headers: { get(name: string): string | null }
}>

// Storage
declare const Storage: {
  get<T = string>(key: string): T | undefined
  set(key: string, value: string): void
  remove(key: string): void
  keys(): string[]
}

// Notification (global)
declare const Notification: {
  schedule(options: Record<string, any>): Promise<boolean>
}
