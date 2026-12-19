/**
 * 同步流程（主脚本用）：查询 → 过滤 → 存快照 → 可选通知
 * 纯逻辑，可测试；不触碰 UI。
 */

import { queryTickets, type Transport, type Station } from "./api"
import { filterTrains, QueryError, type SeatKey, type TrainQuery } from "./seats"
import { cstDate, cstTime, cstTimestamp, dayLabel, shortDate } from "./time"
import {
  buildSnapshot, expandStationCache, loadSnapshot, loadStationCache, saveSnapshot, saveStationCache, resolveDate,
  type Prefs, type Snapshot,
} from "./store"
import { scheduleDepartReminders, notifyTicketAvailable, ticketAppeared, clearPending } from "./notify"
import { T, currentLang, type Lang } from "./i18n"

export interface SyncResult {
  ok: boolean
  snapshot?: Snapshot
  error?: string
  errorCode?: string
  total?: number
  filtered?: number
  notify?: string
}

/** 请求前的本地校验：站名空 / 相同 / 日期不合法 */
export function validatePrefs(prefs: Prefs, now: number, lang: Lang = currentLang()): string | null {
  if (!prefs.from.trim() || !prefs.to.trim()) return T(lang, "err.stationEmpty")
  const f = normalizeStationInput(prefs.from), t = normalizeStationInput(prefs.to)
  if (f && t && f === t) return T(lang, "err.sameStation")
  if (prefs.fromCode && prefs.fromCode === prefs.toCode) return T(lang, "err.sameStation")
  const date = resolveDate(prefs, now)
  if (date < cstDate(now)) return T(lang, "err.pastDate")
  return null
}

export interface SyncOptions {
  transport?: Transport
  now?: number
  /** 测试时禁用通知副作用 */
  quiet?: boolean
}

/** 发车前提醒：偏好席别有票、且离发车 >= beforeMin 的最近 3 趟 */
export function departReminderItems(snap: Snapshot, beforeMin: number, now: number, lang: Lang = currentLang()): { code: string; departTs: number; body: string }[] {
  const out: { code: string; departTs: number; body: string }[] = []
  const list = snap.trains
    .map(t => ({ t, ts: cstTimestamp(snap.date, t.depart) }))
    .filter(x => x.ts - beforeMin * 60000 > now)
    .sort((a, b) => a.ts - b.ts)
    .slice(0, 3)
  for (const { t, ts } of list) {
    const v = t.seats[snap.preferred]
    const has = v && (v.status === "num" || v.status === "many")
    if (!has) continue
    out.push({
      code: t.code,
      departTs: ts,
      body: T(lang, "n.departBody", {
        day: dayLabel(snap.date, cstDate(now), lang), date: shortDate(snap.date),
        from: t.fromStation, to: t.toStation, code: t.code, depart: t.depart, min: beforeMin,
      }),
    })
  }
  return out
}

/** 同步：查 12306 → 过滤 → 存快照 → 通知 */
export async function sync(prefs: Prefs, opt: SyncOptions = {}): Promise<SyncResult> {
  const now = opt.now ?? Date.now()
  const bad = validatePrefs(prefs, now)
  if (bad) return { ok: false, error: bad, errorCode: "prefs" }
  const date = resolveDate(prefs, now)
  const prev = loadSnapshot()
  let q: TrainQuery & { stations: Station[] }
  const lang = currentLang()
  try {
    const cached = expandStationCache(loadStationCache())
    q = await queryTickets({ from: normalizeStationInput(prefs.from), to: normalizeStationInput(prefs.to), date, transport: opt.transport, cachedStations: cached as any })
    if (q.stations && q.stations.length >= 500) saveStationCache(q.stations)
  } catch (e) {
    if (e instanceof QueryError) return { ok: false, error: e.message, errorCode: e.code }
    return { ok: false, error: T(lang, "err.syncFail", { msg: String((e as any)?.message ?? e) }), errorCode: "unknown" }
  }
  const filtered = filterTrains(q.trains, {
    favorites: prefs.favorites,
    timeFrom: prefs.timeFrom,
    timeTo: prefs.timeTo,
  })
  const snap = buildSnapshot(q, filtered, q.trains.length, prefs, now)
  saveSnapshot(snap)
  // 保存解析后的电报码到偏好（下次直接显示）
  const fs = q.stations.find(s => s.name === q.fromName)
  const ts = q.stations.find(s => s.name === q.toName)
  if (fs) prefs.fromCode = fs.code
  if (ts) prefs.toCode = ts.code
  let notify: string | undefined
  if (!opt.quiet) {
    try {
      const notes: string[] = []
      if (prefs.notifyBeforeMin > 0) {
        const items = departReminderItems(snap, prefs.notifyBeforeMin, now, lang)
        await clearPending()
        const res = await scheduleDepartReminders(items, prefs.notifyBeforeMin, now, lang)
        notes.push(res.message)
      }
      if (prefs.notifyOnTicket) {
        const appeared = ticketAppeared(prev, snap, prefs.preferred, 3, lang)
        if (appeared.length) {
          const r = await notifyTicketAvailable(appeared.join("\n"), lang)
          notes.push(r.message)
        }
      }
      notify = notes.join(lang === "zh-Hans" || lang === "zh-Hant" ? "；" : " · ") || undefined
    } catch (e) {
      notify = T(lang, "n.notifyFail", { e: String((e as any)?.message ?? e) })
    }
  }
  return { ok: true, snapshot: snap, total: q.trains.length, filtered: filtered.length, notify }
}

export interface StationSuggestion {
  name: string
  code: string
}

/** 站名联想（主脚本输入框用；从缓存的车站表取，没有则返回空） */
export function suggestStations(input: string, limit = 8): StationSuggestion[] {
  const list = expandStationCache(loadStationCache()) ?? []
  const k = input.trim().replace(/站$/, "")
  if (!k || list.length === 0) return []
  const out: StationSuggestion[] = []
  for (const s of list as any[]) {
    const hit = s.name === k || s.city === k || s.name.startsWith(k) || s.city.startsWith(k) || s.pinyin.startsWith(k.toLowerCase())
    if (hit) out.push({ name: s.name, code: s.code })
    if (out.length >= limit) break
  }
  return out
}

/** 从输入框文本解析收藏车次：逗号/空格/顿号分隔，最多 20 个 */
export function parseFavorites(text: string): string[] {
  return Array.from(new Set(
    String(text ?? "").split(/[\s,，、;；]+/).map(s => s.trim().toUpperCase()).filter(s => /^[A-Z]?\d{1,5}$/.test(s) || /^[\u4e00-\u9fa5]{2,6}$/.test(s)),
  )).slice(0, 20)
}

export function favoritesText(list: string[]): string {
  return list.join(" ")
}

export function normalizeStationInput(s: string): string {
  return String(s ?? "").trim().replace(/[（(].*?[)）]/g, "").replace(/\s+/g, "")
}

export type { SeatKey, Prefs }
