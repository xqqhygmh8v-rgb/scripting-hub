// Muse 用量面板（分享版）· 数据层：地址由用户粘贴，存钥匙串
import * as S from 'scripting'
export const VERSION = '1.3.0'
export type Entry = { when: number; usedPct: number; resetText: string; extraUsedPct?: number; extraLeftYi?: number; plan?: string }
export type Space = {
  capturedAt?: string
  cloud?: { usedBytes: number; totalBytes: number; categories: { label: string; bytes: number }[] }
  daily?: { date: string; chat: number; background: number; other: number; space?: number }[]
  hourlyToday?: { hour: number; chat: number; background: number; other: number; space?: number }[]
  media?: { imageCount: number; videoCount: number; imageBytesApprox: number; videoBytesApprox: number }
  activity?: { msgsToday?: number; activeDays?: number; goalsActive?: number; cronCount?: number; cronNextText?: string; spacesCount?: number; chatsCount?: number }
  totals?: { totalTokens: number; inputTokens: number; outputTokens: number; records: number;
    byCategory: { chat: number; background: number; other: number; space: number }; firstRecordAt?: string }
}
export type Payload = { current: Entry; history: Entry[]; space?: Space }
export type Hosting = 'blob' | 'gist'
export function fmtTokens(n?: number): string {
  if (n == null || !Number.isFinite(n)) return '—'
  if (n >= 1e8) return (n / 1e8).toFixed(2) + '亿'
  if (n >= 1e4) return (n / 1e4).toFixed(1) + '万'
  return String(Math.round(n))
}
export function fmtBytes(n?: number): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.max(0, Math.min(4, Math.floor(Math.log(Math.max(1, n)) / Math.log(1024))))
  return (n / 1024 ** i).toFixed(i === 0 ? 0 : 2) + ' ' + u[i]
}
const vault = (globalThis as any).Keychain ?? (S as any).Keychain
const SLOT = 'muse.panel.share.cache.v1'
const URL_SLOT = 'muse.panel.share.url.v1'
const HOSTING_SLOT = 'muse.panel.share.hosting.v1'
export function dataUrl(): string {
  try { return vault.get(URL_SLOT) || '' } catch { return '' }
}
export function saveDataUrl(url: string) {
  vault.set(URL_SLOT, url.trim())
  if (vault.get(URL_SLOT) !== url.trim()) throw Error('钥匙串不可用')
}
export function maskUrl(url: string): string {
  if (!url) return ''
  try {
    const u = new URL(url)
    const tail = url.slice(-4)
    return u.protocol + '//' + u.host + '/……' + tail
  } catch { return '……' + url.slice(-4) }
}
function vaultRemove(key: string) {
  try { if (typeof vault.remove === 'function') { vault.remove(key); return } } catch {}
  try { if (typeof vault.delete === 'function') { vault.delete(key); return } } catch {}
  try { vault.set(key, '') } catch {}
}
export function clearBinding() {
  vaultRemove(URL_SLOT)
  vaultRemove(SLOT)
}
export function hostingPref(): Hosting {
  try { return vault.get(HOSTING_SLOT) === 'gist' ? 'gist' : 'blob' } catch { return 'blob' }
}
export function saveHostingPref(h: Hosting) {
  try { vault.set(HOSTING_SLOT, h) } catch {}
}
// ---- 数据校验：不信任远端 JSON，清洗后才渲染（字段缺失不白屏）----
const num = (v: any, fallback?: number): number | undefined => {
  const n = typeof v === 'string' ? Number(v) : v
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback
}
const clampPct = (v: any): number => Math.max(0, Math.min(100, num(v, 0) ?? 0))
const str = (v: any): string | undefined => typeof v === 'string' && v.trim() ? v : undefined
function normEntry(raw: any): Entry | null {
  if (!raw || typeof raw !== 'object') return null
  const when = num(raw.when)
  if (when == null || raw.usedPct == null) return null
  return {
    when: when < 1e12 ? when * 1000 : when, // 兼容秒级时间戳
    usedPct: clampPct(raw.usedPct),
    resetText: str(raw.resetText) || '',
    extraUsedPct: raw.extraUsedPct == null ? undefined : clampPct(raw.extraUsedPct),
    extraLeftYi: raw.extraLeftYi == null ? undefined : num(raw.extraLeftYi),
    plan: str(raw.plan),
  }
}
function normSpace(raw: any): Space | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const s: Space = { capturedAt: str(raw.capturedAt) }
  if (raw.cloud && typeof raw.cloud === 'object') {
    s.cloud = {
      usedBytes: num(raw.cloud.usedBytes, 0) ?? 0,
      totalBytes: num(raw.cloud.totalBytes, 0) ?? 0,
      categories: (Array.isArray(raw.cloud.categories) ? raw.cloud.categories : [])
        .filter((c: any) => c && str(c.label))
        .map((c: any) => ({ label: String(c.label), bytes: num(c.bytes, 0) ?? 0 })),
    }
  }
  const dayRow = (d: any) => d && str(d.date) ? {
    date: String(d.date), chat: num(d.chat, 0) ?? 0, background: num(d.background, 0) ?? 0,
    other: num(d.other, 0) ?? 0, space: num(d.space, 0) ?? 0,
  } : null
  if (Array.isArray(raw.daily)) s.daily = raw.daily.map(dayRow).filter(Boolean)
  if (Array.isArray(raw.hourlyToday)) {
    s.hourlyToday = raw.hourlyToday
      .filter((h: any) => h && num(h.hour) != null)
      .map((h: any) => ({ hour: num(h.hour, 0) ?? 0, chat: num(h.chat, 0) ?? 0, background: num(h.background, 0) ?? 0, other: num(h.other, 0) ?? 0, space: num(h.space, 0) ?? 0 }))
      .sort((a: any, b: any) => a.hour - b.hour)
  }
  if (raw.media && typeof raw.media === 'object') {
    s.media = {
      imageCount: num(raw.media.imageCount, 0) ?? 0, videoCount: num(raw.media.videoCount, 0) ?? 0,
      imageBytesApprox: num(raw.media.imageBytesApprox, 0) ?? 0, videoBytesApprox: num(raw.media.videoBytesApprox, 0) ?? 0,
    }
  }
  if (raw.activity && typeof raw.activity === 'object') {
    const a = raw.activity
    s.activity = {
      msgsToday: num(a.msgsToday), activeDays: num(a.activeDays), goalsActive: num(a.goalsActive),
      cronCount: num(a.cronCount), cronNextText: str(a.cronNextText),
      spacesCount: num(a.spacesCount), chatsCount: num(a.chatsCount),
    }
  }
  if (raw.totals && typeof raw.totals === 'object') {
    const t = raw.totals, bc = t.byCategory || {}
    s.totals = {
      totalTokens: num(t.totalTokens, 0) ?? 0, inputTokens: num(t.inputTokens, 0) ?? 0,
      outputTokens: num(t.outputTokens, 0) ?? 0, records: num(t.records, 0) ?? 0,
      byCategory: { chat: num(bc.chat, 0) ?? 0, background: num(bc.background, 0) ?? 0, other: num(bc.other, 0) ?? 0, space: num(bc.space, 0) ?? 0 },
      firstRecordAt: str(t.firstRecordAt),
    }
  }
  return s
}
export function normalizePayload(raw: any): Payload {
  if (!raw || typeof raw !== 'object') throw Error('数据格式不对')
  const current = normEntry(raw.current)
  if (!current) throw Error('数据缺少 current 字段，确认 Muse 已按提示词同步')
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .map(normEntry).filter(Boolean) as Entry[]
  return { current, history, space: normSpace(raw.space) }
}
export function cached(): Payload | null {
  try {
    const raw = JSON.parse(vault.get(SLOT) || 'null')
    return raw ? normalizePayload(raw) : null
  } catch { return null }
}
export async function fetchUsage(): Promise<Payload> {
  const request = (S as any).fetch ?? globalThis.fetch
  const url = dataUrl()
  if (!url) throw Error('还没填写数据地址')
  const res = await request(url + (url.includes('?') ? '&' : '?') + 't=' + Date.now(), {
    signal: (globalThis as any).AbortSignal?.timeout?.(8000),
  })
  if (!res.ok) throw Error('拉不到用量数据（HTTP ' + res.status + '）')
  const data = normalizePayload(await res.json())
  try { vault.set(SLOT, JSON.stringify(data)) } catch {}
  return data
}
// 数据是否过期：同步是每小时一次，超过 2 小时视为过期
export function isStale(data: Payload, fetchFailed = false): boolean {
  return fetchFailed || Date.now() - data.current.when > 2 * 3600_000
}
// 下一次刷新：对齐整点同步后 5 分钟（同步锚点未知时最多等约 65 分钟，手动刷新随时可用）
export function nextReloadDate(): Date {
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 5, 0)
  if (next.getTime() - now.getTime() < 5 * 60_000) next.setHours(next.getHours() + 1)
  return next
}
export function resetCountdown(text: string): string {
  const m = /([A-Z][a-z]{2}) (\d+) at (\d+):(\d+) (AM|PM)/.exec(text || '')
  if (!m) return text || ''
  const months: Record<string, number> = { Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11 }
  const now = new Date()
  let hour = Number(m[3]) % 12 + (m[5] === 'PM' ? 12 : 0)
  let target = new Date(now.getFullYear(), months[m[1]], Number(m[2]), hour, Number(m[4]))
  if (target.getTime() < now.getTime() - 86400000) target = new Date(now.getFullYear() + 1, months[m[1]], Number(m[2]), hour, Number(m[4]))
  const diff = target.getTime() - now.getTime()
  if (diff <= 0) return '即将重置'
  const d = Math.floor(diff / 86400000), h = Math.floor(diff % 86400000 / 3600000), min = Math.floor(diff % 3600000 / 60000)
  return d > 0 ? d + '天' + h + '小时后重置' : h > 0 ? h + '小时' + min + '分后重置' : min + '分钟后重置'
}
export function dailyBars(history: Entry[]): { label: string; pct: number }[] {
  const byDay = new Map<string, number>()
  for (const e of history || []) {
    const d = new Date(e.when)
    const key = (d.getMonth() + 1) + '/' + d.getDate()
    byDay.set(key, Math.max(byDay.get(key) || 0, e.usedPct))
  }
  return Array.from(byDay.entries()).slice(-7).map(([label, pct]) => ({ label, pct }))
}
