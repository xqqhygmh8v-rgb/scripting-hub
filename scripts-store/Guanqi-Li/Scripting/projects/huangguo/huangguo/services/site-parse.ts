// HTML parsing for huangguoai.com pages: pure string -> domain data.
// Fetching lives in the legacy client.ts (services); this file does no I/O.

import type {
  TagItem, TopicItem, VideoItem,
} from "../domain/types"
import { SITE } from "./site-config"

function fixUrl(url: string): string {
  const value = String(url || "").replace(/&amp;/g, "&").trim()
  if (!value) return ""
  if (value.startsWith("//")) return "https:" + value
  if (value.startsWith("/")) return SITE + value
  return value
}

export function coverUrl(url: string): string {
  // 封面直链去掉会过期的签名参数后仍是同一份加密图片，可稳定缓存。
  return fixUrl(url).replace(/\?.*$/, "")
}

function decodeEntities(text: string): string {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&")
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, code) =>
      String.fromCharCode(parseInt(code, 16)))
}

export function stripTags(html: string): string {
  return decodeEntities(
    String(html || "")
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|h[1-6]|tr|td|span|a)\s*>/gi, " ")
      .replace(/<[^>]*>/g, ""),
  ).replace(/\s+/g, " ").trim()
}

export function attr(tag: string, name: string): string {
  const match = tag.match(new RegExp(name + '="([^"]*)"', "i"))
  return match ? decodeEntities(match[1]) : ""
}

/** 按 class 取元素纯文本，正确处理同标签嵌套。 */
export function textByClass(html: string, className: string): string {
  const open = new RegExp(
    '<(\\w+)[^>]*class="[^"]*\\b' + className + '\\b[^"]*"[^>]*>', "i")
  const match = html.match(open)
  if (!match || match.index == null) return ""
  const tagName = match[1].toLowerCase()
  const start = match.index + match[0].length
  const tagRe = new RegExp("<(/?)" + tagName + "\\b[^>]*>", "ig")
  tagRe.lastIndex = start
  let depth = 1
  let hit: RegExpExecArray | null
  while ((hit = tagRe.exec(html)) !== null) {
    if (hit[1] === "/") {
      depth--
      if (depth === 0) return stripTags(html.slice(start, hit.index))
    } else if (!/\/>$/.test(hit[0])) {
      depth++
    }
  }
  return stripTags(html.slice(start))
}


function cardBlocks(segment: string): { opening: string; block: string }[] {
  const re = /<div\s+class="([^"]*\bhg-drama-card\b[^"]*)"[^>]*>/g
  const starts: { index: number; end: number; opening: string }[] = []
  let match: RegExpExecArray | null
  while ((match = re.exec(segment)) !== null) {
    starts.push({ index: match.index, end: match.index + match[0].length, opening: match[0] })
  }
  return starts.map((start, index) => ({
    opening: start.opening,
    block: segment.slice(start.end,
      index + 1 < starts.length ? starts[index + 1].index : segment.length),
  }))
}

function parseCard(opening: string, block: string): VideoItem | null {
  const id = attr(opening, "data-track-item-id") ||
    (block.match(/href="[^"]*\/video\/(\d+)\/[^"]*"/) || [])[1] || ""
  if (!id) return null
  const title = attr(opening, "data-track-item-name") ||
    textByClass(block, "hg-drama-card__title")
  if (!title) return null
  const image = block.match(/data-src="([^"]+)"/) || block.match(/<img[^>]+src="([^"]+)"/)
  const tags: string[] = []
  const tagRe = /<(?:span|a)\b[^>]*class="[^"]*\bhg-tag\b[^"]*"[^>]*>([\s\S]*?)<\/(?:span|a)>/g
  let tagMatch: RegExpExecArray | null
  while ((tagMatch = tagRe.exec(block)) !== null) {
    const tag = stripTags(tagMatch[1])
    if (tag && !tags.includes(tag)) tags.push(tag)
  }
  return {
    id,
    title,
    cover: coverUrl(image ? image[1] : ""),
    episode: textByClass(block, "hg-drama-card__episode"),
    score: textByClass(block, "hg-drama-card__score"),
    views: textByClass(block, "hg-drama-card__views"),
    tags,
  }
}

export function parseCards(segment: string, excludeDesktopOnly = false): VideoItem[] {
  const items: VideoItem[] = []
  const seen = new Set<string>()
  for (const { opening, block } of cardBlocks(segment)) {
    if (excludeDesktopOnly && opening.includes("hg-home-featured-desktop-only")) continue
    const item = parseCard(opening, block)
    if (!item || seen.has(item.id)) continue
    seen.add(item.id)
    items.push(item)
  }
  return items
}

