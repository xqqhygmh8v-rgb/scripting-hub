import type { Positions } from "./local-placement"
import { validPalette, type DayColors } from "./name-color"
import { validEdition, unpackEdition } from "./lab-profile"
import { Script, Widget, fetch, type AbortSignal } from "scripting"
import { validateStudio } from "./lab-studio-plan"
import type { ImageQuality } from "./domain"
import type { ImageProbe } from "./widget-diagnostics"
import { widgetBackgroundLimit } from "./widget-thumbnails"
import { scriptKeyNamespace, widgetImageQuality } from "./storage"

export type ShopItem = {
  browse?: { published:number; updated:number; categories:string[]; keywords:string }
  id: string; name: string; kind: "daily" | "holiday"; version: string
  sha256: string; url: string; bytes: number; author?: string; source?: string; group?: string; engine?: "studio1" | "studio2"
}
type Installed = { positions?:Positions; squareClassic?:boolean; largePhoto?:boolean; nameColors?:string[]; localLayout?:"classic"|"signature"|"tires"; localAuthor?:string; digests?:Record<string,string>; mini?:boolean; backdrop?: "tire"|"wide"|"panorama"; studio?:boolean; dial?:boolean; sharedDialArt?:boolean; extras?:string[]; version: string; renderer: string; mode: "light" | "dark"; name: string }

const source = "https://raw.giteeusercontent.com/zy5120/bmw-mini-linker/raw/themes/"
const publicFile = "https://gitee.com/zy5120/bmw-mini-linker/raw/themes/"
const contents = "https://gitee.com/api/v5/repos/zy5120/bmw-mini-linker/contents/"
const holiday = new Set([
  "christmas", "eve", "xmas", "spring", "reunion", "firstday", "lantern", "dragon", "moon",
  "national", "halloween", "newyear", "qixi", "valentine",
])
const bundle = "holiday-set"
const shared = { shared: true }
const namespace = "linker.lab.shop.v2." + scriptKeyNamespace() + "."
const storageKey = (id: string) => namespace + id
const root = () => FileManager.appGroupDocumentsDirectory + "/linker-lab-shop-v2-" + scriptKeyNamespace()
const itemDir = (id: string) => root() + "/" + id
type Revision = { stamp: string; sha256: string; entries: Record<string, Installed> }
type FileInfo = Pick<ShopItem, "url" | "sha256" | "bytes">
type PreviewFile = FileInfo & { group: string; key: string }
type Catalog = { nameColors: Record<string,DayColors>; schema: 2; generation: number; themes: ShopItem[]; previews: FileInfo; collections: PreviewFile[] }
export type ShopProgress = { stage: string; fraction: number; received: number; total: number }
type Progress = (value: ShopProgress) => void
const pause = () => new Promise<void>(resolve => setTimeout(() => resolve(), 0))
const packLimit = 12 * 1024 * 1024
const backgrounds = ["wide-light", "wide-dark", "small-light", "small-dark", "tire-light", "tire-dark"]
const qualities: ImageQuality[] = ["compact","clear","original"]
const layers = qualities.flatMap(q => backgrounds.map(k => q + "-" + k))
const layerLimit = (key: string, quality: ImageQuality) =>
  widgetBackgroundLimit(key.includes("small-") ? "small" : "wide", quality)
const catalogLimit = 256 * 1024
const validId = (s: unknown): s is string => typeof s === "string" && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(s)
const version = (s: unknown): s is string => typeof s === "string" && /^(0|[1-9]\d{0,6})(\.(0|[1-9]\d{0,6})){2}$/.test(s)
const title = (s: unknown): s is string => typeof s === "string" && !!s.trim() && s.length <= 80 && !/[\u0000-\u001f\u007f]/.test(s)
const hash = (data: Data) => Crypto.sha256(data).toHexString().toLowerCase()

function check(ok: unknown, message = "主题数据格式不正确"): asserts ok {
  if (!ok) throw new Error(message)
}
function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x)
}
function json(data: Data, limit: number): unknown {
  check(data.size > 0 && data.size <= limit, "主题文件大小异常")
  const raw = data.toRawString("utf8")
  check(raw, "主题文件编码错误")
  return JSON.parse(raw)
}
function forget(path: string) {
  try { if (FileManager.existsSync(path)) FileManager.removeSync(path) } catch {}
}
function writeChecked(path: string, data: Data) {
  FileManager.writeAsDataSync(path, data)
  const saved = FileManager.readAsDataSync(path)
  check(saved.size === data.size && hash(saved) === hash(data), "主题保存失败，请检查可用空间")
}

function image(raw: unknown, key: string): Data {
  const error = "主题图片格式或尺寸异常：" + key
  check(typeof raw === "string" && raw.length <= 1600000 && raw.startsWith("/9j/"), error)
  const data = Data.fromBase64String(raw)
  check(data && data.toBase64String() === raw, error)
  const { width, height } = checkJPEG(data, key)
  const decoded = UIImage.fromData(data, 1)
  check(decoded && decoded.width === width && decoded.height === height, error)
  return data
}

