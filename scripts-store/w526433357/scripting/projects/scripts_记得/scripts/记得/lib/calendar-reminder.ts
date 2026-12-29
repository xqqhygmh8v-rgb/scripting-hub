import { reminderAlarmBase, sharedDateOf } from "./sync-date"
import { Item, Settings } from './types'
import { offsetsFor } from './reminders'
import { PersistRefs, PersistContent, SyncAccess, systemAccess, readSyncedObject, saveExistingCalendarEvent } from './system'

/** Alarms only: preserve event title/time/calendar/notes/url and reminder content.
 * Persist is mandatory: event identifiers can change after ANY save.
 */
export async function updateCalendarReminder(item: Item, settings: Settings,
  persist: PersistRefs, access: SyncAccess = systemAccess, persistContent?: PersistContent): Promise<void> {
  const alarmBase = reminderAlarmBase(sharedDateOf(item, false))
  const refs = { ...item.sync }
  const errors: string[] = []
  for (const target of ['calendar', 'reminder'] as const) {
    const key = target === 'calendar' ? 'calendarEventId' : 'reminderId'
    const id = refs[key]
    if (!id) continue
    try {
      const obj = await readSyncedObject(target, id, access)
      if (!obj) {
        await persist({ ...refs, [key]: undefined }, { target, id: undefined, previousId: id })
        refs[key] = undefined
      } else if (target === 'calendar') {
        await saveExistingCalendarEvent(obj as CalendarEvent, item, refs, persist, access, settings, true)
      } else {
        if (!access.absoluteAlarm) throw new Error('未注入提醒事项提醒能力')
        obj.alarms = alarmBase == null ? [] : offsetsFor(item, settings).map(n => access.absoluteAlarm!(new Date(alarmBase! - n * 60000)))
        await obj.save()
        const savedId = obj.identifier
        if (!savedId) throw new Error('保存后未返回有效 ID；未重建')
        if (savedId !== id) {
          refs[key] = savedId
          await persist({ ...refs }, { target, id: savedId, previousId: id })
        }
      }
      // A successful save is not confirmation: read back the saved object and alarms.
      const savedId = refs[key]
      if (savedId) {
        const confirmed = await readSyncedObject(target, savedId, access)
        if (!confirmed) throw new Error('保存后无法回读提醒配置')
        const expected = alarmBase == null && target === 'reminder' ? [] : offsetsFor(item, settings)
        const actual = (confirmed.alarms ?? []).map(a => {
          if (a.structuredLocation) return NaN
          if (target === 'calendar') return a.absoluteDate ? NaN : -a.relativeOffset / 60
          return a.absoluteDate && alarmBase != null ? (alarmBase - a.absoluteDate.getTime()) / 60000 : NaN
        }).sort((a, b) => a - b)
        const wanted = [...expected].sort((a, b) => a - b)
        if (actual.length !== wanted.length || actual.some((n, i) => !Number.isFinite(n) || Math.abs(n - wanted[i]) > 0.0001))
          throw new Error('系统回读提醒与保存配置不一致，已保留重试')
      }
      await persistContent?.(target, false)
    } catch (e) {
      errors.push(target + '：' + String(e))
      try { await persistContent?.(target, true) } catch (markError) { errors.push('重试标记写盘失败：' + String(markError)) }
    }
  }
  if (errors.length) throw new Error(errors.join('；'))
}
