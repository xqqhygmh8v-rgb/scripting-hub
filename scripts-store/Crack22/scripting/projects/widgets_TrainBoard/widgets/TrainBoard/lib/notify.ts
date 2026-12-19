/**
 * 本地通知（不登录、不抢票）：
 *  1. 发车前 N 分钟提醒（CalendarNotificationTrigger 或 TimeIntervalNotificationTrigger）
 *  2. 偏好席别「有票/张数增加」时提醒（同步时立即发；也可用发车前 leadMin 的前置检查）
 *
 * 可行性说明（文档确认）：
 *   - Notification 是全局对象；Notification.schedule({ title, body, trigger, ... }) 返回 Promise。
 *   - TimeIntervalNotificationTrigger({ timeInterval, repeats: false }) 可在 N 秒后触发。
 *   - Notification.getAllPendingsOfCurrentScript() / removeAllPendingsOfCurrentScript() 管理本脚本的通知。
 *   - 后台主动抓取不可行（iOS 不会让脚本常驻）；所以「有票提醒」靠你在每次打开/同步时检查，
 *     或者用「发车前 N 分钟」的定时通知。
 */

import { T, seatLabelText, type Lang } from "./i18n"

export type NotifyKind = "depart" | "ticket"

export interface DepartReminder {
  code: string
  departTs: number     // 发车时间戳 ms
  body: string
}

export interface NotifyResult {
  ok: boolean
  scheduled: number
  message: string
}

function hasNotify(): boolean {
  return typeof (globalThis as any).Notification !== "undefined" && typeof (globalThis as any).Notification?.schedule === "function"
}

export async function clearPending(): Promise<void> {
  try {
    const N = (globalThis as any).Notification
    if (N && typeof N.removeAllPendingsOfCurrentScript === "function") {
      await N.removeAllPendingsOfCurrentScript()
    }
  } catch { /* ignore */ }
}

/** 安排「发车前 N 分钟」提醒。返回安排了几条 */
export async function scheduleDepartReminders(items: DepartReminder[], beforeMin: number, now: number, lang: Lang = "zh-Hans"): Promise<NotifyResult> {
  if (!hasNotify()) return { ok: false, scheduled: 0, message: T(lang, "n.unsupported") }
  if (!beforeMin || beforeMin <= 0) return { ok: true, scheduled: 0, message: T(lang, "n.off") }
  const N = (globalThis as any).Notification
  const Trig = (globalThis as any).TimeIntervalNotificationTrigger
  let count = 0
  for (const it of items) {
    const fireAt = it.departTs - beforeMin * 60000
    const sec = Math.round((fireAt - now) / 1000)
    if (sec < 5) continue   // 已经过了 / 太近，不安排
    try {
      await N.schedule({
        title: T(lang, "n.departTitle", { code: it.code }),
        body: it.body,
        sound: undefined,
        interruptionLevel: "timeSensitive",
        userInfo: { kind: "depart", code: it.code },
        trigger: typeof Trig === "function" ? new Trig({ timeInterval: sec, repeats: false }) : null,
      })
      count++
    } catch (e) {
      return { ok: false, scheduled: count, message: T(lang, "n.schedFail", { e: String((e as any)?.message ?? e) }) }
    }
  }
  return { ok: true, scheduled: count, message: count ? T(lang, "n.scheduled", { n: count }) : T(lang, "n.none") }
}

/** 「有票」提醒：同步后发现偏好席别从无到有（或张数变多）时立即通知一次 */
export async function notifyTicketAvailable(text: string, lang: Lang = "zh-Hans"): Promise<NotifyResult> {
  if (!hasNotify()) return { ok: false, scheduled: 0, message: T(lang, "n.unsupported") }
  try {
    const N = (globalThis as any).Notification
    await N.schedule({
      title: T(lang, "n.ticketTitle"),
      body: text,
      interruptionLevel: "timeSensitive",
      userInfo: { kind: "ticket" },
      trigger: null,
    })
    return { ok: true, scheduled: 1, message: T(lang, "n.ticketSent") }
  } catch (e) {
    return { ok: false, scheduled: 0, message: T(lang, "n.notifyFail", { e: String((e as any)?.message ?? e) }) }
  }
}

/** 比较两份快照里偏好席别的票量：返回「从无到有 / 变多」的车次描述（最多 limit 条） */
export function ticketAppeared(prev: any, next: any, preferred: string, limit = 3, lang: Lang = "zh-Hans"): string[] {
  const out: string[] = []
  const count = (t: any): number => {
    const v = t?.seats?.[preferred]
    if (!v) return 0
    if (v.status === "num") return v.count
    if (v.status === "many") return 20
    return 0
  }
  const prevMap = new Map<string, number>()
  for (const t of prev?.trains ?? []) prevMap.set(`${t.code}|${t.depart}`, count(t))
  for (const t of next?.trains ?? []) {
    const k = `${t.code}|${t.depart}`
    const before = prevMap.get(k) ?? 0
    const after = count(t)
    if (after > before && after > 0) {
      const val = after >= 20 ? T(lang, "seat.many") : T(lang, "n.seats", { n: after })
      out.push(`${t.code} ${t.depart} ${t.fromStation}→${t.toStation} ${seatLabelText(lang, preferred, true)} ${val}`)
      if (out.length >= limit) break
    }
  }
  return out
}
