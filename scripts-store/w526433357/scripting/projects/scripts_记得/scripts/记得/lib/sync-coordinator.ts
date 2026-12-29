import { createSyncLease, SyncLeaseBusy } from './sync-lease'
import { getItem, loadDB, mutateDB } from './store'
import { resolveManualCalendar } from './calendar-routing'
import { DB, Item, SharedDate, SyncBaseline } from './types'
import { makeBidirectionalAccess, readSyncedObject, removeSynced, SyncAccess, systemAccess } from './system'
import { syncBidirectional, planBidirectional, matchesSyncExpected, syncEqual, LocalPatch, SyncConflict, SystemSnapshot, hasPendingAlarmCancellation, applyRemovedSyncRef } from './bidirectional'

import { retryReminderConfiguration } from './reminder-sync'
import { mergeRemoteDate } from './sync-date'
import { shouldScan } from './home-context'

export interface SyncStateStore {
  load: () => DB
  mutate: (change: (db: DB) => void) => unknown
}
const storedState: SyncStateStore = { load: loadDB, mutate: mutateDB }
function activeItem(db: DB, id: string): Item | undefined {
  return db.pendingDeletions?.some(p => p.id === id) ? undefined : db.items.find(i => i.id === id)
}
function compareAndPatch(store: SyncStateStore, id: string, expected: Item, patch: LocalPatch): boolean {
  if (Object.keys(patch).every(k => syncEqual(expected[k as keyof LocalPatch], patch[k as keyof LocalPatch]))) {
    const live = activeItem(store.load(), id)
    return !!live && matchesSyncExpected(live, expected)
  }
  let accepted = false
  store.mutate(db => {
    const current = activeItem(db, id)
    if (!current || !matchesSyncExpected(current, expected)) return
    Object.assign(current, patch)
    accepted = true
  })
  return accepted
}

async function retryStoredReminderConfiguration(id: string, store: SyncStateStore, access: SyncAccess): Promise<string[]> {
  return retryReminderConfiguration(id, {
    read: key => activeItem(store.load(), key),
    settings: () => store.load().settings,
    persistRefs: item => async (_refs, change) => {
      if (!change || change.target === 'alarm') throw new Error('无法确认提醒已更新')
      const target = change.target
      const key = target === 'calendar' ? 'calendarEventId' : 'reminderId'
      store.mutate(db => {
        const current = activeItem(db, item.id)
        if (!current || current.restoreReview?.[target] || current.sync?.[key] !== change.previousId)
          throw new Error('同步对象已更换，请重新打开记录')
        if (!change.id) {
          if (current.pendingReminderSync?.[target] !== item.pendingReminderSync?.[target])
            throw new Error('提醒设置有更新，请重试')
          applyRemovedSyncRef(current, target)
        } else {
          current.sync = { ...current.sync, [key]: change.id }
          const baseline = current.syncBaselines?.[target]
          if (baseline && baseline.id === change.previousId) baseline.id = change.id
        }
      })
    },
    acknowledge: (id, target, token, expectedId) => {
      store.mutate(db => {
        const current = activeItem(db, id)
        const key = target === 'calendar' ? 'calendarEventId' : 'reminderId'
        if (!current || current.sync?.[key] !== expectedId) throw new Error('同步对象已更换，请重新打开记录')
        const currentToken = current.pendingReminderSync?.[target]
        if (!expectedId && currentToken === undefined) return // Already cleared by the missing-ref transaction.
        if (currentToken !== token) throw new Error('提醒设置有更新，请重试')
        const pending = { ...current.pendingReminderSync }; delete pending[target]
        current.pendingReminderSync = Object.keys(pending).length ? pending : undefined
      })
    },
  }, access)
}

async function retryCompletionAlarm(id: string, store: SyncStateStore, access: SyncAccess): Promise<string[]> {
  const current = activeItem(store.load(), id)
  if (!current || !hasPendingAlarmCancellation(current) || current.restoreReview?.alarm) return []
  const item: Item = JSON.parse(JSON.stringify(current))
  const out = await removeSynced({ alarmId: item.sync?.alarmId }, access)
  if (!out.ok.includes('alarm')) return ['闹钟暂未取消，请重试']
  // Keep the reminder's state intent for the bidirectional pass. A concurrent
  // reopen/new alarm must not be acknowledged by this cancellation.
  return compareAndPatch(store, id, item, { sync: { ...item.sync, alarmId: undefined } })
    ? [] : ['记录有更新，请刷新后重试']
}

