// Service: encrypted cover images — download queue (max 6),
// decryption via the WebView pool, memory + disk cache, thumbnails.
// Decrypted bytes land on disk and display goes through Image
// filePath (native decode). All queue/cache state is module-level
// so it survives re-renders and is shared by every tab. The UI
// only sees the ImageLoader contract.

import { runtime } from "../platform/runtime"
import type { ImageLoader, LoadedImage } from "../domain/types"
import { decryptImage } from "./decryptor-pool"
import { requestHeaders } from "./site-api"

const imageCache = new Map<string, LoadedImage>()
const imageInflight = new Map<string, Promise<LoadedImage | null>>()
let imageActive = 0
const imageWaiters: { url: string; resolve: () => void }[] = []

function boostImage(url: string) {
  const index = imageWaiters.findIndex(waiter => waiter.url === url)
  if (index > 0) imageWaiters.unshift(imageWaiters.splice(index, 1)[0])
}

function cacheDir(): string | null {
  const docs = runtime.FileManager?.documentsDirectory
  return docs ? `${docs}/18mh-image-cache` : null
}
function cacheBase(url: string): string | null {
  const dir = cacheDir()
  if (!dir) return null
  let hash = 5381
  for (let i = 0; i < url.length; i++) hash = ((hash << 5) + hash + url.charCodeAt(i)) >>> 0
  return `${dir}/${hash.toString(16)}-${url.length}`
}
const IMAGE_EXTS = ["png", "jpg", "webp", "gif"]
const diskMiss = new Set<string>()
function sniffExt(bytes: Uint8Array): string {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return "png"
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg"
  if (bytes[0] === 0x47 && bytes[1] === 0x49) return "gif"
  return "webp"
}
/** 同步查本地缓存，命中首帧直接显示（Image 需要正确扩展名识别类型）。 */
function cachedFilePath(url: string): string | null {
  if (diskMiss.has(url)) return null
  const base = cacheBase(url)
  if (!base || !runtime.FileManager?.existsSync) return null
  for (const ext of IMAGE_EXTS) {
    const path = `${base}.${ext}`
    try { if (runtime.FileManager.existsSync(path)) return path } catch { /* ignore */ }
  }
  diskMiss.add(url)
  return null
}
function loadedFromPath(path: string, needSize = false): LoadedImage {
  let width = 0, height = 0
  if (needSize) {
    try {
      const image = runtime.UIImage?.fromFile?.(path)
      if (image) { width = image.width; height = image.height }
    } catch { /* size only needed for reader aspect ratio */ }
  }
  return { path, width, height }
}
let cacheDirReady: Promise<void> | null = null
function ensureCacheDir(): Promise<void> {
  if (!cacheDirReady) {
    cacheDirReady = (async () => {
      const dir = cacheDir()
      if (dir && runtime.FileManager && !(await runtime.FileManager.exists(dir))) {
        await runtime.FileManager.createDirectory(dir, true)
      }
    })().catch(() => {})
  }
  return cacheDirReady
}

export async function clearImageCache(): Promise<void> {
  imageCache.clear()
  diskMiss.clear()
  thumbQueued.clear()
  const dir = cacheDir()
  if (dir && runtime.FileManager) {
    try { await runtime.FileManager.remove(dir) } catch { /* already gone */ }
  }
  cacheDirReady = null
}

