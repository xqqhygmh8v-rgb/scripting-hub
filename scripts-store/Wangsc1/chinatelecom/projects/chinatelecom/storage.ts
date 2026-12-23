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

export function safeRemove(key: string) {
  try {
    if (!hasStorage()) return false
    const exists = () => typeof Storage.contains === "function" ? Storage.contains(key) : Storage.get(key) != null
    if (!exists()) return true
    if (typeof Storage.remove === "function") Storage.remove(key)
    else if (typeof Storage.delete === "function") Storage.delete(key)
    else Storage.set(key, null)
    return !exists()
  } catch { return false }
}

export function safeGetBoolean(key: string, fallback: boolean): boolean {
  const v = safeGet(key)
  return typeof v === "boolean" ? v : fallback
}

export function safeSetBoolean(key: string, value: boolean) {
  return safeSetObject(key, value) && safeGet(key) === value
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
  if (raw == null && Storage.contains?.(key)) throw new Error("存储读取不完整")
  return typeof raw === "string" ? JSON.parse(raw) : raw
}

// ==================== Keychain 封装（按脚本沙盒隔离） ====================

const KC_FALLBACK_PREFIX = "china_telecom:kc_fallback:"

function hasKeychain(): boolean {
  return typeof Keychain !== "undefined" && typeof Keychain.get === "function" && typeof Keychain.set === "function"
}

function keychainEntryExists(key: string) {
  return Keychain.contains?.(key) === true || Keychain.get(key) != null
}

// get 返回空值不一定代表键不存在，迁移时不得覆盖暂不可读的主值。
export function migrateKeychainValue(key: string, value: string): boolean {
  try {
    if (!hasKeychain() || keychainEntryExists(key) || keychainEntryExists(key + ":legacyConflict")) return false
    return safeKeychainSet(key, value)
  } catch { return false }
}

export function safeKeychainGet(key: string): string {
  try {
    if (!hasKeychain()) return ""
    const value = Keychain.get(key)
    const legacy = safeGet(KC_FALLBACK_PREFIX + key)
    if (typeof value === "string" && value) {
      if (typeof legacy === "string" && legacy && legacy !== value) {
        // 冲突副本隔离到钥匙串，不允许再自动恢复成主凭据。
        const isolated = key + ":legacyConflict"
        const previous = Keychain.get(isolated)
        if ((previous && previous !== legacy) || (!previous && (keychainEntryExists(isolated) || !Keychain.set(isolated, legacy))) ||
            Keychain.get(isolated) !== legacy) return ""
      }
      if (legacy && !safeRemove(KC_FALLBACK_PREFIX + key)) return ""
      return value
    }
    if (typeof legacy === "string" && legacy && migrateKeychainValue(key, legacy)) return legacy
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
  if (!safeRemove(KC_FALLBACK_PREFIX + key)) return false
  try {
    if (!hasKeychain() || typeof Keychain.remove !== "function") return false
    for (const k of [key, key + ":legacyConflict"]) {
      if (keychainEntryExists(k) && (Keychain.remove(k) === false || keychainEntryExists(k))) return false
    }
    return true
  } catch { return false }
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
    const exists = () => typeof FileManager.existsSync === "function" ? FileManager.existsSync(path) : FileManager.fileExists(path)
    if (!exists()) return true
    if (typeof FileManager.removeSync !== "function") return false
    FileManager.removeSync(path)
    return !exists()
  } catch { return false }
}

// 只在同步提交期间占用账号锁。扩展被系统中断后仅回收本脚本遗留的空锁目录。
export function withCacheCommit<T>(fileName: string, commit: () => T): T {
  const dir = getSharedCacheDirPath()
  if (!dir || typeof FileManager.createDirectorySync !== "function") return commit()
  const lock = joinPath(dir, `${fileName}.commit-lock`)
  if (fileExists(lock)) {
    const stat = FileManager.statSync(lock)
    const ts = stat.creationDate < 1e11 ? stat.creationDate * 1000 : stat.creationDate
    if (stat.type === "directory" && ts > 0 && Date.now() - ts > 60000 && !FileManager.readDirectorySync(lock).length) {
      removeFileSync(lock)
    }
  }
  try { FileManager.createDirectorySync(lock, false) }
  catch { throw new Error("另一次刷新正在保存，请稍后重试") }
  try { return commit() } finally { removeFileSync(lock) }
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
  if (!dir) return false
  const files = [fileName, `${fileName}.tmp`]
  if (backupFileName) files.push(backupFileName)
  return files.map(name => removeFileSync(joinPath(dir, name))).every(Boolean)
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
