// services/parser.ts — 数据层（解析）：HTML -> domain 类型。纯函数，不发请求、不碰 UI。

import type { Chapter, ChapterPage, Comic, DetailInfo, FilterOptions } from "../domain/types"

export function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\\u0026/g, "&")
    .replace(/\\\//g, "/")
}

export function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim()
}

export function attr(tag: string, name: string): string {
  const match = tag.match(new RegExp(`${name}="([^"]*)"`))
  return match ? decodeEntities(match[1]) : ""
}

// 列表页：卡片是 <a href="/comics/{id}">，内含封面 img(alt="{标题} 표지")、h3 标题、p 最新话

// 列表页：卡片是 <a href="/comics/{id}">，内含封面 img(alt="{标题} 표지")、h3 标题、p 最新话
export function parseComicList(html: string): Comic[] {
  const comics: Comic[] = []
  const seen = new Set<string>()
  const anchorRe = /<a\b[^>]*href="(?:https:\/\/newxtoon5\.com)?\/comics\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g
  let match: RegExpExecArray | null
  while ((match = anchorRe.exec(html)) !== null) {
    const id = match[1]
    const block = match[2]
    if (seen.has(id)) continue
    const imgTag = block.match(/<img\b[^>]*>/)?.[0] ?? ""
    const cover = attr(imgTag, "src") || attr(imgTag, "data-src")
    const altTitle = attr(imgTag, "alt").replace(/\s*표지$/, "").trim()
    const h3 = block.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? ""
    const title = stripTags(h3) || altTitle
    if (!title) continue
    const p = block.match(/<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? ""
    const aria = attr(match[0].slice(0, match[0].indexOf(">") + 1), "aria-label")
    const ariaParts = aria.split(",").map((part) => part.trim())
    seen.add(id)
    comics.push({
      id,
      title,
      cover,
      latest: stripTags(p),
      categoryLabel: ariaParts.length >= 3 ? ariaParts[ariaParts.length - 2] : undefined,
      platform: ariaParts.length >= 3 ? ariaParts[ariaParts.length - 1] : undefined,
    })
  }
  return comics
}


// 首页「최근 30일 인기 신작」Top 10：#ranking-list 区块，卡片带 ranking-number
export function parseRanking(html: string): Comic[] {
  const start = html.indexOf('id="ranking-list"')
  if (start < 0) return []
  const rest = html.slice(start)
  const end = rest.indexOf("<h2")
  const section = end > 0 ? rest.slice(0, end) : rest
  const comics = parseComicList(section)
  const ranks = [...section.matchAll(/ranking-number[^>]*>(\d+)</g)].map((m) => Number(m[1]))
  comics.forEach((comic, index) => {
    comic.rank = ranks[index] ?? index + 1
  })
  return comics.slice(0, 10)
}

// 列表页总数：「작품 목록 8540」
export function parseTotalCount(html: string): number {
  const match = html.match(/작품 목록[\s\S]{0,200}?>([\d,]+)</)
  return match ? Number(match[1].replace(/,/g, "")) : 0
}

// 详细筛选里的类型/平台选项：从列表页筛选链接解析，网站改了也不用改代码
export function parseFilterOptions(html: string): FilterOptions {
  const genres: { value: string; label: string }[] = []
  const platforms: { value: string; label: string }[] = []
  const seenGenre = new Set<string>()
  const seenPlatform = new Set<string>()
  // 注意分类页的筛选链接是 /comics?category=...&genre=...，genre 不是第一个参数
  const linkRe = /<a\b[^>]*href="(?:https:\/\/newxtoon5\.com)?\/comics\?(?:[^"]*?(?:&amp;|&))?(genre|platform)=([^"&]+)"[^>]*>([\s\S]*?)<\/a>/g
  let match: RegExpExecArray | null
  while ((match = linkRe.exec(html)) !== null) {
    const [, kind, value, inner] = match
    const label = stripTags(inner)
    if (!label) continue
    if (kind === "genre" && !seenGenre.has(value)) {
      seenGenre.add(value)
      genres.push({ value, label })
    }
    if (kind === "platform" && !seenPlatform.has(value)) {
      seenPlatform.add(value)
      platforms.push({ value, label })
    }
  }
  return { genres, platforms }
}

export function episodeNumber(title: string): number {
  if (title.includes("첫 화")) return 1
  const match = title.match(/(\d+(?:\.\d+)?)\s*화/)
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER
}

export function sortChaptersAscending(chapters: Chapter[]): Chapter[] {
  return [...chapters].sort((a, b) => {
    const byEpisode = episodeNumber(a.title) - episodeNumber(b.title)
    return byEpisode !== 0 ? byEpisode : Number(a.chapterId) - Number(b.chapterId)
  })
}

export function parseChapters(html: string, comicId: string): Chapter[] {
  const chapters: Chapter[] = []
  const seen = new Set<string>()
  const anchorRe = new RegExp(
    `<a\\b[^>]*href="(?:https://newxtoon5\\.com)?/comics/${comicId}/chapters/(\\d+)"[^>]*>([\\s\\S]*?)</a>`,
    "g"
  )
  let match: RegExpExecArray | null
  while ((match = anchorRe.exec(html)) !== null) {
    const chapterId = match[1]
    if (seen.has(chapterId)) continue
    seen.add(chapterId)
    const block = match[2]
    const imgTag = block.match(/<img\b[^>]*>/)?.[0] ?? ""
    const thumbTitle = attr(imgTag, "alt").replace(/\s*썸네일$/, "").trim()
    const text = stripTags(block)
    const rawTitle = thumbTitle || text
    if (!rawTitle) continue
    chapters.push({
      comicId,
      chapterId,
      title: rawTitle.includes("첫 화") ? "1화" : rawTitle,
    })
  }
  return sortChaptersAscending(chapters)
}

export function parseDetailInfo(html: string): DetailInfo {
  const meta = (property: string): string => {
    const tag =
      html.match(new RegExp(`<meta[^>]+property="${property}"[^>]*>`))?.[0] ??
      html.match(new RegExp(`<meta[^>]+content="[^"]*"[^>]+property="${property}"[^>]*>`))?.[0] ??
      ""
    return attr(tag, "content")
  }
  // 详情头图区（页面里第一处 data-comic-genres 之前是本作信息，后面是推荐作品）
  const genreStart = html.indexOf("data-comic-genres")
  const head = genreStart > 0 ? html.slice(0, genreStart) : html.slice(0, 60000)
  const authorLinks = [...head.matchAll(/<a\b[^>]*href="[^"]*\/search\?q=[^"]*"[^>]*>([\s\S]*?)<\/a>/g)]
    .map((m) => stripTags(m[1]))
    .filter(Boolean)
  const platformMatch = head.match(/platforms\/logos\/[^"]*"[^>]*>\s*<span>([^<]+)<\/span>/)
  const categoryMatch = head.match(/<span>(일반만화|성인만화|BL·GL)<\/span>/)
  let tags: string[] = []
  if (genreStart > 0) {
    const genreSection = html.slice(genreStart, genreStart + 4000)
    tags = [...genreSection.matchAll(/genre=\d+"[^>]*>\s*#([^<]+?)\s*<\/a>/g)].map((m) =>
      decodeEntities(m[1].trim())
    )
  }
  const description =
    stripTags(html.match(/data-comic-description>([\s\S]*?)<\/p>/)?.[1] ?? "") ||
    meta("og:description")
  const scheduleMatch = html.match(/<strong[^>]*>([월화수목금토일·]+요일)<\/strong>\s*연재/)
  const schedule = scheduleMatch ? `${scheduleMatch[1]} 연재` : ""
  const status = html.match(/<strong[^>]*>(연재중|완결|휴재)<\/strong>/)?.[1] ?? ""
  return {
    description,
    cover: meta("og:image"),
    author: [...new Set(authorLinks)].join(", "),
    platform: platformMatch ? decodeEntities(platformMatch[1].trim()) : "",
    categoryLabel: categoryMatch ? categoryMatch[1] : "",
    tags,
    schedule,
    status,
  }
}

// 章节页：正文图在 quicksharefiles.top 的 /chapters/ 或 /toon/ 路径下，
// alt 形如 "{标题} {n}화 {页序}페이지"，可据页序排序、过滤广告图。
export function parseChapterPage(html: string, comicId: string): ChapterPage {
  const title = stripTags(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "")

  const pages: { order: number; url: string }[] = []
  const imgRe = /<img\b[^>]*>/g
  let imgMatch: RegExpExecArray | null
  let index = 0
  while ((imgMatch = imgRe.exec(html)) !== null) {
    const tag = imgMatch[0]
    const src = attr(tag, "src") || attr(tag, "data-src")
    if (!/quicksharefiles\.top\/(chapters|toon)\//.test(src)) continue
    const alt = attr(tag, "alt")
    const orderMatch = alt.match(/(\d+)\s*페이지/)
    pages.push({ order: orderMatch ? Number(orderMatch[1]) : index + 1, url: src })
    index += 1
  }
  pages.sort((a, b) => a.order - b.order)
  let images = [...new Set(pages.map((page) => page.url))]
  if (images.length === 0) {
    // 兜底：图片 URL 只出现在内嵌数据里时，直接扫全文
    const urlRe =
      /https?:\\?\/\\?\/user\d+\.quicksharefiles\.top\\?\/(?:chapters|toon)\\?\/[^\s"']+?\.(?:webp|jpg|jpeg|png)/g
    const found = html.match(urlRe) ?? []
    images = [...new Set(found.map((url) => decodeEntities(url)))]
  }

  let prev: Chapter | null = null
  let next: Chapter | null = null
  const anchorRe = new RegExp(
    `<a\\b[^>]*href="(?:https://newxtoon5\\.com)?/comics/${comicId}/chapters/(\\d+)"[^>]*>([\\s\\S]*?)</a>`,
    "g"
  )
  let match: RegExpExecArray | null
  while ((match = anchorRe.exec(html)) !== null) {
    const text = stripTags(match[2])
    const chapter: Chapter = { comicId, chapterId: match[1], title: text }
    if (text.includes("이전화") && !prev) prev = chapter
    if (text.includes("다음화") && !next) next = chapter
  }

  return { title, images, prev, next, htmlLength: html.length }
}
