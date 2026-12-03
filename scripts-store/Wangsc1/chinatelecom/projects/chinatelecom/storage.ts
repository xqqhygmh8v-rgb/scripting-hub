// storage.ts — 跨沙盒安全存储（Storage + Keychain + App Group 原子文件缓存）

declare const Storage: any
declare const Keychain: any
declare const FileManager: any

// ==================== Storage 封装 ====================

function hasStorage(): boolean {
  return !!Storage && typeof Storage.get === "function" && typeof Storage.set === "function"
}

export function safeGet(key: string): unknown {
  try {
    return hasStorage() ? Storage.get(key) : undefined
  } catch {
    return undefined
  }
}

export function safeSet(key: string, value: unknown) {
  try {
    if (!hasStorage()) return
    Storage.set(key, value)
  } catch {}
}

export function safeRemove(key: string) {
  try {
    if (!Storage) return
    if (typeof Storage.remove === "function") Storage.remove(key)
    else if (typeof Storage.delete === "function") Storage.delete(key)
    else Storage.set?.(key, null)
  } catch {}
}

export function safeGetBoolean(key: string, fallback: boolean): boolean {
  const v = safeGet(key)
  return typeof v === "boolean" ? v : fallback
}

export function safeSetBoolean(key: string, value: boolean) {
  safeSet(key, value === true)
}

export function safeGetObject<T>(key: string, fallback: T): T {
  try {
    const raw = safeGet(key)
    if (raw == null) return fallback
    if (typeof raw === "object") return raw as T
    if (typeof raw === "string") {
      const s = raw.trim()
      if (!s) return fallback
      const parsed = JSON.parse(s)
      return parsed == null ? fallback : (parsed as T)
    }
    return fallback
  } catch {
    return fallback
  }
}

export function safeSetObject(key: string, value: unknown) {
  try {
    if (!hasStorage()) return
    Storage.set(key, value ?? null)
  } catch {
    try {
      Storage?.set?.(key, JSON.stringify(value ?? null))
    } catch {}
  }
}

// ==================== Keychain 封装（按脚本沙盒隔离） ====================

const KC_FALLBACK_PREFIX = "china_telecom:kc_fallback:"

function hasKeychain(): boolean {
  return !!Keychain && typeof Keychain.get === "function" && typeof Keychain.set === "function"
}

export function safeKeychainGet(key: string): string {
  try {
    if (hasKeychain()) {
      const v = Keychain.get(key)
      return typeof v === "string" ? v : ""
    }
  } catch {}
  const fb = safeGet(`${KC_FALLBACK_PREFIX}${key}`)
  return typeof fb === "string" ? fb : ""
}

export function safeKeychainSet(key: string, value: string): boolean {
  const str = String(value ?? "")
  try {
    if (hasKeychain()) {
      return !!Keychain.set(key, str)
    }
  } catch {}
  safeSet(`${KC_FALLBACK_PREFIX}${key}`, str)
  return true
}

export function safeKeychainRemove(key: string) {
  try {
    if (hasKeychain() && typeof Keychain.remove === "function") {
      Keychain.remove(key)
    }
  } catch {}
  safeRemove(`${KC_FALLBACK_PREFIX}${key}`)
}

export function safeKeychainGetObject<T>(key: string, fallback: T): T {
  try {
    const raw = safeKeychainGet(key).trim()
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed == null ? fallback : (parsed as T)
  } catch {
    return fallback
  }
}

export function safeKeychainSetObject(key: string, value: unknown): boolean {
  try {
    return safeKeychainSet(key, JSON.stringify(value ?? null))
  } catch {
    return false
  }
}

// ==================== App Group 共享文件缓存（App 与 Widget 互通） ====================

function getSharedCacheDirPath(): string | null {
  try {
    if (!FileManager) return null
    // appGroupDocumentsDirectory 可在主 App、Widget 与 AppIntent 扩展间共享访问；documentsDirectory 在小组件中不可访问
    if (typeof FileManager.appGroupDocumentsDirectory === "string" && FileManager.appGroupDocumentsDirectory) {
      return FileManager.appGroupDocumentsDirectory
    }
    if (typeof FileManager.documentsDirectory === "string" && FileManager.documentsDirectory) {
      return FileManager.documentsDirectory
    }
  } catch {}
  return null
}

