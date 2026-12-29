import { hexColor, PALETTE, safeCategories, wallhavenMinimum } from "./presets"
import { allowedURL, cleanText, fetchJSON, HTTPError, list, record } from "./safe"
import type { ExploreFilter, StoryLanguage, Variant, Wallpaper } from "./types"

const CHINA = "https://cn.bing.com"
const GLOBAL = "https://global.bing.com"
const WALLHAVEN = "https://wallhaven.cc"
const BING_ASSET = /^OHR\.([a-z\d][a-z\d_-]{0,100}?)_[a-z]{2}-[a-z]{2}\d{4,20}$/i

export function wallpaperIDFromText(value: string) {
  const wall = allowedURL(value, "page")
  if (wall?.hostname === "wallhaven.cc" && /^\/w\/[a-z\d]{6}$/.test(wall.pathname)) return `wallhaven-${wall.pathname.slice(3)}`
  const bing = allowedURL(value, "image")
  if (bing?.pathname !== "/th" || !["cn.bing.com", "global.bing.com", "www.bing.com"].includes(bing.hostname)) return
  const asset = bing.searchParams.get("id")?.replace(/_(?:UHD|\d+x\d+)\.(?:jpg|png|webp)$/i, "")
  const name = asset && BING_ASSET.exec(asset)?.[1]
  if (name) return `bing-${name.toLowerCase()}`
}

