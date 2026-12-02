// LDStatus Pro → Scripting 组件
// 数据模型 / 等级要求 / 计算

export type SiteId = "linux.do" | "idcflare.com"

export type SiteConfig = {
  id: SiteId
  label: string
  short: string
  connectUrl: string
  domain: string
  accent: string
}

export const SITES: SiteConfig[] = [
  {
    id: "linux.do",
    label: "Linux.do",
    short: "L站",
    connectUrl: "https://connect.linux.do/",
    domain: "linux.do",
    accent: "#8B8CFF",
  },
  {
    id: "idcflare.com",
    label: "IDCFlare",
    short: "IF站",
    connectUrl: "https://connect.idcflare.com/",
    domain: "idcflare.com",
    accent: "#58C7F0",
  },
]

export type Requirement = {
  name: string
  current: number
  required: number
  reverse: boolean
  ok: boolean
}

export type Snapshot = {
  v: 1
  site: SiteId
  username: string
  level: number
  allMet: boolean
  reqs: Requirement[]
  fetchedAt: number
  /** 页面标注的时间窗口，例如「过去 100 天内的数据」 */
  window?: string
}

export type HistoryPoint = {
  d: string // YYYY-MM-DD
  pct: number // 0..1
  met: number
  level: number
}

export type Prefs = {
  site: SiteId
  mediumMetrics: string[]
  showTrend: boolean
}

export const DEFAULT_PREFS: Prefs = {
  site: "linux.do",
  mediumMetrics: [],
  showTrend: true,
}

/** 2 级及以上的升级 / 保持要求（连接页缺失时的兜底） */
export const LEVEL2_TARGETS: Record<string, number> = {
  访问次数: 50,
  回复的话题: 10,
  浏览的话题: 500,
  已读帖子: 20000,
  被举报的帖子: 5,
  发起举报的用户: 5,
  点赞: 30,
  获赞: 20,
  "获赞：单日最高数量": 7,
  "获赞：点赞用户数量": 5,
  "被禁言（过去 6 个月）": 0,
  "被封禁（过去 6 个月）": 0,
}

export const LEVEL1_TARGETS: Record<string, number> = {
  访问次数: 15,
  送出赞: 1,
  获赞: 1,
  回复的话题: 3,
  浏览的话题: 20,
  已读帖子: 100,
  阅读时间: 60,
}

export const LEVEL0_TARGETS: Record<string, number> = {
  浏览的话题: 5,
  已读帖子: 30,
  阅读时间: 10,
}

export const REVERSE_RE = /被举报|发起举报|禁言|封禁/

export function targetsForLevel(level: number): Record<string, number> {
  if (level <= 0) return LEVEL0_TARGETS
  if (level === 1) return LEVEL1_TARGETS
  return LEVEL2_TARGETS
}

/** 指标顺序：中组件默认优先展示这些 */
export const PRIORITY_METRICS = [
  "已读帖子",
  "浏览的话题",
  "回复的话题",
  "获赞",
  "点赞",
  "访问次数",
]

export function ratioOf(r: Requirement): number {
  if (r.reverse) return r.current <= r.required ? 1 : 0
  if (r.required <= 0) return r.current > 0 ? 1 : 0
  return Math.max(0, Math.min(1, r.current / r.required))
}

export function metCount(reqs: Requirement[]): number {
  return reqs.filter(r => r.ok).length
}

export function overallPct(reqs: Requirement[]): number {
  if (!reqs.length) return 0
  const sum = reqs.reduce((acc, r) => acc + ratioOf(r), 0)
  return sum / reqs.length
}

export function fmtNum(n: number): string {
  if (!isFinite(n)) return "0"
  if (Math.abs(n) >= 10000) {
    const v = n / 1000
    return `${v >= 100 ? Math.round(v) : v.toFixed(1)}k`
  }
  return String(Math.round(n))
}

export function fmtAgo(ts: number): string {
  if (!ts) return "未连接"
  const diff = Date.now() - ts
  if (diff < 60_000) return "刚刚"
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`
  const d = new Date(ts)
  return `${d.getMonth() + 1}月${d.getDate()}日`
}

/** 缺口指标：未达成且完成度最低的若干项 */
export function gaps(reqs: Requirement[], n: number): Requirement[] {
  return reqs
    .filter(r => !r.ok)
    .slice()
    .sort((a, b) => ratioOf(a) - ratioOf(b))
    .slice(0, n)
}
