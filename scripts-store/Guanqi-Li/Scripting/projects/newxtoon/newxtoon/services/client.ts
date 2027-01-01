// services/client.ts — 数据层（请求）：只管把页面拿回来并交给 parser，不碰 UI 状态。

import type { Chapter, ChapterPage, Comic, DetailInfo, FilterOptions, ListParams } from "../domain/types"
import { parseChapterPage, parseChapters, parseComicList, parseDetailInfo, parseFilterOptions, parseRanking, parseTotalCount, sortChaptersAscending } from "./parser"

export const BASE = "https://newxtoon5.com"

export async function fetchText(url: string): Promise<string> {
  try {
    return await fetchTextOnce(url)
  } catch (e) {
    // 偶发内存分配失败时等一下重试一次
    await new Promise((resolve) => setTimeout(resolve, 600))
    return fetchTextOnce(url)
  }
}

async function fetchTextOnce(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Accept-Language": "ko-KR,ko;q=0.9",
      Referer: BASE + "/",
    },
  })
  if (response.status >= 400) {
    throw new Error(`HTTP ${response.status}：${url}`)
  }
  return await response.text()
}

export function buildListUrl(page: number, params: ListParams): string {
  if (params.query.trim()) {
    const q = encodeURIComponent(params.query.trim())
    return page <= 1 ? `${BASE}/search?q=${q}` : `${BASE}/search?q=${q}&page=${page}`
  }
  const parts: string[] = []
  if (params.category) parts.push(`category=${encodeURIComponent(params.category)}`)
  if (params.sort) parts.push(`sort=${encodeURIComponent(params.sort)}`)
  if (params.weekday) parts.push(`weekday=${encodeURIComponent(params.weekday)}`)
  if (params.status) parts.push(`status=${encodeURIComponent(params.status)}`)
  if (params.genre) parts.push(`genre=${encodeURIComponent(params.genre)}`)
  if (params.platform) parts.push(`platform=${encodeURIComponent(params.platform)}`)
  if (page > 1) parts.push(`page=${page}`)
  return parts.length ? `${BASE}/comics?${parts.join("&")}` : `${BASE}/comics`
}

export async function loadComicList(
  page: number,
  params: ListParams
): Promise<{ comics: Comic[]; total: number; filters: FilterOptions; htmlLength: number }> {
  const html = await fetchText(buildListUrl(page, params))
  return {
    comics: parseComicList(html),
    total: parseTotalCount(html),
    filters: parseFilterOptions(html),
    htmlLength: html.length,
  }
}

// 首页人气新作榜 Top 10
export async function loadRanking(): Promise<Comic[]> {
  const html = await fetchText(BASE + "/")
  return parseRanking(html)
}

// 详情页：章节入口 href="/comics/{comicId}/chapters/{chapterId}"
// 注意：初始 HTML 里只有第一话 + 最近 20 话（倒序），完整目录要靠
// loadFullChapters 补全；这里先解析出能立刻显示的部分。

export async function loadDetail(
  comic: Comic
): Promise<{ chapters: Chapter[]; info: DetailInfo; htmlLength: number }> {
  const html = await fetchText(`${BASE}/comics/${comic.id}`)
  return {
    chapters: parseChapters(html, comic.id),
    info: parseDetailInfo(html),
    htmlLength: html.length,
  }
}

// 完整目录：详情页 HTML 里带 data-chapters-url，接口
// GET /comics/{id}/chapters?page=N 返回 JSON：
// { chapters: [{id,title,date,...}], has_more, last_page, total }，每页 20 条、倒序。
// 逐页拉完再正序返回。不再用隐藏 WebView 模拟点击（点错按钮/弹层状态都会让它失效）。
export async function loadFullChapters(
  comicId: string,
  onProgress: (count: number) => void
): Promise<Chapter[]> {
  interface ChaptersPage {
    chapters?: { id: number; title?: string }[]
    has_more?: boolean
    last_page?: number
  }
  async function fetchPage(page: number): Promise<ChaptersPage> {
    const text = await fetchText(`${BASE}/comics/${comicId}/chapters?page=${page}`)
    // 接口带一大段 html 字段用不上，先切掉再解析，省内存
    const start = text.indexOf('"chapters":')
    const slim = start > 0 ? "{" + text.slice(start) : text
    return JSON.parse(slim) as ChaptersPage
  }

  const first = await fetchPage(1)
  const byPage = new Map<number, Chapter[]>()
  const toChapters = (data: ChaptersPage): Chapter[] =>
    (data.chapters ?? []).map((row) => ({
      comicId,
      chapterId: String(row.id),
      title: row.title || `章节 ${row.id}`,
    }))
  byPage.set(1, toChapters(first))
  let fetched = byPage.get(1)!.length
  onProgress(fetched)

  const lastPage = Math.max(1, first.last_page ?? 1)
  const queue: number[] = []
  for (let page = 2; page <= lastPage; page++) queue.push(page)
  async function worker() {
    while (queue.length > 0) {
      const page = queue.shift()!
      const data = await fetchPage(page)
      const chapters = toChapters(data)
      byPage.set(page, chapters)
      fetched += chapters.length
      onProgress(fetched)
    }
  }
  await Promise.all([worker(), worker()])

  const all: Chapter[] = []
  const seen = new Set<string>()
  for (let page = 1; page <= lastPage; page++) {
    for (const chapter of byPage.get(page) ?? []) {
      if (seen.has(chapter.chapterId)) continue
      seen.add(chapter.chapterId)
      all.push(chapter)
    }
  }
  return sortChaptersAscending(all)
}

export async function loadChapter(chapter: Chapter): Promise<ChapterPage> {
  const html = await fetchText(
    `${BASE}/comics/${chapter.comicId}/chapters/${chapter.chapterId}`
  )
  return parseChapterPage(html, chapter.comicId)
}

// 预加载图片：提前把后续几页拉进系统缓存，滚动时少等。失败静默忽略。
export async function preloadImages(_urls: string[]): Promise<void> {
  // 不再预下载：整图进缓存会把内存吃爆，图片按需加载即可
}
