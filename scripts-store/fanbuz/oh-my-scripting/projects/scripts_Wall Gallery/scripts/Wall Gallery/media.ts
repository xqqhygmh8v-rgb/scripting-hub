import { Path } from "scripting"
import { canPreload, bingImageURLs } from "./sources"
import { removeFile, SHARPEN_BYTES, streamImage } from "./safe"
import { allQueues, CACHE, FAV_THUMBS, isFileName, loadFavorites, OUTBOX, pathIfPresent, WIDGET } from "./store"
import type { Variant, Wallpaper } from "./types"

type Size = { width: number; height: number }
export type Priority = "high" | "normal" | "low"
type PullOptions = { signal?: AbortSignal; maxBytes?: number; priority?: Priority; allowNonStreaming?: boolean }
type FileEntry = { name: string; path: string; bytes: number; modified: number; used: number }

const DAY = 86_400_000
const CACHE_LIMIT = 150 * 1024 * 1024
const TRIM_THRESHOLD = 8 * 1024 * 1024
const ACCESS_FLUSH_MS = 2_500
const STAT_CONCURRENCY = 12
const DOWNLOAD_SLOTS = 3
const DECODE_SLOTS = 1
export const WIDGET_MAX_INPUT_PIXELS = 1_500_000
export const WIDGET_MAX_OUTPUT_PIXELS = 800_000
export const APP_MAX_INPUT_PIXELS = 42_000_000
const ACCESS = "wall-gallery.access."
const FORMATS = ["jpg", "png", "webp"]
const PRIORITY_RANK: Record<Priority, number> = { high: 0, normal: 1, low: 2 }

const validSize = (size: Size) => size.width >= 120 && size.height >= 120
const unique = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const assertActive = (signal?: AbortSignal) => { if (signal?.aborted) throw new Error("Cancelled") }

// Priority-aware bounded concurrency limiter with caller cancellation.
class SlotPool {
  private active = 0
  private readonly queue: Array<{ priority: number; grant: () => void; cancel: () => void }> = []
  constructor(private readonly limit: number) {}
  get busy() { return this.active > 0 || this.queue.length > 0 }
  get pending() { return this.queue.length }

  async run<T>(task: () => Promise<T>, priority: Priority = "normal", signal?: AbortSignal): Promise<T> {
    assertActive(signal)
    if (this.active >= this.limit) {
      await new Promise<void>((resolve, reject) => {
        const entry = {
          priority: PRIORITY_RANK[priority],
          grant: () => {
            signal?.removeEventListener("abort", entry.cancel)
            resolve()
          },
          cancel: () => {
            const idx = this.queue.indexOf(entry)
            if (idx !== -1) this.queue.splice(idx, 1)
            reject(new Error("Cancelled"))
          },
        }
        const pos = this.queue.findIndex((item) => item.priority > entry.priority)
        if (pos === -1) this.queue.push(entry)
        else this.queue.splice(pos, 0, entry)
        signal?.addEventListener("abort", entry.cancel, { once: true })
      })
    } else {
      this.active++
    }
    try {
      // Cancellation can land after a queued task is granted a slot but
      // before its continuation runs. It must still hand the slot on.
      assertActive(signal)
      return await task()
    } finally {
      const next = this.queue.shift()
      if (next) next.grant()
      else this.active--
    }
  }
}

const downloadPool = new SlotPool(DOWNLOAD_SLOTS)
const decodePool = new SlotPool(DECODE_SLOTS)

function runDecode<T>(job: () => T | Promise<T>, priority: Priority = "normal", signal?: AbortSignal): Promise<T> {
  return decodePool.run(() => Thread.runInBackground(job), priority, signal)
}

// Ref-counted inUse guards so concurrent jobs sharing the same path do not evict each other.
const inUseCounts = new Map<string, number>()
function retain(path: string) {
  inUseCounts.set(path, (inUseCounts.get(path) ?? 0) + 1)
}
function release(path: string) {
  const next = (inUseCounts.get(path) ?? 0) - 1
  if (next > 0) inUseCounts.set(path, next)
  else inUseCounts.delete(path)
}
function isInUse(path: string) {
  return (inUseCounts.get(path) ?? 0) > 0
}