// 桌面仅检查当前文件的压缩数据，实际解码留给原生 Image。
function checkJPEG(data: Data, key: string) {
  const error = "主题图片格式或尺寸异常：" + key
  const b = data.toUint8Array()
  check(b && b.length > 16 && b[0] === 255 && b[1] === 216 && b[b.length - 2] === 255 && b[b.length - 1] === 217, error)
  // 先校验 JPEG 帧头的实际像素，避免交给解码器的图片异常大。
  let width = 0, height = 0
  for (let i = 2; i + 9 < b.length && b[i] === 255;) {
    while (b[i] === 255) i++
    const marker = b[i++]
    const len = b[i] * 256 + b[i + 1]
    check(len >= 2 && i + len <= b.length, error)
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      height = b[i + 3] * 256 + b[i + 4]
      width = b[i + 5] * 256 + b[i + 6]
      break
    }
    if (marker === 0xda) break
    i += len
  }
  if (key === "preview" || key === "cover") {
    check(width === 338 && height === 158 && data.size <= 24000, error)
  } else {
    const quality = key.split("-")[0] as ImageQuality
    const small = key.includes("small-")
    const limit = layerLimit(key, quality)
    const expectedW = quality === "original" ? (small ? 316 : 676) : small ? limit.width : quality === "compact" ? 338 : 476
    const expectedH = quality === "original" ? 316 : small ? limit.height : quality === "compact" ? 158 : 222
    check(width === expectedW && height === expectedH && width <= limit.width && height <= limit.height
      && data.size <= Math.min(limit.bytes, 128 * 1024), error)
  }
  return { width, height }
}

function exact(v: unknown, keys: string[]): asserts v is Record<string, unknown> {
  check(record(v) && Object.keys(v).length === keys.length && keys.every(k => Object.prototype.hasOwnProperty.call(v, k)))
}
function fileInfo(x: unknown): FileInfo {
  check(record(x) && typeof x.url === "string" && typeof x.sha256 === "string" && /^[0-9a-f]{64}$/.test(x.sha256))
  check(typeof x.bytes === "number" && Number.isSafeInteger(x.bytes) && x.bytes > 0 && x.bytes <= packLimit)
  return { url: x.url, sha256: x.sha256, bytes: x.bytes }
}
function shopItem(x: unknown): ShopItem {
  check(record(x) && validId(x.id) && title(x.name) && version(x.version))
  const note = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : ""
  const author = note(x.author, 60), origin = note(x.source, 256)
  const group = note(x.group, 16)
  const kind = x.id === bundle ? "holiday" : "daily"
  check(!holiday.has(x.id) && x.kind === kind, "节日主题只能整套安装")
  check(!x.id.startsWith("_") && x.id !== "constructor" && x.id !== "prototype")
  check(x.engine == null || x.engine === "studio1" || x.engine === "studio2", "该主题需要新版布局引擎")
  const file = fileInfo(x)
  check(file.url === "packs/" + x.id + "-" + x.version + ".json")
  return { id: x.id, name: x.name, version: x.version, kind, browse:browseInfo(x.browse), ...file, ...(x.engine ? {engine:x.engine} : {}), ...(group ? { group } : {}), ...(author ? { author } : {}), ...(origin ? { source: origin } : {}) }
}
// 排序和检索可选。旧目录或单项资料无效时，仍保留主题及其下载信息。
function browseInfo(input: unknown): ShopItem["browse"] {
  if (!record(input)) return undefined
  const {published,updated,categories,keywords} = input
  if (typeof published !== "number" || !Number.isSafeInteger(published) || published < 1 ||
      typeof updated !== "number" || !Number.isSafeInteger(updated) || updated < published) return undefined
  const tags = Array.isArray(categories) ? categories.slice(0, 6).filter((t): t is string =>
    typeof t === "string" && !!t.trim() && t.length <= 12 && !/[\x00-\x1f]/.test(t)).map(t => t.trim()) : []
  return {published,updated,categories:[...new Set(tags)],keywords:typeof keywords === "string" ? keywords.slice(0, 72) : ""}
}

