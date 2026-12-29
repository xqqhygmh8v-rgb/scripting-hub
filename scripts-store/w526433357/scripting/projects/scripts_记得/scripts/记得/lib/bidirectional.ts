import { Item, BidirectionalTarget as Target, SharedField as Field, SharedFields, SharedDate, SharedValue, SyncBaseline, SyncMapping } from './types'

import { mergeRemoteDate, sharedDateOf } from './sync-date'

export type { BidirectionalTarget, SharedFields, SyncBaseline } from './types'
export interface SystemSnapshot {
  id: string
  /** Opaque read evidence (adapter may include exact raw notes/title). */
  token?: string
  fields: SharedFields
  /** Actual event.endDate, NOT an inferred local duration. */
  endAt?: number
  /** Unsafe legacy decoding: preserve the complete remote text in conflicts. */
  blocked?: Partial<Record<Field, string>>
  mapping?: SyncMapping
  /** Exact known envelope may be migrated without changing the user's note. */
  desiredMapping?: SyncMapping
}
export interface SyncConflict {
  field: Field
  target: Target
  local: SharedValue | undefined
  remote: SharedValue | undefined
  reason: 'initial' | 'both-changed' | 'multiple-targets' | 'unsafe-mapping'
}
export type LocalPatch = Partial<Pick<Item, 'title' | 'dueAt' | 'endAt' | 'dateOnly' | 'allDay' | 'place' | 'note' | 'done' | 'sync' | 'syncBaselines' | 'pendingContentSync' | 'pendingCalendarMoveId' | 'pendingStateSync' | 'pendingReminderSync' | 'calendarCompletion'>>
export interface BidirectionalPlan {
  patch: LocalPatch
  writes: Partial<Record<Target, SharedFields>>
  conflicts: SyncConflict[]
  missing: Target[]
}
const targets: Target[] = ['calendar', 'reminder']
const refKey = { calendar: 'calendarEventId', reminder: 'reminderId' } as const
const fields: Field[] = ['title', 'date', 'location', 'note', 'done']
export function syncEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => x[k] !== undefined || y[k] !== undefined)
  return keys.every(k => syncEqual(x[k], y[k]))
}
/** A pending completion owns the old alarm until cancellation or confirmed absence. */
export function hasPendingAlarmCancellation(item: Item): boolean {
  return item.pendingStateSync === 'complete' && !!item.sync?.alarmId
}

/** Compute cleanup from already-proven active refs, never from a failed lookup. */
export function orphanedSyncIntents(item: Item): LocalPatch {
  const patch: LocalPatch = {}
  if (item.pendingContentSync) {
    const pending = item.pendingContentSync.filter(t => item.sync?.[refKey[t]])
    if (!pending.length || !syncEqual(pending, item.pendingContentSync)) patch.pendingContentSync = pending.length ? pending : undefined
  }
  if (item.pendingReminderSync) {
    const pending = { ...item.pendingReminderSync }
    for (const target of targets) if (!item.sync?.[refKey[target]]) delete pending[target]
    if (!Object.keys(pending).length || !syncEqual(pending, item.pendingReminderSync))
      patch.pendingReminderSync = Object.keys(pending).length ? pending : undefined
  }
  if (item.pendingCalendarMoveId && !item.sync?.calendarEventId) patch.pendingCalendarMoveId = undefined
  if (item.pendingStateSync && !item.sync?.reminderId && !hasPendingAlarmCancellation(item)) patch.pendingStateSync = undefined
  return patch
}

/** Shared by explicit unlinks and confirmed missing lookups. */
export function applyRemovedSyncRef(item: Item, target: Target | 'alarm'): void {
  const key = target === 'alarm' ? 'alarmId' : refKey[target]
  item.sync = { ...item.sync, [key]: undefined }
  if (target !== 'alarm' && item.syncBaselines?.[target]) {
    const baselines = { ...item.syncBaselines }
    delete baselines[target]
    item.syncBaselines = Object.keys(baselines).length ? baselines : undefined
  }
  if (target === 'calendar') item.calendarCompletion = undefined
  if (target !== 'alarm') {
    if (item.pendingContentSync?.includes(target)) {
      const rest = item.pendingContentSync.filter(t => t !== target)
      item.pendingContentSync = rest.length ? rest : undefined
    }
    if (item.pendingReminderSync?.[target] !== undefined) {
      const rest = { ...item.pendingReminderSync }; delete rest[target]
      item.pendingReminderSync = Object.keys(rest).length ? rest : undefined
    }
  }
  if (target === 'calendar') item.pendingCalendarMoveId = undefined
  else if (!item.sync?.reminderId && !hasPendingAlarmCancellation(item)) item.pendingStateSync = undefined
}

