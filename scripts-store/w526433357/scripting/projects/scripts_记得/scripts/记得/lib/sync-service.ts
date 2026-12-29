import { getItem, loadDB, mutateDB, refsWriter } from './store'
import { Item, Settings, SyncRefs } from './types'
import { SyncAccess, SyncOutcome, SyncTarget, PersistRefs, PersistContent, systemAccess, readSyncedObject, updateSynced } from './system'
import { synchronizeStoredItem, synchronizeStoredAll, moveStoredCalendar } from './sync-coordinator'
import { applyRemovedSyncRef, syncEqual } from './bidirectional'
export const synchronizeItem = synchronizeStoredItem
export const synchronizeAll = synchronizeStoredAll

export const syncRefKeys = { calendar: 'calendarEventId', reminder: 'reminderId', alarm: 'alarmId' } as const

/** Persist only the indicated target; never replace a newer item's entire sync snapshot.
 * Host must atomically compare previousId with current id, merge/delete that one key,
 * and reject conflicts. Do not spread undefined through JSON and expect a deletion.
 */
export async function reconcileRefs(item: Item, persist: PersistRefs, access: SyncAccess = systemAccess): Promise<SyncOutcome> {
  const out: SyncOutcome = { ok: [], missing: [], failed: [], unavailable: [] }
  const refs: SyncRefs = { ...item.sync }
  for (const target of ['calendar', 'reminder', 'alarm'] as SyncTarget[]) {
    const key = syncRefKeys[target], id = refs[key]
    if (!id) continue
    try {
      let exists: boolean
      if (target === 'alarm') {
        if (!access.available()) { out.unavailable.push(target); continue }
        exists = (await access.alarms()).some(a => a.id === id)
      } else {
        exists = !!await readSyncedObject(target, id, access)
      }
      if (exists) { out.ok.push(target); continue }
      await persist({ ...refs, [key]: undefined }, { target, id: undefined, previousId: id })
      refs[key] = undefined
      out.missing.push(target)
    } catch (e) { out.failed.push({ target, message: e instanceof Error ? e.message : String(e) }) }
  }
  return out
}

/** Production reconciliation commits only the missing target, including obsolete intents. */
export async function reconcileItemRefs(item: Item, access: SyncAccess = systemAccess): Promise<SyncOutcome> {
  const persist: PersistRefs = async (_refs, change) => {
    if (!change || change.id !== undefined) throw new Error('核验只能清除查不到的旧关联')
    mutateDB(db => {
      const current = db.items.find(i => i.id === item.id)
      if (!current) throw new Error('核验期间条目已被删除')
      const { target } = change
      const key = syncRefKeys[target]
      if (current.sync?.[key] !== change.previousId || current.restoreReview?.[target] ||
          (target === 'alarm' ? current.pendingStateSync !== item.pendingStateSync :
            current.pendingReminderSync?.[target] !== item.pendingReminderSync?.[target] ||
            !syncEqual(current.pendingContentSync?.includes(target), item.pendingContentSync?.includes(target)) ||
            (target === 'calendar' && current.pendingCalendarMoveId !== item.pendingCalendarMoveId)))
        throw new Error('关联已变化，请重新检查')
      applyRemovedSyncRef(current, target)
    })
  }
  return reconcileRefs(item, persist, access)
}

/** Inject this into low-level calls; never implicitly accesses store during fake tests. */
export type ClearCalendarMove = (expectedId: string) => Promise<void>

function moveContentWriter(item: Item, persistContent: PersistContent, clearMove?: ClearCalendarMove): PersistContent {
  return async (target, pending) => {
    // Clear move first: failed disk persistence must leave content pending for retry.
    if (target === "calendar" && !pending && item.pendingCalendarMoveId && clearMove)
      await clearMove(item.pendingCalendarMoveId)
    await persistContent(target, pending)
  }
}

/** Caller persists explicit pendingCalendarMoveId BEFORE host access. No implicit store I/O. */
export async function syncContent(item: Item, settings: Settings, persist: PersistRefs,
  persistContent: PersistContent, access: SyncAccess = systemAccess, moveCalendar = false,
  clearMove?: ClearCalendarMove): Promise<string[]> {
  if (moveCalendar && (!item.pendingCalendarMoveId || item.pendingCalendarMoveId !== item.calendarId))
    throw new Error("移动日历前必须先持久化匹配的 pendingCalendarMoveId")
  if (access === systemAccess) {
    return moveCalendar ? moveStoredCalendar(item.id, item.pendingCalendarMoveId!) : synchronizeStoredItem(item.id)
  }
  return updateSynced(item, settings, persist, access, moveCalendar,
    moveCalendar ? moveContentWriter(item, persistContent, clearMove) : persistContent)
}

