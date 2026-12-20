// ============================================================
// WasmSource — 用隐藏 WKWebView 作为 WASM 源宿主
// 流程：下载 .aix → 解压 → source.json/main.wasm → WebView 宿主
// 支持：listings / manga list / details+chapters / page list / search
// ============================================================

import { fetch } from "scripting"
import { BROWSER_UA, sessionFetchBytes } from "../utils/httpSession"
import {
  Chapter,
  CommunitySourceItem,
  ContentRating,
  FilterBase,
  Listing,
  Manga,
  MangaPageResult,
  MangaStatus,
  Page,
  SourceFilter,
  SourceFilterValue,
  Viewer,
} from "../types/index"
import { Source } from "./Source"
import { SourceManager } from "./SourceManager"
import { StorageManager } from "../storage/StorageManager"
import { getLocalCbzSource } from "./localSource"
import { logError, logInfo, logWarn } from "../utils/logger"
import { AIX_HOST_JS } from "./aixHostScript"
import { ensureSourceInstalled, installedSourceDir } from "./sourcePackage"
import { buildSourceInitialDefaults } from "../utils/sourceSettings"
import { beginSourceActivity, endSourceActivity } from "../utils/upscaler"

const PROBE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36"

let proxyServer: any = null
let proxyBaseUrl = ""
const proxyDiag: Array<{
  at: number
  url: string
  method: string
  ok: boolean
  status?: number
  error?: string
  ms: number
}> = []

function pushProxyDiag(entry: {
  url: string
  method: string
  ok: boolean
  status?: number
  error?: string
  ms: number
}): void {
  try {
    proxyDiag.push({ at: Date.now(), ...entry })
    while (proxyDiag.length > 40) proxyDiag.shift()
  } catch {
    // ignore
  }
}

export function getProxyDiagnostics(): typeof proxyDiag {
  return proxyDiag.slice()
}

function readProxyJsonBody(req: any): any {
  try {
    const body = req?.body
    if (!body) return null
    const bytes: Uint8Array | null =
      typeof body.toUint8Array === "function" ? body.toUint8Array() : null
    if (!bytes || bytes.length === 0) return null
    const text = new TextDecoder("utf-8").decode(bytes)
    if (!text) return null
    return JSON.parse(text)
  } catch {
    return null
  }
}

function proxyJsonResponse(payload: any): any {
  const bodyData = Data.fromRawString(JSON.stringify(payload), "utf-8")
  return HttpResponse.raw(200, "OK", {
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: bodyData || undefined,
  })
}

async function performProxyRequest(input: any): Promise<any> {
  const startedAt = Date.now()
  const target = String(input?.url || "")
  const method = String(input?.method || "GET").toUpperCase()
  if (!target) return { ok: false, error: "missing url" }
  try {
    const sourceHeaders =
      input?.headers && typeof input.headers === "object" ? input.headers : {}
    const headers: Record<string, string> = {}
    for (const k of Object.keys(sourceHeaders)) {
      const lk = k.toLowerCase()
      if (
        lk === "host" ||
        lk === "content-length" ||
        lk === "connection" ||
        lk === "accept-encoding"
      ) {
        continue
      }
      headers[k] = String(sourceHeaders[k])
    }
    let timeoutSec = Number(input?.timeout)
    if (!Number.isFinite(timeoutSec) || timeoutSec <= 0) timeoutSec = 20
    timeoutSec = Math.max(1, Math.min(120, timeoutSec))
    const init: any = { method, headers, timeout: timeoutSec }
    if (target.startsWith("http://")) init.allowInsecureRequest = true
    if (method !== "GET" && method !== "HEAD" && input?.bodyBase64) {
      try {
        const bd = Data.fromBase64String(String(input.bodyBase64))
        const bb = bd ? bd.toUint8Array() : null
        if (bb && bb.length > 0) {
          const bodyData = Data.fromUint8Array(bb)
          if (bodyData) init.body = bodyData
        }
      } catch {
        // ignore malformed body
      }
    }
    const resp = await sessionFetchBytes(target, init)
    const forwardHeaders: Record<string, string> = {}
    const skipHeaders = new Set([
      "content-encoding",
      "content-length",
      "transfer-encoding",
      "connection",
      "keep-alive",
    ])
    for (const k of Object.keys(resp.headers || {})) {
      if (skipHeaders.has(k.toLowerCase())) continue
      forwardHeaders[k] = String(resp.headers[k])
    }
    if (!forwardHeaders["Content-Type"] && !forwardHeaders["content-type"]) {
      forwardHeaders["Content-Type"] = "text/plain; charset=utf-8"
    }
    const bytes = resp.bytes && resp.bytes.length > 0 ? resp.bytes : new Uint8Array(0)
    let bodyBase64 = ""
    if (bytes.length > 0) {
      const data = Data.fromUint8Array(bytes)
      bodyBase64 = data ? data.toBase64String() : ""
    }
    const ms = Date.now() - startedAt
    if (ms > 4000) {
      pushProxyDiag({ url: target, method, ok: true, status: resp.status, ms })
    }
    return {
      ok: true,
      status: resp.status,
      statusText: resp.statusText || "OK",
      headers: forwardHeaders,
      url: resp.url || target,
      bodyBase64,
    }
  } catch (e: any) {
    const error = String(e?.message || e || "proxy error")
    pushProxyDiag({ url: target, method, ok: false, error, ms: Date.now() - startedAt })
    return { ok: false, error }
  }
}