function thumbPath(url: string): string | null {
  const base = cacheBase(url)
  return base ? `${base}.thumb.jpg` : null
}
function existingThumb(url: string): string | null {
  const thumb = thumbPath(url)
  if (!thumb) return null
  try { return runtime.FileManager?.existsSync?.(thumb) ? thumb : null } catch { return null }
}
// 缩略图生成是主线程同步工作，不能挡在图片显示前面：原图先显示，
// 缩略图排低优先级串行队列慢慢生成，每张之间让出 150ms。
let thumbChain: Promise<void> = Promise.resolve()
const thumbQueued = new Set<string>()
function scheduleThumb(url: string, plainPath: string): void {
  if (thumbQueued.has(url) || existingThumb(url)) return
  thumbQueued.add(url)
  thumbChain = thumbChain
    .then(() => new Promise<void>(resolve => setTimeout(resolve, 150)))
    .then(() => ensureThumb(url, plainPath))
    .then(() => { thumbQueued.delete(url) }, () => { thumbQueued.delete(url) })
}
async function ensureThumb(url: string, plainPath: string): Promise<string> {
  const thumb = thumbPath(url)
  if (!thumb || !runtime.FileManager) return plainPath
  try {
    if (runtime.FileManager.existsSync?.(thumb)) return thumb
    const image = runtime.UIImage?.fromFile?.(plainPath)
    if (!image?.preparingThumbnail) return plainPath
    const longest = Math.max(image.width, image.height)
    if (longest <= 360) return plainPath
    const k = 360 / longest
    const small = image.preparingThumbnail({
      width: Math.round(image.width * k), height: Math.round(image.height * k),
    })
    const data = small ? runtime.Data?.fromJPEG?.(small, 0.8) : null
    const bytes = data?.toUint8Array()
    if (!bytes) return plainPath
    await runtime.FileManager.writeAsBytes(thumb, bytes)
    return thumb
  } catch { return plainPath }
}
// Kept for parity with the original file; thumbnails are generated
// opportunistically by ensureThumb above when scheduled.
void scheduleThumb

function peekImage(url: string, height?: number): LoadedImage | null {
  const cached = imageCache.get(url)
  if (cached) return cached
  const path = (height ? existingThumb(url) : null) ?? cachedFilePath(url)
  if (!path) return null
  const loaded = loadedFromPath(path, !height)
  imageCache.set(url, loaded)
  return loaded
}

async function loadImage(
  url: string, needSize = false,
): Promise<LoadedImage | null> {
  const cached = imageCache.get(url)
  if (cached && (!needSize || cached.width > 0)) return cached
  if (cached && needSize) {
    const sized = loadedFromPath(cached.path, true)
    imageCache.set(url, sized)
    return sized
  }
  const onDisk = cachedFilePath(url)
  if (onDisk) {
    const loaded = loadedFromPath(onDisk, needSize)
    if (!needSize) {
      loaded.image = runtime.UIImage?.fromFile?.(onDisk) ?? undefined
    }
    imageCache.set(url, loaded)
    return loaded
  }
  const inflight = imageInflight.get(url)
  if (inflight) return inflight
  const task = (async () => {
    if (imageActive >= 6) await new Promise<void>(resolve => imageWaiters.push({ url, resolve }))
    imageActive++
    try {
      const response = await fetch(url, { headers: requestHeaders() })
      if (!response.ok) return null
      const data = await (response as {
        data(): Promise<{ toUint8Array(): Uint8Array | null }>
      }).data()
      const bytes = data.toUint8Array()
      if (!bytes) return null
      const plain = await decryptImage(url, bytes)
      const base = cacheBase(url)
      if (!base || !runtime.FileManager) return null
      const path = `${base}.${sniffExt(plain)}`
      void ensureCacheDir()
        .then(() => runtime.FileManager!.writeAsBytes(path, plain))
        .catch(() => {})
      diskMiss.delete(url)
      const loaded = loadedFromPath(path, false)
      const plainData = runtime.Data?.fromUint8Array(plain)
      const image = plainData ? runtime.UIImage?.fromData(plainData) : null
      loaded.image = image ?? undefined
      if (image) { loaded.width = image.width; loaded.height = image.height }
      imageCache.set(url, loaded)
      return loaded
    } catch {
      return null
    } finally {
      imageActive--
      imageWaiters.shift()?.resolve()
      imageInflight.delete(url)
    }
  })()
  imageInflight.set(url, task)
  return task
}

export const imageLoader: ImageLoader = {
  peek: peekImage,
  load: loadImage,
  boost: boostImage,
}