// Batched access-time tracking so cache hits do not hammer Storage.set on the main thread.
const accessMem = new Map<string, number>()
const pendingAccess = new Map<string, number>()
let accessTimer: ReturnType<typeof setTimeout> | undefined

function flushAccess() {
  accessTimer = undefined
  if (!pendingAccess.size) return
  const batch = [...pendingAccess.entries()]
  pendingAccess.clear()
  for (const [name, time] of batch) Storage.set(ACCESS + name, time)
}

function touch(name: string) {
  if (!isFileName(name)) return
  const now = Date.now()
  accessMem.set(name, now)
  pendingAccess.set(name, now)
  if (accessTimer === undefined) accessTimer = setTimeout(flushAccess, ACCESS_FLUSH_MS)
}

async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++
      results[idx] = await fn(items[idx])
    }
  })
  await Promise.all(workers)
  return results
}

async function directoryFiles(directory: string): Promise<FileEntry[]> {
  const names = (await FileManager.readDirectory(directory).catch(() => []))
    .filter((name) => isFileName(name) || /^[\w.-]+\.part$/.test(name))
  const files = await mapLimited(names, STAT_CONCURRENCY, async (name) => {
    const path = Path.join(directory, name)
    const stat = await FileManager.stat(path).catch(() => undefined)
    if (stat?.type !== "file") return
    const used = directory === CACHE && isFileName(name)
      ? accessMem.get(name) ?? Storage.get<number>(ACCESS + name) ?? stat.modificationDate
      : stat.modificationDate
    return { name, path, bytes: stat.size, modified: stat.modificationDate, used }
  })
  return files.flatMap((file) => file ? [file] : [])
}

export function lruEvictions(files: FileEntry[], protectedIDs: Set<string>, max: number) {
  let bytes = files.reduce((sum, file) => sum + file.bytes, 0)
  return [...files].sort((a, b) => a.used - b.used || a.name.localeCompare(b.name)).filter((file) => {
    if (bytes <= max || protectedIDs.has(file.name.split("--")[0]) || isInUse(file.path)) return false
    bytes -= file.bytes
    return true
  })
}

let activeTrim: Promise<void> | undefined
let pendingTrimMax: number | undefined
let addedSinceTrim = 0
let trimTimer: ReturnType<typeof setTimeout> | undefined

async function runTrimPass(max: number) {
  flushAccess()
  const files = await directoryFiles(CACHE)
  // Favorites that already have an offline FAV_THUMBS preview can evict redundant CACHE derivatives normally.
  const protectedIDs = new Set(
    loadFavorites()
      .filter((fav) => !pathIfPresent(FAV_THUMBS, fav.thumb))
      .map(({ wallpaper }) => wallpaper.id),
  )
  for (const file of lruEvictions(files.filter(({ name }) => isFileName(name)), protectedIDs, max)) {
    if (isInUse(file.path)) continue
    await removeFile(file.path)
    accessMem.delete(file.name)
    pendingAccess.delete(file.name)
    Storage.remove(ACCESS + file.name)
  }
  const cutoff = Date.now() - DAY
  await Promise.all(
    files.filter((file) => file.name.endsWith(".part") && file.modified < cutoff).map((file) => removeFile(file.path)),
  )
}

export function trimCache(max = CACHE_LIMIT): Promise<void> {
  addedSinceTrim = 0
  if (trimTimer !== undefined) {
    clearTimeout(trimTimer)
    trimTimer = undefined
  }
  if (activeTrim) {
    pendingTrimMax = pendingTrimMax === undefined ? max : Math.min(pendingTrimMax, max)
    return activeTrim
  }
  const loop = (async () => {
    let currentMax: number | undefined = max
    while (currentMax !== undefined) {
      const targetMax = currentMax
      currentMax = undefined
      await runTrimPass(targetMax).catch(() => {})
      if (pendingTrimMax !== undefined) {
        currentMax = pendingTrimMax
        pendingTrimMax = undefined
      }
    }
  })().finally(() => { activeTrim = undefined })
  activeTrim = loop
  return loop
}

function noteCacheWrite(bytes: number) {
  addedSinceTrim += bytes
  if (addedSinceTrim < TRIM_THRESHOLD) return
  if (trimTimer !== undefined || activeTrim) return
  trimTimer = setTimeout(() => {
    trimTimer = undefined
    void trimCache(CACHE_LIMIT)
  }, 1500)
}

