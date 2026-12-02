// storage.ts — 本地 Storage 与单文件原子 JSON 缓存工具

declare const Storage: any
declare const FileManager: any

export type BaseDir = "documents" | "library" | "temporary"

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

function getBaseDirPath(baseDir: BaseDir = "documents"): string | null {
  try {
    if (!FileManager) return null
    if (baseDir === "documents") return FileManager.documentsDirectory || null
    if (baseDir === "library") return FileManager.libraryDirectory || FileManager.documentsDirectory || null
    if (baseDir === "temporary") return FileManager.temporaryDirectory || FileManager.documentsDirectory || null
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

export function readJsonSingleFile<T>(opts: {
  fileName: string
  backupFileName?: string
  baseDir?: BaseDir
}): T | null {
  const dir = getBaseDirPath(opts.baseDir ?? "documents")
  if (!dir) return null
  const primary = joinPath(dir, opts.fileName)
  const rawPrimary = readTextSync(primary)
  if (rawPrimary) {
    try {
      const parsed = JSON.parse(rawPrimary)
      if (parsed != null) return parsed as T
    } catch {}
  }
  if (opts.backupFileName) {
    const bak = joinPath(dir, opts.backupFileName)
    const rawBak = readTextSync(bak)
    if (rawBak) {
      try {
        const parsed = JSON.parse(rawBak)
        if (parsed != null) return parsed as T
      } catch {}
    }
  }
  return null
}

export function writeJsonSingleFileAtomic(opts: {
  fileName: string
  backupFileName?: string
  baseDir?: BaseDir
  data: unknown
}): boolean {
  const dir = getBaseDirPath(opts.baseDir ?? "documents")
  if (!dir) return false
  let text = ""
  try {
    text = JSON.stringify(opts.data)
  } catch {
    return false
  }
  const primary = joinPath(dir, opts.fileName)
  if (opts.backupFileName && fileExists(primary)) {
    const existing = readTextSync(primary)
    if (existing) writeTextSync(joinPath(dir, opts.backupFileName), existing)
  }
  const tmp = joinPath(dir, `${opts.fileName}.tmp`)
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

export function removeSingleFileCache(opts: {
  fileName: string
  backupFileName?: string
  baseDir?: BaseDir
}) {
  const dir = getBaseDirPath(opts.baseDir ?? "documents")
  if (!dir) return
  removeFileSync(joinPath(dir, opts.fileName))
  removeFileSync(joinPath(dir, `${opts.fileName}.tmp`))
  if (opts.backupFileName) removeFileSync(joinPath(dir, opts.backupFileName))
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
