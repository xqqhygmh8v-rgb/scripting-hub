import { chineseNumber, recentItems } from './natural'
import type { Item } from './types'
import { UserError } from './ui-message'

type Target = 'calendar' | 'reminder'
const offsets: Record<string, number> = { 今天: 0, 昨天: -1, 前天: -2, 明天: 1, 后天: 2 }

export function batchRequest(text: string, now = new Date()) {
  const s = text.replace(/\s+/g, '').replace(/[。！!]+$/, '').replace(/^(?:请|帮我|麻烦|把|将)+/, '')
  // Only a date or a recent reference can authorize a local batch. Ordinals and
  // named records must be matched with their other qualifiers by the command resolver.
  const m = s.match(/^(今天|昨天|前天|明天|后天|刚才|刚刚|刚添加|刚记录|刚录入)的?(这|那)?([0-9〇零一二两三四五六七八九十]+)?(?:条|项|个)(?:记录|事项|安排)?(?:都|全部|全)?(?:加到|加入|补到|添加到|同步到|写入|补上|添加|加上)(?:系统)?(日程|日历|提醒事项)(?:里|中)?$/)
  if (!m) return
  const [, when, pointer, quantity, destination] = m
  const latest = /^刚/.test(when)
  if (!quantity && (!latest || !pointer)) return
  const count = quantity ? chineseNumber(quantity) : 1
  if (!Number.isInteger(count) || count < 1 || count > 10) throw new UserError('请核对要添加的条数，一次最多 10 条')
  const day = latest ? undefined : +new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsets[when])
  const target: Target = destination === '提醒事项' ? 'reminder' : 'calendar'
  return { target, count, day, latest }
}

export function batchItems(req: NonNullable<ReturnType<typeof batchRequest>>, items: Item[], last: string[], now = Date.now()) {
  const { day, count, latest } = req
  const end = day == null ? undefined : new Date(day)
  if (end) end.setDate(end.getDate() + 1)
  const rows = day != null && end
    ? items.filter(i => i.dueAt != null && i.dueAt >= day && i.dueAt < +end)
    : latest ? recentItems(items, last, now) : items
  if (latest && count === 1 && rows.length) return rows
  if (rows.length !== count) throw new UserError(`找到 ${rows.length} 条记录，请核对要添加的条数`)
  return rows
}

export function batchBlock(i: Item, t: Target) {
  if (i.sync?.[t === 'calendar' ? 'calendarEventId' : 'reminderId']) return '已关联'
  if (i.restoreReview?.[t] || i.pendingContentSync?.includes(t) || i.pendingReminderSync?.[t] ||
      (t === 'calendar' ? i.pendingCalendarMoveId : i.pendingStateSync)) return '待核对'
  if (t === 'calendar' && i.dueAt == null) return '缺少日期'
  if (t === 'reminder' && i.done) return '已完成'
  return ''
}
