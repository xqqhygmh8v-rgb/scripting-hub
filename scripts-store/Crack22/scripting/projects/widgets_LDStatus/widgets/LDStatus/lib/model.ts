import { t } from "./i18n"
// LDStatus · Linux.do
export type SiteId = "linux.do"
export type SiteConfig = {
  id: SiteId
  label: string
  short: string
  connectUrl: string
}
export const SITE: SiteConfig = {
  id: "linux.do", label: "Linux.do", short: "LINUX DO", connectUrl: "https://connect.linux.do/",
}

export type Requirement = {
  name: string
  current: number
  required: number
  reverse: boolean
  ok: boolean
}

export type Snapshot = {
  v: 2
  site: SiteId
  username: string
  level: number
  manualLevel?: boolean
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
  mediumMetrics: string[]
  showTrend: boolean
  badgeStyle?: number
  autoRefresh: boolean
  notify: boolean
}

export const DEFAULT_PREFS: Prefs = {
  mediumMetrics: [],
  showTrend: true, badgeStyle: 0, autoRefresh: true, notify: true,
}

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
  return metCount(reqs) / reqs.length
}

export function fmtNum(n: number): string {
  return Number.isFinite(n) ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "—"
}

export function focusRows(reqs: Requirement[], selected: string[]): Requirement[] {
  const pinned = selected.map(name => reqs.find(r => r.name === name)).filter((r): r is Requirement => !!r)
  if (pinned.length) return pinned.filter((r, i) => pinned.indexOf(r) === i).slice(0, 6)
  const pending = gaps(reqs, 2)
  return pending.length ? pending : reqs.slice(0, 2)
}

export function timestamp(ts: number, compact = false) {
  const d = new Date(ts), now = new Date()
  const pad = (n: number) => String(n).padStart(2,"0")
  if (!ts || !Number.isFinite(d.getTime())) return "—"
  const date = `${pad(d.getMonth()+1)}/${pad(d.getDate())}`
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  return compact ? (d.toDateString() === now.toDateString() ? time : date) : `${d.getFullYear()}/${date} ${time}`
}

export function fmtAgo(ts: number): string {
  if (!ts) return t("empty")
  const diff = Date.now() - ts
  if (diff < 60_000) return t("now")
  if (diff < 3_600_000) return t("min", Math.floor(diff / 60_000))
  if (diff < 86_400_000) return t("hour", Math.floor(diff / 3_600_000))
  const d = new Date(ts)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

/** 缺口指标：未达成且完成度最低的若干项 */
export function gaps(reqs: Requirement[], n: number): Requirement[] {
  return reqs
    .filter(r => !r.ok)
    .slice()
    .sort((a, b) => ratioOf(a) - ratioOf(b))
    .slice(0, n)
}
