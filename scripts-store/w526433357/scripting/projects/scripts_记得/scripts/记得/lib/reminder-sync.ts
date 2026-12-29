import { Item, Settings, BidirectionalTarget } from './types'
import { SyncAccess, PersistRefs } from './system'
import { updateCalendarReminder } from './calendar-reminder'

export interface ReminderSyncRepository {
  read(id: string): Item | undefined
  settings(): Settings
  persistRefs(item: Item): PersistRefs
  /** Compare both the intent token and the latest confirmed ref. */
  acknowledge(id: string, target: BidirectionalTarget, token: string, expectedId: string | undefined): void
}
/** Same implementation for production and tests; no implicit store or host fallback. */
export async function retryReminderConfiguration(id: string, repository: ReminderSyncRepository, access: SyncAccess): Promise<string[]> {
  const errors: string[] = []
  for (const target of ['calendar', 'reminder'] as const) {
    // Previous target work may have yielded or changed the stored refs.
    const item = repository.read(id)
    const token = item?.pendingReminderSync?.[target]
    if (!item || !token) continue
    const key = target === 'calendar' ? 'calendarEventId' : 'reminderId'
    try {
      let expectedId = item.sync?.[key]
      if (expectedId) {
        // Update only the target whose explicit configuration intent is pending.
        const selected = { ...item, sync: { [key]: expectedId } }
        const persist = repository.persistRefs(item)
        await updateCalendarReminder(selected, repository.settings(), async (next, change) => {
          await persist({ ...item.sync, [key]: next[key] }, change)
          expectedId = next[key]
        }, access)
      }
      repository.acknowledge(id, target, token, expectedId)
    } catch (e) { errors.push(`${target === 'calendar' ? '日历' : '提醒事项'}提醒配置：${String(e)}`) }
  }
  return errors
}
