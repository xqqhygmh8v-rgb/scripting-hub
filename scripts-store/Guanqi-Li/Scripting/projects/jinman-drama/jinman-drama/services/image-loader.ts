// Service: encrypted cover images — download queue (max 6), decrypt
// (hidden WebView pool first, pure-JS fallback), memory + disk cache.
// All queue/cache state is module-level so it survives re-renders and
// is shared by every tab. The UI only sees the ImageLoader contract.

import { decodeSiteImageAsync } from "../aes"
import { decryptorHtml } from "../decryptor"
import { runtime, type WebController } from "../platform/runtime"
import type { ImageLoader, LoadedImage } from "../domain/types"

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
  return docs ? `${docs}/18mh03-image-cache` : null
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
  const dir = cacheDir()
  if (dir && runtime.FileManager) {
    try { await runtime.FileManager.remove(dir) } catch { /* already gone */ }
  }
  cacheDirReady = null
}

// --- Hidden WebView decryptor pool ---
const decryptorReadySet = new Set<WebController>()
let decryptorRound = 0
let decryptSeq = 0
const decryptPending = new Map<string, (plain: Uint8Array | null) => void>()

export function createDecryptorController(): WebController | null {
  try {
    return runtime.WebViewController ? new runtime.WebViewController() : null
  } catch { return null }
}

/** Attach the message handler and load the decryptor page. */
export async function registerDecryptor(controller: WebController): Promise<void> {
  await controller.addScriptMessageHandler("decryptor", (raw: unknown) => {
    const msg = raw as { id?: string; data?: string; ready?: boolean }
    if (msg.ready) { decryptorReadySet.add(controller); return true }
    if (msg.id) {
      const resolve = decryptPending.get(msg.id)
      decryptPending.delete(msg.id)
      if (resolve) {
        let plain: Uint8Array | null = null
        if (msg.data && runtime.Data?.fromBase64String) {
          try { plain = runtime.Data.fromBase64String(msg.data)?.toUint8Array() ?? null }
          catch { plain = null }
        }
        resolve(plain)
      }
    }
    return true
  })
  await controller.loadHTML(decryptorHtml())
}

export function unregisterDecryptor(controller: WebController): void {
  decryptorReadySet.delete(controller)
  try { controller.dispose() } catch { /* ignore */ }
}

function decryptViaWeb(url: string, bytes: Uint8Array): Promise<Uint8Array | null> {
  const pool = [...decryptorReadySet]
  if (!pool.length || !runtime.Data) return Promise.resolve(null)
  const decryptor = pool[decryptorRound++ % pool.length]
  const id = `d${++decryptSeq}`
  return new Promise(resolve => {
    const timer = setTimeout(() => { decryptPending.delete(id); resolve(null) }, 8000)
    decryptPending.set(id, plain => { clearTimeout(timer); resolve(plain) })
    try {
      const b64 = runtime.Data!.fromUint8Array(bytes).toBase64String()
      void decryptor.evaluateJavaScript(
        `window.__decrypt(${JSON.stringify(id)}, ${JSON.stringify(url)}, ${JSON.stringify(b64)}); return true`)
        .catch(() => { decryptPending.delete(id); clearTimeout(timer); resolve(null) })
    } catch {
      decryptPending.delete(id); clearTimeout(timer); resolve(null)
    }
  })
}

let decryptActive = 0
const decryptWaiters: (() => void)[] = []
async function decryptImage(url: string, bytes: Uint8Array): Promise<Uint8Array> {
  const viaWeb = await decryptViaWeb(url, bytes)
  if (viaWeb) return viaWeb
  if (decryptActive >= 1) await new Promise<void>(resolve => decryptWaiters.push(resolve))
  decryptActive++
  try {
    return decodeSiteImageAsync(url, bytes)
  } finally {
    decryptActive--
    decryptWaiters.shift()?.()
  }
}

function peekImage(url: string): LoadedImage | null {
  const cached = imageCache.get(url)
  if (cached) return cached
  const path = cachedFilePath(url)
  if (!path) return null
  const loaded: LoadedImage = { path, width: 0, height: 0 }
  try { loaded.image = runtime.UIImage?.fromFile?.(path) ?? undefined } catch { /* ignore */ }
  imageCache.set(url, loaded)
  return loaded
}

async function loadImage(url: string): Promise<LoadedImage | null> {
  const cached = imageCache.get(url)
  if (cached) return cached
  const onDisk = peekImage(url)
  if (onDisk) return onDisk
  const inflight = imageInflight.get(url)
  if (inflight) return inflight
  const task = (async () => {
    if (imageActive >= 6) await new Promise<void>(resolve => imageWaiters.push({ url, resolve }))
    imageActive++
    try {
      const response = await fetch(url, {
        headers: { "Referer": "https://p3.18mh03.cc/" },
      })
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
      const loaded: LoadedImage = { path, width: 0, height: 0 }
      const plainData = runtime.Data?.fromUint8Array(plain)
      const image = plainData ? runtime.UIImage?.fromData(plainData) : null
      if (image) {
        loaded.image = image
        loaded.width = image.width
        loaded.height = image.height
      }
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
