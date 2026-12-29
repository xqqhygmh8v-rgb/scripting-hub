const FILE = FileManager.appGroupDocumentsDirectory + "/Jide/usage.json"

export interface UsageDay {
  day: string
  calls: number
  tokensIn: number
  tokensOut: number
  cacheHit: number
}

type UsageFile = { days: UsageDay[] }

function todayKey(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

function load(): UsageFile {
  try {
    if (!FileManager.existsSync(FILE)) return { days: [] }
    const j = JSON.parse(FileManager.readAsStringSync(FILE))
    return { days: Array.isArray(j.days) ? j.days : [] }
  } catch {
    return { days: [] }
  }
}

function save(u: UsageFile): void {
  try {
    FileManager.writeAsStringSync(FILE, JSON.stringify({ days: u.days.slice(-60) }))
  } catch (e) {
    console.log("usage save failed: " + String(e))
  }
}

/** 记录一次模型调用的 token 用量（只本地统计，不上传） */
export function recordUsage(usage: any): void {
  if (!usage) return
  const u = load()
  const key = todayKey()
  let day = u.days.find(d => d.day === key)
  if (!day) {
    day = { day: key, calls: 0, tokensIn: 0, tokensOut: 0, cacheHit: 0 }
    u.days.push(day)
  }
  day.calls += 1
  day.tokensIn += Number(usage.prompt_tokens) || 0
  day.tokensOut += Number(usage.completion_tokens) || 0
  day.cacheHit += Number(usage.prompt_cache_hit_tokens) || 0
  save(u)
}

export function todayUsage(): UsageDay {
  const key = todayKey()
  return (
    load().days.find(d => d.day === key) ?? {
      day: key,
      calls: 0,
      tokensIn: 0,
      tokensOut: 0,
      cacheHit: 0,
    }
  )
}

export function totalUsage(): { calls: number; tokensIn: number; tokensOut: number } {
  return load().days.reduce(
    (a, d) => ({
      calls: a.calls + d.calls,
      tokensIn: a.tokensIn + d.tokensIn,
      tokensOut: a.tokensOut + d.tokensOut,
    }),
    { calls: 0, tokensIn: 0, tokensOut: 0 }
  )
}

function k(n: number): string {
  return n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n)
}

export function usageText(): string {
  const t = todayUsage()
  if (t.calls === 0) return "今天还没有调用模型"
  return `今天 ${t.calls} 次 · 输入 ${k(t.tokensIn)}（缓存命中 ${k(t.cacheHit)}）· 输出 ${k(t.tokensOut)}`
}

export function totalText(): string {
  const t = totalUsage()
  return `累计 ${t.calls} 次 · 输入 ${k(t.tokensIn)} · 输出 ${k(t.tokensOut)}`
}