function joinPath(dir: string, name: string): string {
  return `${String(dir).replace(/\/+$/, "")}/${String(name).replace(/^\/+/, "")}`
}

function fileExists(path: string): boolean {
  try {
    if (!FileManager) return false
    if (typeof FileManager.existsSync === "function") return !!FileManager.existsSync(path)
    if (typeof FileManager.fileExists === "function") return !!FileManager.fileExists(path)
  } catch {}
  return false
}

function readTextSync(path: string): string | null {
  try {
    if (!FileManager || !fileExists(path)) return null
    if (typeof FileManager.readAsStringSync === "function") return FileManager.readAsStringSync(path)
    if (typeof FileManager.readString === "function") return FileManager.readString(path)
  } catch {}
  return null
}

function writeTextSync(path: string, text: string): boolean {
  try {
    if (!FileManager) return false
    if (typeof FileManager.writeAsStringSync === "function") {
      FileManager.writeAsStringSync(path, text)
      return true
    }
    if (typeof FileManager.writeString === "function") {
      FileManager.writeString(path, text)
      return true
    }
  } catch {}
  return false
}

function removeFileSync(path: string) {
  try {
    if (!FileManager || !fileExists(path)) return
    if (typeof FileManager.removeSync === "function") FileManager.removeSync(path)
    else if (typeof FileManager.remove === "function") FileManager.remove(path)
  } catch {}
}

export function readSharedJsonFile<T>(fileName: string, backupFileName?: string): T | null {
  const dir = getSharedCacheDirPath()
  if (!dir) return null
  const primary = joinPath(dir, fileName)
  const rawPrimary = readTextSync(primary)
  if (rawPrimary) {
    try {
      const parsed = JSON.parse(rawPrimary)
      if (parsed != null) return parsed as T
    } catch {}
  }
  if (backupFileName) {
    const rawBak = readTextSync(joinPath(dir, backupFileName))
    if (rawBak) {
      try {
        const parsed = JSON.parse(rawBak)
        if (parsed != null) return parsed as T
      } catch {}
    }
  }
  return null
}

export function writeSharedJsonFileAtomic(fileName: string, data: unknown, backupFileName?: string): boolean {
  const dir = getSharedCacheDirPath()
  if (!dir) return false
  let text = ""
  try {
    text = JSON.stringify(data)
  } catch {
    return false
  }
  const primary = joinPath(dir, fileName)
  if (backupFileName && fileExists(primary)) {
    const existing = readTextSync(primary)
    if (existing) writeTextSync(joinPath(dir, backupFileName), existing)
  }
  const tmp = joinPath(dir, `${fileName}.tmp`)
  if (!writeTextSync(tmp, text)) return writeTextSync(primary, text)
  try {
    if (typeof FileManager.moveSync === "function") {
      if (fileExists(primary)) removeFileSync(primary)
      FileManager.moveSync(tmp, primary)
      return true
    }
  } catch {}
  const ok = writeTextSync(primary, text)
  removeFileSync(tmp)
  return ok
}

export function removeSharedJsonFile(fileName: string, backupFileName?: string) {
  const dir = getSharedCacheDirPath()
  if (!dir) return
  removeFileSync(joinPath(dir, fileName))
  removeFileSync(joinPath(dir, `${fileName}.tmp`))
  if (backupFileName) removeFileSync(joinPath(dir, backupFileName))
}

export function formatDuration(minutes: number): string {
  const m = Number(minutes)
  if (!Number.isFinite(m) || m <= 0) return "0 分钟"
  if (m < 60) return `${Math.round(m)} 分钟`
  if (m >= 1440) {
    const d = m / 1440
    return Math.abs(d - Math.round(d)) < 1e-6 ? `${Math.round(d)} 天` : `${d.toFixed(1)} 天`
  }
  const h = m / 60
  return Math.abs(h - Math.round(h)) < 1e-6 ? `${Math.round(h)} 小时` : `${h.toFixed(1)} 小时`
}

export function errToString(e: unknown): string {
  if (e instanceof Error) return e.message || String(e)
  if (typeof e === "string") return e
  try {
    return JSON.stringify(e)
  } catch {
    return String(e)
  }
}
