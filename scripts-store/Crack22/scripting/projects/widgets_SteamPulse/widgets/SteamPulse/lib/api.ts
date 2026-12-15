// Steam 数据层：只用公开接口 + 可选 Web API key。
//
//   ISteamUser/GetPlayerSummaries/v2      —— 有 key 时的资料（状态、正在玩）
//   steamcommunity.com/profiles/…?xml=1   —— 无 key 时的公开资料（含近两周总时长）
//   IPlayerService/GetRecentlyPlayedGames —— 有 key 时才有：最近在玩 + 每款两周时长
//   IWishlistService/GetWishlist/v1       —— 愿望单（公开愿望单无需 key）
//   store .../api/appdetails              —— 逐个查愿望单价格（无需 key）
//
// 所有函数都只做「请求 → 解析」，不读写 Storage，方便在 node 里直接测试。

import { Game, Deal, Profile, Snapshot, sortDeals, capsule } from "./model"

export type FailCode = "auth" | "notfound" | "private" | "network" | "ratelimit" | "http" | "nodata"

export class SteamError extends Error {
  code: FailCode
  constructor(code: FailCode, message?: string) {
    super(message || code)
    this.code = code
  }
}

const API = "https://api.steampowered.com"
const COMMUNITY = "https://steamcommunity.com"
const STORE = "https://store.steampowered.com"

// ---------------------------------------------------------------- 基础请求

async function request(url: string, timeout = 12): Promise<Response> {
  let res: Response
  try {
    res = await fetch(url, {
      timeout,
      headers: { Accept: "*/*", "Accept-Language": "en-US,en;q=0.9" },
    })
  } catch (e) {
    throw new SteamError("network", e instanceof Error ? e.message : String(e))
  }
  if (res.status === 401 || res.status === 403) throw new SteamError("auth", `HTTP ${res.status}`)
  if (res.status === 404) throw new SteamError("notfound", "HTTP 404")
  if (res.status === 429) throw new SteamError("ratelimit", "HTTP 429")
  if (res.status < 200 || res.status >= 300) throw new SteamError("http", `HTTP ${res.status}`)
  return res
}

async function getJson(url: string, timeout = 12): Promise<any> {
  const res = await request(url, timeout)
  const text = await res.text()
  if (!text) throw new SteamError("nodata", "empty body")
  try {
    return JSON.parse(text)
  } catch {
    throw new SteamError("http", "bad json")
  }
}

async function getText(url: string, timeout = 12): Promise<string> {
  const res = await request(url, timeout)
  return await res.text()
}

function decode(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
}

/** 取 XML 标签内容，优先 CDATA */
export function xmlTag(xml: string, name: string): string {
  const cdata = xml.match(new RegExp(`<${name}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]></${name}>`))
  if (cdata) return decode(cdata[1].trim())
  const plain = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))
  return plain ? decode(plain[1].trim()) : ""
}

function num(s: string): number {
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : 0
}

// ---------------------------------------------------------------- 资料

/** 个人资料主页 XML（无 key 也能读，只要资料不是完全隐藏） */
export function parseProfileXml(xml: string): { profile: Profile; weekMinutes: number; mostPlayed: Game[] } {
  if (/<error>/.test(xml) || !/<steamID64>/.test(xml)) throw new SteamError("notfound", "profile xml")
  const id = xmlTag(xml, "steamID64")
  const name = xmlTag(xml, "steamID") || id
  const privacy = xmlTag(xml, "privacyState")
  const avatar = xmlTag(xml, "avatarFull") || xmlTag(xml, "avatarMedium") || xmlTag(xml, "avatarIcon")
  const online = xmlTag(xml, "onlineState").toLowerCase()
  const message = xmlTag(xml, "stateMessage")

  let status: Profile["status"] = "offline"
  let statusText = message || online
  let game = ""
  const inGame = xml.match(/<inGameInfo>([\s\S]*?)<\/inGameInfo>/)
  if (inGame) {
    game = xmlTag(inGame[1], "gameName")
    status = game ? "ingame" : "online"
  } else if (online === "online") status = "online"
  if (privacy === "private") {
    status = "private"
    statusText = ""
  }

  const mostPlayed: Game[] = []
  const games = xml.match(/<mostPlayedGame>[\s\S]*?<\/mostPlayedGame>/g) || []
  for (const block of games) {
    const gname = xmlTag(block, "gameName")
    const link = xmlTag(block, "gameLink")
    const appid = Number((link.match(/\/app\/(\d+)/) || [])[1] || 0)
    if (!gname || !appid) continue
    mostPlayed.push({
      appid,
      name: gname,
      icon: xmlTag(block, "gameIcon") || capsule(appid),
      recent: 0,
      total: Math.round(num(xmlTag(block, "hoursOnRecord")) * 60),
    })
  }

  const profile: Profile = {
    id,
    name,
    avatar,
    status,
    statusText,
    game,
    url: `${COMMUNITY}/profiles/${id}`,
    created: 0,
    country: "",
  }
  return { profile, weekMinutes: Math.round(num(xmlTag(xml, "hoursPlayed2Wk")) * 60), mostPlayed }
}

