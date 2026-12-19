/**
 * 纯逻辑：时间工具（全部以 Asia/Shanghai UTC+8 计算，不依赖设备时区）
 */

import { T, weekdayText, monthShort, type Lang } from "./i18n"


export const CST_OFFSET_MS = 8 * 3600 * 1000

export const pad2 = (n: number) => (n < 10 ? "0" + n : "" + n)

/** 给定时间戳，返回上海时区的 yyyy-MM-dd */
export function cstDate(now: number): string {
  return new Date(now + CST_OFFSET_MS).toISOString().slice(0, 10)
}

/** 给定时间戳，返回上海时区的 HH:mm */
export function cstTime(now: number): string {
  return new Date(now + CST_OFFSET_MS).toISOString().slice(11, 16)
}

/** 给定时间戳，返回上海时区的 HH:mm:ss */
export function cstClock(now: number): string {
  return new Date(now + CST_OFFSET_MS).toISOString().slice(11, 19)
}

/** 日期字符串加 n 天 */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number)
  const t = Date.UTC(y, m - 1, d) + n * 86400000
  const dt = new Date(t)
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`
}

/** b - a 的天数差（按日历日） */
export function dayDiff(a: string, b: string): number {
  const pa = a.split("-").map(Number)
  const pb = b.split("-").map(Number)
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
}

export function isValidDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function isValidTime(s: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
}

/** 某天 HH:mm（上海时间）对应的 Unix 毫秒。兼容 24:xx 之类的异常值（按次日算）。 */
export function cstTimestamp(date: string, hhmm: string): number {
  const [y, m, d] = date.split("-").map(Number)
  const [hh, mm] = (hhmm || "00:00").split(":").map(Number)
  return Date.UTC(y, m - 1, d, hh - 8, mm || 0, 0)
}

export function dowOf(date: string): number {
  const [y, m, d] = date.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** 周一…周日 / Mon… / 月…（默认简体） */
export function weekdayOf(date: string, lang: Lang = "zh-Hans"): string {
  return weekdayText(lang, dowOf(date))
}

/** 12月20日 周日 / Dec 20 Sun / 12月20日 日 */
export function cnDate(date: string, lang: Lang = "zh-Hans"): string {
  const [y, m, d] = date.split("-").map(Number)
  return T(lang, "date.cn", { m, d, mon: monthShort(m - 1), wd: weekdayText(lang, dowOf(date)) })
}

/** 12.20 */
export function shortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number)
  return `${pad2(m)}.${pad2(d)}`
}

/** 相对今天：今天 / 明天 / 后天 / 昨天 / 12.22 周二（语言相关） */
export function dayLabel(date: string, today: string, lang: Lang = "zh-Hans"): string {
  const diff = dayDiff(today, date)
  if (diff === 0) return T(lang, "date.today")
  if (diff === 1) return T(lang, "date.tomorrow")
  if (diff === 2) return T(lang, "date.after")
  if (diff === -1) return T(lang, "date.yesterday")
  return `${shortDate(date)} ${weekdayOf(date, lang)}`
}