export function localSharedFields(item: Item, target: Target): SharedFields {
  return { title: item.title, date: sharedDateOf(item, target === 'calendar'), location: item.place ?? '', note: item.note ?? '', ...(target === 'reminder' ? { done: item.done } : {}) }
}
/** Compare all sync-sensitive local data, including metadata that affects generated notes.
 * Repository may use this function inside its atomic transaction; no await in that transaction.
 */
export function matchesSyncExpected(current: Item, expected: Item): boolean {
  return syncEqual(current, expected)
}
function applyField(item: Item, patch: LocalPatch, field: Field, value: SharedValue) {
  if (field === 'date') {
    Object.assign(patch, mergeRemoteDate(item, value as SharedDate))
  } else if (field === 'location') patch.place = value as string
  else if (field === 'note') patch.note = value as string
  else if (field === 'title') patch.title = value as string
  else patch.done = value as boolean
}
/** No clocks/mtime heuristics. Unresolved fields NEVER advance their baseline. */
export function planBidirectional(item: Item, snapshots: Partial<Record<Target, SystemSnapshot | null>>, now = Date.now()): BidirectionalPlan {
  const out: BidirectionalPlan = { patch: {}, writes: {}, conflicts: [], missing: [] }
  const baselines = { ...item.syncBaselines }, refs = { ...item.sync }
  const decisions = new Map<Field, { target: Target; value: SharedValue; direction: 'pull' | 'push' | 'same' }[]>()
  const blocked = new Set<Field>()
  for (const target of targets) {
    const id = refs[refKey[target]], snapshot = snapshots[target]
    if (!id || snapshot === undefined) continue
    if (snapshot === null) {
      out.missing.push(target); delete refs[refKey[target]]; delete baselines[target]
      continue
    }
    if (snapshot.id !== id) throw new Error('系统快照 ID 已变化')
    const local = localSharedFields(item, target)
    const base = item.syncBaselines?.[target]?.id === id ? item.syncBaselines[target] : undefined
    for (const field of fields) {
      if (!(field in snapshot.fields)) continue
      const l = local[field], r = snapshot.fields[field]
      let reason: SyncConflict['reason'] | undefined
      let direction: 'pull' | 'push' | 'same' = 'same'
      if (snapshot.blocked?.[field]) reason = 'unsafe-mapping'
      else if (!syncEqual(l, r)) {
        if (!base || !(field in base.local) || !(field in base.remote)) reason = 'initial'
        else {
          const lc = !syncEqual(l, base.local[field]), rc = !syncEqual(r, base.remote[field])
          if (lc && !rc) direction = 'push'
          else if (!lc && rc) direction = 'pull'
          else reason = 'both-changed'
        }
      }
      if (reason) {
        blocked.add(field); out.conflicts.push({ field, target, local: l, remote: r, reason })
      } else if (l !== undefined && r !== undefined) {
        const list = decisions.get(field) ?? []
        list.push({ target, value: direction === 'pull' ? r : l, direction }); decisions.set(field, list)
      }
    }
  }
  // Multiple remote edits of one field must agree before any side is changed.
  for (const [field, list] of decisions) {
    if (blocked.has(field)) continue
    const pulls = list.filter(d => d.direction === 'pull')
    const comparable = (v: SharedValue) => field === 'date' ? { dueAt: (v as SharedDate).dueAt, allDay: (v as SharedDate).allDay } : v
    if (pulls.length > 1 && pulls.some(d => !syncEqual(comparable(d.value), comparable(pulls[0].value)))) {
      for (const d of pulls) out.conflicts.push({ field, target: d.target, local: localSharedFields(item, d.target)[field], remote: d.value, reason: 'multiple-targets' })
      continue
    }
    const preferredPull = field === 'date' ? pulls.find(d => d.target === 'calendar') ?? pulls[0] : pulls[0]
    const merged = preferredPull?.value ?? list[0].value
    if (pulls.length) applyField(item, out.patch, field, merged)
    for (const d of list) {
      const snapshot = snapshots[d.target]!
      // Other targets receive merged edits on a later pass after their local baseline changes.
      const rawValue = pulls.length && d.direction !== 'pull' ? localSharedFields(item, d.target)[field]! : merged
      const value = field === 'date' && d.target === 'reminder' ? { dueAt: (rawValue as SharedDate).dueAt, allDay: (rawValue as SharedDate).allDay } : rawValue
      if (d.direction === 'push') {
        (out.writes[d.target] ??= {})[field] = value
      }
      const existing = baselines[d.target]
      const b: SyncBaseline = { id: snapshot.id, local: { ...existing?.local }, remote: { ...existing?.remote }, mapping: snapshot.mapping ?? existing?.mapping }
      b.local[field] = value; b.remote[field] = value
      baselines[d.target] = b
    }
  }
  if (out.missing.length) out.patch.sync = refs
  if (out.missing.includes('calendar')) out.patch.calendarCompletion = undefined
  // A failed read leaves its ref in place; restore review remains untouched.
  const remaining = { ...item, sync: refs }
  Object.assign(out.patch, orphanedSyncIntents(remaining))
  // Rewrite only a proven generated envelope; never infer metadata from arbitrary text.
  for (const target of targets) {
    const s = snapshots[target]
    if (!s || !s.desiredMapping || out.conflicts.some(c => c.target === target && (c.field === 'note' || c.field === 'title'))) continue
    if (!syncEqual(s.mapping, s.desiredMapping)) {
      if (!blocked.has('note') && s.fields.note !== undefined) (out.writes[target] ??= {}).note = out.writes[target]?.note ?? s.fields.note
      if (!blocked.has('title') && s.fields.title !== undefined) (out.writes[target] ??= {}).title = out.writes[target]?.title ?? s.fields.title
      if (baselines[target]) baselines[target] = { ...baselines[target]!, mapping: s.desiredMapping }
    }
  }
  // Clear only intents whose complete supported projection has converged in this pass.
  const converged = (target: Target) => {
    const s = snapshots[target]
    if (!s || out.conflicts.some(c => c.target === target)) return false
    const b = baselines[target]
    if (!b) return false
    const projected = localSharedFields({ ...item, ...out.patch }, target)
    return Object.keys(s.fields).every(k => syncEqual(projected[k as Field], b.local[k as Field]))
  }
  if (item.pendingContentSync?.some(t => refs[refKey[t]] && converged(t))) {
    // An explicit empty list survives JSON-backed patch transport after ID rotation.
    out.patch.pendingContentSync = item.pendingContentSync.filter(t => refs[refKey[t]] && !converged(t))
  }
  const reminderStateSynced = snapshots.reminder && !out.conflicts.some(c => c.field === 'done') &&
    syncEqual(baselines.reminder?.local.done, out.patch.done ?? item.done)
  if (item.pendingStateSync && !hasPendingAlarmCancellation(remaining) && reminderStateSynced) out.patch.pendingStateSync = undefined
  if (!syncEqual(baselines, item.syncBaselines ?? {})) out.patch.syncBaselines = baselines
  const event = snapshots.calendar
  // A reminder reference at START of pass suppresses calendar completion even if missing now.
  if (!item.sync?.reminderId && event && !out.conflicts.some(c => c.field === 'date') && !out.writes.calendar?.date && !('dueAt' in out.patch) && Number.isFinite(event.endAt) && event.endAt! <= now) {
    const evidence = item.calendarCompletion
    const same = evidence?.eventId === event.id && evidence.endAt === event.endAt
    if (item.done && !same) out.patch.calendarCompletion = { eventId: event.id, endAt: event.endAt! }
    if (same && !item.done) out.patch.calendarCompletion = { eventId: event.id, endAt: event.endAt!, suppressed: true }
    else if (!item.done && !same) {
      out.patch.done = true; out.patch.calendarCompletion = { eventId: event.id, endAt: event.endAt! }
    }
  }
  return out
}

