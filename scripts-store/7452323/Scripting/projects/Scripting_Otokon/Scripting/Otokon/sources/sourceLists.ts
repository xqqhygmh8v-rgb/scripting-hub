// ============================================================
// sourceLists — 外部源列表（官方 SourceList JSON）
// 格式：{ name, feedbackURL?, sources: [ExternalSourceInfo] }
// ============================================================

import { fetch } from "scripting"
import { CommunitySourceItem } from "../types/index"
import { StorageManager } from "../storage/StorageManager"

const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

export interface SourceListInfo {
  url: string
  name: string
  feedbackURL?: string
  sources: CommunitySourceItem[]
  error?: string
}

function resolveUrl(base: string, rel: string): string {
  const r = (rel || "").trim()
  if (!r) return ""
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(r)) return r
  const originMatch = base.match(/^([a-z][a-z0-9+.-]*:\/\/[^/]+)/i)
  if (r.startsWith("/") && originMatch) return originMatch[1] + r
  const dir = base.endsWith("/") ? base : base.slice(0, base.lastIndexOf("/") + 1)
  return dir + r.replace(/^\.?\//, "")
}

export function normalizeListSourceItem(raw: any, baseUrl: string): CommunitySourceItem | null {
  if (!raw || typeof raw !== "object") return null
  const id = String(raw.id || "")
  if (!id) return null
  const downloadRaw = raw.downloadURL || (raw.file ? `sources/${raw.file}` : "")
  const iconRaw = raw.iconURL || (raw.icon ? `icons/${raw.icon}` : "")
  const languages = Array.isArray(raw.languages)
    ? raw.languages.map(String)
    : raw.lang
      ? [String(raw.lang)]
      : []
  return {
    id,
    name: String(raw.name || id),
    version: Number(raw.version || 1),
    iconURL: iconRaw ? resolveUrl(baseUrl, iconRaw) : "",
    downloadURL: downloadRaw ? resolveUrl(baseUrl, downloadRaw) : "",
    languages,
    contentRating:
      raw.contentRating != null
        ? Number(raw.contentRating)
        : raw.nsfw != null
          ? Number(raw.nsfw)
          : 0,
    altNames: Array.isArray(raw.altNames) ? raw.altNames.map(String) : undefined,
    baseURL: raw.baseURL || undefined,
    minAppVersion: raw.minAppVersion || undefined,
    maxAppVersion: raw.maxAppVersion || undefined,
  }
}

const cache = new Map<string, { at: number; info: SourceListInfo }>()
const TTL_MS = 10 * 60 * 1000

export async function fetchSourceList(url: string, force: boolean = false): Promise<SourceListInfo> {
  const target = (url || "").trim()
  if (!target) throw new Error("源列表 URL 为空")
  if (!/^https?:\/\//i.test(target)) throw new Error("源列表 URL 必须以 http:// 或 https:// 开头")
  if (!force) {
    const hit = cache.get(target)
    if (hit && Date.now() - hit.at < TTL_MS) return hit.info
  }
  const init: any = {
    timeout: 20,
    allowInsecureRequest: target.startsWith("http://"),
    headers: { "User-Agent": BROWSER_UA },
  }
  const resp = await fetch(target, init)
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  const json = await resp.json()
  if (!json || !Array.isArray(json.sources)) {
    throw new Error("不是有效的源列表 JSON（缺少 sources）")
  }
  const sources = json.sources
    .map((raw: any) => normalizeListSourceItem(raw, target))
    .filter((item: CommunitySourceItem | null): item is CommunitySourceItem => !!item)
  let fallbackName = target
  try {
    const m = target.match(/^[a-z]+:\/\/([^/]+)/i)
    if (m) fallbackName = m[1]
  } catch {
    // ignore
  }
  const info: SourceListInfo = {
    url: target,
    name: String(json.name || fallbackName),
    feedbackURL: json.feedbackURL ? String(json.feedbackURL) : undefined,
    sources,
  }
  cache.set(target, { at: Date.now(), info })
  return info
}

export async function loadSourceLists(
  urls: string[],
  force: boolean = false,
): Promise<SourceListInfo[]> {
  const out: SourceListInfo[] = []
  for (const url of urls) {
    try {
      out.push(await fetchSourceList(url, force))
    } catch (e: any) {
      out.push({
        url,
        name: url,
        sources: [],
        error: String(e?.message || e || "加载失败"),
      })
    }
  }
  return out
}

export async function addSourceListUrl(url: string): Promise<SourceListInfo> {
  const target = (url || "").trim()
  if (!target) throw new Error("请输入源列表 URL")
  const info = await fetchSourceList(target, true)
  StorageManager.addSourceListUrl(target)
  return info
}