function catalog(raw: unknown): Catalog {
  check(record(raw) && raw.schema === 2 && Array.isArray(raw.themes) && raw.themes.length > 0 && raw.themes.length <= 500)
  // 旧版目录仍可读。联动资源分开列出，旧版看不到不支持的绘制器。
  const generation = raw.generation ?? 0
  check(typeof generation === "number" && Number.isSafeInteger(generation) && generation >= 0)
  const linked = raw.linked ?? { themes: [], collections: [] }
  check(record(linked) && Array.isArray(linked.themes) && Array.isArray(linked.collections))
  check(linked.themes.length + raw.themes.length <= 500)
  const extension = linked.themes.map(x => shopItem(x))
  check(extension.every(item => item.id.startsWith("story-") && item.group === "车况联动"))
  // 每个版本只合并其支持的资源层，旧客户端看不到不支持的新资源。
  // 新增或同名升级日常、节日整套、分类封面都不需要变更客户端常量。
  const studio = raw.studio1 ?? {themes:[],collections:[]}
  check(record(studio) && Array.isArray(studio.themes) && Array.isArray(studio.collections))
  const additions = studio.themes.map(x => {
    check(record(x))
    return shopItem({...x, engine:"studio1"})
  })
  const revised = new Set(additions.map(t => t.id))
  check(additions.length === revised.size)
  const base = [...raw.themes.map(x => shopItem(x)), ...extension]
  check(new Set(base.map(t => t.id)).size === base.length)
  const supported = [...base.filter(t => !revised.has(t.id)), ...additions]
  const next=raw.studio2??{themes:[],collections:[]}
  check(record(next)&&Array.isArray(next.themes)&&next.themes.length<=500&&Array.isArray(next.collections)&&next.collections.length<=50)
  const editions=next.themes.map(x=>{check(record(x));return shopItem({...x,engine:"studio2"})})
  const byId=new Map(editions.map(t=>[t.id,t]))
  check(byId.size===editions.length)
  const themes=supported.map(t=>{
    const upgrade=byId.get(t.id)
    byId.delete(t.id)
    return upgrade??t
  }).concat([...byId.values()])
  check(themes.length <= 500)
  if (record(raw.browse)) for (const item of themes) item.browse = browseInfo(raw.browse[item.id])
  check(new Set(themes.map(t => t.id)).size === themes.length)
  const previews = fileInfo(next.previews ?? studio.previews ?? raw.previews)
  check(/^previews-\d{1,7}\.\d{1,7}\.\d{1,7}\.json$/.test(previews.url))
  const groupsBase = raw.collections ?? []
  check(Array.isArray(groupsBase) && groupsBase.length + linked.collections.length <= 50)
  check(studio.collections.length <= 50)
  const replacedGroups = new Set(studio.collections.map(c => {
    check(record(c) && title(c.group))
    return c.group
  }))
  const earlier = [...groupsBase, ...linked.collections].filter(c => !record(c) || !replacedGroups.has(String(c.group))).concat(studio.collections)
  const changed=new Set(next.collections.map(c=>{check(record(c)&&title(c.group));return c.group}))
  const extra=earlier.filter(c=>!record(c)||!changed.has(String(c.group))).concat(next.collections)
  check(extra.length <= 50)
  const collections = extra.map(entry => {
    check(record(entry) && title(entry.group) && entry.group.length <= 16 && !["节日","精选"].includes(entry.group))
    check(validId(entry.key) && entry.key.length <= 32)
    const file = fileInfo(entry)
    check(file.url.startsWith("previews-" + entry.key + "-") && /^previews-[a-z0-9-]+-[0-9]+[.][0-9]+[.][0-9]+[.]json$/.test(file.url))
    return { ...file, group: entry.group, key: entry.key }
  })
  const groups = new Set(collections.map(c => c.group))
  check(groups.size === collections.length && new Set(collections.map(c => c.key)).size === groups.size)
  check(themes.every(t => !t.group || t.group === "精选" || groups.has(t.group)))
  const nameColors:Record<string,DayColors>={}
  if (record(raw.nameColors)) {
    const ids=new Set([...themes.map(t=>t.id), ...holiday])
    for (const [id,c] of Object.entries(raw.nameColors)) {
      if (ids.has(id) && record(c) && validPalette(c.light) && validPalette(c.dark))
        nameColors[id]={light:c.light,dark:c.dark}
    }
  }
  return { schema: 2, generation, themes, previews, collections, nameColors }
}

const fields = new Set(["car","mileage","cons","stamp","state","lock","window","ok","type","typeLong",
  "range","pct","tire0","tire1","tire2","tire3","digit0","digit1","digit2"])
const color = (s: unknown) => typeof s === "string" && /^#[a-fA-F0-9]{3}([a-fA-F0-9]{3})?$/.test(s)
function design(obj: unknown, studio = false): Data {
  exact(obj, backgrounds)
  for (const key of backgrounds) {
    const max = key.startsWith("small") ? 158 : 338
    const scene = obj[key]
    const box = (a: unknown) => Array.isArray(a) && a.length === 4 && a.every(Number.isFinite)
      && a[2] >= 1 && a[3] >= 1 && a[0] >= a[2]/2 && a[0]+a[2]/2 <= max && a[1] >= a[3]/2 && a[1]+a[3]/2 <= 158
    check(record(scene))
    if (studio) {
      check(validateStudio(scene, key.startsWith("small-")), "主题布局无效，请联系作者更新")
      continue
    }
    const props = ["ink","accent","paper","car","text"]
    if ("logo" in scene) { props.push("logo"); check(box(scene.logo)) }
    exact(scene, props)
    check(color(scene.paper) && color(scene.ink) && color(scene.accent) && box(scene.car), "主题布局尺寸或颜色不正确")
    check(Array.isArray(scene.text) && scene.text.length <= fields.size)
    const seen = new Set<string>()
    for (const t of scene.text) {
      check(Array.isArray(t) && t.length === 7 && fields.has(t[0]) && !seen.has(t[0]) && box(t.slice(1,5))
        && t[4] >= 8 && t[4] <= 52 && color(t[5]) && ["start","middle","end"].includes(t[6]), "主题文字位置或颜色不正确")
      seen.add(t[0])
    }
    check(seen.has("stamp") && seen.has("pct") && (seen.has("state") || (seen.has("lock") && seen.has("window")))
      && (seen.has("range") || ["digit0","digit1","digit2"].every(k => seen.has(k))), "主题缺少关键车况")
  }
  const data = Data.fromRawString(JSON.stringify(obj), "utf8")
  check(data && data.size <= (studio ? 196608 : 65536), "主题布局文件过大")
  return data
}

