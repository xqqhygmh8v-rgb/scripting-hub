// ============================================================
// sourcePackage — 图源包（.aix）导入、校验与持久化
// 目录：App Group/aidoku_sources/<sourceId>/
// 结构：source.json / main.wasm / icon.png / filters.json
// ============================================================

import { fetch } from "scripting"
import { CommunitySourceItem } from "../types/index"
import { StorageManager } from "../storage/StorageManager"

const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

const SOURCES_ROOT = FileManager.appGroupDocumentsDirectory + "/aidoku_sources"

const RESERVED_PREFIXES = ["local", "komga", "kavita", "suwayomi"]

function safeName(s: string): string {
  return s.replace(/[^a-zA-Z0-9._-]/g, "_")
}

export function isValidSourceKey(key: string): boolean {
  if (!key) return false
  if (!/^[A-Za-z0-9.-]+$/.test(key)) return false
  return !RESERVED_PREFIXES.some((prefix) => key.startsWith(prefix))
}

export function installedSourceDir(id: string): string {
  return `${SOURCES_ROOT}/${safeName(id)}`
}

export function isSourcePackageInstalled(id: string): boolean {
  try {
    const dir = installedSourceDir(id)
    return (
      FileManager.existsSync(dir + "/source.json") &&
      FileManager.existsSync(dir + "/main.wasm")
    )
  } catch {
    return false
  }
}

export function installedSourceIconPath(id: string): string {
  return installedSourceDir(id) + "/icon.png"
}

function ensureSourcesRoot(): void {
  if (!FileManager.existsSync(SOURCES_ROOT)) {
    FileManager.createDirectorySync(SOURCES_ROOT, true)
  }
}

export function removeInstalledSource(id: string): void {
  try {
    const dir = installedSourceDir(id)
    if (FileManager.existsSync(dir)) FileManager.removeSync(dir)
  } catch {
    // ignore
  }
}

function parseSourceInfo(raw: any, fallback?: Partial<CommunitySourceItem>): CommunitySourceItem {
  const info = raw?.info && typeof raw.info === "object" ? raw.info : raw || {}
  const id = String(info.id || fallback?.id || "")
  const name = String(info.name || fallback?.name || id)
  const version = Number(info.version != null ? info.version : fallback?.version || 1)
  const directUrl = typeof info.url === "string" ? info.url : ""
  const listUrl =
    Array.isArray(info.urls) && info.urls.length > 0 ? String(info.urls[0]) : ""
  const baseURL = directUrl || listUrl || fallback?.baseURL || undefined
  const languages = Array.isArray(info.languages)
    ? info.languages.map(String)
    : fallback?.languages && fallback.languages.length > 0
      ? fallback.languages
      : info.lang
        ? [String(info.lang)]
        : []
  const contentRating =
    info.contentRating != null
      ? Number(info.contentRating)
      : fallback?.contentRating != null
        ? fallback.contentRating
        : 0
  const altNames = Array.isArray(info.altNames)
    ? info.altNames.map(String)
    : fallback?.altNames
  const iconURL = info.iconURL
    ? String(info.iconURL)
    : fallback?.iconURL || ""
  const downloadURL = fallback?.downloadURL || ""
  return {
    id,
    name,
    version,
    iconURL,
    downloadURL,
    languages,
    contentRating,
    altNames,
    baseURL,
    minAppVersion: info.minAppVersion || fallback?.minAppVersion || undefined,
    maxAppVersion: info.maxAppVersion || fallback?.maxAppVersion || undefined,
  }
}

export async function installSourcePackageBytes(
  bytes: Uint8Array,
  fallback?: Partial<CommunitySourceItem>,
): Promise<CommunitySourceItem> {
  if (!bytes || bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error("不是有效的 .aix 源包（应为 ZIP 压缩包）")
  }
  ensureSourcesRoot()
  const stamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const zipPath = `${SOURCES_ROOT}/_import_${stamp}.zip`
  const tmpDir = `${SOURCES_ROOT}/_extract_${stamp}`
  try {
    await FileManager.writeAsBytes(zipPath, bytes)
    FileManager.createDirectorySync(tmpDir, true)
    await FileManager.unzip(zipPath, tmpDir)
    let payloadDir = tmpDir + "/Payload"
    if (
      !FileManager.existsSync(payloadDir + "/source.json") &&
      FileManager.existsSync(tmpDir + "/source.json")
    ) {
      payloadDir = tmpDir
    }
    if (!FileManager.existsSync(payloadDir + "/source.json")) {
      throw new Error("源包缺少 Payload/source.json")
    }
    if (!FileManager.existsSync(payloadDir + "/main.wasm")) {
      throw new Error("源包缺少 Payload/main.wasm")
    }
    let sourceJson: any
    try {
      sourceJson = JSON.parse(FileManager.readAsStringSync(payloadDir + "/source.json"))
    } catch {
      throw new Error("source.json 解析失败")
    }
    const item = parseSourceInfo(sourceJson, fallback)
    if (!isValidSourceKey(item.id)) {
      throw new Error(`无效的源 ID：${item.id || "(空)"}`)
    }
    const dest = installedSourceDir(item.id)
    if (FileManager.existsSync(dest)) FileManager.removeSync(dest)
    FileManager.renameSync(payloadDir, dest)
    if (FileManager.existsSync(dest + "/icon.png")) {
      item.iconURL = dest + "/icon.png"
    }
    StorageManager.addExternalSource(item)
    return item
  } finally {
    try {
      if (FileManager.existsSync(zipPath)) FileManager.removeSync(zipPath)
    } catch {
      // ignore
    }
    try {
      if (FileManager.existsSync(tmpDir)) FileManager.removeSync(tmpDir)
    } catch {
      // ignore
    }
  }
}

export async function installSourceFromUrl(
  url: string,
  fallback?: Partial<CommunitySourceItem>,
): Promise<CommunitySourceItem> {
  const target = (url || "").trim()
  if (!target) throw new Error("缺少下载地址")
  if (!/^https?:\/\//i.test(target)) throw new Error("下载地址必须以 http:// 或 https:// 开头")
  const init: any = {
    timeout: 90,
    allowInsecureRequest: target.startsWith("http://"),
    headers: { "User-Agent": BROWSER_UA },
  }
  const resp = await fetch(target, init)
  if (!resp.ok) throw new Error(`下载源失败：HTTP ${resp.status}`)
  const bytes: Uint8Array = await (resp as any).bytes()
  if (!bytes || bytes.length === 0) throw new Error("下载源失败：空数据")
  return installSourcePackageBytes(bytes, {
    ...(fallback || {}),
    downloadURL: target,
  })
}

export async function installSourceItem(item: CommunitySourceItem): Promise<CommunitySourceItem> {
  const url = (item.downloadURL || "").trim()
  if (!url) throw new Error("该源缺少下载地址")
  return installSourceFromUrl(url, item)
}

export async function importSourceFromFile(path: string): Promise<CommunitySourceItem> {
  const bytes = await FileManager.readAsBytes(path)
  if (!bytes || bytes.length === 0) throw new Error("文件为空或无法读取")
  return installSourcePackageBytes(bytes)
}

export async function ensureSourceInstalled(item: CommunitySourceItem): Promise<CommunitySourceItem> {
  if (isSourcePackageInstalled(item.id)) return item
  return installSourceItem(item)
}
