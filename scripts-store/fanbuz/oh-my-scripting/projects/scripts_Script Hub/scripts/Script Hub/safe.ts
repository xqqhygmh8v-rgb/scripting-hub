import { fetch } from "scripting"
import type { Author, JsonObject, Localized } from "./types"

export const INDEX_LIMIT = 5 * 1024 * 1024
export const METADATA_LIMIT = 256 * 1024
export const README_LIMIT = 512 * 1024
export const ENTRY_LIMIT = 1000

// Repository releases span all branches. A matching filename alone does not
// identify the version, and a release tag cannot identify a selected branch.
export function matchesRelease(version?: string, ref?: string, tag?: string) {
  if (typeof version !== "string" || typeof tag !== "string" || (ref && ref !== "HEAD")) return false
  const number = version.replace(/^v/i, "")
  return !!number && (tag === number || tag === `v${number}` || tag.endsWith(`-v${number}`))
}

const secretName = /^(access_?token|token|api_?key|key|secret|sign|sig|auth)$/i
const urlUnsafe = /[\\\u0000-\u001f\u007f]/
const displayUnsafe = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g
const multilineUnsafe = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g

export const systemColorNames = [
  "systemBlue", "systemIndigo", "systemPurple", "systemPink", "systemRed", "systemOrange", "systemYellow",
  "systemGreen", "systemTeal", "systemMint", "systemCyan", "systemBrown", "systemGray",
] as const

export function assertHttpsUrl(raw: string, { rejectQuerySecrets = false } = {}): URL {
  if (!/^https:\/\//i.test(raw) || raw !== raw.trim() || urlUnsafe.test(raw)) throw new Error("HTTPS URL required")
  const url = new URL(raw)
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) throw new Error("Unsafe HTTPS URL")
  if (rejectQuerySecrets) {
    // Check encoded names too. Fragments may carry credentials and are unnecessary for these URLs.
    if (url.hash) throw new Error("URL fragments are not accepted")
    url.searchParams.forEach((_, name) => {
      if (secretName.test(name)) throw new Error("URL contains a credential parameter")
    })
  }
  return url
}

export function isSafeExternalUrl(raw: string): boolean {
  try { assertHttpsUrl(raw); return true } catch { return false }
}

export function cleanUrl(value: unknown): URL | undefined {
  if (typeof value !== "string" || value.length > 2048) return
  try { return assertHttpsUrl(value, { rejectQuerySecrets: true }) } catch { return }
}

export function sanitizeDisplayText(value: unknown, maxLen = 120): string {
  return typeof value === "string" ? value.slice(0, maxLen * 4).replace(displayUnsafe, " ").replace(/\s+/g, " ").trim().slice(0, maxLen) : ""
}

export function sanitizeMultilineText(value: unknown, maxLen = 600): string {
  if (typeof value !== "string") return ""
  return value.replace(/\r\n?/g, "\n")
    .replace(multilineUnsafe, "")
    .replace(/\n(?:[ \t]*\n){2,}/g, "\n\n")
    .trim()
    .slice(0, maxLen)
}