// 车友分享提示，只拉取公开校验值。输入、输入摘要和车辆信息都不发送。
const shopAccess = "shop-access.json"
export async function checkShopAccess(value: string, day: string) {
  return download(shopAccess, 1024, data => {
    const config = json(data, 1024)
    check(record(config) && config.schema === 1 && typeof config.sha256 === "string"
      && /^[0-9a-f]{64}$/.test(config.sha256))
    const input = Data.fromRawString(value.trim(), "utf8")
    const stamp = Data.fromRawString(day + "/" + config.sha256, "utf8")
    check(stamp)
    return { valid: !!input?.size && hash(input) === config.sha256, receipt: day + "/" + hash(stamp) }
  })
}

// 仅允许公开原始文件域名。流式读取时按实际收到的字节报告，不估算网速。
async function download<T>(path: string, limit: number, validate: (body: Data) => T,
  report?: (received: number) => void, signal?: AbortSignal, retry?: (api: boolean) => void): Promise<T> {
  const isIndex = path === "catalog-v2.json" || path === shopAccess
  const failures: string[] = []
  // 优先读取原始文件，备用地址走 Gitee 公开仓库的文件接口。无需登录、令牌或汽车账号。
  const routes = isIndex ? ["目录接口", "直连", "原站"] : ["直连", "原站", "文件接口"]
  for (const route of routes) {
    check(!signal?.aborted, "已取消")
    try {
      const api = route.endsWith("接口")
      if (failures.length) retry?.(api)
      check(!signal?.aborted, "下载已取消")
      const url = api ? contents + path + "?ref=themes" : (route === "直连" ? source : publicFile) + path
      // 口令轮换后，不复用上次进入时的 HTTP 缓存。
      const target = path === shopAccess ? url + (api ? "&" : "?") + "t=" + Date.now() : url
      const response = await fetch(target, {
        timeout: path === shopAccess ? 4 : isIndex ? 6 : route === "直连" ? 24 : 36,
        ...(signal ? {signal} : {}), headers: { "Cache-Control": "no-cache" },
        handleRedirect: async request => request.url.startsWith(source) ? request : null,
        debugLabel: "主题商店 · " + route,
      })
      check(response.status === 200, "HTTP " + response.status)
      if (api) {
        check((response.expectedContentLength ?? 0) <= 1.5 * limit + 16384, "文件过大")
        const envelope: unknown = await response.json()
        check(record(envelope) && envelope.encoding === "base64" && typeof envelope.content === "string", "文件格式异常")
        const data = Data.fromBase64String(envelope.content.replace(/\s/g,""))
        check(data && data.size > 0 && data.size <= limit && data.size === envelope.size, "文件解码失败")
        check(!signal?.aborted, "下载已取消")
        const decoded = validate(data)
        report?.(data.size)
        return decoded
      }
      check((response.expectedContentLength ?? 0) <= limit, "文件过大")
      // 目录、封面只需一次读取。仅用户发起的大包下载使用流。
      if (!report) {
        const data = await response.data()
        check(data.size > 0 && data.size <= limit, "文件大小异常")
        check(!signal?.aborted, "下载已取消")
        return validate(data)
      }
      const streamed = await readStream(response,limit,report,signal)
      check(!signal?.aborted, "下载已取消")
      return validate(streamed)
    } catch(error) {
      check(!signal?.aborted, "已取消")
      const note = error instanceof Error ? error.message : String(error)
      const reason = note.match(/HTTP [0-9]{3}|校验失败|目录版本较旧|文件过大|文件解码失败|文件格式异常|主题数据格式不正确|文件大小异常|主题文件为空|主题文件过大/)?.[0]
        ?? (/timeout|timed out|超时/i.test(note) ? "超时" : /offline|not connected|离线/i.test(note) ? "未联网"
          : /DNS|hostname|host name|主机/i.test(note) ? "域名解析失败" : /certificate|TLS|SSL|证书/i.test(note) ? "证书异常"
          : /[-]1[0-9]{3}/.exec(note)?.[0] ?? (error instanceof SyntaxError ? "返回内容异常" : error instanceof TypeError ? "读取异常" : "连接失败"))
      failures.push(route + " " + reason)
    }
  }
  throw new Error(failures.join("，"))
}
async function readStream(response: Awaited<ReturnType<typeof fetch>>, limit: number, report: (received:number)=>void, signal?:AbortSignal) {
  const reader = response.dataStream?.getReader?.() ?? response.body?.getReader?.()
  if (!reader) {
    const data = await response.data()
    check(data.size <= limit, "主题文件过大")
    report?.(data.size)
    return data
  }
  let size = 0, last = 0
  const chunks: Data[] = []
  try {
    while (true) {
      check(!signal?.aborted, "下载已取消")
      const part = await reader.read()
      if (part.done) break
      const chunk = part.value instanceof Uint8Array ? Data.fromUint8Array(part.value) : part.value
      check(chunk)
      size += chunk.size
      check(size <= limit, "主题文件过大")
      chunks.push(chunk)
      if (size === limit || Date.now() - last >= 65) { report?.(size); last = Date.now() }
    }
  } catch (error) {
    try { await reader.cancel() } catch {}
    throw error
  } finally { reader.releaseLock?.() }
  check(size > 0, "主题文件为空")
  return chunks.length === 1 ? chunks[0] : Data.combine(chunks)
}

