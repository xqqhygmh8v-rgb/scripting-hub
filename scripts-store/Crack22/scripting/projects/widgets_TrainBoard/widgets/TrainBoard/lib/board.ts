/**
 * 组件的「舞台模型」：把快照变成三尺寸要画的东西。
 * 纯函数，不触碰 Widget/Canvas，便于测试和预览。
 */

import type { Snapshot } from "./store"
import type { SeatKey, Train } from "./seats"
import { hasAnyTicket, hasTicket, summaryCells, seatLabel, seatName, type SeatCell } from "./seats"
import { cstDate, cstClock, cstTimestamp, dayDiff, dayLabel, cnDate, shortDate, weekdayOf } from "./time"
import { T, type Lang } from "./i18n"

export interface BoardRow {
  train: Train
  depart: string
  arrive: string
  code: string
  fromStation: string
  toStation: string
  seats: SeatCell[]          // 最多 2 个（偏好席别优先）
  live: boolean              // 偏好席别有票
  anyTicket: boolean
  waitlist: boolean
  soldOut: boolean
  departed: boolean          // 已过发车时间
}

export interface BoardModel {
  status: "empty" | "stale" | "ok" | "departed"
  route: string
  fromName: string
  toName: string
  date: string
  dateText: string           // 今天 12.20 周日
  syncedAt: number
  syncedText: string         // 20:44
  clockText: string          // 20:50:12
  next: BoardRow | null
  nextInMin: number | null
  nextCountdown: string      // 「26 分钟后发车」
  mediumRows: BoardRow[]
  largeRows: BoardRow[]
  ticker: string
  notice: string
  /** 快照是否已跨天（过期） */
  expired: boolean
  preferred: SeatKey
}

export function toRow(t: Train, now: number, preferred: SeatKey, date: string, showWaitlist: boolean, lang: Lang = "zh-Hans"): BoardRow {
  const waitText = T(lang, "seat.wait")
  const cells = summaryCells(t, preferred, 2, lang).map(c => {
    if (!showWaitlist && c.status === "none" && c.text === waitText) return { ...c, text: T(lang, "seat.none") }
    return c
  })
  const depTs = cstTimestamp(date, t.depart)
  return {
    train: t,
    depart: t.depart,
    arrive: t.arrive,
    code: t.code,
    fromStation: t.fromStation,
    toStation: t.toStation,
    seats: cells,
    live: hasTicket(t, preferred),
    anyTicket: hasAnyTicket(t),
    waitlist: t.waitlist,
    soldOut: t.soldOut,
    departed: depTs < now,
  }
}

/** 找到「下一趟」：发车时间 > now 的第一趟；若今日全部已开走则 row=null 且 departedAll=true */
export function pickNext(rows: BoardRow[], now: number, date: string): { row: BoardRow | null; inMin: number | null; departedAll: boolean } {
  let best: BoardRow | null = null
  let bestTs = Infinity
  for (const r of rows) {
    const ts = cstTimestamp(date, r.depart)
    if (ts > now && ts < bestTs) {
      best = r
      bestTs = ts
    }
  }
  if (best) return { row: best, inMin: Math.max(0, Math.round((bestTs - now) / 60000)), departedAll: false }
  if (dayDiff(date, cstDate(now)) <= 0 && rows.length > 0) return { row: null, inMin: null, departedAll: true }
  return { row: null, inMin: null, departedAll: false }
}

export function countdownText(inMin: number | null, lang: Lang = "zh-Hans"): string {
  if (inMin === null) return ""
  if (inMin <= 0) return T(lang, "w.soon")
  const h = Math.floor(inMin / 60)
  const m = inMin % 60
  if (lang === "en") {
    if (inMin < 60) return `${inMin} min to go`
    return m === 0 ? `${h} hr to go` : `${h} hr ${m} min to go`
  }
  if (lang === "ja") {
    if (inMin < 60) return `${inMin} 分後`
    return m === 0 ? `${h} 時間後` : `${h} 時間 ${m} 分後`
  }
  if (inMin < 60) return `${inMin} ${T(lang, "w.depMins")}`
  return m === 0 ? `${h} ${T(lang, "w.depHours")}` : `${h} 小时 ${m} ${T(lang, "w.depMins")}`.replace("小时", lang === "zh-Hant" ? "小時" : "小时")
}