export function stripMarkdown(text: string, maxLen = 220): string {
  const inlineLink = /!?\[([^\[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g
  const plain = text
    .replace(/^[ \t]*(?:\x60{3,}|~{3,}).*$/gm, "")
    .replace(/^[ \t]*\[([^\]\n]+)\]:[ \t]*.*$/gm, "")
    .replace(inlineLink, "$1")
    .replace(inlineLink, "$1")
    .replace(/!?\[([^\[\]\n]*)\](?:\[[^\]\n]*\])?/g, "$1")
    .replace(/^[ \t]*(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+/gm, "")
    .replace(/^[ \t]*(?:-{3,}|\*{3,}|={2,})[ \t]*$/gm, "")
    .replace(/<\/?[a-z][^<>]*>/gi, "")
    .replace(/[\x60*~]+/g, "")
    .replace(/(^|\W)_+|_+(?=\W|$)/g, "$1")
    .replace(/[ \t]+#+$/gm, "")
  return sanitizeDisplayText(plain, maxLen)
}

export const object = (value: unknown): JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {}

export function readLocalized(value: unknown, fallback?: unknown, max = 280): Localized {
  const names = object(value)
  const plain = sanitizeDisplayText(fallback, max)
  return {
    en: sanitizeDisplayText(names.en, max) || plain || undefined,
    zh: sanitizeDisplayText(names.zh, max) || undefined,
  }
}

export function readAuthor(value: unknown): Author {
  const author = object(value)
  const github = typeof author.github === "string" && /^[a-z\d](?:[a-z\d-]{0,38})$/i.test(author.github) ? author.github : undefined
  return {
    name: sanitizeDisplayText(author.name ?? value) || undefined,
    github,
    url: cleanUrl(author.url ?? author.homepage)?.href ?? (github ? `https://github.com/${github}` : undefined),
  }
}

export function readLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return [...new Set(value.slice(0, 32).map((item) => sanitizeDisplayText(item, 48)).filter(Boolean))]
}

export function decodeSegment(value: string): string | undefined {
  try {
    const decoded = decodeURIComponent(value)
    if (decoded && !/[\/\\\u0000-\u001f\u007f]/.test(decoded)) return decoded
  } catch { return }
}

export function repository(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 140) return
  const [owner, repo, extra] = value.split("/")
  if (!extra && value === `${owner}/${repo}` && /^[a-z\d][a-z\d-]{0,38}$/i.test(owner) &&
      /^[\w.-]+$/.test(repo ?? "") && repo !== "." && repo !== "..") return value
}

export function githubLocation(url: URL) {
  const raw = url.hostname === "raw.githubusercontent.com"
  if (url.port || (!raw && url.hostname !== "github.com")) return
  const encoded = url.pathname.replace(/^\/|\/$/g, "").split("/")
  const refIndex = raw ? 2 : ["tree", "blob"].includes(encoded[2]) ? 3 : -1
  const parts = encoded.map((part, index) => {
    if (index !== refIndex) return decodeSegment(part)
    try { return gitRef(decodeURIComponent(part)) } catch { return }
  })
  if (parts.some((part) => !part || part === "." || part === "..")) return
  const [owner, name, kind, ref, ...rest] = parts as string[]
  const repo = repository(`${owner}/${name}`)
  if (!repo || parts.length < 2) return
  // raw URLs put the ref directly after owner/repo.
  if (raw && kind) return { repo, kind: "raw", ref: kind, path: [ref, ...rest].filter(Boolean).join("/") || "." }
  if ((kind === "tree" || kind === "blob") && ref) return { repo, kind, ref, path: rest.join("/") || "." }
  if (kind === "releases" && ((ref === "download" && rest.length === 2) ||
      (ref === "latest" && rest.length === 2 && rest[0] === "download"))) {
    return { repo, kind: "asset", asset: rest[1] }
  }
  return { repo, kind: kind ? "other" : "root" }
}

export function githubInstallUrl(value: unknown, repo: string | undefined, kind?: "asset" | "source"): URL | undefined {
  const url = cleanUrl(value)
  const location = url && githubLocation(url)
  if (!url || !location || !repo || repo.toLowerCase() !== location.repo.toLowerCase()) return
  // GitHub's download switch is read-only. Reject parameters that could change the resource.
  if (url.search && url.search !== "?download=1" && url.search !== "?raw=1") return
  if (kind === "asset" && !(
    (location.kind === "asset" || location.kind === "raw") && /\.(?:scripting|zip)$/i.test(location.asset ?? location.path ?? "")
  )) return
  if (kind === "source" && !["root", "tree", "raw"].includes(location.kind)) return
  return url
}

export function repoPath(value: unknown): string | undefined {
  if (value === ".") return "."
  if (typeof value !== "string" || value.length > 768) return
  const parts = value.split("/")
  if (parts.every((part) => part && part !== "." && part !== ".." && !urlUnsafe.test(part) && !/[\u202a-\u202e\u2066-\u2069]/.test(part))) return value
}

export function gitRef(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 200 || urlUnsafe.test(value) || /[\s~^:?*\[\\]/.test(value) || value.includes("..") || value.includes("@{")) return
  return value.split("/").every((part) => part && !part.startsWith(".") && !part.endsWith(".") && !part.endsWith(".lock")) ? value : undefined
}

function encodePart(part: string) {
  // External text may carry unmatched UTF-16 surrogates.
  return encodeURIComponent(part.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, "�"))
}

export const encodePath = (path: string) => path.split("/").map(encodePart).join("/")
export const stableId = (...parts: string[]) => parts.map(encodePart).join(":")

export function sameOriginUrl(value: unknown, origin: string | undefined): URL | undefined {
  const url = cleanUrl(value)
  return url && url.origin === origin && !["github.com", "raw.githubusercontent.com"].includes(url.hostname) ? url : undefined
}

export class HttpError extends Error {
  readonly status: number
  readonly rateLimitReset?: number

  constructor(status: number, rateLimitReset?: number) {
    super(`HTTP ${status}${rateLimitReset ? ` · x-ratelimit-reset ${rateLimitReset}` : ""}`)
    this.status = status
    this.rateLimitReset = rateLimitReset
  }
}

export class SizeLimitError extends Error {}

/** Keeps heavy work off the main thread where the runtime supports it. The work has to be safe to repeat. */
export async function inBackground<T>(work: () => T): Promise<T> {
  if (typeof Thread !== "undefined" && typeof Thread.runInBackground === "function") {
    try { return await Thread.runInBackground(work) } catch {}
  }
  return work()
}

type FetchOptions = {
  onHeaders?: (headers: { get(name: string): string | null }) => void
  maxBytes: number
  timeout?: number
  allowUrl?: (url: URL) => boolean
  allowRedirect?: (url: URL) => boolean
}

async function requestSafe<T>(raw: string, { maxBytes, timeout = 12, allowUrl, allowRedirect, onHeaders }: FetchOptions,
  read: (response: Awaited<ReturnType<typeof fetch>>, url: string) => Promise<T>): Promise<T> {
  const allowed = (value: string) => {
    try {
      const url = assertHttpsUrl(value)
      return !allowUrl || allowUrl(url) ? url : undefined
    } catch { return }
  }
  const start = cleanUrl(raw) && allowed(raw)
  if (!start) throw new Error("Unsafe request URL")
  const controller = new AbortController()
  try {
    const response = await fetch(start.href, {
      timeout,
      // Only the declared types of the global and the scripting AbortSignal differ.
      signal: controller.signal as any,
      handleRedirect: async (request) => {
        const url = allowed(request.url)
        return url && (!allowRedirect || allowRedirect(url)) ? request : null
      },
    })
    const end = allowed(response.url || start.href)
    if (!end || (end.href !== start.href && allowRedirect && !allowRedirect(end))) throw new Error("Unsafe response URL")
    onHeaders?.(response.headers)
    if (!response.ok) {
      const reset = Number(response.headers.get("x-ratelimit-reset"))
      throw new HttpError(response.status, reset > 0 && Number.isFinite(reset) ? reset : undefined)
    }
    if (Number(response.headers.get("content-length")) > maxBytes) throw new SizeLimitError("Response exceeds size limit")
    return await read(response, end.href)
  } catch (error) {
    controller.abort()
    throw error
  }
}

export function fetchDataSafe(raw: string, options: FetchOptions) {
  return requestSafe(raw, options, async (response) => {
    const stream = response.dataStream ?? response.body
    if (!stream?.getReader) {
      const data = await response.data()
      if (data.size > options.maxBytes) throw new SizeLimitError()
      return data
    }
    const reader = stream.getReader()
    let data: Data | undefined
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) return data ?? Data.fromString("")!
        if (!value) continue
        const chunk = value instanceof Uint8Array ? Data.fromUint8Array(value) : value
        if (!chunk) throw new Error("Could not read download")
        if ((data?.size ?? 0) + chunk.size > options.maxBytes) throw new SizeLimitError()
        if (data) data.append(chunk)
        else data = chunk
      }
    } finally {
      reader.releaseLock()
    }
  })
}

export function fetchTextSafe(raw: string, options: FetchOptions) {
  const { maxBytes } = options
  return requestSafe(raw, options, async (response, url) => {
    const stream = response.dataStream ?? response.body
    if (!stream?.getReader) {
      const text = await response.text()
      if (new TextEncoder().encode(text).length > maxBytes) throw new SizeLimitError("Response exceeds size limit")
      return { text, url }
    }
    const reader = stream.getReader()
    const decoder = new TextDecoder()
    const chunks: string[] = []
    let size = 0
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (!value) continue
        size += value instanceof Uint8Array ? value.byteLength : value.size
        if (size > maxBytes) throw new SizeLimitError("Response exceeds size limit")
        const bytes = value instanceof Uint8Array ? value : value.toUint8Array()
        if (bytes) chunks.push(decoder.decode(bytes, { stream: true }))
      }
      chunks.push(decoder.decode())
      return { text: chunks.join(""), url }
    } finally {
      reader.releaseLock()
    }
  })
}

export async function fetchJsonSafe(raw: string, options: FetchOptions): Promise<unknown> {
  const { text } = await fetchTextSafe(raw, options)
  return text.length > 32 * 1024 ? inBackground(() => JSON.parse(text)) : JSON.parse(text)
}