function ensureProxyBase(): string {
  if (proxyBaseUrl) return proxyBaseUrl
  try {
    const server = new HttpServer()
    server.registerAsyncHandler("/proxy", async (req: any) => {
      const payload = readProxyJsonBody(req)
      const spec = payload && payload.request ? payload.request : payload
      const result = await performProxyRequest(spec || {})
      return proxyJsonResponse(result)
    })
    server.registerAsyncHandler("/proxy_batch", async (req: any) => {
      const payload = readProxyJsonBody(req)
      const items: any[] = Array.isArray(payload?.requests) ? payload.requests.slice(0, 32) : []
      const responses = await Promise.all(items.map((item: any) => performProxyRequest(item || {})))
      return proxyJsonResponse({ responses })
    })
    const err = server.start({ port: 0, forceIPv4: true })
    if (err) return ""
    const port = server.port
    if (!port) {
      try {
        server.stop()
      } catch {
        // ignore
      }
      return ""
    }
    proxyServer = server
    proxyBaseUrl = `http://127.0.0.1:${port}`
    return proxyBaseUrl
  } catch {
    return ""
  }
}

class WasmRuntime {
  private wv: any
  private invokeChain: Promise<any> = Promise.resolve()

  private constructor(wv: any) {
    this.wv = wv
  }

  static async create(
    sourceKey: string,
    baseUrl: string,
    wasmBase64: string,
    hostJs: string,
    initialDefaults?: Record<string, string>,
  ): Promise<WasmRuntime> {
    const WV = (globalThis as any).WebViewController
    if (!WV) throw new Error("当前环境不支持 WebView")
    const safeKey = sourceKey.replace(/</g, "&lt;")
    const safeBaseUrl = baseUrl.replace(/\/+$/, "").replace(/</g, "&lt;")
    const defaultsJson = JSON.stringify(initialDefaults || {}).replace(/</g, "\\u003c")
    const proxyBase = ensureProxyBase()
    const proxyJson = JSON.stringify(proxyBase)
    const html =
      "<!doctype html><html><head><meta charset='utf-8'></head><body>" +
      "<div id='aix-source-key' style='display:none'>" + safeKey + "</div>" +
      "<div id='aix-base-url' style='display:none'>" + safeBaseUrl + "</div>" +
      "<script>window.__aixDefaults=" + defaultsJson + ";window.__aixProxyBase=" + proxyJson + ";</script>" +
      "<script>" + hostJs + "</script>" +
      "<script>try{window.__bootSync(" + JSON.stringify(wasmBase64) +
      ")}catch(e){window.__ready=true;window.__initError=String(e&&e.stack||e);window.__boot(" +
      JSON.stringify(wasmBase64) + ")}</script>" +
      "</body></html>"

    const wv = new WV()
    wv.loadHTML(html, proxyBase ? proxyBase + "/" : baseUrl)
    const startedAt = Date.now()
    let lastProbeError = ""
    while (Date.now() - startedAt < 20000) {
      let raw = ""
      try {
        raw = await wv.evaluateJavaScript("return window.__status ? window.__status() : ''")
      } catch (e: any) {
        lastProbeError = String(e?.message || e || "")
      }
      if (raw) {
        let st: any
        try { st = JSON.parse(String(raw)) } catch { st = null }
        if (st && st.ready) {
          if (st.error) {
            try { wv.dispose() } catch {}
            throw new Error(String(st.error))
          }
          return new WasmRuntime(wv)
        }
      }
    }
    try { wv.dispose() } catch {}
    throw new Error(lastProbeError ? `源引擎启动超时：${lastProbeError}` : "源引擎启动超时")
  }