export async function cacheBytes() {
  return (await directoryFiles(CACHE)).reduce((sum, file) => sum + file.bytes, 0)
}

async function publish(part: string, final: string) {
  try { await FileManager.rename(part, final) } catch (error) {
    if (!await FileManager.exists(final)) throw error
  }
}

export async function readImageMeta(path: string) {
  const meta = await ImageIO.readMetadata(path)
  const rawW = meta.pixelWidth ?? 0
  const rawH = meta.pixelHeight ?? 0
  const orientation = meta.orientation ?? 1
  const swapped = orientation >= 5 && orientation <= 8
  return {
    width: swapped ? rawH : rawW,
    height: swapped ? rawW : rawH,
    pixels: rawW * rawH,
    orientation,
  }
}

async function validateHeader(path: string, portrait: boolean, maxPixels = APP_MAX_INPUT_PIXELS) {
  const meta = await readImageMeta(path)
  if (!validSize(meta) || meta.pixels <= 0 || meta.pixels > maxPixels || (portrait && meta.width >= meta.height)) {
    throw new Error("Invalid wallpaper size")
  }
  return meta
}

// Cancel-safe ref-counted job deduplication: callers cancel independently; underlying job aborts only at 0 waiters.
type SharedJob<T> = { controller: AbortController; waiters: number; promise: Promise<T> }
const sharedJobs = new Map<string, SharedJob<unknown>>()

export function shareWork<T>(key: string, task: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
  if (signal?.aborted) return Promise.reject(new Error("Cancelled"))
  let job = sharedJobs.get(key) as SharedJob<T> | undefined
  if (!job) {
    const controller = new AbortController()
    const created: SharedJob<T> = {
      controller,
      waiters: 0,
      promise: Promise.resolve().then(() => task(controller.signal)).finally(() => {
        if (sharedJobs.get(key) === created) sharedJobs.delete(key)
      }),
    }
    sharedJobs.set(key, created as SharedJob<unknown>)
    job = created
  }
  job.waiters++
  const current = job
  return new Promise<T>((resolve, reject) => {
    let settled = false
    const onAbort = () => {
      if (settled) return
      settled = true
      signal?.removeEventListener("abort", onAbort)
      current.waiters--
      if (current.waiters <= 0) {
        if (sharedJobs.get(key) === current) sharedJobs.delete(key)
        current.controller.abort()
      }
      reject(new Error("Cancelled"))
    }
    signal?.addEventListener("abort", onAbort, { once: true })
    current.promise.then(
      (value) => {
        if (settled) return
        settled = true
        signal?.removeEventListener("abort", onAbort)
        current.waiters--
        resolve(value)
      },
      (error) => {
        if (settled) return
        settled = true
        signal?.removeEventListener("abort", onAbort)
        current.waiters--
        reject(error)
      },
    )
  })
}

async function downloadAt(
  url: string, directory: string, stem: string,
  options: PullOptions & { validate?: (path: string) => Promise<unknown>; reuse?: boolean; trackAccess?: boolean } = {},
) {
  assertActive(options.signal)
  if (options.reuse) {
    for (const extension of FORMATS) {
      const name = `${stem}.${extension}`
      const path = pathIfPresent(directory, name)
      if (path) {
        if (directory === CACHE && options.trackAccess !== false) touch(name)
        return path
      }
    }
  }
  const runDownload = async (signal: AbortSignal) => {
    await FileManager.createDirectory(directory, true)
    const part = Path.join(directory, `${unique()}.part`)
    try {
      const { extension, size } = await downloadPool.run(
        () => streamImage(url, part, { signal, maxBytes: options.maxBytes, allowNonStreaming: options.allowNonStreaming }),
        options.priority ?? "normal",
        signal,
      )
      await options.validate?.(part)
      assertActive(signal)
      const name = `${stem}.${extension}`
      const final = Path.join(directory, name)
      await publish(part, final)
      if (directory === CACHE && options.trackAccess !== false) {
        touch(name)
        noteCacheWrite(size)
      }
      return final
    } finally {
      await removeFile(part)
    }
  }
  if (options.reuse) {
    return shareWork(`dl:${directory}:${stem}:${url}:${options.maxBytes ?? ""}`, runDownload, options.signal)
  }
  return runDownload(options.signal ?? new AbortController().signal)
}