let cached: Catalog | null = null
function localCatalog() {
  if (!cached) try { cached = catalog(Storage.get(storageKey("catalog"), shared)) } catch {}
  return cached
}
export type ShopListing = {items: ShopItem[]; online: boolean; issue?: string}
// 仅随安装文件携带一份公开目录索引，断网时可查看名称和体积，不含图片或可用主题。
export function cachedShopCatalog(seed?: unknown): ShopListing {
  const previous = localCatalog()
  if (seed) try {
    const bundled = catalog(seed)
    if (!previous || previous.generation < bundled.generation) cached = bundled
  } catch {}
  return { items: cached?.themes.map(t => ({...t})) ?? [], online: false }
}
// 外观页只核对公开版本信息。与进店刷新合并在途请求，不读取封面、主题包或口令。
let pendingCatalog: Promise<Catalog> | undefined
let lastCatalogCheck = 0
function fetchCatalog(): Promise<Catalog> {
  if (pendingCatalog) return pendingCatalog
  pendingCatalog = download("catalog-v2.json", catalogLimit, data => {
    const result = catalog(json(data, catalogLimit))
    check(result.generation >= (localCatalog()?.generation ?? 0), "目录版本较旧")
    return result
  }).then(next => {
    cached = next
    lastCatalogCheck = Date.now()
    try { Storage.set(storageKey("catalog"), next, shared) } catch {}
    return next
  }).finally(() => {
    pendingCatalog = undefined
  })
  return pendingCatalog
}

export async function checkShopUpdates(): Promise<boolean> {
  if (Script.env === "widget") return false
  const elapsed = Date.now() - lastCatalogCheck
  if (!pendingCatalog && lastCatalogCheck && elapsed >= 0 && elapsed < 5 * 60_000) return false
  try { await fetchCatalog(); return true } catch { return false }
}

export async function loadShopCatalog(): Promise<ShopListing> {
  if (Script.env === "widget") return cachedShopCatalog()
  try {
    const next = await fetchCatalog()
    // 桌面只读这份小索引，离线切换配色不重新下载主题或读取完整目录。
    try {
      const key=storageKey("nameColors")
      const previous=Storage.get<Record<string,DayColors>>(key,shared)??{}
      const ids=Object.keys(next.nameColors)
      const changed=ids.length!==Object.keys(previous).length||ids.some(id=>{
        const before=previous[id],after=next.nameColors[id]
        return before?.light?.join()!==after.light.join() || before?.dark?.join()!==after.dark.join()
      })
      if (changed && Storage.set(key,next.nameColors,shared)!==false) Widget.reloadAll()
    } catch {}
    return { items: next.themes.map(t => ({...t})), online: true }
  } catch (error) {
    return { ...cachedShopCatalog(), issue: error instanceof Error ? error.message : "未取得在线目录" }
  }
}

const previewKey = "_previews"
function coverSet(group?: string) {
  const list = localCatalog()
  const found = group && group !== "精选" && group !== "节日" ? list?.collections.find(c => c.group === group) : null
  return { folder: found ? previewKey + "-" + found.key : previewKey, file: found ?? list?.previews, group: found?.group }
}
const slot = (id: string) => holiday.has(id) ? bundle : id
const files = ["cover.jpg", "design.json", ...layers.map(k => k + ".jpg")]
const verified = new Map<string, Revision>()
const stampValid = (s: unknown) => typeof s === "string" && /^\d{12,16}-[a-z0-9]{1,14}$/.test(s)
function current(id: string): Revision | null {
  try {
    const key = slot(id)
    const entry = Storage.get<Revision>(storageKey("active." + key), shared)
    if (!entry || !stampValid(entry.stamp) || Storage.get(storageKey("repair."+key),shared)===entry.stamp) return null
    // 商店负责整套盘点。桌面仅核对当前场景，其他尺寸或节日缺图不影响本次显示。
    if (Script.env === "widget") return entry.entries?.[id] ? entry : null
    const known = verified.get(key)
    if (known?.stamp === entry.stamp) return known
    const path = itemDir(key) + "/" + entry.stamp
    // 每版只盘点一次文件名。
    const present = new Set(FileManager.readDirectorySync(path).map(s => s.split("/").pop()))
    for (const scene of (key === bundle ? holiday : [key])) {
      if (!entry.entries[scene] || ![...files,...(entry.entries[scene].extras??[])].every(f => present.has(scene + "." + f))) return null
    }
    verified.set(key, entry)
    return entry
  } catch { return null }
}
export function installedItem(id: string): Installed | null {
  return validId(id) ? current(id)?.entries[id] ?? null : null
}
export function hasHolidaySet(): boolean { return !!installedItem(bundle) }
// 更新前的“新版封面”必须来自当前目录，避免把已下载的旧图标为新版。
export function shopPreview(id: string): string | null {
  if(!validId(id)) return null
  try {
    const group=localCatalog()?.themes.find(t => t.id === slot(id))?.group
    const {folder,file}=coverSet(group)
    const rev=Storage.get<Revision>(storageKey("active." + folder),shared)
    if (!file || rev?.sha256 !== file.sha256 || !stampValid(rev.stamp)) return null
    const base=itemDir(folder)+"/"+rev.stamp+"/"
    const path=base+id+".jpg"
    if (FileManager.existsSync(path)) return path
    if (id===bundle && FileManager.existsSync(base+"firstday.jpg")) return base+"firstday.jpg"
  } catch {}
  return null
}