  async invoke(name: string, args: any): Promise<any> {
    const run = async () => {
      beginSourceActivity()
      try {
        const payload = JSON.stringify(args || {})
        const code =
          "return window.__api ? window.__api.invoke(" +
          JSON.stringify(name) + ", " + JSON.stringify(payload) +
          ") : JSON.stringify({ok:false,error:'not ready'})"
        const raw = await this.wv.evaluateJavaScript(code)
        let res: any
        try { res = JSON.parse(String(raw)) } catch { throw new Error("源返回了无效数据") }
        if (!res || !res.ok) throw new Error((res && res.error) || "源调用失败")
        return res.data
      } finally {
        endSourceActivity()
      }
    }
    // 对齐官方 Interpreter actor：同一源的 WASM/WebView 调用逐个执行
    const next = this.invokeChain.then(run, run)
    this.invokeChain = next.then(() => undefined, () => undefined)
    return next
  }

  dispose(): void {
    try { this.wv.dispose() } catch {}
  }
}

function mapContentRating(n: number): ContentRating {
  if (n === 2) return ContentRating.Suggestive
  if (n === 3) return ContentRating.Nsfw
  return ContentRating.Safe
}

function mapViewer(n: number): Viewer {
  switch (n) {
    case 1: return Viewer.Ltr
    case 2: return Viewer.Rtl
    case 3: return Viewer.Vertical
    case 4: return Viewer.Webtoon
    default: return Viewer.Default
  }
}

function rawContentRating(r: ContentRating): number {
  if (r === ContentRating.Suggestive) return 2
  if (r === ContentRating.Nsfw) return 3
  return 1
}

function rawViewer(v: Viewer): number {
  switch (v) {
    case Viewer.Ltr: return 1
    case Viewer.Rtl: return 2
    case Viewer.Vertical: return 3
    case Viewer.Webtoon: return 4
    default: return 0
  }
}

function mapManga(raw: any, sourceKey: string): Manga {
  return {
    sourceKey,
    key: String(raw.key || ""),
    title: String(raw.title || ""),
    cover: raw.cover || undefined,
    artists: Array.isArray(raw.artists) ? raw.artists.map(String) : undefined,
    authors: Array.isArray(raw.authors) ? raw.authors.map(String) : undefined,
    description: raw.description || undefined,
    url: raw.url || undefined,
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : undefined,
    status: Number(raw.status || 0) as MangaStatus,
    contentRating: mapContentRating(Number(raw.contentRating || 0)),
    viewer: mapViewer(Number(raw.viewer || 0)),
  }
}

function unionTags(a?: string[], b?: string[]): string[] | undefined {
  const out: string[] = []
  const seen = new Set<string>()
  for (const arr of [a, b]) {
    for (const raw of arr || []) {
      const tag = String(raw).trim()
      if (tag && !seen.has(tag)) {
        seen.add(tag)
        out.push(tag)
      }
    }
  }
  return out.length > 0 ? out : undefined
}

function mergeMappedManga(base: Manga, mapped: Manga): Manga {
  return {
    ...base,
    ...mapped,
    title: mapped.title || base.title,
    cover: mapped.cover || base.cover,
    description: mapped.description || base.description,
    authors: mapped.authors && mapped.authors.length > 0 ? mapped.authors : base.authors,
    artists: mapped.artists && mapped.artists.length > 0 ? mapped.artists : base.artists,
    tags: unionTags(base.tags, mapped.tags),
    url: mapped.url || base.url,
    status: mapped.status !== MangaStatus.Unknown ? mapped.status : base.status,
    viewer: mapped.viewer !== Viewer.Default ? mapped.viewer : base.viewer,
    contentRating: mapped.contentRating || base.contentRating,
  }
}

function toRawManga(m: Manga): any {
  return {
    key: m.key,
    title: m.title,
    cover: m.cover ?? null,
    artists: m.artists ?? null,
    authors: m.authors ?? null,
    description: m.description ?? null,
    url: m.url ?? null,
    tags: m.tags ?? null,
    status: Number(m.status || 0),
    contentRating: rawContentRating(m.contentRating),
    viewer: rawViewer(m.viewer),
    updateStrategy: 0,
    nextUpdateTime: null,
    chapters: null,
  }
}