export function firstGridSegment(html: string, panel?: string): string {
  const grids = [...html.matchAll(/<div\s+class="[^"]*\bhg-card-grid\b[^"]*"[^>]*>/g)]
  if (!grids.length) return html
  let gridIndex = 0
  if (panel) {
    const found = grids.findIndex(grid =>
      grid[0].includes('data-channel-panel="' + panel + '"'))
    if (found >= 0) gridIndex = found
  }
  const start = grids[gridIndex].index || 0
  const end = gridIndex + 1 < grids.length
    ? grids[gridIndex + 1].index || html.length
    : html.length
  return html.slice(start, end)
}

export function hasNextPage(html: string, page: number): boolean {
  const next = page + 1
  return new RegExp('href="[^"]*(?:/page/' + next + '/|/' + next + '/)(?:\\?[^"]*)?"')
    .test(html)
}


export function sectionSegment(html: string, title: string, nextTitle?: string): string {
  const heading = new RegExp("<h2[^>]*>\\s*" + title + "\\s*</h2>")
  const match = html.match(heading)
  if (!match || match.index == null) return ""
  const titleIndex = match.index
  let end = html.length
  if (nextTitle) {
    const next = html.slice(titleIndex + match[0].length)
      .match(new RegExp("<h2[^>]*>\\s*" + nextTitle + "\\s*</h2>"))
    if (next?.index != null) end = titleIndex + match[0].length + next.index
  }
  return html.slice(titleIndex, end)
}

export function parseTopics(segment: string): TopicItem[] {
  const topics: TopicItem[] = []
  const re = /<a\b([^>]*class="[^"]*\bhg-topic-card\b[^"]*"[^>]*)>([\s\S]*?)(?=<a\b[^>]*class="[^"]*\bhg-topic-card\b|<\/section>|$)/g
  let match: RegExpExecArray | null
  while ((match = re.exec(segment)) !== null) {
    const path = attr(match[1], "href")
    const block = match[2]
    const title = textByClass(block, "hg-topic-card__title")
    if (!path || !title) continue
    const image = block.match(/data-src="([^"]+)"/) || block.match(/<img[^>]+src="([^"]+)"/)
    topics.push({
      path,
      title,
      cover: coverUrl(image ? image[1] : ""),
      meta: textByClass(block, "hg-topic-card__meta"),
      desc: textByClass(block, "hg-topic-card__desc"),
    })
  }
  return topics
}


export function parseFacts(html: string): Record<string, string> {
  const facts: Record<string, string> = {}
  const re = /<div\s+class="hg-web-play__fact">[\s\S]*?<b>([\s\S]*?)<\/b>\s*<span>([\s\S]*?)<\/span>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(html)) !== null) {
    const label = stripTags(match[1])
    let value = stripTags(match[2])
    value = value.replace(/\+关注/g, "").trim()
    if (label && value) facts[label] = value
  }
  return facts
}

export function parseDetailTags(html: string): TagItem[] {
  const start = html.indexOf('class="hg-web-play__facts-foot"')
  const end = start >= 0 ? html.indexOf('class="hg-web-play__scorebox"', start) : -1
  const segment = start >= 0 ? html.slice(start, end > start ? end : start + 3000) : ""
  const tags: TagItem[] = []
  const re = /<a\b([^>]*class="[^"]*\bhg-tag\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(segment)) !== null) {
    const path = attr(match[1], "href")
    const name = stripTags(match[2])
    if (name && path.startsWith("/tag/") && !tags.some(tag => tag.path === path)) {
      tags.push({ name, path })
    }
  }
  return tags.slice(0, 12)
}

export function parseDetailTopics(html: string): TagItem[] {
  const topics: TagItem[] = []
  const re = /<a\b([^>]*class="[^"]*\bhg-web-detail__topic\b[^"]*"[^>]*)>([\s\S]*?)<\/a>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(html)) !== null) {
    const path = attr(match[1], "href")
    const name = stripTags(match[2])
    if (name && path && !topics.some(topic => topic.path === path)) {
      topics.push({ name, path })
    }
  }
  return topics
}


export function unescapeUrl(url: string): string {
  return String(url || "")
    .replace(/\\u0026/gi, "&")
    .replace(/\\u002f/gi, "/")
    .replace(/\\\//g, "/")
    .replace(/&amp;/g, "&")
}