export function shopBackdrop(id: string, key: string): string | null {
  if (!validId(id) || !(key === "design" || key === "cover" || backgrounds.includes(key))) return null
  try {
    const rev = current(id)
    if (rev) {
      if (backgrounds.includes(key)) return readSceneLayer(id, rev, key, widgetImageQuality())?.path ?? null
      const file = key === "design" ? "design.json" : key + ".jpg"
      const path = itemDir(slot(id)) + "/" + rev.stamp + "/" + (id === bundle ? "firstday" : id) + "." + file
      if (FileManager.existsSync(path)) return path
    }
    if (key === "cover") return shopPreview(id)
  } catch {}
  return null
}

// 只为当前场景选择一张背景。轻量档没有通往大图的回退路径。
// 版本目录只在安装时写入，组件不读取整包或解码封面、其他色调与尺寸。
function readSceneLayer(id: string, rev: Revision, key: string, requested: ImageQuality, probe?: ImageProbe) {
  const base = itemDir(slot(id)) + "/" + rev.stamp + "/" + id + "."
  const design = base + "design.json"
  if (!FileManager.existsSync(design)) return null
  for (let i = qualities.indexOf(requested); i >= 0; i--) {
    const quality = qualities[i]
    const path = base + quality + "-" + key + ".jpg"
    try {
      const size = FileManager.statSync(path).size
      if (!(size > 16 && size <= Math.min(layerLimit(key,quality).bytes, 128 * 1024))) continue
      const data = FileManager.readAsDataSync(path)
      if (data.size !== size) continue
      checkJPEG(data, quality + "-" + key)
      probe?.("background","ok",size,undefined,quality === requested ? undefined : "legacy")
      return { path, design, quality, base }
    } catch {}
  }
  probe?.("background","missing")
  return null
}
export function resolveShopScene(id: string, shape: "wide" | "tire" | "small" | "classic" | "mini", mode: "auto" | "light" | "dark",
  quality: ImageQuality, probe?: ImageProbe, family?: "small"|"medium"|"large", adaptive = mode === "auto") {
  if (!validId(id) || id === bundle) return null
  const rev = current(id), info = rev?.entries[id]
  if (!rev || !info) return null
  const tone = mode === "auto" ? (Device.colorScheme === "dark" ? "dark" : "light") : mode
  // 旧版联动横幅依赖已经迁出的专用仪表。升级前先展示同包、带读数底板的车况面板。
  const legacyPanel=shape==="wide"&&info.renderer.startsWith("story-")
  const key = (legacyPanel?"tire":shape==="mini"&&info.mini?"mini-small":shape==="classic"||shape==="mini"?info.backdrop??"tire":shape) + "-" + tone
  // 工坊可以为三种尺寸单独取景。素材与版式分开选择，旧本地包和商店沿用原底图。
  const photoKey=family==="large"&&info.largePhoto?"large-"+tone
    :family==="small"&&shape==="classic"&&info.squareClassic?"small-"+tone:key
  const layer = readSceneLayer(id,rev,photoKey,quality,probe)
  const repair=()=>{
    verified.delete(slot(id))
    try {Storage.set(storageKey("repair."+slot(id)),rev.stamp,shared)} catch {}
  }
  if(!layer){
    if(!FileManager.existsSync(itemDir(slot(id))+"/"+rev.stamp+"/"+id+".design.json"))repair()
    return null
  }
  const digests=info.digests,base=layer.base
  function readPart(name:string):unknown {
    try{
      const path=base+name+".json", limit=1024*1024
      const size=FileManager.statSync(path).size
      check(size>0&&size<=limit,"主题文件大小异常")
      const data=FileManager.readAsDataSync(path)
      check(data.size===size&&(!digests||hash(data)===digests[name]),"主题布局已损坏")
      return json(data,limit)
    }catch(error){
      // 自动切换时，单个昼夜布局损坏仍可回退到另一套。共用文件损坏仍须修复整包。
      if (!adaptive || !name.endsWith("-"+tone)) repair()
      throw error
    }
  }
  let shopColors:DayColors|undefined
  if (info.localAuthor===undefined) try {
    const c=(Storage.get<Record<string,DayColors>>(storageKey("nameColors"),shared)??cached?.nameColors)?.[id]
    if (c && validPalette(c.light) && validPalette(c.dark)) shopColors=c
  } catch {}
  return { ...layer, key, tone, info, shopColors, renderer: info.renderer, readPart }
}