function fit(image: UIImage, size: Size): Size {
  const scale = Math.min(1, size.width / image.width, size.height / image.height)
  return { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) }
}

function centerCrop(image: UIImage, size: Size) {
  const ratio = size.width / size.height
  const width = Math.min(image.width, image.height * ratio)
  const height = Math.min(image.height, image.width / ratio)
  return image.renderedIn(size, {
    position: { x: (image.width - width) / 2, y: (image.height - height) / 2 },
    size: { width, height },
  })
}

async function resized(
  path: string, destination: string, size: Size,
  options: { crop?: boolean; signal?: AbortSignal; priority?: Priority; maxInputPixels?: number } = {},
) {
  assertActive(options.signal)
  if (FileManager.existsSync(destination)) return destination
  const maxInputPixels = options.maxInputPixels ?? APP_MAX_INPUT_PIXELS
  // Pre-decode pixel budget check via container metadata before allocating RGBA bitmap.
  await validateHeader(path, false, maxInputPixels)
  return runDecode(async () => {
    assertActive(options.signal)
    if (FileManager.existsSync(destination)) return destination
    const image = UIImage.fromFile(path)
    if (!image || !validSize(image)) throw new Error("Invalid wallpaper")
    const thumbnail = options.crop ? centerCrop(image, size) : image.preparingThumbnail(fit(image, size))
    if (!thumbnail) throw new Error("Thumbnail unavailable")
    assertActive(options.signal)
    const part = Path.join(Path.dirname(destination), `${unique()}.part`)
    try {
      try {
        await ImageIO.writeImage({ image: thumbnail, to: part, format: "jpeg", quality: 0.88 })
      } catch {
        const data = Data.fromJPEG(thumbnail, 0.88)
        if (!data) throw new Error("Thumbnail encoding failed")
        await FileManager.writeAsData(part, data)
      }
      assertActive(options.signal)
      await publish(part, destination)
      return destination
    } finally { await removeFile(part) }
  }, options.priority ?? "normal", options.signal)
}

async function transferPreview(
  wallpaper: Wallpaper, variant: Variant, size: Size, tier: "thumb" | "screen", options: PullOptions,
  directory = CACHE, widgetCrop = false,
) {
  const name = `${wallpaper.id}--${variant}-${tier}-${size.width}x${size.height}${widgetCrop ? "-crop" : ""}.jpg`
  const target = Path.join(directory, name)
  if (FileManager.existsSync(target)) {
    if (directory === CACHE) touch(name)
    return target
  }
  return shareWork(`pv:${target}`, async (signal) => {
    assertActive(signal)
    if (await FileManager.exists(target)) {
      if (directory === CACHE) touch(name)
      return target
    }
    const isOriginal = wallpaper.source === "wallhaven" && tier === "screen"
    const urls = wallpaper.source === "bing"
      ? bingImageURLs(wallpaper, variant, size)
      : [isOriginal ? wallpaper.original : wallpaper.thumb]
    const requirePortrait = wallpaper.source === "bing" && variant === "portrait" && size.height > size.width && !widgetCrop
    for (const url of urls) {
      const stem = isOriginal ? `${wallpaper.id}--original` : `${wallpaper.id}--tmp-${unique()}`
      const original = await downloadAt(url, CACHE, stem, {
        ...options,
        signal,
        reuse: isOriginal,
        trackAccess: isOriginal,
        validate: (part) => validateHeader(part, requirePortrait, APP_MAX_INPUT_PIXELS),
      }).catch(() => undefined)
      if (!original) { assertActive(signal); continue }
      retain(original)
      try {
        await FileManager.createDirectory(directory, true)
        const meta = await validateHeader(original, requirePortrait, APP_MAX_INPUT_PIXELS)
        // Fast path: already-sized, upright JPEG thumbnail does not need decode + re-encode.
        const fastPass = !widgetCrop && !isOriginal && original.endsWith(".jpg") &&
          meta.orientation <= 1 && meta.width <= size.width * 1.15 && meta.height <= size.height * 1.15
        if (fastPass) {
          await publish(original, target)
        } else {
          await resized(original, target, size, {
            crop: widgetCrop, signal, priority: options.priority, maxInputPixels: APP_MAX_INPUT_PIXELS,
          })
        }
        if (directory === CACHE) {
          touch(name)
          const stat = await FileManager.stat(target).catch(() => undefined)
          noteCacheWrite(stat?.size ?? 128 * 1024)
        }
        return target
      } catch {
        assertActive(signal)
        // Keep validated shared originals on resize/write failure so the next job can reuse them.
      } finally {
        release(original)
        if (!isOriginal) await removeFile(original)
      }
    }
    throw new Error("Image unavailable")
  }, options.signal)
}

