// storage.ts — 跨沙盒安全存储（Storage + Keychain + App Group 双槽文件缓存）

declare const Storage: any
declare const Keychain: any
declare const FileManager: any

// ==================== Storage 封装 ====================

function hasStorage(): boolean {
  return !!Storage && typeof Storage.get === "function" && typeof Storage.set === "function"
}

function safeGet(key: string): unknown {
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

export function safeSetObject(key: string, value: unknown): boolean {
  try {
    return hasStorage() && Storage.set(key, value ?? null) !== false
  } catch {
    return false
  }
}

// 账号索引的读取失败不能当作首次安装，否则可能覆盖已有列表。
export function readStoredObject(key: string): unknown {
  if (!hasStorage()) throw new Error("暂时无法访问本地存储")
  const raw = Storage.get(key)
  return typeof raw === "string" ? JSON.parse(raw) : raw
}

// ==================== Keychain 封装（按脚本沙盒隔离） ====================

const KC_FALLBACK_PREFIX = "china_telecom:kc_fallback:"

function hasKeychain(): boolean {
  return typeof Keychain !== "undefined" && typeof Keychain.get === "function" && typeof Keychain.set === "function"
}

export function safeKeychainGet(key: string): string {
  try {
    if (!hasKeychain()) return ""
    const value = Keychain.get(key)
    const legacy = safeGet(KC_FALLBACK_PREFIX + key)
    if (typeof value === "string" && value) {
      if (legacy === value) safeRemove(KC_FALLBACK_PREFIX + key)
      return value
    }
    if (typeof legacy === "string" && legacy && safeKeychainSet(key, legacy)) return legacy
  } catch {}
  return ""
}

export function safeKeychainSet(key: string, value: string): boolean {
  try {
    if (!hasKeychain() || !Keychain.set(key, value) || Keychain.get(key) !== value) return false
    safeRemove(KC_FALLBACK_PREFIX + key)
    return true
  } catch {
    return false
  }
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

export function readSharedJsonFile(fileName: string): unknown {
  const dir = getSharedCacheDirPath()
  if (!dir) return null
  try {
    const text = readTextSync(joinPath(dir, fileName))
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

// 只替换较旧的槽位；即使宿主不支持覆盖式 rename，另一个有效槽位仍可读取。
export function writeCacheSlot(fileName: string, data: unknown): boolean {
  const dir = getSharedCacheDirPath()
  if (!dir) return false
  const target = joinPath(dir, fileName)
  const tmp = `${target}.${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`
  try {
    const text = JSON.stringify(data)
    if (!writeTextSync(tmp, text) || readTextSync(tmp) !== text) return false
    if (typeof FileManager.renameSync === "function") {
      try {
        FileManager.renameSync(tmp, target)
        if (readTextSync(target) === text) return true
      } catch {}
    }
    return writeTextSync(target, text) && readTextSync(target) === text
  } catch {
    return false
  } finally {
    removeFileSync(tmp)
  }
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
