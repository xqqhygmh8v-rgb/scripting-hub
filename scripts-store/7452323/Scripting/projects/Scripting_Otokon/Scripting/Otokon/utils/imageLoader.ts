// ============================================================
// 图片加载器 — fetch bytes → UIImage.fromData
// 特性：独立 LRU（封面 / 页面）、同 URL 请求去重、超时
//       图片尺寸缓存独立于图片 LRU，避免重建页面时高度跳变
// 说明：不使用 Image imageUrl（本机可能整张不出图）
// ============================================================

import { UpscaleModelChoice } from "../types/index"
import { sessionFetchBytes } from "./httpSession"
import {
  clearUpscaleCache,
  isUpscaleModelInstalled,
  readUpscaleCache,
  upscaleImage,
  writeUpscaleCache,
} from "./upscaler"
import { cropBordersAsync, downsampleToWidth } from "./pageProcessors"

export type ImageKind = "cover" | "page"

export interface ImageSize {
  width: number
  height: number
}

export interface ImageLoadOptions {
  method?: string
  bodyBase64?: string | null
  processBytes?: (bytes: Uint8Array) => Promise<Uint8Array | null>
  cropBorders?: boolean
  downSampleImages?: boolean
  upscaleModel?: UpscaleModelChoice
  upscaleQuality?: "fast" | "best"
  onUpscaleProgress?: (done: number, total: number) => void
  isCancelled?: () => boolean
}

export function imageCacheKey(
  url: string,
  options?: {
    cropBorders?: boolean
    downSampleImages?: boolean
    upscaleModel?: UpscaleModelChoice
    upscaleQuality?: "fast" | "best"
  },
): string {
  const up =
    options?.upscaleModel && options.upscaleModel !== "off" ? options.upscaleModel : undefined
  const parts: string[] = []
  if (options?.cropBorders) parts.push("cb")
  if (options?.downSampleImages) parts.push("ds")
  if (up) parts.push(`up:${up}:${options?.upscaleQuality || "fast"}`)
  if (parts.length === 0) return url
  if (parts.length === 1 && up) return `${url}#${parts[0]}`
  return `${url}#${parts.join("|")}`
}

function processedDiskKey(
  url: string,
  cropBorders: boolean,
  downSampleImages: boolean,
  upscaleModel?: UpscaleModelChoice,
  upscaleQuality: "fast" | "best" = "fast",
): string {
  if (!cropBorders && !downSampleImages && upscaleModel) {
    return `${upscaleModel}:${upscaleQuality}|${url}`
  }
  const parts: string[] = []
  if (cropBorders) parts.push("cb")
  if (downSampleImages) parts.push("ds")
  if (upscaleModel) parts.push(`up:${upscaleModel}:${upscaleQuality}`)
  return parts.length ? `${parts.join("|")}|${url}` : url
}

const coverCache = new Map<string, UIImage>()
const pageCache = new Map<string, UIImage>()
const sizeCache = new Map<string, ImageSize>()
const inFlight = new Map<string, Promise<UIImage | null>>()
const MAX_CACHED_SIZES = 600

const MAX_COVER = 48
const DEFAULT_PAGE_LIMIT = 5
let pageCacheMaxCount = DEFAULT_PAGE_LIMIT
const MAX_COVER_BYTES = 24 * 1024 * 1024
const MAX_PAGE_BYTES = 48 * 1024 * 1024
const MAX_PAGE_BYTES_CAP = 128 * 1024 * 1024

// 磁盘图片缓存：下载过的图片持久保存，重新打开不再重复请求
const DISK_CACHE_DIR = FileManager.appGroupDocumentsDirectory + "/aidoku_image_cache"
let diskDirReady = false

function ensureDiskDir(): boolean {
  if (diskDirReady) return true
  try {
    if (!FileManager.existsSync(DISK_CACHE_DIR)) {
      FileManager.createDirectorySync(DISK_CACHE_DIR, true)
    }
    diskDirReady = true
    return true
  } catch {
    return false
  }
}

function hashImageKey(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0")
}

function localFilePathOf(url: string): string {
  if (!url) return ""
  if (url.startsWith("file://")) return url.slice("file://".length)
  if (url.startsWith("/")) return url
  return ""
}

const DISK_VERSION = "v3"

