// Legacy service module (kept at its original path): site fetching
// and API calls. HTML parsing lives in services/site-parse.ts,
// domain types in domain/types.ts; both are re-exported here so
// existing imports keep working.

import type {
  DetailData, EpisodeItem, HomeData, PlaybackData, RankItem,
  TagItem, TopicItem, VideoItem,
} from "./domain/types"
import {
  attr, coverUrl, firstGridSegment, hasNextPage, parseCards,
  parseDetailTags, parseDetailTopics, parseFacts, parseTopics,
  sectionSegment, stripTags, textByClass, unescapeUrl,
} from "./services/site-parse"
import { SITE, UA } from "./services/site-config"

export { SITE, UA }
export { parseCards, stripTags }
export type {
  DetailData, EpisodeItem, HomeData, PlaybackData, RankItem,
  TagItem, TopicItem, VideoItem,
}


const HEADERS = {
  "User-Agent": UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9",
  Referer: SITE + "/",
}

async function fetchHtml(pathOrUrl: string): Promise<string> {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : SITE + pathOrUrl
  const response = await fetch(url, { headers: HEADERS })
  if (!response.ok) throw new Error("加载失败，请稍后重试")
  return await response.text()
}


export async function fetchCardPage(
  path: string, page: number, panel?: string,
): Promise<{ items: VideoItem[]; hasMore: boolean }> {
  const html = await fetchHtml(path)
  return {
    items: parseCards(firstGridSegment(html, panel)),
    hasMore: hasNextPage(html, page),
  }
}


export async function fetchHome(): Promise<HomeData> {
  const html = await fetchHtml("/")
  const tags: TagItem[] = []
  const tagSegment = sectionSegment(html, "热门标签", "黄果原创")
  const tagRe = /<a\b([^>]*class="[^"]*\bhg-tagrow__item\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g
  let match: RegExpExecArray | null
  while ((match = tagRe.exec(tagSegment)) !== null) {
    const name = stripTags(match[2])
    const path = attr(match[1], "href")
    if (name && path && !tags.some(tag => tag.path === path)) tags.push({ name, path })
  }
  return {
    tags,
    original: parseCards(sectionSegment(html, "黄果原创", "精选推荐"), true),
    recommend: parseCards(sectionSegment(html, "精选推荐", "最近上新"), true),
    newest: parseCards(sectionSegment(html, "最近上新", "热播短剧"), true),
    hot: parseCards(sectionSegment(html, "热播短剧", "专题推荐"), true),
    topics: parseTopics(sectionSegment(html, "专题推荐")),
  }
}

export async function fetchTopics(page: number): Promise<{
  items: TopicItem[]; hasMore: boolean
}> {
  const path = page > 1 ? "/topics/page/" + page + "/" : "/topics/"
  const html = await fetchHtml(path)
  return { items: parseTopics(html), hasMore: hasNextPage(html, page) }
}

export async function fetchTopicDetail(path: string): Promise<{
  title: string; items: VideoItem[]
}> {
  const html = await fetchHtml(path)
  const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)
  return {
    title: heading ? stripTags(heading[1]) : "专题",
    items: parseCards(firstGridSegment(html)),
  }
}


export async function fetchRanks(kind: string): Promise<RankItem[]> {
  const html = await fetchHtml("/ranks/" + kind + "/")
  const starts = [...html.matchAll(/<div\s+class="([^"]*\bhg-rank-item\b[^"]*)"[^>]*>/g)]
  const items: RankItem[] = []
  const seen = new Set<string>()
  starts.forEach((start, index) => {
    const segment = html.slice(start.index,
      index + 1 < starts.length ? starts[index + 1].index : html.length)
    const id = (segment.match(/href="[^"]*\/video\/(\d+)\/[^"]*"/) || [])[1] || ""
    const title = textByClass(segment, "hg-rank-item__title")
    if (!id || !title || seen.has(id)) return
    seen.add(id)
    const image = segment.match(/data-src="([^"]+)"/) ||
      segment.match(/<img[^>]+src="([^"]+)"/)
    const rankText = textByClass(segment, "hg-rank-num")
    const score = textByClass(segment, "hg-rank-item__score")
    const tagsText = textByClass(segment, "hg-rank-item__tags")
      .replace(score, "").trim()
    items.push({
      rank: parseInt(rankText, 10) || items.length + 1,
      id,
      title,
      cover: coverUrl(image ? image[1] : ""),
      episode: textByClass(segment, "hg-rank-item__ep"),
      score,
      views: textByClass(segment, "hg-rank-item__heat-value"),
      tags: tagsText ? tagsText.split(/\s+/).filter(Boolean) : [],
    })
  })
  return items
}