const STATE_TEXT: Record<number, Profile["status"]> = {
  0: "offline",
  1: "online",
  2: "busy",
  3: "away",
  4: "snooze",
  5: "online",
  6: "online",
}

/** ISteamUser/GetPlayerSummaries/v2 */
export function parseSummaries(json: any): Profile {
  const p = json && json.response && Array.isArray(json.response.players) ? json.response.players[0] : null
  if (!p) throw new SteamError("private", "no player")
  let status: Profile["status"] = STATE_TEXT[Number(p.personastate)] || "offline"
  const game = typeof p.gameextrainfo === "string" ? p.gameextrainfo : ""
  if (game) status = "ingame"
  return {
    id: String(p.steamid || ""),
    name: String(p.personaname || p.steamid || "Steam"),
    avatar: String(p.avatarfull || p.avatarmedium || p.avatar || ""),
    status,
    statusText: "",
    game,
    url: String(p.profileurl || ""),
    created: Number(p.timecreated) || 0,
    country: String(p.loccountrycode || ""),
  }
}

/** IPlayerService/GetRecentlyPlayedGames */
export function parseRecent(json: any): Game[] {
  const games = json && json.response && Array.isArray(json.response.games) ? json.response.games : []
  return games
    .map((g: any) => ({
      appid: Number(g.appid) || 0,
      name: String(g.name || ""),
      icon: g.img_icon_url
        ? `https://media.steampowered.com/steamcommunity/public/images/apps/${g.appid}/${g.img_icon_url}.jpg`
        : capsule(Number(g.appid) || 0),
      recent: Number(g.playtime_2weeks) || 0,
      total: Number(g.playtime_forever) || 0,
    }))
    .filter((g: Game) => g.appid && g.name)
    .sort((a: Game, b: Game) => b.recent - a.recent)
}

/** IWishlistService/GetWishlist */
export function parseWishlist(json: any): number[] {
  const items = json && json.response && Array.isArray(json.response.items) ? json.response.items : []
  const ids = items
    .slice()
    .sort((a: any, b: any) => (Number(a.priority) || 0) - (Number(b.priority) || 0))
    .map((it: any) => Number(it.appid) || 0)
    .filter((n: number) => n > 0)
  return Array.from(new Set<number>(ids))
}

/** store/api/appdetails?filters=basic,price_overview */
export function parseStoreItem(json: any, appid: number): Deal | null {
  const entry = json ? json[String(appid)] : null
  if (!entry || entry.success !== true) return null
  const data = Array.isArray(entry.data) ? entry.data[0] : entry.data
  if (!data || typeof data !== "object") return null
  const price = data.price_overview
  const name = String(data.name || "")
  if (!price || !name) return null
  const cut = Number(price.discount_percent) || 0
  if (cut <= 0) return null
  return {
    appid,
    name,
    cut,
    final: String(price.final_formatted || ""),
    initial: String(price.initial_formatted || ""),
    cents: Number(price.final) || 0,
  }
}

