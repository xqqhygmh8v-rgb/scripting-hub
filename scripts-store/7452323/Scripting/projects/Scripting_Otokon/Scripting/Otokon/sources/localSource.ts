// ============================================================
// localSource — 本地 CBZ/ZIP 漫画源（文件夹导入、文件名解析、
// ComicInfo.xml、封面提取、书架与离线阅读）
// ============================================================

import {
  Chapter,
  ContentRating,
  FilterBase,
  Manga,
  MangaPageResult,
  MangaStatus,
  Page,
  Viewer,
} from "../types/index"
import { Source } from "./Source"
import { StorageManager } from "../storage/StorageManager"
import { SourceManager } from "./SourceManager"

const IMAGE_RE = /\.(jpe?g|png|webp|gif|bmp|avif)$/i
const ARCHIVE_RE = /\.(cbz|zip)$/i

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" })
}

function baseName(path: string): string {
  const clean = path.replace(/\/+$/, "")
  const idx = clean.lastIndexOf("/")
  return idx >= 0 ? clean.slice(idx + 1) : clean
}

function stripExt(name: string): string {
  const idx = name.lastIndexOf(".")
  return idx > 0 ? name.slice(0, idx) : name
}

function hashKey(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(16)
}

const CACHE_ROOT = `${FileManager.appGroupDocumentsDirectory}/local_cbz_cache`
const COVER_ROOT = `${FileManager.appGroupDocumentsDirectory}/local_cbz_covers`

function archiveCacheDir(archivePath: string): string {
  return `${CACHE_ROOT}/${hashKey(archivePath)}`
}

function ensureArchiveExtracted(archivePath: string): string {
  if (!archivePath || !FileManager.existsSync(archivePath)) {
    throw new Error("找不到本地 CBZ 文件")
  }
  const dir = archiveCacheDir(archivePath)
  if (!FileManager.existsSync(dir)) {
    try {
      FileManager.unzipSync(archivePath, dir)
    } catch (e: any) {
      throw new Error(`解压失败：${String(e?.message || e)}`)
    }
  }
  return dir
}

function listImages(dir: string): string[] {
  let files: string[] = []
  try {
    files = FileManager.readDirectorySync(dir, true) || []
  } catch {
    files = []
  }
  return files
    .filter((p) => IMAGE_RE.test(p) && !p.includes("__MACOSX") && !baseName(p).startsWith("."))
    .sort(naturalCompare)
}

interface ComicInfo {
  series?: string
  title?: string
  writer?: string
  number?: number
  volume?: number
  summary?: string
}

function readComicInfo(dir: string): ComicInfo | null {
  const candidates = ["ComicInfo.xml", "comicinfo.xml"]
  let file = ""
  for (const name of candidates) {
    const p = `${dir}/${name}`
    if (FileManager.existsSync(p)) {
      file = p
      break
    }
  }
  if (!file) {
    try {
      const found = (FileManager.readDirectorySync(dir, true) || []).find((p) =>
        baseName(p).toLowerCase() === "comicinfo.xml",
      )
      if (found) file = found
    } catch {
      // ignore
    }
  }
  if (!file) return null
  try {
    const xml = FileManager.readAsStringSync(file) || ""
    if (!xml) return null
    const pick = (tag: string): string | undefined => {
      const m = xml.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"))
      return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : undefined
    }
    const info: ComicInfo = {
      series: pick("Series"),
      title: pick("Title"),
      writer: pick("Writer") || pick("Penciller"),
      summary: pick("Summary"),
    }
    const num = pick("Number")
    const vol = pick("Volume")
    if (num && !isNaN(Number(num))) info.number = Number(num)
    if (vol && !isNaN(Number(vol))) info.volume = Number(vol)
    return info
  } catch {
    return null
  }
}

interface ParsedName {
  title: string
  author?: string
  volume?: number
  number?: number
}

