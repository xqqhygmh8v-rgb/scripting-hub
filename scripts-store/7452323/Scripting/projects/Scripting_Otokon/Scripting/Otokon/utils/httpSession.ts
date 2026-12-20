// ============================================================
// httpSession — 外部源统一网络会话
// 对齐官方：默认浏览器 UA、Cookie 罐、Cloudflare 挑战处理
// ============================================================

import { fetch } from "scripting"

export const BROWSER_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"

export interface SessionResponse {
  status: number
  statusText: string
  headers: Record<string, string>
  bytes: Uint8Array
  url: string
}

export interface SessionFetchOptions {
  cloudflare?: boolean
}

interface StoredCookie {
  name: string
  value: string
  domain: string
  path: string
  expires?: number | null
}

const cookieJar = new Map<string, StoredCookie>()

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => setTimeout(() => resolve(), ms))
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase()
  } catch {
    return ""
  }
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname || "/"
  } catch {
    return "/"
  }
}

function cookieKey(c: StoredCookie): string {
  return `${c.name}|${c.domain.toLowerCase()}|${c.path || "/"}`
}

function normalizeCookie(input: any): StoredCookie | null {
  if (!input || !input.name || input.value == null) return null
  const domain = String(input.domain || "").toLowerCase()
  if (!domain) return null
  const path = String(input.path || "/") || "/"
  let expires: number | null | undefined = undefined
  if (input.expiresDate != null) {
    const t = new Date(input.expiresDate).getTime()
    if (!Number.isNaN(t)) expires = t
  } else if (input.expires != null) {
    const n = Number(input.expires)
    if (Number.isFinite(n)) expires = n < 1e12 ? n * 1000 : n
  }
  return {
    name: String(input.name),
    value: String(input.value),
    domain,
    path,
    expires,
  }
}

function storeCookie(input: any): void {
  const c = normalizeCookie(input)
  if (!c) return
  if (c.expires != null && c.expires < Date.now()) {
    cookieJar.delete(cookieKey(c))
    return
  }
  cookieJar.set(cookieKey(c), c)
}

function domainMatches(host: string, cookieDomain: string): boolean {
  const d = cookieDomain.toLowerCase().replace(/^\./, "")
  if (!d || !host) return false
  return host === d || host.endsWith("." + d)
}

export function cookieHeaderFor(url: string): string {
  const host = hostOf(url)
  if (!host) return ""
  const path = pathOf(url)
  const now = Date.now()
  const parts: string[] = []
  cookieJar.forEach((c, key) => {
    if (c.expires != null && c.expires < now) {
      cookieJar.delete(key)
      return
    }
    if (!domainMatches(host, c.domain)) return
    const cp = c.path || "/"
    if (cp !== "/" && !path.startsWith(cp)) return
    parts.push(`${c.name}=${c.value}`)
  })
  return parts.join("; ")
}

function headersToObject(headers: any): Record<string, string> {
  const out: Record<string, string> = {}
  if (!headers) return out
  try {
    if (typeof headers.forEach === "function") {
      headers.forEach((value: any, key: any) => {
        out[String(key).toLowerCase()] = String(value)
      })
      return out
    }
  } catch {
    // fall through
  }
  if (typeof headers === "object") {
    for (const k of Object.keys(headers)) {
      out[String(k).toLowerCase()] = String(headers[k])
    }
  }
  return out
}

function hasHeaderCI(headers: Record<string, any>, name: string): string | null {
  const target = name.toLowerCase()
  for (const k of Object.keys(headers || {})) {
    if (k.toLowerCase() === target) return k
  }
  return null
}

function getHeaderCI(headers: Record<string, any>, name: string): string {
  const k = hasHeaderCI(headers, name)
  return k ? String(headers[k] ?? "") : ""
}

function buildRequestHeaders(url: string, input: any): Record<string, string> {
  const out: Record<string, string> = {}
  if (input) {
    for (const k of Object.keys(input)) {
      if (input[k] != null) out[k] = String(input[k])
    }
  }
  if (!hasHeaderCI(out, "User-Agent")) out["User-Agent"] = BROWSER_UA
  const jarCookie = cookieHeaderFor(url)
  if (jarCookie) {
    const existingKey = hasHeaderCI(out, "Cookie")
    if (existingKey) {
      out[existingKey] = `${jarCookie}; ${out[existingKey]}`
    } else {
      out["Cookie"] = jarCookie
    }
  }
  return out
}

function decodePreview(bytes: Uint8Array | null): string {
  if (!bytes || bytes.length === 0) return ""
  try {
    const slice = bytes.length > 16384 ? bytes.subarray(0, 16384) : bytes
    return new TextDecoder("utf-8").decode(slice)
  } catch {
    return ""
  }
}

function isCloudflareChallenge(
  status: number,
  headers: Record<string, string>,
  text: string,
): boolean {
  if (status !== 403 && status !== 503) return false
  const server = String(headers["server"] || "").toLowerCase()
  const mitigated = String(headers["cf-mitigated"] || "").toLowerCase()
  if (server && !server.includes("cloudflare") && !mitigated) return false
  if (mitigated.includes("challenge")) return true
  const lower = (text || "").toLowerCase()
  return (
    lower.includes("challenge-error-title") ||
    lower.includes("challenge-error-text") ||
    lower.includes("cf-chl") ||
    lower.includes("just a moment") ||
    lower.includes("cf-browser-verification")
  )
}