/** 缓存用：不管打不打折都记一条，避免每次同步重复查同一个 appid */
export function parseStoreEntry(json: any, appid: number, deal: Deal | null): PriceEntry | null {
  const entry = json ? json[String(appid)] : null
  if (!entry || entry.success !== true) return null
  const data = Array.isArray(entry.data) ? entry.data[0] : entry.data
  if (!data || typeof data !== "object") return null
  const price = data.price_overview
  const name = String(data.name || (deal ? deal.name : ""))
  if (!name && !price) return null
  return {
    at: Date.now(),
    name,
    cut: price ? Number(price.discount_percent) || 0 : 0,
    final: price ? String(price.final_formatted || "") : "",
    initial: price ? String(price.initial_formatted || "") : "",
    cents: price ? Number(price.final) || 0 : 0,
  }
}

// ---------------------------------------------------------------- 组合请求
/** 把用户填的东西（链接 / 自定义 ID / SteamID64）变成 SteamID64 */
export async function resolveSteamId(raw: string, key = ""): Promise<string> {
  const input = (raw || "").trim()
  if (!input) throw new SteamError("notfound", "empty id")
  if (/^\d{17}$/.test(input)) return input

  const fromProfiles = input.match(/(?:steamcommunity\.com)?\/profiles\/(\d{17})/i)
  if (fromProfiles) return fromProfiles[1]

  let vanity = ""
  const fromId = input.match(/(?:steamcommunity\.com)?\/id\/([^/?#\s]+)/i)
  if (fromId) vanity = decodeURIComponent(fromId[1])
  else if (/^[A-Za-z0-9_.-]{2,64}$/.test(input)) vanity = input
  if (!vanity) throw new SteamError("notfound", "bad id")

  // 主页 XML 不需要 key，是最省的解析方式
  try {
    const xml = await getText(`${COMMUNITY}/id/${encodeURIComponent(vanity)}/?xml=1`)
    if (/<error>/.test(xml)) throw new SteamError("notfound", "vanity missing")
    const id = xmlTag(xml, "steamID64")
    if (/^\d{17}$/.test(id)) return id
  } catch (e) {
    if (e instanceof SteamError && e.code === "notfound" && !key) throw e
  }

  if (key) {
    const json = await getJson(
      `${API}/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(key)}&vanityurl=${encodeURIComponent(vanity)}`,
    )
    const resp = (json && json.response) || {}
    if (Number(resp.success) === 1 && /^\d{17}$/.test(String(resp.steamid || ""))) return String(resp.steamid)
    throw new SteamError("notfound", "vanity missing")
  }
  throw new SteamError("notfound", "vanity missing")
}

/** 价格缓存：appdetails 一次只能查一个 appid，缓存 6 小时后才重查 */
export type PriceEntry = { at: number; name: string; cut: number; final: string; initial: string; cents: number }
export type PriceCache = Record<string, PriceEntry>

const PRICE_TTL = 6 * 3600 * 1000

export type SyncOptions = {
  steamId: string
  key?: string
  cc?: string
  lang?: string
  /** 检查多少个愿望单条目 */
  checkCount?: number
  /** 上一次的快照，用来判断哪些折扣是「新」的 */
  previous?: Snapshot | null
  /** 上次存下来的价格缓存 */
  cache?: PriceCache | null
}

export type SyncResult = {
  snap: Snapshot
  notes: string[]
  /** 上次没有、这次新出现的打折条目 */
  fresh: Deal[]
  /** 更新后的价格缓存（调用方负责持久化） */
  cache: PriceCache
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<(R | null)[]> {
  const out: (R | null)[] = new Array(items.length).fill(null)
  let cursor = 0
  const workers = Array.from({ length: Math.min(Math.max(1, limit), items.length) }, async () => {
    while (true) {
      const i = cursor++
      if (i >= items.length) return
      try {
        out[i] = await fn(items[i], i)
      } catch {
        out[i] = null
      }
    }
  })
  await Promise.all(workers)
  return out
}

export async function syncSnapshot(options: SyncOptions): Promise<SyncResult> {
  const key = (options.key || "").trim()
  const cc = (options.cc || "CN").toUpperCase()
  const lang = options.lang || "schinese"
  const checkCount = Math.max(4, Math.min(60, options.checkCount || 24))
  const notes: string[] = []

  const id = await resolveSteamId(options.steamId, key)

  // 1. 资料
  let profile: Profile
  let weekMinutes = 0
  let mostPlayed: Game[] = []
  if (key) {
    try {
      profile = parseSummaries(await getJson(`${API}/ISteamUser/GetPlayerSummaries/v2/?key=${encodeURIComponent(key)}&steamids=${id}`))
    } catch (e) {
      // key 失效时退回公开 XML，至少还能看到名字和愿望单
      if (e instanceof SteamError && (e.code === "auth" || e.code === "private")) {
        const xml = parseProfileXml(await getText(`${COMMUNITY}/profiles/${id}/?xml=1`))
        profile = xml.profile
        weekMinutes = xml.weekMinutes
        mostPlayed = xml.mostPlayed
        notes.push("key-rejected")
      } else {
        throw e
      }
    }
  } else {
    const xml = parseProfileXml(await getText(`${COMMUNITY}/profiles/${id}/?xml=1`))
    profile = xml.profile
    weekMinutes = xml.weekMinutes
    mostPlayed = xml.mostPlayed
  }

  // 2. 最近在玩（只有 key 才有）
  let recent: Game[] = []
  if (key) {
    try {
      const json = await getJson(
        `${API}/IPlayerService/GetRecentlyPlayedGames/v1/?key=${encodeURIComponent(key)}&steamid=${id}&count=8`,
      )
      recent = parseRecent(json)
      weekMinutes = recent.reduce((sum, g) => sum + g.recent, 0)
    } catch (e) {
      // 资料设为私密时这个接口是空的，不算致命
      if (e instanceof SteamError && e.code !== "auth") notes.push("recent-empty")
    }
  }

  // 3. 愿望单（公开愿望单不需要 key）
  let wishIds: number[] = []
  try {
    const q = key ? `?key=${encodeURIComponent(key)}&steamid=${id}` : `?steamid=${id}`
    wishIds = parseWishlist(await getJson(`${API}/IWishlistService/GetWishlist/v1/${q}`))
  } catch (e) {
    notes.push("wishlist-empty")
  }

  // 4. 愿望单价格：appdetails 一次只能查一个 appid，限制数量 + 限并发 + 6 小时缓存
  const checkIds = wishIds.slice(0, checkCount)
  const cache: PriceCache = { ...(options.cache || {}) }
  const deals: Deal[] = []
  if (checkIds.length) {
    const now = Date.now()
    const results = await mapLimit<number, Deal | null>(checkIds, 6, async (appid) => {
      const hit = cache[appid]
      if (hit && now - hit.at < PRICE_TTL) {
        return hit.cut > 0 ? { appid, name: hit.name, cut: hit.cut, final: hit.final, initial: hit.initial, cents: hit.cents } : null
      }
      const json = await getJson(
        `${STORE}/api/appdetails?appids=${appid}&cc=${cc}&l=${encodeURIComponent(lang)}&filters=basic,price_overview`,
        15,
      )
      const deal = parseStoreItem(json, appid)
      const entry = parseStoreEntry(json, appid, deal)
      if (entry) cache[appid] = entry
      return deal
    })
    for (const item of results) {
      if (item) deals.push(item)
    }
  }
  // 缓存别无限长：只留最近的 300 条
  const keys = Object.keys(cache)
  if (keys.length > 300) {
    keys.sort((a, b) => cache[b].at - cache[a].at)
    for (const k of keys.slice(300)) delete cache[k]
  }
  const sorted = sortDeals(deals)

  const prevIds = new Set<number>((options.previous?.deals || []).map(d => d.appid))
  const fresh = sorted.filter(d => !prevIds.has(d.appid))

  const snap: Snapshot = {
    v: 1,
    fetchedAt: Date.now(),
    hasKey: !!key,
    cc,
    profile,
    recent,
    mostPlayed,
    weekMinutes,
    deals: sorted,
    wishTotal: wishIds.length,
    checked: checkIds.length,
  }
  return { snap, notes, fresh, cache }
}