/** Explicit retry moves ONLY pendingCalendarMoveId, never a historical calendarId. */
export async function retryContentSync(item: Item, settings: Settings, persist: PersistRefs,
  persistContent: PersistContent, access: SyncAccess = systemAccess, clearMove?: ClearCalendarMove): Promise<string[]> {
  if (access === systemAccess) {
    return item.pendingCalendarMoveId ? moveStoredCalendar(item.id, item.pendingCalendarMoveId) : synchronizeStoredItem(item.id)
  }
  const pending = [...new Set([...(item.pendingContentSync ?? []),
    ...(item.pendingCalendarMoveId ? ["calendar" as const] : [])])]
  for (const target of pending) {
    if (!item.sync?.[syncRefKeys[target]]) {
      // An orphan move must never recreate an externally removed event.
      // Clear the explicit intent before clearing content pending, so failures retry.
      if (target === "calendar" && item.pendingCalendarMoveId) {
        if (!clearMove) throw new Error("缺少移动意图清理能力；孤立移动请求已保留，未创建事件")
        await clearMove(item.pendingCalendarMoveId)
      }
      await persistContent(target, false)
    }
  }
  const moving = !!item.pendingCalendarMoveId
  const retryItem = moving ? { ...item, calendarId: item.pendingCalendarMoveId } : item
  return updateSynced(retryItem, settings, persist, access, moving,
    moving ? moveContentWriter(retryItem, persistContent, clearMove) : persistContent, pending)
}

/** UI call after local save, before syncContent(..., true). Returns latest item. */
export function markCalendarMove(id: string, target: string): Item {
  if (!target) throw new Error("缺少明确的目标日历 ID")
  const db = mutateDB(db => {
    const current = db.items.find(i => i.id === id)
    if (!current) throw new Error("条目已被删除")
    if (current.calendarId !== target) throw new Error("目标日历已变化，请刷新后重试")
    current.pendingCalendarMoveId = target
    current.pendingContentSync = [...new Set([...(current.pendingContentSync ?? []), "calendar" as const])]
  })
  return db.items.find(i => i.id === id)!
}

/** Compare-and-clear only the same pending ID; a newer explicit move is preserved. */
export function calendarMoveWriter(id: string): ClearCalendarMove {
  return async expectedId => {
    mutateDB(db => {
      const current = db.items.find(i => i.id === id)
      if (!current) throw new Error("条目已被删除")
      if (current.pendingCalendarMoveId === expectedId) current.pendingCalendarMoveId = undefined
      else if (current.pendingCalendarMoveId) throw new Error("已有更新的日历移动请求，保留待重试状态")
    })
  }
}

/** Atomically patch only one pending flag. Never overwrite unrelated item fields. */
export function contentWriter(id: string): PersistContent {
  return async (target, pending) => {
    if (target === "alarm") return
    mutateDB(db => {
      const current = db.items.find(i => i.id === id)
      if (!current) throw new Error("同步期间条目已被删除")
      const next = new Set(current.pendingContentSync ?? [])
      if (pending) next.add(target); else next.delete(target)
      current.pendingContentSync = next.size ? [...next] : undefined
    })
  }
}

/** UI convenience: content must ALREADY be saved locally. Returns errors for display.
 * Pending flags are written BEFORE host operations, so interruption remains retryable.
 */
export async function updateItemContent(item: Item, access: SyncAccess = systemAccess, moveCalendar = false): Promise<string[]> {
  let current = getItem(item.id)
  if (!current) throw new Error("条目已被删除")
  if (moveCalendar) current = markCalendarMove(current.id, current.calendarId ?? "")
  const pending = contentWriter(current.id)
  for (const target of ["calendar", "reminder"] as const) {
    if (current.sync?.[syncRefKeys[target]]) await pending(target, true)
  }
  return syncContent(current, loadDB().settings, refsWriter(current), pending, access, moveCalendar, calendarMoveWriter(current.id))
}

export async function retryItemContent(item: Item, access: SyncAccess = systemAccess): Promise<string[]> {
  const current = getItem(item.id)
  if (!current) throw new Error("条目已被删除")
  return retryContentSync(current, loadDB().settings, refsWriter(current), contentWriter(current.id), access, calendarMoveWriter(current.id))
}