function mapChapter(raw: any): Chapter {
  return {
    key: String(raw.key || ""),
    title: raw.title || undefined,
    chapterNumber: raw.chapterNumber != null ? Number(raw.chapterNumber) : undefined,
    volumeNumber: raw.volumeNumber != null ? Number(raw.volumeNumber) : undefined,
    dateUploaded: raw.dateUploaded != null ? Number(raw.dateUploaded) * 1000 : undefined,
    scanlators: Array.isArray(raw.scanlators) ? raw.scanlators.map(String) : undefined,
    url: raw.url || undefined,
    language: raw.language || undefined,
    thumbnail: raw.thumbnail || undefined,
    locked: !!raw.locked,
  }
}

function toRawChapter(c: Chapter): any {
  return {
    key: c.key,
    title: c.title ?? null,
    chapterNumber: c.chapterNumber ?? null,
    volumeNumber: c.volumeNumber ?? null,
    dateUploaded: c.dateUploaded != null ? c.dateUploaded / 1000 : null,
    scanlators: c.scanlators ?? null,
    url: c.url ?? null,
    language: c.language ?? null,
    thumbnail: c.thumbnail ?? null,
    locked: !!c.locked,
  }
}

const CONTEXT_HEADER_KEYS = new Set([
  "referer",
  "user-agent",
  "cookie",
  "authorization",
  "accept",
  "accept-language",
  "origin",
])

