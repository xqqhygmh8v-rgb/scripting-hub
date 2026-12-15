export type Day = { d: string; n: number; lv: number }
export type Repo = { name: string; stars: number; lang: string }
export type Source = "graphql" | "official" | "third" | "scripting"

export type Snapshot = {
  v: 1
  login: string
  name: string
  bio: string
  /** 头像：avatarUrl 是远程地址，avatar 是同步时落盘的本地路径（组件里用本地路径，快且稳） */
  avatarUrl?: string
  avatar?: string
  followers: number
  following: number
  repos: number
  stars: number
  capped: boolean
  created: string
  days: Day[]
  total: number
  today: number
  week: number
  streak: number
  best: number
  active: number
  recent: Repo[]
  fetchedAt: number
  source: Source
}

export type Prefs = {
  login: string
  accent: number
  showRepos: boolean
  autoRefresh: boolean
  /** 中号样式：full 四列统计 + 整年热力图；compact 精简版 */
  mediumStyle: "full" | "compact"
  /** 左上角显示 GitHub 头像还是默认图标 */
  avatarMode: "github" | "icon"
}

export const DEFAULT_PREFS: Prefs = {
  login: "",
  accent: 0,
  showRepos: true,
  autoRefresh: true,
  mediumStyle: "full",
  avatarMode: "github",
}

export function fmtNum(n: number): string {
  if (!isFinite(n)) return "—"
  const v = Math.max(0, Math.round(n))
  if (v < 1000) return String(v)
  if (v < 10000) return trim(v / 1000) + "k"
  if (v < 1000000) return Math.round(v / 1000) + "k"
  return trim(v / 1000000) + "M"
}

function trim(n: number): string {
  return n.toFixed(1).replace(/\.0$/, "")
}

// 本地日期键，YYYY-MM-DD。组件与主界面都用本地时区判断“今天”。
export function dayKey(d = new Date()): string {
  const m = `${d.getMonth() + 1}`.padStart(2, "0")
  const day = `${d.getDate()}`.padStart(2, "0")
  return `${d.getFullYear()}-${m}-${day}`
}

export function parseKey(key: string): number {
  const p = key.split("-").map(Number)
  return Date.UTC(p[0], (p[1] || 1) - 1, p[2] || 1)
}

export function addDays(key: string, delta: number): string {
  const d = new Date(parseKey(key) + delta * 86400000)
  const m = `${d.getUTCMonth() + 1}`.padStart(2, "0")
  const day = `${d.getUTCDate()}`.padStart(2, "0")
  return `${d.getUTCFullYear()}-${m}-${day}`
}

export function weekday(key: string): number {
  return new Date(parseKey(key)).getUTCDay()
}

export function levelOf(n: number): number {
  if (n <= 0) return 0
  if (n <= 2) return 1
  if (n <= 5) return 2
  if (n <= 9) return 3
  return 4
}

export type Stats = { total: number; today: number; week: number; streak: number; best: number; active: number }

export function computeStats(days: Day[], today = dayKey()): Stats {
  const map = new Map<string, number>()
  for (const d of days) {
    if (!d || typeof d.d !== "string") continue
    const n = Math.max(0, Math.floor(Number(d.n) || 0))
    map.set(d.d, Math.max(map.get(d.d) ?? 0, n))
  }
  const keys = [...map.keys()].filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= today).sort()
  let total = 0
  let active = 0
  for (const k of keys) {
    const n = map.get(k) || 0
    total += n
    if (n > 0) active++
  }
  const week = keys.slice(-7).reduce((s, k) => s + (map.get(k) || 0), 0)
  const todayN = map.get(today) || 0

  let streak = 0
  let cur = today
  // 今天还没提交不算断，从昨天继续数。
  if ((map.get(cur) || 0) === 0) cur = addDays(today, -1)
  // 数据源（官方贡献页）偶尔会缺最近一两天，只在“还没数起来”时容忍最多 3 天空缺。
  let holes = 0
  while (holes < 3) {
    const n = map.get(cur)
    if (n === undefined) {
      if (streak > 0) break
      holes++
      cur = addDays(cur, -1)
      continue
    }
    if (n <= 0) break
    streak++
    cur = addDays(cur, -1)
  }

  let best = 0
  let run = 0
  let prev = ""
  for (const k of keys) {
    if ((map.get(k) || 0) > 0) {
      run = prev && addDays(prev, 1) === k ? run + 1 : 1
      if (run > best) best = run
      prev = k
    } else {
      run = 0
      prev = ""
    }
  }
  return { total, today: todayN, week, streak, best, active }
}

export function yearsSince(iso: string): { y: number; m: number } | null {
  const t = Date.parse(iso)
  if (!iso || !isFinite(t)) return null
  const now = new Date()
  const d = new Date(t)
  let y = now.getFullYear() - d.getFullYear()
  let m = now.getMonth() - d.getMonth()
  if (now.getDate() < d.getDate()) m--
  if (m < 0) { y--; m += 12 }
  if (y < 0) return null
  return { y, m }
}

// 按周分列：返回**恰好** cols 列 × 7 行，最后一列是包含最后一天的那一周。
// 之前按 start 补空位会多出半列，导致热力图比给定宽度更宽而被居中裁切。
export function columns(days: Day[], cols: number): (Day | null)[][] {
  const n = Math.max(1, Math.floor(cols))
  if (!days.length) return []
  const sorted = [...days].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0)
  const last = sorted[sorted.length - 1]
  const map = new Map(sorted.map(d => [d.d, d]))
  const first = addDays(last.d, -weekday(last.d) - 7 * (n - 1))
  const out: (Day | null)[][] = []
  for (let c = 0; c < n; c++) {
    const col: (Day | null)[] = []
    for (let r = 0; r < 7; r++) col.push(map.get(addDays(first, c * 7 + r)) || null)
    out.push(col)
  }
  return out
}