export async function fetchDetail(id: string): Promise<DetailData> {
  const html = await fetchHtml("/video/" + id + "/")
  const facts = parseFacts(html)
  const titleMatch = html.match(/<h1[^>]*class="[^"]*hg-web-play__title[^"]*"[^>]*>([\s\S]*?)<\/h1>/i)
  const posterMatch = html.match(
    /hg-web-play__poster[\s\S]*?data-src="([^"]+)"/i)
  const scoreMatch = html.match(/data-rate-score[^>]*>([\s\S]*?)</i)
  const synopsisMatch = html.match(
    /hg-web-play__synopsis-text[^>]*>[\s\S]*?<p>([\s\S]*?)<\/p>/i)

  const episodes: EpisodeItem[] = []
  const epRe = /<a\b([^>]*class="[^"]*\bhg-web-play__ep\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g
  let epMatch: RegExpExecArray | null
  while ((epMatch = epRe.exec(html)) !== null) {
    const no = parseInt(attr(epMatch[1], "data-ep-id") || stripTags(epMatch[2]), 10)
    if (!no || episodes.some(ep => ep.no === no)) continue
    episodes.push({ no, locked: /\bis-locked\b/.test(epMatch[1]) })
  }
  episodes.sort((a, b) => a.no - b.no)
  if (!episodes.length) episodes.push({ no: 1, locked: false })

  const relatedIndex = html.indexOf('id="related-grid"')
  const related = relatedIndex >= 0
    ? parseCards(html.slice(relatedIndex)).filter(item => item.id !== id).slice(0, 12)
    : []

  return {
    id,
    title: titleMatch ? stripTags(titleMatch[1]) : "",
    cover: coverUrl(posterMatch ? posterMatch[1] : ""),
    score: scoreMatch ? stripTags(scoreMatch[1]) : "",
    views: facts["播放次数"] || "",
    date: facts["上线日期"] || "",
    status: facts["更新状态"] || "",
    duration: facts["单集片长"] || "",
    category: facts["题材类型"] || "",
    author: facts["出品"] || "",
    tags: parseDetailTags(html),
    topics: parseDetailTopics(html),
    intro: synopsisMatch ? stripTags(synopsisMatch[1]) : "",
    episodes,
    related,
  }
}


export async function fetchPlayback(id: string, episode: number): Promise<PlaybackData> {
  const response = await fetch(
    SITE + "/api/videos/" + id + "/episodes/" + episode + "/playback",
    {
      method: "POST",
      headers: {
        "User-Agent": UA,
        Accept: "application/json, text/plain, */*",
        "Content-Type": "application/json",
        Referer: SITE + "/video/" + id + "/",
      },
      body: "{}",
    },
  )
  const text = await response.text()
  let json: any = null
  try { json = JSON.parse(text) } catch { /* handled below */ }
  if (!json || json.status !== 1) {
    throw new Error((json && json.msg) ||
      "视频加载失败，请稍后重试")
  }
  const data = json.data || {}
  const streams = data.streams || {}
  const candidates = [streams.main, streams.preview, streams.hevc]
    .map(value => unescapeUrl(String(value || "")).trim())
    .filter(value => /^https?:\/\//i.test(value))
  if (!candidates.length) throw new Error("视频加载失败，请稍后重试")

  const headers: Record<string, string> = {
    "User-Agent": UA,
    Referer: SITE + "/",
  }
  const cdn = data.cdn || {}
  if (cdn.m3u8Enabled && cdn.authKey && cdn.authValue) {
    headers[String(cdn.authKey)] = String(cdn.authValue)
    if (cdn.app) headers["x-cdn-app"] = String(cdn.app)
  }
  const ranges: [number, number][] = []
  const rawRanges = data.episodes_meta?.playable_ranges
  if (Array.isArray(rawRanges)) {
    for (const range of rawRanges) {
      if (Array.isArray(range) && range.length >= 2) {
        ranges.push([Number(range[0]), Number(range[1])])
      }
    }
  }
  return { url: candidates[0], headers, playableRanges: ranges }
}