const syncLease = createSyncLease(FileManager.appGroupDocumentsDirectory + '/Jide', FileManager)
export const withSyncLease = syncLease.run
export const finishContentSyncBeforeExit = syncLease.close
const fieldNames = { title: '标题', date: '时间', location: '地点', note: '备注', done: '完成状态' }
export async function synchronizeStoredItem(id: string, access: SyncAccess = systemAccess): Promise<string[]> {
  return withSyncLease(() => synchronizeItemUnderLease(id, storedState, access))
}

/** Caller owns the lease. Tests inject only storage and system access. */
export async function synchronizeItemUnderLease(id: string, store: SyncStateStore, access: SyncAccess): Promise<string[]> {
  if (!activeItem(store.load(), id)) return []
  const alarmErrors = await retryCompletionAlarm(id, store, access)
  const errors: string[] = []
  const adapter = makeBidirectionalAccess(access)
  // One pass imports; the next propagates to another existing target. Bound retries.
  for (let pass = 0; pass < 3; pass++) {
    if (!activeItem(store.load(), id)) break
    let changed = false
    const result = await syncBidirectional(id, {
      access: adapter,
      repository: {
        read: async key => activeItem(store.load(), key),
        withLock: async (_key, work) => work(),
        compareAndPatch: async (key, expected, patch) => {
          const accepted = compareAndPatch(store, key, expected, patch)
          changed ||= accepted && Object.keys(patch).some(k => !syncEqual(expected[k as keyof LocalPatch], patch[k as keyof LocalPatch]))
          return accepted
        },
      },
    })
    errors.push(...result.errors.map(s => s.replace(/^calendar：/, '日历：').replace(/^reminder：/, '提醒事项：')))
    if (result.stale) { errors.push('记录有更新，请刷新后重试'); break }
    if (result.conflicts.length) {
      errors.push(...result.conflicts.map(c => `这条记录与${c.target === 'calendar' ? '日历' : '提醒事项'}的${fieldNames[c.field]}不同，请选择保留哪一版`))
      break
    }
    if (result.errors.length || !changed) break
  }
  // Replay reminder intentions only after dates/content converge; never clear them by content projection.
  if (!errors.length) errors.push(...await retryStoredReminderConfiguration(id, store, access))
  return [...new Set([...alarmErrors, ...errors])]
}

async function readConflictState(id: string) {
  const item = getItem(id)
  if (!item) throw new Error('条目已被删除')
  const adapter = makeBidirectionalAccess()
  const snapshots: Partial<Record<'calendar' | 'reminder', SystemSnapshot | null>> = {}
  for (const target of ['calendar', 'reminder'] as const) {
    const ref = target === 'calendar' ? item.sync?.calendarEventId : item.sync?.reminderId
    if (ref) snapshots[target] = await adapter.read(target, ref, item)
  }
  return { item, snapshots, conflicts: planBidirectional(item, snapshots).conflicts }
}
export async function getStoredConflicts(id: string): Promise<SyncConflict[]> {
  return (await readConflictState(id)).conflicts
}
/** Explicit per-field user decision, not an association repair. Revalidate both versions. */
export async function resolveStoredConflict(id: string, chosen: SyncConflict, choice: 'local' | 'remote'): Promise<string[]> {
  await withSyncLease(async () => {
    const { item, snapshots, conflicts } = await readConflictState(id)
    const conflict = conflicts.find(c => c.target === chosen.target && c.field === chosen.field)
    if (!conflict || !syncEqual(conflict, chosen)) throw new Error('内容已变化，请重新查看两个版本')
    const snapshot = snapshots[conflict.target]
    if (!snapshot || conflict.remote === undefined || conflict.local === undefined) throw new Error('版本不完整，未更改')
    const value = choice === 'remote' ? conflict.remote : conflict.local
    mutateDB(db => {
      const current = db.items.find(i => i.id === id)
      if (!current || !matchesSyncExpected(current, item)) throw new Error('内容已变化，本次选择未保存')
      const baselines = { ...current.syncBaselines }
      const base: SyncBaseline = { id: snapshot.id, local: { ...baselines[conflict.target]?.local }, remote: { ...baselines[conflict.target]?.remote }, mapping: snapshot.mapping }
      if (conflict.reason === 'unsafe-mapping') {
        base.mapping = { ...(base.mapping ?? { titleSuffix: '', notesPrefix: '', notesSuffix: '' }),
          ...(conflict.field === 'note' ? { notesPrefix: '', notesSuffix: '' } : {}),
          ...(conflict.field === 'title' ? { titleSuffix: '' } : {}) }
      }
      // Establish evidence only for the field explicitly chosen. Other conflicts remain.
      base.local[conflict.field] = value
      base.remote[conflict.field] = choice === 'remote' ? value : conflict.remote
      if (choice === 'local') base.local[conflict.field] = conflict.remote
      baselines[conflict.target] = base
      current.syncBaselines = baselines
      if (choice === 'remote') {
        if (conflict.field === 'date') {
          const d = value as SharedDate
          Object.assign(current, mergeRemoteDate(current, d))
        } else if (conflict.field === 'location') current.place = value as string
        else if (conflict.field === 'note') current.note = value as string
        else if (conflict.field === 'title') current.title = value as string
        else current.done = value as boolean
      }
    })
  })
  return synchronizeStoredItem(id)
}