// 每版写入独立目录，最后一次共享键替换才会使整套生效。保留前一版给已生成的时间线。
async function commit(id: string, sha256: string, write: (path: string) => Promise<Record<string, Installed>>, activate?: () => void) {
  const key = storageKey("active." + id)
  const dir = itemDir(id)
  const stamp = Date.now() + "-" + Math.random().toString(36).slice(2,12)
  const path = dir + "/" + stamp
  const before = Storage.get<Revision>(key, shared)
  const previous = before?.stamp
  const old = FileManager.existsSync(dir) ? FileManager.readDirectorySync(dir).map(p => p.split("/").pop()!) : []
  try {
    FileManager.createDirectorySync(path, true)
    const entries = await write(path)
    const rev: Revision = { stamp, sha256, entries }
    check(Storage.set(key, rev, shared) !== false, "无法保存主题安装记录")
    verified.set(id, rev)
    try { activate?.() } catch (e) {
      verified.delete(id)
      if (before) Storage.set(key,before,shared)
      else Storage.remove(key,shared)
      throw e
    }
  } catch (error) {
    forget(path)
    throw error
  }
  for (const name of old) if (stampValid(name) && name !== previous && name !== stamp) forget(dir + "/" + name)
}
function checkedBody(data: Data, file: FileInfo) {
  check(data.size === file.bytes && hash(data) === file.sha256, "主题包完整性校验失败")
  return json(data, packLimit)
}
// 每个分类独立缓存，切换分类只补齐当前分组的封面。
const pending = new Map<string,{hash:string;task:Promise<void>}>()
export function loadShopCovers(requested?: string): Promise<void> {
  const { folder, file, group } = coverSet(requested)
  if (!file || Script.env === "widget") return Promise.resolve()
  const running = pending.get(folder)
  if (running) return running.hash === file.sha256 ? running.task : running.task.catch(() => {}).then(() => loadShopCovers(requested))
  const required = (localCatalog()?.themes ?? []).filter(t => (t.group && t.group !== "精选" ? t.group : undefined) === group).flatMap(t => t.id === bundle ? [bundle, ...holiday] : [t.id])
  const task = (async () => {
    const last = Storage.get<Revision>(storageKey("active." + folder), shared)
    if (last?.sha256 === file.sha256 && stampValid(last.stamp)) {
      const path = itemDir(folder) + "/" + last.stamp
      if (FileManager.existsSync(path)) {
        const found = new Set(FileManager.readDirectorySync(path).map(p => p.split("/").pop()))
        if (required.every(k => found.has(k + ".jpg"))) return
      }
    }
    const preview = await download(file.url, file.bytes, data => checkedBody(data, file))
    check(record(preview) && preview.schema === 2 && record(preview.covers))
    const entries = Object.entries(preview.covers)
    const found = new Set(entries.map(([id]) => id))
    check(entries.length > 0 && entries.length <= 520 && required.every(k => found.has(k)))
    await commit(folder, file.sha256, async path => {
      for (const [id, value] of entries) {
        check(validId(id))
        writeChecked(path + "/" + id + ".jpg", image(value, "preview"))
        await pause()
      }
      check(file.sha256 === coverSet(requested).file?.sha256, "预览目录已更新")
      return {}
    })
  })().finally(() => { pending.delete(folder) })
  pending.set(folder,{hash:file.sha256,task})
  return task
}

