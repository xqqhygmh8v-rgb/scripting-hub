import type { Item } from './types'
import { readSyncedObject } from './system'
import { reminderAlarmBase } from './sync-date'
import { fmtLead } from './reminders'
import { MAX_REMINDER_MINUTES } from './reminder-draft'

export type ReadoutIssue = 'unreadable' | 'special' | 'different'
export type Readout = { summary: string; offsets?: number[]; issues?: ReadoutIssue[] }

export function reminderReadoutNotice(issues: readonly ReadoutIssue[]): string {
  return issues.map(issue => issue === 'unreadable' ? '暂时读不到部分系统提醒。'
    : issue === 'special' ? '系统里有按地点等条件触发的提醒。'
    : '日历和提醒事项的提醒时间不同。').join('\n')
}

function reminderBase(reminder: Reminder): number | null {
  const date = reminder.dueDateComponents
  if (!date) return null
  const { year, month, day, hour, minute } = date
  if (year == null || month == null || day == null || (hour == null) !== (minute == null)) return null
  const allDay = hour == null
  const civil = new Date(year, month - 1, day, hour ?? 0, minute ?? 0)
  if (civil.getFullYear() !== year || civil.getMonth() !== month - 1 || civil.getDate() !== day ||
      (!allDay && (civil.getHours() !== hour || civil.getMinutes() !== minute))) return null
  return reminderAlarmBase({ dueAt: allDay ? civil.getTime() : date.date?.getTime() ?? civil.getTime(), allDay })
}

export async function readout(item: Item, read = readSyncedObject): Promise<Readout> {
  const rows: { label: string; times?: number[]; issue?: ReadoutIssue }[] = []
  for (const target of ['calendar', 'reminder'] as const) {
    const id = target === 'calendar' ? item.sync?.calendarEventId : item.sync?.reminderId
    if (!id) continue
    const name = target === 'calendar' ? '日历' : '提醒事项'
    try {
      const obj = await read(target, id)
      if (!obj || obj.identifier !== id) {
        rows.push({ label: `${name} · 暂时读不到提醒`, issue: 'unreadable' })
        continue
      }
      const alarms = obj.alarms ?? []
      const base = alarms.some(a => !!a.absoluteDate) ? (target === 'calendar'
        ? (obj as CalendarEvent).startDate.getTime() : reminderBase(obj as Reminder)) : null
      const times = alarms.map(a => a.structuredLocation ? NaN : a.absoluteDate
        ? base == null ? NaN : (base - a.absoluteDate.getTime()) / 60000 : -a.relativeOffset / 60)
      if (times.some(n => !Number.isSafeInteger(n) || n < 0 || n > MAX_REMINDER_MINUTES) || new Set(times).size !== times.length) {
        rows.push({ label: `${name} · 特殊提醒`, issue: 'special' })
      } else rows.push({ times, label: `${name} · ${times.map(fmtLead).join('、') || '无提醒'}` })
    } catch { rows.push({ label: `${name} · 暂时读不到提醒`, issue: 'unreadable' }) }
  }
  if (!rows.length) return { summary: '尚未添加到日历或提醒事项' }
  const summary = rows.map(r => r.label).join('\n')
  const issues = [...new Set(rows.flatMap(r => r.issue ? [r.issue] : []))]
  if (issues.length) return { summary, issues }
  const first = rows[0].times!
  // Two native apps need not order the same alarms the same way.
  if (rows.some(r => r.times!.length !== first.length || !r.times!.every(t => first.includes(t))))
    return { summary, issues: ['different'] }
  return { summary, offsets: first }
}
