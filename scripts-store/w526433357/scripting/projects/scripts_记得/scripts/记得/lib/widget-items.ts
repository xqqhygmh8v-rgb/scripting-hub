import { endOf } from "./types"
import type { Item } from "./types"

/** 仅供小组件消费的可选扩展；需由主流程保留/写入，不能从午夜时间猜测。
 * 旧模型可能同时同步到日历和提醒事项，显式 itemType 优先；缺省优先提醒事项，
 * 其次日历引用/有效结束时间，其余按提醒事项处理，以免丢弃未完成事项。
 */
export interface WidgetItem extends Item {
  itemType?: "event" | "reminder"
  allDay?: boolean
  dateOnly?: boolean
}

export function widgetItemType(item: WidgetItem): "event" | "reminder" {
  if (item.itemType) return item.itemType
  if (item.sync?.reminderId) return "reminder"
  if (item.sync?.calendarEventId) return "event"
  if (item.dueAt != null && item.endAt != null && item.endAt > item.dueAt) return "event"
  return "reminder"
}

function nextDay(ts: number): number {
  const d = new Date(ts)
  // 本地日界，避免夏令时切换时用固定 24 小时造成偏移。
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime()
}

export function isWidgetOverdue(item: WidgetItem, now = Date.now()): boolean {
  if (item.done || item.dueAt == null || !Number.isFinite(item.dueAt) || widgetItemType(item) !== "reminder") return false
  return now >= (item.dateOnly || item.allDay ? nextDay(item.dueAt) : item.dueAt)
}

/** 纯逻辑：不读真实库、不修改输入；事件在结束瞬间隐藏，未完成提醒逾期置顶。 */
export function widgetItems(items: readonly WidgetItem[], now = Date.now()): WidgetItem[] {
  return items.filter(item => {
    if (item.done || item.dueAt == null || !Number.isFinite(new Date(item.dueAt).getTime())) return false
    if (widgetItemType(item) === "reminder") return true
    if (item.allDay || item.dateOnly) {
      // 全天结束日采用系统日历的排他边界；无结束日期时保留至开始日次日。
      const end = item.endAt
      return now < (end != null && Number.isFinite(new Date(end).getTime()) && end > item.dueAt ? end : nextDay(item.dueAt))
    }
    const end = endOf(item)
    return end != null && now < end
  }).sort((a, b) => {
    const overdue = Number(isWidgetOverdue(b, now)) - Number(isWidgetOverdue(a, now))
    return overdue || (a.dueAt! - b.dueAt!) || (a.createdAt - b.createdAt)
  })
}

/** 大号小组件先截取优先级最高的前 6 条，再拆分为今日/逾期与即将到来，确保逾期与今日事项不被未来事项挤掉。 */
export function largeWidgetGroups(pending: readonly WidgetItem[], now = new Date()): { today: WidgetItem[]; upcoming: WidgetItem[] } {
  const top = pending.slice(0, 6)
  const nowMs = now.getTime()
  const isTodayOrOverdue = (item: WidgetItem) => {
    if (item.dueAt == null) return false
    if (isWidgetOverdue(item, nowMs)) return true
    const d = new Date(item.dueAt)
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
  }
  const today: WidgetItem[] = []
  const upcoming: WidgetItem[] = []
  for (const item of top) {
    if (isTodayOrOverdue(item)) today.push(item)
    else upcoming.push(item)
  }
  return { today, upcoming }
}

/** 全天/仅日期事项不误显示为 00:00；普通带时间事项沿用现有格式。 */
export function widgetDateLabel(item: WidgetItem, now = Date.now()): string | undefined {
  if (!(item.allDay || item.dateOnly) || item.dueAt == null) return undefined
  const d = new Date(item.dueAt)
  const today = new Date(now)
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  const same = (other: Date) => d.getFullYear() === other.getFullYear() && d.getMonth() === other.getMonth() && d.getDate() === other.getDate()
  const day = same(today) ? "今天" : same(tomorrow) ? "明天" : `${d.getMonth() + 1}/${d.getDate()}`
  return item.allDay ? `${day} 全天` : day
}