function parseFileName(raw: string): ParsedName {
  let name = stripExt(raw).trim()
  let author: string | undefined
  // 提取前缀方括号作者/汉化组信息
  const brackets = Array.from(name.matchAll(/\[([^\]]+)\]/g)).map((m) => m[1].trim())
  if (brackets.length > 0) {
    const authorCandidate = brackets.find((b) => !/汉化|字幕|扫图|嵌字|修图|raw|digital/i.test(b) && !/^\d+$/.test(b))
    if (authorCandidate) author = authorCandidate
  }
  name = name.replace(/\[[^\]]*\]/g, " ").replace(/\([^)]*\)/g, " ")

  let volume: number | undefined
  let number: number | undefined
  const volPatterns = [
    /(?:vol(?:ume)?\.?\s*|v)(\d+(?:\.\d+)?)/i,
    /第\s*(\d+(?:\.\d+)?)\s*[卷部]/,
  ]
  for (const re of volPatterns) {
    const m = name.match(re)
    if (m) {
      volume = Number(m[1])
      name = name.replace(m[0], " ")
      break
    }
  }
  const chPatterns = [
    /(?:ch(?:apter)?\.?\s*|c)(\d+(?:\.\d+)?)/i,
    /第\s*(\d+(?:\.\d+)?)\s*[话話回章节]/,
    /#\s*(\d+(?:\.\d+)?)/,
    /(?:^|[\s_-])(\d{1,4}(?:\.\d+)?)(?=$|[\s_-])/,
  ]
  for (const re of chPatterns) {
    const m = name.match(re)
    if (m) {
      number = Number(m[1])
      name = name.replace(m[0], " ")
      break
    }
  }
  name = name.replace(/[_\-–—.]+/g, " ").replace(/\s+/g, " ").trim()
  if (!name) name = stripExt(raw).trim()
  return { title: name, author, volume, number }
}

interface LocalSeries {
  key: string
  title: string
  author?: string
  summary?: string
  cover?: string
  dir?: string
  files: string[]
}

function resolveRoot(bookmarkName: string): string {
  try {
    return FileManager.bookmarkedPath(bookmarkName) || ""
  } catch {
    return ""
  }
}

function scanSeries(): LocalSeries[] {
  const folders = StorageManager.getLocalFolders()
  const byKey = new Map<string, LocalSeries>()
  for (const f of folders) {
    const root = resolveRoot(f.bookmarkName)
    if (!root) continue
    let entries: string[] = []
    try {
      entries = FileManager.readDirectorySync(root, true) || []
    } catch {
      entries = []
    }
    for (const raw of entries) {
      const p = String(raw)
      if (!ARCHIVE_RE.test(p)) continue
      const parent = p.slice(0, p.lastIndexOf("/"))
      const grouped = !!(parent && parent !== root)
      const key = grouped ? `dir:${parent}` : `file:${p}`
      let series = byKey.get(key)
      if (!series) {
        const parsed = parseFileName(grouped ? baseName(parent) : baseName(p))
        series = {
          key,
          title: parsed.title || (grouped ? baseName(parent) : stripExt(baseName(p))),
          author: parsed.author,
          dir: grouped ? parent : undefined,
          files: [],
        }
        byKey.set(key, series)
      }
      series.files.push(p)
    }
  }
  for (const series of byKey.values()) {
    series.files.sort((a, b) => {
      const pa = parseFileName(baseName(a))
      const pb = parseFileName(baseName(b))
      if (pa.volume != null || pb.volume != null) {
        const d = (pa.volume || 0) - (pb.volume || 0)
        if (d !== 0) return d
      }
      if (pa.number != null && pb.number != null && pa.number !== pb.number) {
        return pa.number - pb.number
      }
      return naturalCompare(a, b)
    })
  }
  return Array.from(byKey.values())
}

function coverPathForSeries(series: LocalSeries): string {
  if (!FileManager.existsSync(COVER_ROOT)) {
    try {
      FileManager.createDirectorySync(COVER_ROOT, true)
    } catch {
      return ""
    }
  }
  const dest = `${COVER_ROOT}/${hashKey(series.key)}.img`
  if (FileManager.existsSync(dest)) return dest
  const first = series.files[0]
  if (!first) return ""
  try {
    const dir = ensureArchiveExtracted(first)
    const images = listImages(dir)
    if (images.length === 0) return ""
    FileManager.copyFileSync(images[0], dest)
    return dest
  } catch {
    return ""
  }
}