async function storeCookiesFromWebView(wv: any, url: string): Promise<StoredCookie[]> {
  const collected: StoredCookie[] = []
  try {
    const all = await wv.getAllCookies()
    if (Array.isArray(all)) {
      const host = hostOf(url)
      for (const raw of all) {
        const c = normalizeCookie(raw)
        if (!c) continue
        if (host && !domainMatches(host, c.domain)) continue
        storeCookie(c)
        collected.push(c)
      }
    }
  } catch {
    // fall through to getCookies
  }
  if (collected.length === 0) {
    try {
      const list = await wv.getCookies(url)
      if (Array.isArray(list)) {
        for (const raw of list) {
          const c = normalizeCookie(raw)
          if (!c) continue
          storeCookie(c)
          collected.push(c)
        }
      }
    } catch {
      // ignore
    }
  }
  return collected
}

async function solveCloudflare(url: string): Promise<boolean> {
  if (typeof WebViewController === "undefined") return false
  let wv: any = null
  try {
    wv = new WebViewController()
    try {
      wv.setCustomUserAgent(BROWSER_UA)
    } catch {
      // ignore
    }
    // 记录加载前的 WebView 现有 clearance，必须等到新值或页面真正通过
    let baseline = ""
    try {
      const before = await wv.getCookies(url)
      if (Array.isArray(before)) {
        const found = before.find((c: any) => c && c.name === "cf_clearance")
        if (found?.value) baseline = String(found.value)
      }
    } catch {
      // ignore
    }
    try {
      wv.loadURL(url).catch(() => {})
    } catch {
      // ignore
    }
    const deadline = Date.now() + 12000
    let tick = 0
    while (Date.now() < deadline) {
      await sleep(800)
      tick += 1
      try {
        const cookies = await wv.getCookies(url)
        if (Array.isArray(cookies)) {
          const fresh = cookies.find(
            (c: any) =>
              c &&
              c.name === "cf_clearance" &&
              c.value &&
              String(c.value) !== baseline,
          )
          if (fresh) {
            await storeCookiesFromWebView(wv, url)
            return true
          }
        }
      } catch {
        // keep waiting
      }
      if (tick >= 4) {
        try {
          const title = String(await wv.evaluateJavaScript("return document.title"))
          const lower = title.toLowerCase()
          if (
            title &&
            lower !== "just a moment..." &&
            !lower.includes("请稍候") &&
            !lower.includes("attention required")
          ) {
            const synced = await storeCookiesFromWebView(wv, url)
            if (synced.some((c) => c.name === "cf_clearance")) return true
          }
        } catch {
          // keep waiting
        }
      }
    }
    return false
  } catch {
    return false
  } finally {
    try {
      wv?.dispose()
    } catch {
      // ignore
    }
  }
}

function updateCookiesFromResponse(resp: any, url: string): void {
  try {
    const cookies = resp?.cookies
    if (Array.isArray(cookies)) {
      for (const c of cookies) storeCookie(c)
    }
  } catch {
    // ignore
  }
  // 兜底：如果运行时没给 cookies 数组，尝试读取 set-cookie 头（仅第一条）
  try {
    if (!Array.isArray(resp?.cookies)) {
      const raw = resp?.headers?.get?.("set-cookie")
      if (raw) {
        const host = hostOf(url)
        const domain = host.includes(".") ? "." + host.split(".").slice(-2).join(".") : host
        for (const part of String(raw).split(/,(?=[^;,]+=)/)) {
          const first = part.split(";")[0] || ""
          const idx = first.indexOf("=")
          if (idx > 0) {
            storeCookie({
              name: first.slice(0, idx).trim(),
              value: first.slice(idx + 1).trim(),
              domain,
              path: "/",
            })
          }
        }
      }
    }
  } catch {
    // ignore
  }
}

/**
 * 统一的网络请求：补齐浏览器 UA、Cookie、Cloudflare 挑战处理。
 * init 支持 fetch 的全部参数（method/headers/body/timeout/allowInsecureRequest）。
 */
export async function sessionFetchBytes(
  url: string,
  init?: any,
  options?: SessionFetchOptions,
): Promise<SessionResponse> {
  const allowSolve = options?.cloudflare !== false
  let attempt = 0
  while (true) {
    const headers = buildRequestHeaders(url, init?.headers)
    const finalInit: any = { ...(init || {}), headers }
    const resp = await fetch(url, finalInit)
    let bytes: Uint8Array = new Uint8Array(0)
    try {
      const raw = await (resp as any).bytes()
      if (raw && raw.length) bytes = raw
    } catch {
      bytes = new Uint8Array(0)
    }
    updateCookiesFromResponse(resp, url)
    const responseHeaders = headersToObject((resp as any).headers)
    // 供 WASM 源读取 Set-Cookie 时也能拿到
    if (!responseHeaders["set-cookie"]) {
      try {
        const cookies = (resp as any).cookies
        if (Array.isArray(cookies) && cookies.length > 0) {
          responseHeaders["set-cookie"] = cookies
            .map((c: any) => `${c.name}=${c.value}`)
            .join("; ")
        }
      } catch {
        // ignore
      }
    }
    const textPreview = decodePreview(bytes)
    if (
      allowSolve &&
      attempt === 0 &&
      isCloudflareChallenge(resp.status, responseHeaders, textPreview)
    ) {
      attempt += 1
      const solved = await solveCloudflare(url)
      if (solved) continue
    }
    return {
      status: resp.status,
      statusText: resp.statusText || "",
      headers: responseHeaders,
      bytes,
      url: resp.url || url,
    }
  }
}
