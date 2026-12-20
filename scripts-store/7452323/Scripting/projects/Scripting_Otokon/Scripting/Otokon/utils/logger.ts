// ============================================================
// logger — 运行日志（最近 300 条，保存到 Storage）
// ============================================================

export type LogLevel = "info" | "warn" | "error"

export interface LogEntry {
  ts: number
  level: LogLevel
  scope: string
  message: string
}

const LOG_KEY = "aidoku_logs"
const MAX_LOGS = 300

export function getLogs(): LogEntry[] {
  try {
    const raw = Storage.get<string>(LOG_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function addLog(level: LogLevel, scope: string, message: string): void {
  try {
    const list = getLogs()
    list.unshift({ ts: Date.now(), level, scope, message: String(message || "") })
    if (list.length > MAX_LOGS) list.length = MAX_LOGS
    Storage.set(LOG_KEY, JSON.stringify(list))
  } catch {
    // ignore logging failure
  }
}

export function logInfo(scope: string, message: string): void {
  addLog("info", scope, message)
}

export function logWarn(scope: string, message: string): void {
  addLog("warn", scope, message)
}

export function logError(scope: string, message: string): void {
  addLog("error", scope, message)
}

export function clearLogs(): void {
  try {
    Storage.set(LOG_KEY, "[]")
  } catch {
    // ignore
  }
}
