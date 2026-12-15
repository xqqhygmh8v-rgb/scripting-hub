// Steam Pulse —— 数据模型与纯函数。
// 这里不碰网络、不碰 UI，方便在本地用 node 直接跑测试。

export type Status = "offline" | "online" | "busy" | "away" | "snooze" | "ingame" | "private"

export type Profile = {
  id: string
  name: string
  avatar: string
  status: Status
  /** 状态文字：离线 / 在线 / 游戏中：xxx */
  statusText: string
  /** 正在玩的游戏名（status === "ingame" 时） */
  game: string
  url: string
  created: number
  country: string
}

/** 一个游戏条目。时长单位都是「分钟」，来自 Steam 的 playtime_* 字段。 */
export type Game = {
  appid: number
  name: string
  icon: string
  /** 最近两周的时长（无 key 时用不到） */
  recent: number
  /** 总时长 */
  total: number
}

/** 愿望单里正在打折的一项。 */
export type Deal = {
  appid: number
  name: string
  /** 折扣百分比，例如 90 表示 -90% */
  cut: number
  final: string
  initial: string
  /** 折后价（分），用来排序 */
  cents: number
}

export type Snapshot = {
  v: 1
  fetchedAt: number
  /** 这次同步是否用到了 Web API key */
  hasKey: boolean
  /** 计价区域，例如 CN */
  cc: string
  profile: Profile
  /** 最近在玩（需要 key） */
  recent: Game[]
  /** 最常玩（无 key 时从公开资料页取） */
  mostPlayed: Game[]
  /** 近两周总时长（分钟） */
  weekMinutes: number
  /** 愿望单里正在打折的条目 */
  deals: Deal[]
  /** 愿望单总数 */
  wishTotal: number
  /** 本次检查了价格的条目数 */
  checked: number
}

export type Prefs = {
  /** 填写的 SteamID64 / 自定义 ID / 主页链接 */
  steamId: string
  /** 价格区域 */
  cc: string
  /** 自动刷新 */
  autoRefresh: boolean
  /** 心愿单打折时发通知 */
  notifyDeals: boolean
  /** 每次检查多少个愿望单条目 */
  checkCount: number
  /** 界面语言：0 自动 / 1 简中 / 2 繁中 / 3 English */
  language: number
  /** 组件配色：0 自动 / 1 浅色 / 2 深色 */
  theme: number
  /** 中/大号是否显示「愿望单打折」 */
  showWishlist: boolean
}

export const DEFAULT_PREFS: Prefs = {
  steamId: "",
  cc: "CN",
  autoRefresh: true,
  notifyDeals: false,
  checkCount: 24,
  language: 0,
  theme: 0,
  showWishlist: true,
}

export const CC_OPTIONS: { code: string; label: string }[] = [
  { code: "CN", label: "中国 · CNY" },
  { code: "HK", label: "香港 · HKD" },
  { code: "TW", label: "台灣 · TWD" },
  { code: "JP", label: "日本 · JPY" },
  { code: "US", label: "United States · USD" },
]

/** 分钟 → 好看的小时文本：90 → "1.5"，126 → "2.1"，3120 → "52" */
export function hours(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "0"
  const h = minutes / 60
  if (h < 1) return "<1"
  if (h < 100) {
    const s = h.toFixed(1)
    return s.endsWith(".0") ? s.slice(0, -2) : s
  }
  return `${Math.round(h)}`
}

/** 排序用：折扣越大越前，同折扣价低者优先 */
export function sortDeals(deals: Deal[]): Deal[] {
  return [...deals].sort((a, b) => (b.cut - a.cut) || (a.cents - b.cents) || a.name.localeCompare(b.name))
}

export function topDeal(deals: Deal[]): Deal | null {
  return deals.length ? sortDeals(deals)[0] : null
}

export function steamUrl(appid: number): string {
  return `https://store.steampowered.com/app/${appid}/`
}

/** 商店图片：胶囊图对所有在售条目都在 */
export function capsule(appid: number): string {
  return `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/capsule_231x87.jpg`
}

/** 状态色（暗色底上的可读色） */
export function statusColor(status: Status): string {
  if (status === "ingame") return "#3E8E00"
  if (status === "online") return "#1C79BE"
  if (status === "away" || status === "snooze") return "#C77E00"
  if (status === "busy") return "#C4442B"
  return "#8A94A2"
}
