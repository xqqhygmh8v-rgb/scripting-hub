import { Notification } from "scripting"
import { Item, Settings } from "./types"
import { draftOffsetsFor, draftOffsetsOf, MAX_REMINDER_MINUTES } from "./reminder-draft"

export function fmtDue(ts: number | null, endTs?: number | null, allDay = false, now = new Date()): string {
  if (ts == null) return ""
  const d = new Date(ts)
  // 全天结束值是排他的；是否跨年以实际显示的最后一天为准。
  const end = endTs != null && endTs > ts ? new Date(endTs - (allDay ? 1 : 0)) : d
  const showYear = d.getFullYear() !== now.getFullYear() || end.getFullYear() !== d.getFullYear()
  const label = (date: Date) => allDay
    ? `${showYear ? date.getFullYear() + '年' : ''}${date.getMonth()+1}月${date.getDate()}日`
    : `${showYear ? date.getFullYear() + '/' : ''}${date.getMonth()+1}/${date.getDate()}`
  if (allDay) {
    const start = label(d)
    if (endTs != null && endTs > ts) {
      const last = end
      if (last.getFullYear() !== d.getFullYear() || last.getMonth() !== d.getMonth() || last.getDate() !== d.getDate()) return `${start}–${label(last)} 全天`
    }
    return `${start} 全天`
  }
  const hh = d.getHours() < 10 ? "0" + d.getHours() : String(d.getHours())
  const mm = d.getMinutes() < 10 ? "0" + d.getMinutes() : String(d.getMinutes())
  const endSuffix = (() => {
    if (endTs == null || endTs <= ts) return ""
    const e = new Date(endTs)
    const eh = e.getHours() < 10 ? "0" + e.getHours() : String(e.getHours())
    const em = e.getMinutes() < 10 ? "0" + e.getMinutes() : String(e.getMinutes())
    const sameDate =
      e.getFullYear() === d.getFullYear() && e.getMonth() === d.getMonth() && e.getDate() === d.getDate()
    return sameDate ? `–${eh}:${em}` : `–${label(e)} ${eh}:${em}`
  })()
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  if (!showYear && sameDay) return `今天 ${hh}:${mm}${endSuffix}`
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  if (
    !showYear && d.getFullYear() === tomorrow.getFullYear() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getDate() === tomorrow.getDate()
  ) {
    return `明天 ${hh}:${mm}${endSuffix}`
  }
  return `${label(d)} ${hh}:${mm}${endSuffix}`
}

export { kindLabel, kindIcon } from "./kinds"

export interface ReminderPreflightEntry {
  item: Item
  dueAt: number
  offsets: number[]
  fireTimes: number[]
}

/** 纯逻辑全量预检：任何活动条目非法均在访问/清空通知队列前失败。
 * 保留旧合法小数分钟行为；新数组的整数分钟约束由 offsetsFor 校验。
 * 即使触发时间已经过去也验证 Date，不能靠后续跳过掩盖坏数据。 */
export function preflightReminders(items: readonly Item[], settings: Settings): ReminderPreflightEntry[] {
  const plan: ReminderPreflightEntry[] = []
  for (const source of items) {
    if (source.done || source.dueAt == null) continue
    let context = `预检条目「${source.title}」(${source.id}) 的到期时间`
    try {
      const dueAt = source.dueAt
      if (typeof dueAt !== "number" || !Number.isFinite(dueAt) || !Number.isFinite(new Date(dueAt).getTime())) {
        throw new Error("到期时间不是有效的 JS Date 时间戳")
      }
      context = `预检条目「${source.title}」(${source.id}) 的提醒配置`
      const offsets = offsetsFor(source, settings)
      if (!offsets.length) throw new Error("提醒提前量不能为空")
      const fireTimes = offsets.map(lead => {
        context = `预检条目「${source.title}」(${source.id})，提前 ${lead} 分钟`
        if (!Number.isFinite(lead) || lead < 0 || lead > MAX_REMINDER_MINUTES) {
          throw new Error(`提前量必须是 0 至 ${MAX_REMINDER_MINUTES} 之间的有限分钟数`)
        }
        const fire = dueAt - lead * 60000
        if (!Number.isFinite(fire) || !Number.isFinite(new Date(fire).getTime())) {
          throw new Error("到期时间减去提前量后超出 JS Date 有效范围")
        }
        return fire
      })
      // 在第一个 await 之前快照条目，清队列后不再读取/重新解析可能变化的配置。
      plan.push({ item: { ...source, ticket: source.ticket ? { ...source.ticket } : undefined }, dueAt, offsets, fireTimes })
    } catch (e) {
      throw new Error(`${context}：${String(e)}`)
    }
  }
  return plan
}

/** 通知顺序为提前量降序；缺省新字段时严格保持旧排程集合。 */
export function offsetsOf(settings: Settings): number[] {
  return draftOffsetsOf(settings).sort((a, b) => b - a)
}

/** 条目级提前量：没设就用全局默认 */
export function leadOf(item: Item, settings: Settings): number {
  // 日历只用主提醒，不可取通知排序后的第一项（那是最早提醒）。
  if (item.reminderOffsetsMinutes !== undefined || (
    item.leadMinutes === undefined && item.multiReminder === undefined && settings.reminderOffsetsMinutes !== undefined
  )) return draftOffsetsFor(item, settings)[0]
  const n = item.leadMinutes
  return typeof n === "number" && isFinite(n) ? Math.max(0, n) : Math.max(0, settings.leadMinutes)
}

/** 条目级多次提醒开关：没设就用全局默认 */
export function multiOf(item: Item, settings: Settings): boolean {
  if (item.reminderOffsetsMinutes !== undefined || (
    item.leadMinutes === undefined && item.multiReminder === undefined && settings.reminderOffsetsMinutes !== undefined
  )) return draftOffsetsFor(item, settings).length > 1
  return typeof item.multiReminder === "boolean" ? item.multiReminder : settings.multiReminder
}

/** 某条事项实际要排的提前量（条目设置优先，其次全局） */
export function offsetsFor(item: Item, settings: Settings): number[] {
  return draftOffsetsFor(item, settings).sort((a, b) => b - a)
}

/** 「1440 → 1 天前」这种给人看的写法 */
export function fmtLead(n: number): string {
  if (!(n > 0)) return "准时"
  if (n % 1440 === 0) return `${n / 1440} 天前`
  if (n % 60 === 0) return `${n / 60} 小时前`
  return `${n} 分钟前`
}

/** 仅清理Yore Lite遗留本地通知。提醒交给系统日历/提醒事项，不再排Scripting通知。
 * 使用专属线程过滤，避免从快捷指令等入口执行时误清其他脚本通知。
 */
export async function syncReminders(_items: Item[], _settings: Settings): Promise<void> {
  const pending = await Notification.getAllPendings()
  const ids = pending.filter(p => p.content.threadIdentifier === "yore-lite").map(p => p.identifier)
  if (ids.length) await Notification.removePendings(ids)
}