export function naturalVariant(wallpaper: Wallpaper): Variant {
  return wallpaper.height > wallpaper.width ? "portrait" : "landscape"
}

export function displayRatio(wallpaper: Wallpaper, variant = naturalVariant(wallpaper)) {
  return wallpaper.source === "bing" && variant === "portrait" ? 9 / 16 : wallpaper.width / wallpaper.height
}

export function previewSize(wallpaper: Wallpaper, width: number, variant = naturalVariant(wallpaper), maxHeight = 2200) {
  return { width: Math.max(120, Math.round(width)), height: Math.max(120, Math.min(maxHeight, Math.round(width / displayRatio(wallpaper, variant)))) }
}

export function thumbnail(
  wallpaper: Wallpaper, size: Size, signal?: AbortSignal, variant = naturalVariant(wallpaper), priority: Priority = "normal",
) {
  return transferPreview(wallpaper, variant, size, "thumb", { signal, priority })
}

export async function sharpen(wallpaper: Wallpaper, size: Size, signal: AbortSignal): Promise<string | undefined> {
  if (wallpaper.source !== "wallhaven" || !wallpaper.bytes || wallpaper.bytes > SHARPEN_BYTES) return undefined
  if (signal.aborted || !canPreload()) return undefined
  // Defer sharpen briefly so visible thumbnails and Viewer always win initial slots.
  await sleep(180)
  if (signal.aborted || !canPreload()) return undefined
  return transferPreview(wallpaper, naturalVariant(wallpaper), size, "screen", {
    signal, maxBytes: SHARPEN_BYTES, priority: "low",
  })
}

export function readBitmap(path: string, signal?: AbortSignal, priority: Priority = "normal") {
  retain(path)
  return runDecode(() => {
    assertActive(signal)
    const image = UIImage.fromFile(path)
    if (!image || !validSize(image)) throw new Error("Image unavailable")
    return image
  }, priority, signal).finally(() => release(path))
}

export function imagePalette(image: UIImage) {
  return runDecode(() => (image.dominantColors(5) ?? []).map((entry) => entry.color.hex), "low")
}

export function screenPreviewPath(
  wallpaper: Wallpaper, size: Size, variant: Variant, high: boolean, signal: AbortSignal, priority: Priority = "high",
) {
  const tier = high && wallpaper.source === "wallhaven" ? "screen" : "thumb"
  return transferPreview(wallpaper, variant, size, tier, { signal, priority })
}

export async function copyFavoritePreview(path: string, wallpaper: Wallpaper, variant = naturalVariant(wallpaper)) {
  const name = `${wallpaper.id}--${variant}-${unique()}.jpg`
  await FileManager.createDirectory(FAV_THUMBS, true)
  await FileManager.copyFile(path, Path.join(FAV_THUMBS, name))
  return name
}

export async function removeUnreferencedFavorites() {
  const referenced = new Set(loadFavorites().map((favorite) => favorite.thumb))
  const cutoff = Date.now() - DAY
  await Promise.all((await directoryFiles(FAV_THUMBS))
    .filter((file) => file.modified < cutoff && !referenced.has(file.name))
    .map((file) => removeFile(file.path)))
}

export function widgetImageSize(points: Size, family: string) {
  const scale = family === "systemLarge" || family.startsWith("systemExtraLarge") ? 2 : 1.5
  let width = Math.max(1, Math.min(1200, Math.floor(points.width * scale)))
  let height = Math.max(1, Math.min(1200, Math.floor(points.height * scale)))
  const pixels = width * height
  if (pixels > WIDGET_MAX_OUTPUT_PIXELS) {
    const shrink = Math.sqrt(WIDGET_MAX_OUTPUT_PIXELS / pixels)
    width = Math.max(1, Math.floor(width * shrink))
    height = Math.max(1, Math.floor(height * shrink))
  }
  return { width, height }
}