function diskPathFor(url: string, processed: boolean = false): string {
  return DISK_CACHE_DIR + "/" + hashImageKey(`${DISK_VERSION}|${processed ? "p" : "u"}|${url}`) + ".img"
}

// 预取的原图字节单独存放，避免与经过源侧处理的缓存混淆
function rawDiskPathFor(url: string): string {
  return DISK_CACHE_DIR + "/" + hashImageKey(`${DISK_VERSION}|raw|${url}`) + ".img"
}

async function readRawDiskBytes(url: string): Promise<Uint8Array | null> {
  try {
    if (!ensureDiskDir()) return null
    const path = rawDiskPathFor(url)
    if (!(await FileManager.exists(path))) return null
    const data = await FileManager.readAsData(path)
    return data ? data.toUint8Array() : null
  } catch {
    return null
  }
}

async function hasRawDiskImage(url: string): Promise<boolean> {
  try {
    if (!ensureDiskDir()) return false
    return await FileManager.exists(rawDiskPathFor(url))
  } catch {
    return false
  }
}

async function readDiskImage(url: string, processed: boolean = false): Promise<UIImage | null> {
  try {
    if (!ensureDiskDir()) return null
    const path = diskPathFor(url, processed)
    if (!(await FileManager.exists(path))) return null
    const data = await FileManager.readAsData(path)
    if (!data) return null
    return UIImage.fromData(data)
  } catch {
    return null
  }
}

async function writeDiskImage(url: string, bytes: Uint8Array, processed: boolean = false): Promise<void> {
  try {
    if (!ensureDiskDir()) return
    await FileManager.writeAsBytes(diskPathFor(url, processed), bytes)
  } catch {
    // 磁盘缓存写入失败不影响当前图片显示
  }
}

function cacheOf(kind: ImageKind): Map<string, UIImage> {
  return kind === "page" ? pageCache : coverCache
}

function maxCountOf(kind: ImageKind): number {
  return kind === "page" ? pageCacheMaxCount : MAX_COVER
}

function maxBytesOf(kind: ImageKind): number {
  if (kind !== "page") return MAX_COVER_BYTES
  return Math.min(
    MAX_PAGE_BYTES_CAP,
    Math.max(MAX_PAGE_BYTES, pageCacheMaxCount * 6 * 1024 * 1024),
  )
}

/** 动态调整页面内存缓存上限（用于配合预加载页数）。 */
export function setPageCacheMaxCount(count: number): void {
  const next = Math.max(3, Math.min(40, Math.round(count || DEFAULT_PAGE_LIMIT)))
  if (next === pageCacheMaxCount) return
  pageCacheMaxCount = next
  while (pageCache.size > pageCacheMaxCount) {
    const oldest = pageCache.keys().next().value
    if (oldest === undefined) break
    pageCache.delete(oldest)
  }
}

function cacheBytesOf(cache: Map<string, UIImage>): number {
  let total = 0
  cache.forEach((img) => {
    total += img.width * img.height * 4
  })
  return total
}

export function getCachedImage(kind: ImageKind, url: string): UIImage | null {
  const cache = cacheOf(kind)
  const hit = cache.get(url)
  if (!hit) return null
  // LRU touch
  cache.delete(url)
  cache.set(url, hit)
  rememberImageSize(url, hit)
  return hit
}

function rememberImageSize(url: string, image: UIImage): void {
  if (!(image.width > 0) || !(image.height > 0)) return
  sizeCache.delete(url)
  sizeCache.set(url, { width: image.width, height: image.height })
  while (sizeCache.size > MAX_CACHED_SIZES) {
    const oldest = sizeCache.keys().next().value
    if (oldest === undefined) break
    sizeCache.delete(oldest)
  }
}

/** 独立于图片 LRU 的尺寸缓存，用于滚动页提前占位与重建后保持高度。 */
export function getCachedImageSize(url: string): ImageSize | null {
  const hit = sizeCache.get(url)
  if (!hit) return null
  sizeCache.delete(url)
  sizeCache.set(url, hit)
  return hit
}