export interface BidirectionalRepository {
  read(id: string): Promise<Item | undefined>
  /** Shared lock with all editors/sync operations. Must serialize across repository instances. */
  withLock<T>(id: string, work: () => Promise<T>): Promise<T>
  /** Atomic full expected comparison; apply only supplied patch keys, including undefined deletes. */
  compareAndPatch(id: string, expected: Item, patch: LocalPatch): Promise<boolean>
}
export interface BidirectionalAccess {
  read(target: Target, id: string, item: Item): Promise<SystemSnapshot | null>
  /** Compare remote fields/id before save; patch ONLY supplied fields. Never create.
   * Called while repository lock is held. false means remote raced; no baseline is committed.
   */
  compareAndPatch(target: Target, expected: SystemSnapshot, patch: SharedFields, item: Item): Promise<boolean | { id: string; unconfirmed?: string }>
}
export interface BidirectionalResult extends BidirectionalPlan { errors: string[]; stale: boolean }
export async function syncBidirectional(id: string, deps: { repository: BidirectionalRepository; access: BidirectionalAccess; now?: number }): Promise<BidirectionalResult> {
  return deps.repository.withLock(id, async () => {
    const result: BidirectionalResult = { patch: {}, writes: {}, conflicts: [], missing: [], errors: [], stale: false }
    const item = await deps.repository.read(id)
    if (!item) { result.stale = true; return result }
    // Detach from repositories that return live mutable objects.
    const expected: Item = JSON.parse(JSON.stringify(item))
    const snapshots: Partial<Record<Target, SystemSnapshot | null>> = {}
    for (const target of targets) {
      const ref = expected.sync?.[refKey[target]]
      if (!ref) continue
      try { snapshots[target] = await deps.access.read(target, ref, expected) }
      catch (e) { result.errors.push(`${target}：${e instanceof Error ? e.message : String(e)}`) }
    }
    const plan = planBidirectional(expected, snapshots, deps.now)
    Object.assign(result, plan)
    // An empty plan still gets the final live CAS below. With any planned
    // change, keep both the early stale check and all operation-level checks.
    if (Object.keys(plan.patch).length || Object.keys(plan.writes).length) {
      const latest = await deps.repository.read(id)
      if (!latest || !matchesSyncExpected(latest, expected)) { result.stale = true; return result }
    }
    for (const target of targets) {
      const patch = plan.writes[target]
      if (!patch || !Object.keys(patch).length) continue
      try {
        const current = await deps.repository.read(id)
        if (!current || !matchesSyncExpected(current, expected)) { result.stale = true; return result }
        const saved = await deps.access.compareAndPatch(target, snapshots[target]!, patch, expected)
        if (!saved) { result.stale = true; return result }
        if (typeof saved === 'object' && saved.id !== expected.sync?.[refKey[target]]) {
          if (!saved.id) throw new Error('保存后缺少有效目标 ID')
          // Persist an ID rotation immediately, before another target can fail.
          const refPatch: LocalPatch = { sync: { ...expected.sync, [refKey[target]]: saved.id } }
          try {
            if (!await deps.repository.compareAndPatch(id, expected, refPatch)) { result.errors.push('系统新 ID：' + saved.id + '；引用 CAS 失败'); result.stale = true; return result }
          } catch (e) {
            result.errors.push('系统新 ID：' + saved.id + '；引用保存失败：' + String(e)); return result
          }
          expected.sync = refPatch.sync
          if (plan.patch.sync) plan.patch.sync[refKey[target]] = saved.id
          const bs = plan.patch.syncBaselines ?? { ...expected.syncBaselines }
          if (bs[target]) bs[target] = { ...bs[target]!, id: saved.id }
          plan.patch.syncBaselines = bs
        }
        if (typeof saved === 'object' && saved.unconfirmed !== undefined) {
          result.errors.push(`${target}：系统已保存但回读未确认（ID：${saved.id}）：${saved.unconfirmed}；已保留待同步状态，未确认基线`)
          return result
        }
      } catch (e) {
        result.errors.push(`${target}：${e instanceof Error ? e.message : String(e)}`)
        // A partial remote write is intentionally not acknowledged; retry surfaces any divergence.
        return result
      }
    }
    if (!await deps.repository.compareAndPatch(id, expected, plan.patch)) result.stale = true
    return result
  })
}