export async function moveStoredCalendar(id: string, target: string): Promise<string[]> {
  return withSyncLease(() => synchronizeAndMoveUnderLease(id, target, storedState, systemAccess))
}

/** Foreground move and prerequisite sync share one lease; never move for a newer request. */
export async function synchronizeAndMoveUnderLease(id: string, target: string, store: SyncStateStore, access: SyncAccess): Promise<string[]> {
  const before = activeItem(store.load(), id)
  const changed = ['日历移动请求已变化，请刷新后重试']
  if (before && !before.sync?.calendarEventId) return synchronizeItemUnderLease(id, store, access)
  if (!target || before?.pendingCalendarMoveId !== target || before.calendarId !== target) return changed

  const errors = await synchronizeItemUnderLease(id, store, access)
  if (errors.length) return errors
  const live = activeItem(store.load(), id)
  const oldId = live?.sync?.calendarEventId
  if (live && !oldId && !live.pendingCalendarMoveId) return [] // Sync already cleaned the orphan.
  if (!live || live.pendingCalendarMoveId !== target || live.calendarId !== target || live.restoreReview?.calendar || !oldId || live.pendingContentSync?.length)
    return changed
  const item: Item = JSON.parse(JSON.stringify(live))
  if (!access.calendars) throw new Error('无法读取可用日历')
  const calendar = await resolveManualCalendar(target, { calendars: () => access.calendars!() })
  const event = await readSyncedObject('calendar', oldId, access) as CalendarEvent | null
  if (!event || event.identifier !== oldId) return ['原日历记录已变化，请刷新']
  const snapshot = await makeBidirectionalAccess({ ...access, calendar: async () => event }).read('calendar', oldId, item)
  if (!snapshot || !syncEqual(snapshot.fields, item.syncBaselines?.calendar?.remote) || item.syncBaselines?.calendar?.id !== oldId)
    return ['日历内容已变化，请先同步后重试']
  const current = activeItem(store.load(), id)
  if (!current || !matchesSyncExpected(current, item)) return changed

  // Explicit move patches only calendar ownership. A retry after save can just confirm.
  if (event.calendar?.identifier !== target) {
    event.calendar = calendar
    await event.save()
  }
  const savedId = event.identifier
  if (!savedId) throw new Error('移动后未返回事件ID')
  if (savedId !== oldId) {
    store.mutate(db => {
      const latest = activeItem(db, id)
      if (!latest || latest.restoreReview?.calendar || latest.sync?.calendarEventId !== oldId)
        throw new Error('移动后无法写入新日历事件 ID：' + savedId)
      // Save already happened; keep the new ID even if another move was requested.
      latest.sync = { ...latest.sync, calendarEventId: savedId }
      if (latest.syncBaselines?.calendar?.id === oldId) latest.syncBaselines.calendar.id = savedId
    })
  }
  const after = await access.calendar(savedId)
  if (after?.identifier !== savedId || after.calendar?.identifier !== target) return ['移动日历尚未确认，请重试']
  let confirmed = false
  store.mutate(db => {
    const latest = activeItem(db, id)
    if (!latest || latest.sync?.calendarEventId !== savedId || latest.pendingCalendarMoveId !== target || latest.calendarId !== target) return
    latest.pendingCalendarMoveId = undefined
    confirmed = true
  })
  return confirmed ? [] : changed
}

export async function synchronizeStoredAll(): Promise<string[]> {
  const errors: string[] = []
  const items = loadDB().items.filter(shouldScan)
  let lastYield = Date.now()
  for (const item of items) {
    // Between item leases, let scrolling/input callbacks run even if bridge promises settle immediately.
    if (Date.now() - lastYield >= 16) {
      await new Promise<void>(resume => setTimeout(resume, 0))
      lastYield = Date.now()
    }
    if (syncLease.isClosing()) break
    try { errors.push(...(await synchronizeStoredItem(item.id)).map(e => `「${item.title}」${e}`)) }
    catch (e) {
      errors.push(`「${item.title}」${String(e)}`)
      if (e instanceof SyncLeaseBusy) break
    }
  }
  return errors
}