export function seatShort(k: SeatKey, lang: Lang = "zh-Hans"): string {
  return seatLabel(k, lang)
}

/** 底部走马灯：根据数据给一句提示（静态） */
export function buildTicker(rows: BoardRow[], preferred: SeatKey, now: number, date: string, lang: Lang = "zh-Hans"): string {
  const next = rows.find(r => !r.departed)
  if (next) {
    const inMin = Math.round((cstTimestamp(date, next.depart) - now) / 60000)
    if (next.live) return T(lang, "tick.live", { code: next.code, depart: next.depart })
    if (inMin <= 20) return T(lang, "tick.soon", { code: next.code, depart: next.depart })
  }
  const liveCount = rows.filter(r => r.live).length
  if (liveCount > 0) return T(lang, "tick.count", { n: rows.length, k: liveCount, seat: seatName(preferred, lang) })
  if (rows.length === 0) return T(lang, "w.empty")
  if (rows.every(r => r.waitlist)) return T(lang, "tick.waitAll")
  return T(lang, "tick.soldAll")
}

export function formatSyncedTime(ts: number): string {
  return cstClock(ts).slice(0, 5)
}

export function buildBoardModel(snapshot: Snapshot | null, now: number, opts?: { maxRows?: number; showWaitlist?: boolean }, lang: Lang = "zh-Hans"): BoardModel {
  const maxRows = opts?.maxRows ?? 6
  const showWaitlist = opts?.showWaitlist !== false
  const clockText = cstClock(now)
  const today = cstDate(now)
  const emptyText = T(lang, "w.empty")
  if (!snapshot) {
    return {
      status: "empty",
      route: "— → —",
      fromName: "—",
      toName: "—",
      date: today,
      dateText: `${cnDate(today, lang)}`,
      syncedAt: 0,
      syncedText: "--:--",
      clockText,
      next: null,
      nextInMin: null,
      nextCountdown: "",
      mediumRows: [],
      largeRows: [],
      ticker: emptyText,
      notice: emptyText,
      expired: false,
      preferred: "second",
    }
  }
  const preferred = snapshot.preferred
  const rows = snapshot.trains.map(t => toRow(t, now, preferred, snapshot.date, showWaitlist, lang))
  const { row, inMin, departedAll } = pickNext(rows, now, snapshot.date)
  const crossDay = dayDiff(snapshot.date, today) > 0
  // 快照「新鲜」判定：同一天内、且不超过 10 分钟 → 不提示；超过 10 分钟提示「数据较旧」；跨天提示「快照已过期」
  const stale = crossDay || now - snapshot.syncedAt > 10 * 60 * 1000
  const upcoming = rows.filter(r => !r.departed)
  const mediumSource = upcoming.length ? upcoming : rows
  const mediumRows = mediumSource.slice(0, 3)
  const largeRows = rows.slice(0, maxRows)
  const wd = weekdayOf(snapshot.date, lang)
  const dateText = lang === "en" || lang === "ja"
    ? `${dayLabel(snapshot.date, today, lang)} ${shortDate(snapshot.date)} ${wd}`
    : `${dayLabel(snapshot.date, today, lang)} ${shortDate(snapshot.date)} ${wd}`
  return {
    status: departedAll ? "departed" : "ok",
    route: `${snapshot.fromName} → ${snapshot.toName}`,
    fromName: snapshot.fromName,
    toName: snapshot.toName,
    date: snapshot.date,
    dateText,
    syncedAt: snapshot.syncedAt,
    syncedText: formatSyncedTime(snapshot.syncedAt),
    clockText,
    next: row,
    nextInMin: inMin,
    nextCountdown: row ? countdownText(inMin, lang) : (departedAll ? T(lang, "w.lastDeparted") : "—"),
    mediumRows,
    largeRows,
    ticker: buildTicker(rows, preferred, now, snapshot.date, lang),
    notice: stale
      ? (crossDay ? T(lang, "w.notice.expired") : T(lang, "w.notice.stale", { t: formatSyncedTime(snapshot.syncedAt) }))
      : "",
    expired: crossDay,
    preferred,
  }
}