export async function prepareWidgetImage(
  wallpaper: Wallpaper, size: Size, generation: string, favoriteThumb?: string, variant = naturalVariant(wallpaper),
) {
  const name = `${generation}--${wallpaper.id}.jpg`
  const final = Path.join(WIDGET, name)
  const local = pathIfPresent(FAV_THUMBS, favoriteThumb)
  await FileManager.createDirectory(WIDGET, true)
  if (local) {
    try {
      await resized(local, final, size, { crop: true, priority: "high", maxInputPixels: WIDGET_MAX_INPUT_PIXELS })
      return name
    } catch { /* Fall back to bounded network candidates. */ }
  }
  const urls = wallpaper.source === "bing" ? bingImageURLs(wallpaper, variant, size) : [wallpaper.thumb]
  for (const url of urls) {
    const input = await downloadAt(url, WIDGET, `${generation}--input-${unique()}`, {
      maxBytes: SHARPEN_BYTES,
      priority: "high",
      allowNonStreaming: false,
      trackAccess: false,
      validate: (part) => validateHeader(part, false, WIDGET_MAX_INPUT_PIXELS),
    }).catch(() => undefined)
    if (!input) continue
    try {
      await resized(input, final, size, { crop: true, priority: "high", maxInputPixels: WIDGET_MAX_INPUT_PIXELS })
      return name
    } catch { /* Try the next candidate. */ }
    finally { await removeFile(input) }
  }
  throw new Error("Widget image unavailable")
}

export const newGeneration = unique

export async function trimWidgets() {
  const referenced = new Set(allQueues().flatMap((queue) => queue.entries.map((entry) => entry.file)))
  const cutoff = Date.now() - DAY
  await Promise.all((await directoryFiles(WIDGET)).filter((file) => file.modified < cutoff && !referenced.has(file.name))
    .map((file) => removeFile(file.path)))
}

export async function originalFile(wallpaper: Wallpaper, variant: Variant, directory: string, shortcut = false) {
  if (wallpaper.source === "bing" && !wallpaper.downloadable) throw new Error("Download unavailable")
  const urls = wallpaper.source === "bing" ? bingImageURLs(wallpaper, variant, undefined, shortcut) : [wallpaper.original]
  const portrait = wallpaper.source === "bing" && variant === "portrait"
  for (const [index, url] of urls.entries()) {
    const crop = portrait && index === 2 && !shortcut
    try {
      // Validate via container metadata only — avoids decoding 30-60 MiB bitmaps just to save or share.
      const original = await downloadAt(url, directory, `${unique()}--${wallpaper.id}`, {
        priority: "high",
        allowNonStreaming: !shortcut,
        trackAccess: false,
        validate: (part) => validateHeader(part, portrait && !crop, APP_MAX_INPUT_PIXELS),
      })
      if (!crop) return original
      try {
        return await resized(
          original,
          Path.join(directory, `${unique()}--${wallpaper.id}.jpg`),
          { width: 1080, height: 1920 },
          { crop: true, priority: "high", maxInputPixels: APP_MAX_INPUT_PIXELS },
        )
      } finally { await removeFile(original) }
    } catch { /* Fall through in the specified source order. */ }
  }
  throw new Error("Original unavailable")
}

export function outboxPlan(files: FileEntry[], now: number, keep?: string) {
  const newest = [...files].filter((file) => isFileName(file.name) && FORMATS.some((ext) => file.name.endsWith(`.${ext}`)))
    .sort((a, b) => b.modified - a.modified || b.name.localeCompare(a.name))
  const eligible = newest.filter((file) => now - file.modified <= DAY || file.path === keep)
  const kept = [
    ...eligible.filter((file) => file.path === keep),
    ...eligible.filter((file) => file.path !== keep),
  ].slice(0, 3)
  const retained = new Set(kept.map((file) => file.path))
  return { newest: kept[0]?.path, remove: [
    ...newest.filter((file) => !retained.has(file.path)),
    ...files.filter((file) => file.name.endsWith(".part") && now - file.modified > DAY),
  ] }
}

export async function trimOutbox(keep?: string) {
  const plan = outboxPlan(await directoryFiles(OUTBOX), Date.now(), keep)
  await Promise.all(plan.remove.map((file) => removeFile(file.path)))
  return plan.newest
}