const busy = new Set<string>()
function ensureTarget(id: string) {
  check(Script.env !== "widget", "请在主程序管理主题")
  check(validId(id) && !holiday.has(id) && !id.startsWith("_"), "节日主题只能整套管理")
  check(!busy.has(id), "该主题正在安装")
}
// 本地主题走相同的布局和图片校验，只允许使用应用内生成的渲染方案。
export function checkLocalImage(raw:string,key:string) {
  image(raw,key)
}
export async function installLocalScene(item:ShopItem, scene:unknown, layout:"classic"|"signature"|"tires", activate:()=>void, positions?:Positions) {
  check(/^local-[a-f0-9]{32}$/.test(item.id) && item.kind==="daily")
  return install(shopItem(item),undefined,activate,undefined,{
    schema:2,id:item.id,name:item.name,version:item.version,kind:"daily",scenes:[scene],
  },layout,positions)
}
async function install(item: ShopItem, onProgress?: Progress, onActivate?: () => void, signal?: AbortSignal, localPack?:unknown, localLayout?:Installed["localLayout"], positions?:Positions) {
  const { id, bytes: total } = item
  ensureTarget(id)
  const previous = installedItem(id)
  if (previous) {
    const old = previous.version.split(".").map(Number)
    const next = item.version.split(".").map(Number)
    const change = next.findIndex((n,i) => n !== old[i])
    check(change < 0 || next[change] > old[change], "已安装的主题版本更新")
  }
  busy.add(id)
  let highest=0
  const progress = (stage: string, fraction: number, received = total, size = total) => {
    highest=Math.min(1,Math.max(highest,fraction))
    try { onProgress?.({ stage, fraction:highest, received, total: size }) } catch {}
  }
  try {
    check(!signal?.aborted, "下载已取消")
    progress("下载中", 0, 0)
    const pack = localPack ?? await download(item.url, total, data => {
      progress("校验中", .7, data.size)
      return checkedBody(data, item)
    }, n => progress("下载中", .7*(n/total), n), signal,
      api => progress(api ? "备用接口读取中" : "切换备用线路", 0, 0, api ? 0 : total))
    await pause()
    check(!signal?.aborted, "下载已取消")
    check(record(pack))
    const keys = ["schema","id","version","name","kind","scenes"]
    for (const field of ["author","source"]) if (typeof pack[field] === "string") keys.push(field)
    exact(pack, keys)
    check(pack.schema === 2 && pack.id === id && pack.kind === item.kind && pack.version === item.version && pack.name === item.name, "主题包与目录不一致")
    const scenes = pack.scenes
    const expected = new Set(id === bundle ? holiday : [id])
    check(Array.isArray(scenes) && scenes.length === expected.size, "场景数量不完整")
    const entries: Record<string, Installed> = {}
    const layouts = scenes.map(scene => {
      const nameColors = record(scene) ? scene.nameColors : undefined
      check(nameColors===undefined || validPalette(nameColors),"车名颜色无效")
      exact(scene, ["id","renderer","name","mode","cover","backgrounds","design",...(nameColors?["nameColors"]:[])])
      check(validId(scene.id) && expected.delete(scene.id) && title(scene.name))
      check(scene.mode === "light" || scene.mode === "dark")
      const modern=scene.renderer==="studio2"
      const studio=scene.renderer==="studio1"
      const legacy=validId(scene.renderer)&&!modern&&!studio&&
        (scene.renderer===scene.id||(id!==bundle&&!holiday.has(scene.renderer)&&!id.startsWith("story-")))
      check(typeof scene.renderer==="string"&&(modern?item.engine==="studio2":
        studio?item.engine==="studio1":legacy&&(!item.engine||(item.engine==="studio1"&&id===bundle))),"不支持此主题布局")
      const d=scene.design
      const extras:Record<string,Data>={}
      const entry:Installed={name:scene.name,mode:scene.mode,renderer:scene.renderer,version:item.version}
      if(nameColors)entry.nameColors=nameColors
      const textures=layers.slice()
      if(localPack){
        entry.localAuthor=item.author??""
        entry.localLayout=localLayout
        entry.squareClassic=true
        if(positions)entry.positions=positions
        if(record(scene.backgrounds)&&scene.backgrounds["compact-large-light"]){
          entry.largePhoto=true
          for(const q of qualities)textures.push(q+"-large-light",q+"-large-dark")
        }
      }
      let plan:Data
      if(modern){
        check(validEdition(d),"主题绘制数据校验失败，请联系作者更新")
        plan=design(d.layers,d.studio)
        Object.assign(extras,unpackEdition(d))
        if(d.mini){
          entry.mini=true
          for(const q of qualities)textures.push(q+"-mini-small-light",q+"-mini-small-dark")
        }
        entry.backdrop=d.layer
        entry.studio=!!d.studio
        entry.dial=!!d.dial
        if(d.layer==="panorama")for(const q of qualities)textures.push(q+"-panorama-light",q+"-panorama-dark")
        entry.extras=[...Object.keys(extras).map(k=>k+".json"),...textures.slice(layers.length).map(k=>k+".jpg")]
      }else plan=design(d,studio)
      exact(scene.backgrounds,textures)
      if(entry.dial){
        const art=scene.backgrounds
        entry.sharedDialArt=qualities.every(q=>art[q+"-wide-light"]===art[q+"-wide-dark"])
      }
      const digests:Record<string,string>={design:hash(plan)}
      for(const [key,part] of Object.entries(extras))digests[key]=hash(part)
      entry.digests=digests
      entries[scene.id]=entry
      return {id:scene.id,design:plan,extras,textures,cover:scene.cover,images:scene.backgrounds}
    })
    check(expected.size === 0)
    if (id === bundle) entries[id] = { ...entries.firstday, name: item.name }
    progress("校验完成", .75)
    await pause()
    let done = 0
    const count = layouts.reduce((n,v)=>n+2+v.textures.length+Object.keys(v.extras).length,0)
    await commit(id, item.sha256, async path => {
      for (const scene of layouts) {
        const prefix = path + "/" + scene.id + "."
        writeChecked(prefix + "design.json", scene.design)
        done++
        for(const [key,part] of Object.entries(scene.extras)){
          check(!signal?.aborted,"下载已取消")
          writeChecked(prefix+key+".json",part)
          done++
        }
        for (const k of ["cover", ...scene.textures]) {
          check(!signal?.aborted, "下载已取消")
          const data = image(k === "cover" ? scene.cover : scene.images[k], k)
          writeChecked(prefix + k + ".jpg", data)
          done++
          if (done === count || done % (count > 100 ? 6 : 2) === 0) {
            progress("写入中", .75 + .24 * done/count)
            await pause()
          }
        }
      }
      check(!signal?.aborted, "下载已取消")
      return entries
    }, onActivate)
    progress("已完成", 1)
  } finally { busy.delete(id) }
}
export async function installShopItem(item: ShopItem, onProgress?: Progress, onActivate?: () => void, signal?: AbortSignal): Promise<void> {
  check(!/^local-[a-f0-9]{32}$/.test(item.id),"请在本地主题中导入")
  return install(shopItem(item), onProgress, onActivate, signal)
}
export function removeShopItem(id: string, beforeRemove?: () => void): void {
  ensureTarget(id)
  beforeRemove?.()
  Storage.remove(storageKey("active." + id), shared)
  verified.delete(id)
  forget(itemDir(id))
}