function enrichSeries(series: LocalSeries): LocalSeries {
  const first = series.files[0]
  if (!first) return series
  let info: ComicInfo | null = null
  try {
    const dir = archiveCacheDir(first)
    if (FileManager.existsSync(dir)) info = readComicInfo(dir)
  } catch {
    info = null
  }
  if (!info) return series
  return {
    ...series,
    title: info.series || info.title || series.title,
    author: info.writer || series.author,
    summary: info.summary || series.summary,
  }
}

function toManga(series: LocalSeries): Manga {
  const cover = coverPathForSeries(series)
  const enriched = enrichSeries(series)
  return {
    sourceKey: "local",
    key: series.key,
    title: enriched.title,
    authors: enriched.author ? [enriched.author] : [],
    artists: [],
    description: enriched.summary || `本地漫画 · ${series.files.length} 话`,
    cover: cover ? `file://${cover}` : undefined,
    tags: [],
    status: MangaStatus.Unknown,
    contentRating: ContentRating.Safe,
    viewer: Viewer.Rtl,
  }
}

export class LocalCbzSource extends Source {
  readonly id = "local"
  readonly name = "本地漫画"
  readonly lang = "zh"
  readonly version = 1
  readonly nsfw = 0

  getListings() {
    return [{ id: "all", name: "全部漫画" }]
  }

  async getMangaList(_filters: FilterBase[], page: number = 1): Promise<MangaPageResult> {
    const all = scanSeries()
    const pageSize = 30
    const start = Math.max(0, (page - 1) * pageSize)
    const slice = all.slice(start, start + pageSize)
    return {
      manga: slice.map(toManga),
      hasNextPage: start + pageSize < all.length,
    }
  }

  async searchManga(query: string, page: number = 1, _filters?: any): Promise<MangaPageResult> {
    const q = query.trim().toLowerCase()
    const all = scanSeries().filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        (s.author || "").toLowerCase().includes(q),
    )
    const pageSize = 30
    const start = Math.max(0, (page - 1) * pageSize)
    const slice = all.slice(start, start + pageSize)
    return {
      manga: slice.map(toManga),
      hasNextPage: start + pageSize < all.length,
    }
  }

  async getMangaDetails(manga: Manga): Promise<Manga> {
    const series = scanSeries().find((s) => s.key === manga.key)
    if (!series) return manga
    return { ...manga, ...toManga(series) }
  }

  async getChapterList(manga: Manga): Promise<Chapter[]> {
    const series = scanSeries().find((s) => s.key === manga.key)
    if (!series) return []
    return series.files.map((file, idx) => {
      const parsed = parseFileName(baseName(file))
      let comicTitle: string | undefined
      let number = parsed.number
      let volume = parsed.volume
      try {
        const dir = archiveCacheDir(file)
        if (FileManager.existsSync(dir)) {
          const info = readComicInfo(dir)
          if (info) {
            comicTitle = info.title
            if (info.number != null) number = info.number
            if (info.volume != null) volume = info.volume
          }
        }
      } catch {
        // ignore
      }
      const fallbackTitle = stripExt(baseName(file))
      const title = comicTitle || (number != null ? `第 ${number} 话` : fallbackTitle)
      return {
        key: file,
        title,
        chapterNumber: number ?? idx + 1,
        volumeNumber: volume ?? 1,
        language: "zh",
      }
    })
  }

  async getPageList(chapter: Chapter, _manga: Manga): Promise<Page[]> {
    const archivePath = chapter.key
    const dir = ensureArchiveExtracted(archivePath)
    const images = listImages(dir)
    return images.map((p, idx) => ({
      key: `${chapter.key}#${idx}`,
      index: idx,
      imageURL: p.startsWith("file://") ? p : `file://${p}`,
    }))
  }
}

let localSourceInstance: LocalCbzSource | null = null

export function getLocalCbzSource(): LocalCbzSource {
  if (!localSourceInstance) localSourceInstance = new LocalCbzSource()
  return localSourceInstance
}

try {
  SourceManager.shared.registerSource(getLocalCbzSource())
} catch {
  // ignore registration failure
}