function putCachedImage(kind: ImageKind, url: string, image: UIImage): void {
  rememberImageSize(url, image)
  const cache = cacheOf(kind)
  if (cache.has(url)) cache.delete(url)
  cache.set(url, image)
  const maxCount = maxCountOf(kind)
  const maxBytes = maxBytesOf(kind)
  while (
    cache.size > maxCount ||
    (cache.size > 1 && cacheBytesOf(cache) > maxBytes)
  ) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

export function clearImageCache(): void {
  coverCache.clear()
  pageCache.clear()
  sizeCache.clear()
}

/** 清除内存与磁盘图片缓存 */
export function clearDiskImageCache(): void {
  clearImageCache()
  try {
    if (FileManager.existsSync(DISK_CACHE_DIR)) {
      FileManager.removeSync(DISK_CACHE_DIR)
    }
  } catch {
    // 忽略删除失败
  }
  diskDirReady = false
  clearUpscaleCache()
}

async function hasDiskImage(url: string, processed: boolean = false): Promise<boolean> {
  try {
    if (!ensureDiskDir()) return false
    return await FileManager.exists(diskPathFor(url, processed))
  } catch {
    return false
  }
}

/** 仅把原图字节下载到磁盘缓存；不做源侧图片处理与超分。 */
const prefetchInFlight = new Set<string>()

export async function prefetchOriginalImage(
  url: string,
  headers?: Record<string, string>,
  options?: Pick<ImageLoadOptions, "method" | "bodyBase64">,
): Promise<void> {
  if (!url || prefetchInFlight.has(url) || localFilePathOf(url)) return
  prefetchInFlight.add(url)
  try {
    if (await hasDiskImage(url, false)) return
    if (await hasDiskImage(url, true)) return
    if (await hasRawDiskImage(url)) return
    const init: any = {
      headers: { ...(headers || {}) },
      timeout: 30,
    }
    const method = (options?.method || "GET").toUpperCase()
    if (method !== "GET") init.method = method
    if (options?.bodyBase64) {
      const body = Data.fromBase64String(options.bodyBase64)
      if (body) init.body = body
    }
    const resp = await sessionFetchBytes(url, init, { cloudflare: false })
    if (resp.status < 200 || resp.status >= 300) return
    const bytes = resp.bytes
    if (!bytes || bytes.length === 0) return
    try {
      if (ensureDiskDir()) await FileManager.writeAsBytes(rawDiskPathFor(url), bytes)
    } catch {
      // 原始字节缓存写入失败不影响显示
    }
  } catch {
    // 预取失败忽略，实际加载时会重试
  } finally {
    prefetchInFlight.delete(url)
  }
}

export async function loadImage(
  url: string,
  headers?: Record<string, string>,
  kind: ImageKind = "cover",
  options?: ImageLoadOptions,
): Promise<UIImage | null> {
  const requestedUpscale =
    options?.upscaleModel && options.upscaleModel !== "off" ? options.upscaleModel : undefined
  const upscaleModel =
    requestedUpscale && isUpscaleModelInstalled(requestedUpscale) ? requestedUpscale : undefined
  const cropBorders = !!options?.cropBorders
  const downSampleImages = !!options?.downSampleImages
  const hasPostProcess = !!(cropBorders || downSampleImages || upscaleModel)
  const hasPageProcess = !!options?.processBytes
  const upscaleQuality: "fast" | "best" = options?.upscaleQuality || "fast"
  const cacheKey = hasPostProcess
    ? imageCacheKey(url, { cropBorders, downSampleImages, upscaleModel, upscaleQuality })
    : url
  const cached = getCachedImage(kind, cacheKey)
  if (cached) return cached

  const key = `${kind}|${cacheKey}`
  const existing = inFlight.get(key)
  if (existing) return existing

  const task = (async () => {
    try {
      const diskKey = processedDiskKey(url, cropBorders, downSampleImages, upscaleModel, upscaleQuality)
      // 后处理结果优先读专门的磁盘缓存
      if (hasPostProcess) {
        const cachedData = await readUpscaleCache(diskKey)
        if (cachedData) {
          const processedImage = UIImage.fromData(cachedData)
          if (processedImage) {
            putCachedImage(kind, cacheKey, processedImage)
            return processedImage
          }
        }
      }
      // 优先复用内存中的原图，其次读取持久化磁盘缓存，命中后完全不发网络请求
      let image = hasPostProcess ? getCachedImage(kind, url) : null
      if (!image) image = await readDiskImage(url, hasPageProcess)
      if (!image) {
        const rawBytes = await readRawDiskBytes(url)
        if (rawBytes && rawBytes.length > 0) {
          let bytes = rawBytes
          if (options?.processBytes) {
            try {
              const processed = await options.processBytes(bytes)
              if (processed && processed.length > 0) bytes = processed
            } catch {
              // 源侧图片处理失败时保留原图
            }
          }
          const rawData = Data.fromUint8Array(bytes)
          if (rawData) {
            const rawImage = UIImage.fromData(rawData)
            if (rawImage) {
              image = rawImage
              void writeDiskImage(url, bytes, hasPageProcess)
            }
          }
        }
      }
      if (!image) {
        const localPath = localFilePathOf(url)
        if (localPath) {
          let bytes: Uint8Array | null = null
          try {
            if (FileManager.existsSync(localPath)) {
              const raw = FileManager.readAsBytesSync(localPath)
              if (raw && raw.length > 0) bytes = raw
            }
          } catch {
            bytes = null
          }
          if (bytes) {
            if (options?.processBytes) {
              try {
                const processed = await options.processBytes(bytes)
                if (processed && processed.length > 0) bytes = processed
              } catch {
                // 本地页处理失败保留原数据
              }
            }
            const data = Data.fromUint8Array(bytes)
            if (data) {
              image = UIImage.fromData(data)
            }
          }
          if (!image) throw new Error("本地图片读取失败")
        }
      }
      if (!image) {
        const init: any = {
          headers: { ...(headers || {}) },
          timeout: 30,
        }
        const method = (options?.method || "GET").toUpperCase()
        if (method !== "GET") init.method = method
        if (options?.bodyBase64) {
          const body = Data.fromBase64String(options.bodyBase64)
          if (body) init.body = body
        }
        const resp = await sessionFetchBytes(url, init, { cloudflare: false })
        if (resp.status < 200 || resp.status >= 300) throw new Error(`HTTP ${resp.status}`)
        let bytes: Uint8Array = resp.bytes
        if (!bytes || bytes.length === 0) throw new Error("空响应")
        if (options?.processBytes) {
          try {
            const processed = await options.processBytes(bytes)
            if (processed && processed.length > 0) bytes = processed
          } catch {
            // 源侧图片处理失败时保留原图
          }
        }
        const data = Data.fromUint8Array(bytes)
        if (!data) throw new Error("数据转换失败")
        image = UIImage.fromData(data)
        if (!image) throw new Error("图片解码失败")
        // 解码成功后写入磁盘缓存，后续打开直接复用
        await writeDiskImage(url, bytes, hasPageProcess)
      }
      // 阅读后处理：裁切黑边 → 降采样 → 超分（对齐官方顺序）
      if (cropBorders) {
        try {
          const cropped = await cropBordersAsync(image)
          if (cropped) image = cropped
        } catch {
          // 裁边失败回退当前图片
        }
      }
      if (downSampleImages) {
        try {
          const down = await downsampleToWidth(image)
          if (down) image = down
        } catch {
          // 降采样失败保留当前图片
        }
      }
      if (upscaleModel) {
        try {
          const upscaled = await upscaleImage(image, upscaleModel, {
            onProgress: options?.onUpscaleProgress,
            isCancelled: options?.isCancelled,
            quality: upscaleQuality,
          })
          if (upscaled) {
            putCachedImage(kind, cacheKey, upscaled)
            const jpeg = upscaled.toJPEGData(0.96)
            if (jpeg) void writeUpscaleCache(diskKey, jpeg)
            return upscaled
          }
        } catch (e: any) {
          if (e?.code === "cancelled" || e?.message === "cancelled") throw e
          // 超分辨率失败时回退到当前处理后的图片
        }
      }
      putCachedImage(kind, cacheKey, image)
      if (hasPostProcess && !upscaleModel && cacheKey !== url) {
        const jpeg = image.toJPEGData(0.96)
        if (jpeg) void writeUpscaleCache(diskKey, jpeg)
      }
      return image
    } finally {
      inFlight.delete(key)
    }
  })()

  inFlight.set(key, task)
  return task
}

export async function preloadImages(
  urls: string[],
  headers?: Record<string, string>,
  kind: ImageKind = "page",
): Promise<void> {
  // 顺序预取，避免瞬间打爆 CDN 与内存
  for (const url of urls) {
    try {
      await loadImage(url, headers, kind)
    } catch {
      // 预取失败不抛错，真正显示时会重试
    }
  }
}
