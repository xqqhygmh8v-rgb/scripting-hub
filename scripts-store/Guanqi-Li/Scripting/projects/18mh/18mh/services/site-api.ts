// Service: site data. Owns the base URL (persisted, user-editable),
// HTML fetching, and wrapping the legacy core.ts parsers so callers
// only ever see domain data. When to load / retry / paginate is the
// app layer's decision.

import {
  parseCards, parseComicImages, parseDetail, parseFilters, parseHome,
  parseNovelText, parsePlayUrl, parseTagGroups, parseTotalPages,
} from "../core"
import type {
  Chapter, Detail, FilterRow, Item, Kind, TabKey, TagGroup,
} from "../domain/types"

declare const Storage: {
  get<T>(key: string): T | null
  set(key: string, value: unknown): void
}

const BASE_KEY = "18mh.base.v1"

let BASE = (() => {
  try {
    const saved = Storage.get<string>(BASE_KEY)
    if (saved && /^https?:\/\//.test(saved)) return saved.replace(/\/$/, "")
  } catch { /* use default */ }
  return "https://18mh.net"
})()

export const getBase = (): string => BASE

export function setBase(clean: string): void {
  BASE = clean
  try { Storage.set(BASE_KEY, clean) } catch { /* still applies this run */ }
}

const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  "Accept-Language": "zh-CN,zh;q=0.9",
}

export const requestHeaders = (): Record<string, string> => ({
  ...REQUEST_HEADERS, "Referer": `${BASE}/`,
})

async function fetchHtml(path: string): Promise<string> {
  const url = path.startsWith("http") ? path : `${BASE}${path}`
  const response = await fetch(url, { headers: requestHeaders() })
  if (!response.ok) throw new Error(`站点返回 ${response.status}，稍后再试`)
  const data = await (response as {
    data(): Promise<{ toRawString(enc?: string): string | null; toDecodedString(enc?: string): string }>
  }).data().catch(() => null)
  const text = data?.toRawString("utf-8") ?? data?.toDecodedString("utf8") ?? ""
  return text || await response.text()
}

export async function fetchHome(): Promise<{ kind: Kind; items: Item[] }[]> {
  return parseHome(await fetchHtml("/"), BASE)
}

export type ListPageResult = {
  cards: Item[]
  total: number
  filters?: FilterRow[]
}

export async function fetchListPage(options: {
  tabKey: TabKey
  basePath: string
  query: Record<string, string>
  page: number
  wantFilters: boolean
}): Promise<ListPageResult> {
  const { tabKey, basePath, query, page } = options
  const qs = Object.entries(query).filter(([, v]) => v)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")
  const rawPath = page <= 1 ? basePath
    : /^\/(comic|mv|novel|drama|cartoon)\/all$/.test(basePath)
      ? `${basePath}/page/${page}` : `${basePath}/${page}`
  // 状态/排序等前端筛选要带 _feed=1，站点才按条件组合取数，否则只认路径那一个
  const path = qs ? `${rawPath}?${qs}&_feed=1` : rawPath
  const html = await fetchHtml(path)
  let wallHtml = html
  let feedTotal = 0
  if (qs) {
    try {
      const feed = JSON.parse(html) as { data?: { wall_html?: string; total_page?: number } }
      if (feed.data?.wall_html) {
        wallHtml = feed.data.wall_html
        feedTotal = feed.data.total_page ?? 0
      }
    } catch { /* 不是 JSON 就按整页解析 */ }
  }
  const cards = parseCards(wallHtml, BASE)
    .filter(card => tabKey === "home" || card.kind === tabKey)
  return {
    cards,
    total: feedTotal || parseTotalPages(html),
    filters: options.wantFilters && !qs ? parseFilters(html) : undefined,
  }
}

export async function fetchTagGroups(kind: string): Promise<TagGroup[]> {
  return parseTagGroups(await fetchHtml(`/${kind}/tags`), kind)
}

export async function fetchDetail(item: Item): Promise<Detail> {
  const parsed = parseDetail(await fetchHtml(item.path), BASE, item)
  if (parsed.notFound) throw new Error("这个条目在原站已经不存在了")
  return parsed
}

export async function fetchSearch(
  kind: Kind | "all", word: string, page: number,
): Promise<{ cards: Item[]; total: number }> {
  const encoded = encodeURIComponent(word)
  const basePath = kind === "all" ? `/search/${encoded}` : `/${kind}/search/${encoded}`
  const path = page <= 1 ? basePath : `${basePath}/page/${page}`
  const html = await fetchHtml(path)
  return { cards: parseCards(html, BASE), total: parseTotalPages(html) }
}

/** Resolve a playable stream URL from the detail page's play script. */
export async function resolveStream(
  item: Item, detail: Detail,
): Promise<{ stream: string; diag: string }> {
  const response = await fetch(`${BASE}${detail.playScript}`, {
    headers: { ...REQUEST_HEADERS, "Referer": `${BASE}${item.path}` },
  })
  if (!response.ok) throw new Error(`站点返回 ${response.status}`)
  const data = await (response as {
    data(): Promise<{ toRawString(enc?: string): string | null; toDecodedString(enc?: string): string }>
  }).data()
  const js = data.toRawString("utf-8") ?? data.toDecodedString("utf8") ?? ""
  const playUrl = parsePlayUrl(js)
  return playUrl
    ? { stream: `${BASE}${playUrl}#video.m3u8`, diag: "" }
    : { stream: "", diag: `播放脚本已拿到（${js.length} 字节）但没解析到地址` }
}

export async function fetchChapter(
  item: Item, chapter: Chapter,
): Promise<{ text: string } | { urls: string[] }> {
  const html = await fetchHtml(chapter.path)
  return item.kind === "novel"
    ? { text: parseNovelText(html) }
    : { urls: parseComicImages(html, BASE) }
}
