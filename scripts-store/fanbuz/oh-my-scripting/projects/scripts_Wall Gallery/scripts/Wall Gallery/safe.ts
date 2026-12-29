import { fetch } from "scripting"

export type URLPurpose = "json" | "image" | "page"
const BING = ["cn.bing.com", "www.bing.com", "global.bing.com"]
const HOSTS: Record<URLPurpose, readonly string[]> = {
  json: [...BING, "wallhaven.cc"],
  image: [...BING, "th.wallhaven.cc", "w.wallhaven.cc"],
  page: [...BING, "wallhaven.cc"],
}
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024
export const SHARPEN_BYTES = 3 * 1024 * 1024

export function allowedURL(value: unknown, purpose: URLPurpose): URL | undefined {
  if (typeof value !== "string" || !/^https:\/\//i.test(value) || /[\u0000-\u0020\u007f\\]/.test(value)) return
  try {
    const url = new URL(value)
    if (url.protocol === "https:" && !url.username && !url.password && !url.port && HOSTS[purpose].includes(url.hostname)) return url
  } catch { /* Invalid URLs never leave the script. */ }
}

export function cleanText(value: unknown, max = 600): string {
  return typeof value === "string"
    ? value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
    : ""
}

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {}
}

export function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

export class HTTPError extends Error {
  constructor(readonly status: number) { super(`HTTP ${status}`) }
}

async function checkedFetch(address: string, purpose: URLPurpose, timeout: number, signal?: AbortSignal) {
  const url = allowedURL(address, purpose)
  if (!url) throw new Error("Blocked URL")
  const response = await fetch(url.href, {
    timeout, signal,
    handleRedirect: async (request) => allowedURL(request.url, purpose) ? request : null,
  })
  if (!allowedURL(response.url || url.href, purpose)) throw new Error("Blocked response URL")
  if (!response.ok) throw new HTTPError(response.status)
  return response
}

export async function fetchJSON(address: string, options: { signal?: AbortSignal; timeout?: number } = {}) {
  const response = await checkedFetch(address, "json", options.timeout ?? 12, options.signal)
  return { value: await response.json() as unknown, headers: response.headers }
}

export type ImageExtension = "jpg" | "png" | "webp"
export function imageExtension(bytes: readonly number[]): ImageExtension | undefined {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg"
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)) return "png"
  if ([82, 73, 70, 70].every((byte, index) => bytes[index] === byte) &&
      [87, 69, 66, 80].every((byte, index) => bytes[index + 8] === byte)) return "webp"
}

export const removeFile = (path: string) => FileManager.remove(path).catch(() => {})

export async function streamImage(
  url: string,
  part: string,
  options: { signal?: AbortSignal; maxBytes?: number; allowNonStreaming?: boolean } = {},
) {
  const controller = new AbortController()
  const stop = () => controller.abort()
  if (options.signal?.aborted) stop()
  options.signal?.addEventListener("abort", stop)
  const max = options.maxBytes ?? MAX_IMAGE_BYTES
  let native: ReturnType<Awaited<ReturnType<typeof checkedFetch>>["dataStream"]["getReader"]> | undefined
  try {
    const response = await checkedFetch(url, "image", 20, controller.signal)
    const length = response.expectedContentLength ?? Number(response.headers.get("content-length"))
    if (length > max) throw new Error("Image too large")
    const prefix: number[] = []
    let size = 0
    let wrote = false
    const append = async (chunk: Data) => {
      if (controller.signal.aborted) throw new Error("Cancelled")
      size += chunk.size
      if (size > max) throw new Error("Image too large")
      if (prefix.length < 12 && chunk.size > 0) {
        const bytes = chunk.slice(0, Math.min(chunk.size, 12 - prefix.length)).toUint8Array()
        if (bytes) prefix.push(...bytes)
      }
      if (chunk.size) {
        if (!wrote) {
          await FileManager.writeAsData(part, chunk)
          wrote = true
        } else {
          await FileManager.appendData(part, chunk)
        }
      }
    }
    native = response.dataStream?.getReader()
    if (native) {
      while (true) {
        const chunk = await native.read()
        if (chunk.done) break
        if (chunk.value) await append(chunk.value)
      }
    } else if (response.body?.getReader) {
      const reader = response.body.getReader()
      try {
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          if (!chunk.value?.length) continue
          const data = Data.fromUint8Array(chunk.value)
          if (!data) throw new Error("Invalid image chunk")
          await append(data)
        }
      } finally {
        reader.releaseLock()
      }
    } else if (options.allowNonStreaming !== false) {
      const data = await response.data()
      await append(data)
    } else {
      throw new Error("Streaming unavailable")
    }
    const extension = imageExtension(prefix)
    if (!extension || size < 4096 || controller.signal.aborted) throw new Error("Invalid image")
    return { extension, size }
  } catch (error) {
    stop()
    await removeFile(part)
    throw error
  } finally {
    native?.releaseLock()
    options.signal?.removeEventListener("abort", stop)
  }
}