function contextHeaders(ctx: Record<string, string> | undefined): Record<string, string> | undefined {
  if (!ctx) return undefined
  const out: Record<string, string> = {}
  for (const k of Object.keys(ctx)) {
    if (CONTEXT_HEADER_KEYS.has(k.toLowerCase())) out[k] = ctx[k]
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function mapPage(raw: any, chapter: Chapter, idx: number): Page | null {
  const content = raw?.content || {}
  const type = Number(content.type)
  const hasDescription = !!raw?.hasDescription
  const description = raw?.description != null ? String(raw.description) : undefined
  const key = `${chapter.key}-${idx}`
  if (type === 0 && content.url) {
    return {
      key,
      index: idx + 1,
      imageURL: String(content.url),
      isTextPage: false,
      hasDescription,
      description,
      headers: contextHeaders(content.context),
      context: content.context ? { ...content.context } : undefined,
    }
  }
  if (type === 1) {
    return {
      key,
      index: idx + 1,
      text: String(content.text || ""),
      isTextPage: true,
      hasDescription,
      description,
    }
  }
  return null
}

export class WasmSource extends Source {
  readonly id: string
  readonly name: string
  readonly lang: string
  readonly version: number
  readonly nsfw: number
  readonly url: string

  private item: CommunitySourceItem
  private sourceJson: any
  private runtime: WasmRuntime
  private baseUrl: string
  private listings: Listing[] = []
  private chaptersCache = new Map<string, Chapter[]>()
  private detailTasks = new Map<string, Promise<Manga>>()
  private features = {
    processesPages: false,
    processesCovers: false,
    providesImageRequests: false,
    providesPageDescriptions: false,
    providesAlternateCovers: false,
    providesBaseUrl: false,
    dynamicFilters: false,
    dynamicSettings: false,
    providesHome: false,
    handlesBasicLogin: false,
    handlesWebLogin: false,
    handlesDeepLinks: false,
    handlesNotifications: false,
  }

  constructor(
    item: CommunitySourceItem,
    sourceJson: any,
    runtime: WasmRuntime,
    baseUrl: string,
  ) {
    super()
    const info = sourceJson.info || {}
    this.item = item
    this.sourceJson = sourceJson
    this.runtime = runtime
    this.baseUrl = baseUrl
    this.id = String(info.id || item.id)
    this.name = String(info.name || item.name)
    this.version = Number(info.version || item.version || 1)
    const langs: string[] = Array.isArray(info.languages) ? info.languages : item.languages || []
    this.lang = langs.length > 0 ? String(langs[0]) : "zh"
    const rating = Number(info.contentRating ?? item.contentRating ?? 0)
    this.nsfw = rating === 0 ? 0 : rating === 1 ? -1 : 1
    this.url = baseUrl
  }

  async handleBasicLogin(key: string, username: string, password: string): Promise<boolean> {
    const res = await this.runtime.invoke("basicLogin", { key, username, password })
    if (!res || !res.handled) return true
    return !!res.success
  }

  async handleWebLogin(key: string, cookies: Record<string, string>): Promise<boolean> {
    const res = await this.runtime.invoke("webLogin", { key, cookies })
    if (!res || !res.handled) return true
    return !!res.success
  }

  supportsWebLogin(): boolean {
    return this.features.handlesWebLogin
  }

  async exportRuntimeDefaults(): Promise<Record<string, string>> {
    try {
      const data = await this.runtime.invoke("exportDefaults", {})
      return data && typeof data === "object" ? (data as Record<string, string>) : {}
    } catch {
      return {}
    }
  }

  async setRuntimeDefaults(map: Record<string, string>): Promise<void> {
    try {
      await this.runtime.invoke("setDefaults", { defaults: map })
    } catch {
      // ignore
    }
  }

  async removeRuntimeDefaults(keys: string[]): Promise<void> {
    try {
      await this.runtime.invoke("removeDefaults", { keys })
    } catch {
      // ignore
    }
  }

  async getRuntimeLogs(): Promise<string[]> {
    try {
      const logs = await this.runtime.invoke("logs", {})
      return Array.isArray(logs) ? logs.map(String) : []
    } catch {
      return []
    }
  }

  async initListings(): Promise<void> {
    try {
      const f = await this.runtime.invoke("features", {})
      this.features = {
        processesPages: !!f?.processesPages,
        processesCovers: !!f?.processesCovers,
        providesImageRequests: !!f?.providesImageRequests,
        providesPageDescriptions: !!f?.providesPageDescriptions,
        providesAlternateCovers: !!f?.providesAlternateCovers,
        providesBaseUrl: !!f?.providesBaseUrl,
        dynamicFilters: !!f?.dynamicFilters,
        dynamicSettings: !!f?.dynamicSettings,
        providesHome: !!f?.providesHome,
        handlesBasicLogin: !!f?.handlesBasicLogin,
        handlesWebLogin: !!f?.handlesWebLogin,
        handlesDeepLinks: !!f?.handlesDeepLinks,
        handlesNotifications: !!f?.handlesNotifications,
      }
    } catch {
      // 源引擎不支持特性查询时按无特性处理
    }
    const rawListings = Array.isArray(this.sourceJson.listings) ? this.sourceJson.listings : []
    this.listings = rawListings.map((l: any) => ({
      id: String(l.id || l.name || ""),
      name: String(l.name || l.id || ""),
    }))
    if (this.listings.length === 0) {
      try {
        const dyn = await this.runtime.invoke("getListings", {})
        if (Array.isArray(dyn)) {
          this.listings = dyn.map((l: any) => ({
            id: String(l.id || l.name || ""),
            name: String(l.name || l.id || ""),
          }))
        }
      } catch {
        // 没有 listings 时允许用搜索
      }
    }
  }

  getListings(): Listing[] {
    return this.listings
  }

  async getMangaList(_filters: FilterBase[], page: number = 1): Promise<MangaPageResult> {
    if (this.listings.length > 0) return this.getMangaListing(this.listings[0], page)
    return this.searchManga("", page)
  }

  async getMangaListing(listing: Listing, page: number = 1): Promise<MangaPageResult> {
    const data = await this.runtime.invoke("getMangaList", {
      listing: listing.id || listing.name,
      listingName: listing.name,
      page,
    })
    const entries = Array.isArray(data?.entries) ? data.entries : []
    return {
      manga: entries.map((e: any) => mapManga(e, this.id)),
      hasNextPage: !!data?.hasNextPage,
    }
  }

  async searchManga(
    query: string,
    page: number = 1,
    filters?: SourceFilterValue[],
  ): Promise<MangaPageResult> {
    const data = await this.runtime.invoke("search", { query, page, filters: filters || [] })
    const entries = Array.isArray(data?.entries) ? data.entries : []
    return {
      manga: entries.map((e: any) => mapManga(e, this.id)),
      hasNextPage: !!data?.hasNextPage,
    }
  }

  async getMangaDetails(manga: Manga): Promise<Manga> {
    const existing = this.detailTasks.get(manga.key)
    if (existing) return existing
    const task = (async () => {
      try {
        const raw = await this.runtime.invoke("getMangaUpdate", {
          manga: toRawManga(manga),
        })
        if (Array.isArray(raw?.chapters)) {
          this.chaptersCache.set(manga.key, raw.chapters.map(mapChapter))
        }
        return mergeMappedManga(manga, mapManga(raw, this.id))
      } finally {
        this.detailTasks.delete(manga.key)
      }
    })()
    this.detailTasks.set(manga.key, task)
    return task
  }

  async getChapterList(manga: Manga): Promise<Chapter[]> {
    const cached = this.chaptersCache.get(manga.key)
    if (cached) return cached
    await this.getMangaDetails(manga)
    return this.chaptersCache.get(manga.key) || []
  }

  async getPageList(chapter: Chapter, manga: Manga): Promise<Page[]> {
    const raw = await this.runtime.invoke("getPageList", {
      manga: toRawManga(manga),
      chapter: toRawChapter(chapter),
    })
    if (!Array.isArray(raw)) return []
    const pages: Page[] = []
    raw.forEach((item: any, idx: number) => {
      const p = mapPage(item, chapter, idx)
      if (p) pages.push(p)
    })
    if (this.features.providesImageRequests && pages.length > 0) {
      try {
        const items = pages.map((p) => ({
          url: p.imageURL || "",
          context: p.context || null,
        }))
        const resolved = await this.runtime.invoke("getImageRequests", { items })
        if (Array.isArray(resolved)) {
          const methods = ["GET", "POST", "PUT", "HEAD", "DELETE", "PATCH", "OPTIONS", "CONNECT", "TRACE"]
          pages.forEach((p, i) => {
            const req = resolved[i]
            if (!req || !req.url) return
            const method = methods[Number(req.method || 0)] || "GET"
            const headers: Record<string, string> = { ...(req.headers || {}) }
            p.imageRequest = {
              url: String(req.url),
              method,
              headers,
              bodyBase64: req.bodyBase64 || null,
            }
            p.imageURL = String(req.url)
            p.headers = headers
          })
        }
      } catch {
        // 图片请求改写失败时继续使用原始 URL 与上下文头
      }
    }
    return pages
  }

  async getImageRequestForUrl(
    url: string,
    context?: Record<string, string> | null,
  ): Promise<any> {
    if (!this.features.providesImageRequests) return null
    try {
      const req = await this.runtime.invoke("getImageRequest", {
        url,
        context: context || null,
      })
      if (!req || !req.url) return null
      const methods = ["GET", "POST", "PUT", "HEAD", "DELETE", "PATCH", "OPTIONS", "CONNECT", "TRACE"]
      return {
        url: String(req.url),
        method: methods[Number(req.method || 0)] || "GET",
        headers: req.headers && typeof req.headers === "object" ? { ...req.headers } : {},
        bodyBase64: req.bodyBase64 || null,
      }
    } catch {
      return null
    }
  }

  async getImageRequest(url: string, context?: any): Promise<any> {
    return (await this.getImageRequestForUrl(url, context)) || { id: 0, url, method: "GET" }
  }

  async getSourceFilters(): Promise<SourceFilter[]> {
    if (!this.features.dynamicFilters) return []
    try {
      const data = await this.runtime.invoke("getFilters", {})
      if (!Array.isArray(data)) return []
      return data.map((item: any) => ({
        id: String(item?.id || ""),
        name: String(item?.name || item?.title || item?.id || ""),
        title: item?.title,
        hideFromHeader: item?.hideFromHeader,
        kind: String(item?.kind || "text") as any,
        placeholder: item?.placeholder,
        options: Array.isArray(item?.options) ? item.options.map(String) : undefined,
        ids: Array.isArray(item?.ids) ? item.ids.map(String) : null,
        canAscend: !!item?.canAscend,
        sortDefault: item?.sortDefault || null,
        canExclude: !!item?.canExclude,
        default: item?.default,
        isGenre: !!item?.isGenre,
        usesTagStyle: !!item?.usesTagStyle,
        defaultIncluded: item?.defaultIncluded,
        defaultExcluded: item?.defaultExcluded,
        min: item?.min ?? null,
        max: item?.max ?? null,
        decimal: !!item?.decimal,
        text: item?.text,
      }))
    } catch {
      return []
    }
  }

  async processCoverImage(
    bytes: Uint8Array,
    url?: string,
    headers?: Record<string, string>,
  ): Promise<Uint8Array | null> {
    if (!this.features.processesCovers) return null
    try {
      const data = Data.fromUint8Array(bytes)
      if (!data) return null
      const started: any = await this.runtime.invoke("processCoverImage", {
        url: url || "",
        headers: headers || {},
        requestHeaders: headers || {},
        responseHeaders: {},
        code: 200,
        bytesBase64: data.toBase64String(),
      })
      if (!started || started.unchanged || !started.jobId) return null
      const jobId = started.jobId
      for (let i = 0; i < 400; i++) {
        const st: any = await this.runtime.invoke("processPageImagePoll", { jobId })
        if (st?.state === "done") {
          if (!st.bytesBase64) return null
          const out = Data.fromBase64String(String(st.bytesBase64))
          return out ? out.toUint8Array() || null : null
        }
        if (st?.state === "error") return null
        await new Promise<void>((resolve) => setTimeout(() => resolve(), 25))
      }
    } catch {
      // ignore cover processing failure
    }
    return null
  }

  async getPageDescription(page: Page): Promise<string | null> {
    if (page.description) return page.description
    if (!this.features.providesPageDescriptions) return null
    try {
      const content: any = page.imageURL
        ? { type: 0, url: page.imageURL, context: page.context || {} }
        : { type: 1, text: page.text || "" }
      const res = await this.runtime.invoke("getPageDescription", {
        page: {
          content,
          thumbnail: null,
          hasDescription: !!page.hasDescription,
          description: page.description || null,
        },
      })
      return res != null ? String(res) : null
    } catch {
      return null
    }
  }

  async getAlternateCovers(manga: Manga): Promise<string[]> {
    if (!this.features.providesAlternateCovers) return []
    try {
      const data = await this.runtime.invoke("getAlternateCovers", {
        manga: toRawManga(manga),
      })
      return Array.isArray(data) ? data.map(String) : []
    } catch {
      return []
    }
  }

  async getBaseUrl(): Promise<string | null> {
    if (!this.features.providesBaseUrl) return null
    try {
      const data = await this.runtime.invoke("getBaseUrl", {})
      return data ? String(data) : null
    } catch {
      return null
    }
  }

  async getSourceSettings(): Promise<any[] | null> {
    if (!this.features.dynamicSettings) return null
    try {
      const data = await this.runtime.invoke("getSettings", {})
      return Array.isArray(data) ? data : null
    } catch {
      return null
    }
  }

  async getHome(): Promise<any | null> {
    if (!this.features.providesHome) return null
    try {
      const data = await this.runtime.invoke("getHome", {})
      return data && Array.isArray(data.components) ? data : null
    } catch {
      return null
    }
  }

  async handleNotification(notification: string): Promise<void> {
    if (!this.features.handlesNotifications) return
    try {
      await this.runtime.invoke("handleNotification", { notification })
    } catch {
      // ignore notification failures
    }
  }

  async processPageImage(
    page: Page,
    bytes: Uint8Array,
    requestHeaders?: Record<string, string>,
  ): Promise<Uint8Array | null> {
    if (!this.features.processesPages) return null
    try {
      const data = Data.fromUint8Array(bytes)
      if (!data) return null
      const started: any = await this.runtime.invoke("processPageImage", {
        url: page.imageURL || page.imageRequest?.url || "",
        headers: requestHeaders || {},
        requestHeaders: requestHeaders || {},
        responseHeaders: {},
        code: 200,
        context: page.context || null,
        bytesBase64: data.toBase64String(),
      })
      if (!started || started.unchanged || !started.jobId) return null
      const jobId = started.jobId
      for (let i = 0; i < 400; i++) {
        const st: any = await this.runtime.invoke("processPageImagePoll", { jobId })
        if (st?.state === "done") {
          if (!st.bytesBase64) return null
          const out = Data.fromBase64String(String(st.bytesBase64))
          if (!out) return null
          return out.toUint8Array() || null
        }
        if (st?.state === "error") return null
        await new Promise<void>((resolve) => setTimeout(() => resolve(), 25))
      }
    } catch (e: any) {
      logWarn("页图处理", `源 ${this.id} 处理失败：${String(e?.message || e)}`)
      return null
    }
    return null
  }

  getImageHeaders(): Record<string, string> {
    return {
      "User-Agent": BROWSER_UA,
    }
  }

  clearCache(): void {
    this.chaptersCache.clear()
    this.detailTasks.clear()
  }

  dispose(): void {
    this.runtime.dispose()
  }
}

// 模块级缓存：同 id 的已添加源只创建一个 WebView 宿主
const sourceCache = new Map<string, Promise<WasmSource>>()

function collectBaseUrlCandidates(info: any, installed: CommunitySourceItem): string[] {
  const raw: string[] = []
  if (typeof info?.url === "string" && info.url) raw.push(info.url)
  if (Array.isArray(info?.urls)) {
    for (const u of info.urls) {
      if (typeof u === "string" && u) raw.push(u)
    }
  }
  if (installed.baseURL) raw.push(installed.baseURL)
  const out: string[] = []
  for (const u of raw) {
    const normalized = u.trim().replace(/\/+$/, "")
    if (normalized && !out.includes(normalized)) out.push(normalized)
  }
  return out
}

async function probeBaseUrl(url: string): Promise<boolean> {
  try {
    const init: any = {
      timeout: 5,
      headers: { "User-Agent": PROBE_UA },
    }
    const resp = await fetch(url, init)
    return !!resp && resp.ok && resp.status < 400
  } catch {
    return false
  }
}

async function resolveReachableBaseUrl(candidates: string[]): Promise<string> {
  if (candidates.length === 0) return "https://example.com"
  if (candidates.length === 1) return candidates[0]
  // 并发探测所有候选地址，优先使用最先可用的域名；全部失败时回退到首个地址
  return new Promise<string>((resolve) => {
    let pending = candidates.length
    let settled = false
    for (const url of candidates) {
      probeBaseUrl(url)
        .then((ok) => {
          if (ok && !settled) {
            settled = true
            resolve(url)
          }
        })
        .catch(() => {})
        .finally(() => {
          pending -= 1
          if (pending <= 0 && !settled) {
            settled = true
            resolve(candidates[0])
          }
        })
    }
  })
}

export function getOrCreateWasmSource(item: CommunitySourceItem): Promise<WasmSource> {
  const key = item.id
  const existing = sourceCache.get(key)
  if (existing) return existing
  const task = (async () => {
    const installed = await ensureSourceInstalled(item)
    const dir = installedSourceDir(installed.id)
    const sourceJson = JSON.parse(FileManager.readAsStringSync(dir + "/source.json"))
    const wasmBytes = FileManager.readAsBytesSync(dir + "/main.wasm")
    const data = Data.fromUint8Array(wasmBytes)
    if (!data) throw new Error("读取 main.wasm 失败")
    const wasmBase64 = data.toBase64String()
    const hostJs = AIX_HOST_JS
    const info = sourceJson.info || {}
    const candidates = collectBaseUrlCandidates(info, installed)
    const rawBase = await resolveReachableBaseUrl(candidates)
    const baseUrl = String(rawBase).endsWith("/") ? String(rawBase) : `${String(rawBase)}/`
    const initialDefaults = buildSourceInitialDefaults(installed.id)
    const runtime = await WasmRuntime.create(
      String(info.id || installed.id),
      baseUrl,
      wasmBase64,
      hostJs,
      initialDefaults,
    )
    const src = new WasmSource(installed, sourceJson, runtime, baseUrl)
    await src.initListings()
    SourceManager.shared.registerExternalSource(src)
    logInfo("源", `已加载源 ${src.name} (${src.id})`)
    return src
  })()
  sourceCache.set(key, task)
  task.catch((e: any) => {
    sourceCache.delete(key)
    logError("源", `加载源失败 ${item.name || item.id}：${String(e?.message || e)}`)
  })
  return task
}

export async function ensureWasmSource(sourceKey: string): Promise<Source> {
  if (sourceKey === "local") {
    return getLocalCbzSource()
  }
  const existing = SourceManager.shared.getSource(sourceKey)
  if (existing) return existing
  let ext = StorageManager.getExternalSources().find((s) => s.id === sourceKey)
  if (!ext) {
    // 旧源已被移除时补做一次迁移，并将旧 sourceId 映射到后缀相同的新源
    try {
      StorageManager.migrateOrphanSourceIds()
    } catch {
      // ignore
    }
    const alias = StorageManager.resolveSourceAlias(sourceKey)
    if (alias !== sourceKey) {
      const aliasExisting = SourceManager.shared.getSource(alias)
      if (aliasExisting) return aliasExisting
      ext = StorageManager.getExternalSources().find((s) => s.id === alias)
    }
  }
  if (!ext) throw new Error("来源不可用")
  return getOrCreateWasmSource(ext)
}

export function releaseWasmSource(id: string): void {
  const p = sourceCache.get(id)
  sourceCache.delete(id)
  SourceManager.shared.unregisterExternalSource(id)
  if (p) {
    p.then((src) => src.dispose()).catch(() => {})
  }
}

/** 源调用失败时把宿主日志/代理异常/阅读设置写入 App Group，便于复现定位。 */
export async function writeSourceErrorDiagnostics(
  sourceKey: string,
  action: string,
  message: string,
  extra?: Record<string, any>,
): Promise<void> {
  try {
    let logs: string[] = []
    try {
      const src: any = SourceManager.shared.getSource(sourceKey)
      if (src && typeof src.getRuntimeLogs === "function") {
        logs = await src.getRuntimeLogs()
      }
    } catch {
      // ignore
    }
    const record = {
      at: new Date().toISOString(),
      sourceKey,
      action,
      message,
      extra: extra || null,
      proxy: getProxyDiagnostics().slice(-25),
      logs: Array.isArray(logs) ? logs.slice(-100) : [],
    }
    try {
      const path = FileManager.appGroupDocumentsDirectory + "/aidoku_source_error.log"
      FileManager.writeAsStringSync(path, JSON.stringify(record, null, 1))
    } catch {
      // ignore
    }
  } catch {
    // ignore diagnostics failures
  }
}