export function parseUTCDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d{8}(?:\d{4})?$/.test(value)) return
  const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10) || "00"}:${value.slice(10, 12) || "00"}:00.000Z`
  const time = new Date(iso)
  if (Number.isFinite(time.getTime()) && time.toISOString() === iso) return iso
}

function bingBase(value: unknown, origin: string) {
  if (typeof value !== "string" || !value.startsWith("/th?id=")) return
  const url = allowedURL(origin + value, "image")
  const id = url?.searchParams.get("id") ?? ""
  const name = BING_ASSET.exec(id)?.[1]
  if (url?.pathname === "/th" && name) return { name: name.toLowerCase(), base: `${origin}/th?id=${id}` }
}

export function parseBing(pages: unknown[], language: StoryLanguage, model?: unknown): Wallpaper[] {
  const origin = language === "zh-CN" ? CHINA : GLOBAL
  const stories = new Map<string, { story: string; downloadable: boolean }>()
  for (const entry of list(record(model).MediaContents)) {
    const item = record(entry)
    const content = record(item.ImageContent)
    const image = record(content.Image)
    const name = cleanText(item.Name, 100).toLowerCase()
    if (name) stories.set(name, { story: cleanText(content.Description, 1500), downloadable: image.Downloadable !== false })
  }
  const unique = new Map<string, Wallpaper>()
  for (const page of pages) {
    for (const entry of list(record(page).images)) {
      const item = record(entry)
      const asset = bingBase(item.urlbase, origin)
      const date = parseUTCDate(item.fullstartdate) ?? parseUTCDate(item.startdate)
      if (!asset || !date || unique.has(asset.name)) continue
      const details = stories.get(asset.name)
      const page = typeof item.copyrightlink === "string" && item.copyrightlink.startsWith("/search?")
        ? origin + item.copyrightlink : item.copyrightlink
      unique.set(asset.name, {
        id: `bing-${asset.name}`, source: "bing", base: asset.base, date, width: 3840, height: 2160,
        title: cleanText(item.title, 150) || cleanText(item.copyright, 150),
        copyright: cleanText(item.copyright, 240), story: details?.story,
        downloadable: details?.downloadable ?? true, colors: [],
        pageURL: allowedURL(page, "page")?.href ?? origin,
      })
    }
  }
  return [...unique.values()].sort((a, b) => (b.source === "bing" ? b.date : "").localeCompare(a.source === "bing" ? a.date : "")).slice(0, 15)
}

export async function loadBing(
  language: StoryLanguage,
  options: { signal?: AbortSignal; singlePage?: boolean; story?: boolean; onPreliminary?: (items: Wallpaper[]) => void } = {},
) {
  const origin = language === "zh-CN" ? CHINA : GLOBAL
  const archive = (index: number) => fetchJSON(
    `${origin}/HPImageArchive.aspx?format=js&idx=${index}&n=8&mkt=${language}`,
    { signal: options.signal, timeout: 8 },
  ).then((response) => response.value)
  const model = language === "zh-CN" && options.story !== false
    ? fetchJSON(`${CHINA}/hp/api/model?mkt=zh-CN`, { signal: options.signal, timeout: 3 }).then((r) => r.value).catch(() => undefined)
    : Promise.resolve(undefined)
  const firstPromise = archive(0)
  if (options.onPreliminary && !options.singlePage) {
    void firstPromise.then((page0) => {
      if (options.signal?.aborted) return
      const early = parseBing([page0], language)
      if (early.length) options.onPreliminary?.(early)
    }).catch(() => {})
  }
  const pages = await Promise.allSettled([firstPromise, ...(options.singlePage ? [] : [archive(7)])])
  const items = parseBing(pages.flatMap((page) => page.status === "fulfilled" ? [page.value] : []), language, await model)
  if (!items.length || options.signal?.aborted) throw new Error("Bing archive unavailable")
  return items
}

export function bingImageURLs(wallpaper: Extract<Wallpaper, { source: "bing" }>, variant: Variant, size?: { width: number; height: number }, serverCrop = false) {
  const scaled = (suffix: string, crop = size) => `${wallpaper.base}_${suffix}.jpg${crop ? `&w=${Math.round(crop.width)}&h=${Math.round(crop.height)}&rs=1&c=4` : ""}`
  if (variant === "landscape") return [scaled(size ? "1920x1080" : "UHD")]
  return [
    scaled("1080x1920"), scaled("768x1280"),
    scaled("UHD", size ?? (serverCrop ? { width: 1080, height: 1920 } : undefined)),
  ]
}

export function parseWallhaven(value: unknown): Wallpaper | undefined {
  const item = record(value)
  if (item.purity !== "sfw" || typeof item.id !== "string" || !/^[a-z0-9]{6}$/.test(item.id)) return
  const original = allowedURL(item.path, "image")
  const thumb = allowedURL(record(item.thumbs).original, "image")
  const id = item.id
  if (original?.hostname !== "w.wallhaven.cc" || !new RegExp(`^/full/${id.slice(0, 2)}/wallhaven-${id}\\.(?:jpg|png|webp)$`).test(original.pathname)
      || thumb?.hostname !== "th.wallhaven.cc" || thumb.pathname !== `/orig/${id.slice(0, 2)}/${id}.jpg`) return
  const width = Number(item.dimension_x)
  const height = Number(item.dimension_y)
  const bytes = Number(item.file_size)
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 120 || height < 120 || width > 30000 || height > 30000) return
  return {
    id: `wallhaven-${id}`, source: "wallhaven",
    title: list(item.tags).map((tag) => cleanText(record(tag).name, 36)).filter(Boolean).slice(0, 3).join(" · "),
    width, height, bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : 0,
    colors: list(item.colors).map(hexColor).filter(Boolean).slice(0, 6),
    original: original.href, thumb: thumb.href, pageURL: `${WALLHAVEN}/w/${id}`,
  }
}

export function mergeWallpapers(previous: Wallpaper[], next: Wallpaper[]) {
  const seen = new Set(previous.map((item) => item.id))
  return [...previous, ...next.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })]
}

let cooldown = 0
let remaining = Infinity
export const cooldownUntil = () => cooldown
export const canPreload = () => Date.now() >= cooldown && remaining >= 5

async function wallhaven(path: string, signal?: AbortSignal, prefetch = false) {
  if (Date.now() < cooldown || (prefetch && !canPreload())) throw new HTTPError(429)
  try {
    const { value, headers } = await fetchJSON(WALLHAVEN + path, { signal })
    const header = headers.get("x-ratelimit-remaining")
    remaining = header === null ? Infinity : Number(header)
    if (!Number.isFinite(remaining)) remaining = Infinity
    return record(value)
  } catch (error) {
    if (error instanceof HTTPError && error.status === 429) {
      remaining = Infinity
      cooldown = Date.now() + 60_000
    }
    throw error
  }
}

export async function searchWallhaven(
  filter: ExploreFilter, page = 1, options: { signal?: AbortSignal; seed?: string; prefetch?: boolean } = {},
) {
  const canvas = wallhavenMinimum(filter.canvas, filter.minimum)
  const params = new URLSearchParams({
    purity: "100", categories: safeCategories(filter.categories), sorting: filter.sort, order: "desc",
    q: cleanText(filter.query, 120), page: String(page), ratios: canvas.ratios, atleast: canvas.atleast,
  })
  if (filter.color && PALETTE.includes(filter.color)) params.set("colors", filter.color)
  if (filter.sort === "random" && options.seed) params.set("seed", options.seed)
  const result = await wallhaven(`/api/v1/search?${params.toString()}`, options.signal, options.prefetch)
  const data = list(result.data).flatMap((item) => parseWallhaven(item) ?? [])
  const meta = record(result.meta)
  return {
    items: mergeWallpapers([], data),
    hasMore: Number(meta.last_page) > page,
    seed: typeof meta.seed === "string" && /^[a-z\d]{1,24}$/i.test(meta.seed) ? meta.seed : undefined,
  }
}

export async function loadWallhaven(id: string, signal?: AbortSignal) {
  if (!/^wallhaven-[a-z\d]{6}$/.test(id)) return
  return parseWallhaven((await wallhaven(`/api/v1/w/${id.slice(10)}`, signal)).data)
}
