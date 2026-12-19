/**
 * 偏好与快照（Storage，全局对象；不用 Keychain，本工具没有任何密钥）
 *
 * 键名带版本号；组件与主脚本共用同一份私有存储域（同一脚本的 widget 扩展可读）。
 */

import type { SeatKey, Train } from "./seats"
import type { Station } from "./api"
import { SEAT_KEYS, QueryError } from "./seats"
import { cstDate, isValidDate, isValidTime } from "./time"

export const K_PREFS = "trainboard.prefs.v1"
export const K_SNAPSHOT = "trainboard.snapshot.v1"
export const K_STATIONS = "trainboard.stations.v1"

export type DisplayMode = "auto" | "led" | "paper"

export interface Prefs {
  from: string            // 出发站（显示用，可含电报码）
  fromCode?: string
  to: string
  toCode?: string
  dateMode: "today" | "tomorrow" | "custom"
  customDate: string      // dateMode=custom 时用
  favorites: string[]     // 车次号或站名，多个以逗号/空格分隔
  timeFrom: string        // "" 或 HH:mm
  timeTo: string
  preferred: SeatKey      // 偏好席别（用于高亮、排序、通知）
  displayMode: DisplayMode
  notifyBeforeMin: number // 发车前 N 分钟提醒；0 = 关闭
  notifyOnTicket: boolean // 偏好席别出现有票时提醒
  notifyLeadMin: number   // 偏好席别变成有票时提前 N 分钟查（0 = 立即）
  showWaitlist: boolean   // 组件里无票时显示「候补」
  maxRows: number         // 大号最多几行（4..8）
}

export const DEFAULT_PREFS: Prefs = {
  from: "",
  to: "",
  dateMode: "today",
  customDate: "",
  favorites: [],
  timeFrom: "",
  timeTo: "",
  preferred: "second",
  displayMode: "auto",
  notifyBeforeMin: 30,
  notifyOnTicket: false,
  notifyLeadMin: 0,
  showWaitlist: true,
  maxRows: 6,
}

function str(v: any, d: string): string {
  return typeof v === "string" ? v : d
}

export function sanitizePrefs(raw: any): Prefs {
  const p = { ...DEFAULT_PREFS }
  if (!raw || typeof raw !== "object") return p
  p.from = str(raw.from, p.from)
  p.to = str(raw.to, p.to)
  p.fromCode = str(raw.fromCode, "")
  p.toCode = str(raw.toCode, "")
  p.dateMode = raw.dateMode === "tomorrow" || raw.dateMode === "custom" ? raw.dateMode : "today"
  p.customDate = isValidDate(str(raw.customDate, "")) ? raw.customDate : ""
  p.favorites = Array.isArray(raw.favorites)
    ? raw.favorites.filter((x: any) => typeof x === "string" && x.trim()).map((x: string) => x.trim()).slice(0, 20)
    : []
  p.timeFrom = isValidTime(str(raw.timeFrom, "")) ? raw.timeFrom : ""
  p.timeTo = isValidTime(str(raw.timeTo, "")) ? raw.timeTo : ""
  p.preferred = SEAT_KEYS.includes(raw.preferred) ? raw.preferred : "second"
  p.displayMode = raw.displayMode === "led" || raw.displayMode === "paper" ? raw.displayMode : "auto"
  p.notifyBeforeMin = clampInt(raw.notifyBeforeMin, 0, 720, DEFAULT_PREFS.notifyBeforeMin)
  p.notifyOnTicket = !!raw.notifyOnTicket
  p.notifyLeadMin = clampInt(raw.notifyLeadMin, 0, 60, 0)
  p.showWaitlist = raw.showWaitlist !== false
  p.maxRows = clampInt(raw.maxRows, 4, 8, 6)
  return p
}

function clampInt(v: any, lo: number, hi: number, d: number): number {
  const n = typeof v === "number" ? Math.round(v) : parseInt(String(v ?? ""), 10)
  if (!isFinite(n)) return d
  return Math.max(lo, Math.min(hi, n))
}

export function loadPrefs(): Prefs {
  try {
    return sanitizePrefs(Storage.get(K_PREFS))
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function savePrefs(p: Prefs): boolean {
  try {
    return Storage.set(K_PREFS, p)
  } catch {
    return false
  }
}

/** 偏好 → 实际查询日期（今天/明天/自定义） */
export function resolveDate(prefs: Prefs, now: number): string {
  const today = cstDate(now)
  if (prefs.dateMode === "today") return today
  if (prefs.dateMode === "tomorrow") {
    const [y, m, d] = today.split("-").map(Number)
    return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
  }
  return isValidDate(prefs.customDate) ? prefs.customDate : today
}

export interface Snapshot {
  version: 1
  /** 查询参数 */
  date: string
  fromCode: string
  toCode: string
  fromName: string
  toName: string
  /** 同步时间（ms） */
  syncedAt: number
  /** 同步时应用的过滤条件（组件按这个展示） */
  favorites: string[]
  timeFrom: string
  timeTo: string
  preferred: SeatKey
  /** 过滤后的车次（已按发车时间排序） */
  trains: Train[]
  /** 原始查到的总趟数（过滤前） */
  totalBeforeFilter: number
  /** 来自哪次请求 */
  source: "live"
}

export function buildSnapshot(q: { date: string; fromCode: string; toCode: string; fromName: string; toName: string; trains: Train[] }, filtered: Train[], totalBeforeFilter: number, prefs: Prefs, now: number): Snapshot {
  return {
    version: 1,
    date: q.date,
    fromCode: q.fromCode,
    toCode: q.toCode,
    fromName: q.fromName,
    toName: q.toName,
    syncedAt: now,
    favorites: prefs.favorites.slice(0, 20),
    timeFrom: prefs.timeFrom,
    timeTo: prefs.timeTo,
    preferred: prefs.preferred,
    trains: filtered.slice(0, 60),   // 12306 单次查询一般 < 80 趟；60 足够覆盖大号 8 行 + 中号 3 行 + 通知
    totalBeforeFilter,
    source: "live",
  }
}

export function loadSnapshot(): Snapshot | null {
  try {
    const s = Storage.get(K_SNAPSHOT) as any
    if (!s || typeof s !== "object" || s.version !== 1) return null
    if (!isValidDate(s.date) || !Array.isArray(s.trains)) return null
    if (typeof s.syncedAt !== "number") return null
    return s as Snapshot
  } catch {
    return null
  }
}

export function saveSnapshot(s: Snapshot): boolean {
  try {
    return Storage.set(K_SNAPSHOT, s)
  } catch {
    return false
  }
}

export function loadStationCache(): any[] | undefined {
  try {
    const v = Storage.get(K_STATIONS)
    return Array.isArray(v) ? (v as any[]) : undefined
  } catch {
    return undefined
  }
}

export function saveStationCache(list: any[]) {
  try {
    // 只存必要字段，压缩体积（约 2700 条 × 40 字节）
    Storage.set(K_STATIONS, list.map(s => [s.code, s.name, s.pinyin, s.short, s.city]))
  } catch {
    /* ignore */
  }
}

export function expandStationCache(tuples: any[] | undefined): Station[] | undefined {
  if (!Array.isArray(tuples) || !tuples.length) return undefined
  return tuples
    .filter(t => Array.isArray(t) && t.length >= 5)
    .map(t => ({ code: t[0], name: t[1], pinyin: t[2], short: t[3], city: t[4] }))
}

export function describeError(e: unknown): string {
  if (e instanceof QueryError) return e.message
  const m = (e as any)?.message
  return m ? String(m) : "未知错误"
}
