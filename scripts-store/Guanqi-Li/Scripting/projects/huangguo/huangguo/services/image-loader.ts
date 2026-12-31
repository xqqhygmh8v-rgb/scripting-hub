// Service: encrypted-cover loading. Owns the download queue
// (concurrency 6, visible covers boosted), the hidden WebView
// decryptor pool, and the memory + disk cache. The UI only sees
// the ImageLoader contract from domain/types.

import { decodeSiteImageAsync } from "../aes"
import { decryptorHtml } from "../decryptor"
import type { ImageLoader, LoadedImage } from "../domain/types"
import { runtime, type WebController } from "../platform/runtime"

// 封面是加密图片。最终方案和 18mh 一样：两个隐藏解码器在后台解，
// 页面只负责滑动和显示；眼前封面优先，同时下载的张数有限，
// 解好的封面存本地，滑回去或重开脚本不用重复解。
const imageCache = new Map<string, LoadedImage>()
const imageInflight = new Map<string, Promise<LoadedImage | null>>()
let imageActive = 0
const imageWaiters: { url: string; resolve: () => void }[] = []

function boost(url: string) {
  const index = imageWaiters.findIndex(waiter => waiter.url === url)
  if (index > 0) imageWaiters.unshift(imageWaiters.splice(index, 1)[0])
}

function cacheDir(): string | null {
  const docs = runtime.FileManager?.documentsDirectory
  return docs ? docs + "/huangguo-image-cache" : null
}

function cacheBase(url: string): string | null {
  const dir = cacheDir()
  if (!dir) return null
  let hash = 5381
  for (let i = 0; i < url.length; i++) {
    hash = ((hash << 5) + hash + url.charCodeAt(i)) >>> 0
  }
  return dir + "/" + hash.toString(16) + "-" + url.length
}

const IMAGE_EXTS = ["jpg", "png", "webp", "gif"]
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
    const path = base + "." + ext
    try {
      if (runtime.FileManager.existsSync(path)) return path
    } catch { /* ignore */ }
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


const decryptorReadySet = new Set<WebController>()
let decryptorRound = 0
let decryptSeq = 0
const decryptPending = new Map<string, (plain: Uint8Array | null) => void>()

function decryptViaWeb(url: string, bytes: Uint8Array): Promise<Uint8Array | null> {
  const pool = [...decryptorReadySet]
  if (!pool.length || !runtime.Data) return Promise.resolve(null)
  const decryptor = pool[decryptorRound++ % pool.length]
  const id = "d" + (++decryptSeq)
  return new Promise(resolve => {
    const timer = setTimeout(() => {
      decryptPending.delete(id)
      resolve(null)
    }, 8000)
    decryptPending.set(id, plain => {
      clearTimeout(timer)
      resolve(plain)
    })
    try {
      const b64 = runtime.Data!.fromUint8Array(bytes).toBase64String()
      void decryptor.evaluateJavaScript(
        "window.__decrypt(" + JSON.stringify(id) + ", " +
        JSON.stringify(url) + ", " + JSON.stringify(b64) + "); return true",
      ).catch(() => {
        decryptPending.delete(id)
        clearTimeout(timer)
        resolve(null)
      })
    } catch {
      decryptPending.delete(id)
      clearTimeout(timer)
      resolve(null)
    }
  })
}


let fallbackActive = 0
const fallbackWaiters: (() => void)[] = []

async function decryptImage(url: string, bytes: Uint8Array): Promise<Uint8Array> {
  const viaWeb = await decryptViaWeb(url, bytes)
  if (viaWeb) return viaWeb
  // 隐藏解码器没响应时才退回页面解，并且一次只解一张，避免滑动卡死。
  if (fallbackActive >= 1) {
    await new Promise<void>(resolve => fallbackWaiters.push(resolve))
  }
  fallbackActive++
  try {
    return await decodeSiteImageAsync(url, bytes)
  } finally {
    fallbackActive--
    fallbackWaiters.shift()?.()
  }
}

async function load(url: string): Promise<LoadedImage | null> {
  const cached = imageCache.get(url)
  if (cached) return cached
  const onDisk = cachedFilePath(url)
  if (onDisk) {
    const loaded: LoadedImage = { path: onDisk }
    try { loaded.image = runtime.UIImage?.fromFile?.(onDisk) ?? undefined } catch { /* ignore */ }
    imageCache.set(url, loaded)
    return loaded
  }
  const inflight = imageInflight.get(url)
  if (inflight) return inflight

  const task = (async () => {
    if (imageActive >= 6) {
      await new Promise<void>(resolve => imageWaiters.push({ url, resolve }))
    }
    imageActive++
    try {
      const response = await fetch(url, {
        headers: { Referer: "https://huangguoai.com/" },
      })
      if (!response.ok) return null
      const data = await (response as unknown as {
        data(): Promise<{ toUint8Array(): Uint8Array | null }>
      }).data()
      const bytes = data.toUint8Array()
      if (!bytes) return null
      const plain = await decryptImage(url, bytes)
      const base = cacheBase(url)
      if (!base || !runtime.FileManager) return null
      const path = base + "." + sniffExt(plain)
      await ensureCacheDir()
      await runtime.FileManager.writeAsBytes(path, plain)
      diskMiss.delete(url)
      const loaded: LoadedImage = { path }
      try {
        const plainData = runtime.Data?.fromUint8Array(plain)
        loaded.image = plainData
          ? runtime.UIImage?.fromData(plainData) ?? undefined
          : undefined
      } catch { /* filePath display still works */ }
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


/** Synchronous cache peek (memory / disk), null when not cached. */
function peek(url: string): LoadedImage | null {
  const cached = imageCache.get(url)
  if (cached) return cached
  const path = cachedFilePath(url)
  if (!path) return null
  const loaded: LoadedImage = { path }
  try { loaded.image = runtime.UIImage?.fromFile?.(path) ?? undefined } catch { /* ignore */ }
  imageCache.set(url, loaded)
  return loaded
}

export const imageLoader: ImageLoader = { peek, load, boost }

/** Create one hidden decryptor controller; the root mounts two. */
export function createDecryptorController(): WebController | null {
  try {
    return runtime.WebViewController ? new runtime.WebViewController() : null
  } catch {
    return null
  }
}

export async function registerDecryptor(controller: WebController): Promise<void> {
  await controller.addScriptMessageHandler("decryptor", (raw: unknown) => {
    const message = raw as { id?: string; data?: string; ready?: boolean }
    if (message.ready) {
      decryptorReadySet.add(controller)
      return true
    }
    if (message.id) {
      const resolve = decryptPending.get(message.id)
      decryptPending.delete(message.id)
      if (resolve) {
        let plain: Uint8Array | null = null
        if (message.data && runtime.Data?.fromBase64String) {
          try {
            plain = runtime.Data.fromBase64String(message.data)
              ?.toUint8Array() ?? null
          } catch { plain = null }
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
