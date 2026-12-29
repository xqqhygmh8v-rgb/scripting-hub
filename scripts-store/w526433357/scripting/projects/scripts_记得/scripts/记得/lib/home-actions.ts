import { restoreTargets } from './types'
import type { DB, Item, PendingDeletion, RestoreReview, RestoreTarget, ReviewStatus, TrashEntry } from './types'

export const DELETE_UNDO_MS = 10000
export function requestKey(p: PendingDeletion) {
  return p.requestId ?? `legacy:${p.id}:${p.requestedAt}`
}
export function sameBatch(queue: PendingDeletion[], expected: PendingDeletion[]) {
  return queue.length === expected.length && queue.every((p, n) => p.id === expected[n].id && requestKey(p) === requestKey(expected[n]))
}

export function stageDeletion(db: DB, id: string, now = Date.now()): PendingDeletion {
  const item = db.items.find(i => i.id === id)
  if (!item) throw new Error('条目已不存在')
  const queue = db.pendingDeletions ?? []
  const pending = queue.find(p => p.id === id)
  if (pending) return pending
  const request = { id, requestedAt: now, requestId: `${now.toString(36)}-${Math.random().toString(36).slice(2)}`, refs: { ...item.sync } }
  db.pendingDeletions = [...queue, request]
  return request
}
export function undoBatch(db: DB, expected: PendingDeletion[]) {
  if (!sameBatch(db.pendingDeletions ?? [], expected)) throw new Error('删除请求已变化')
  db.pendingDeletions = []
}
export function cancelDeletion(db: DB, id: string) {
  db.pendingDeletions = (db.pendingDeletions ?? []).filter(p => p.id !== id)
}
export function commitDeletion(db: DB, before: Item, now = Date.now()) {
  const latest = db.items.find(i => i.id === before.id)
  if (!latest) throw new Error('条目已不在首页，请刷新')
  if (JSON.stringify(latest) !== JSON.stringify(before)) throw new Error('删除期间内容发生变化，记录已保留，请刷新后重试')
  if (db.trash?.some(entry => entry.item.id === latest.id)) throw new Error('回收站已有同 ID 的条目，未覆盖')
  const verifiedRemoved = targets.filter(t => latest.restoreReview?.[t]?.verifiedRemoved)
  db.trash = [...(db.trash ?? []), { item: latest, deletedAt: now, verifiedRemoved }]
  db.items = db.items.filter(i => i.id !== before.id)
  cancelDeletion(db, before.id)
}

export type RestoreChecks = Partial<Record<RestoreTarget, {
  id: string; reason?: string; status?: ReviewStatus; verifiedRemoved?: boolean
}>>
const targets = Object.keys(restoreTargets) as RestoreTarget[]

/** Use only recorded IDs. An unconfirmed legacy ID remains available for later review. */
export function restoreCandidates(item: Item, verified: RestoreTarget[] = []): RestoreChecks {
  const candidates: RestoreChecks = { ...item.restoreReview }
  for (const target of targets) {
    const id = item.sync?.[restoreTargets[target]]
    if (id) candidates[target] = { id, verifiedRemoved: Array.isArray(verified) && verified.includes(target) }
  }
  return candidates
}

export function rebuildable(item: Item, target: 'calendar' | 'reminder') {
  const entry = item.restoreReview?.[target]
  return entry?.verifiedRemoved === true && entry.status === 'removed' &&
    !item.sync?.[restoreTargets[target]] && (target === 'calendar' ? item.dueAt != null : !item.done)
}

export function dismissReview(db: DB, before: Item, skipped: RestoreTarget[]) {
  const current = db.items.find(i => i.id === before.id)
  if (!current || JSON.stringify(current) !== JSON.stringify(before) || db.pendingDeletions?.some(p => p.id === before.id))
    throw new Error('记录已变化')
  const review = { ...current.restoreReview }
  for (const target of skipped) delete review[target]
  current.restoreReview = Object.keys(review).length ? review : undefined
}

function reviewRefs(db: DB, item: Item, checks: RestoreChecks, restoring: boolean): Item {
  const next: Item = { ...item, sync: { ...item.sync } }
  const review: RestoreReview = { ...item.restoreReview }
  const candidates = restoring ? restoreCandidates(item) : item.restoreReview
  const others = [...db.items, ...(db.trash ?? []).map(e => e.item)].filter(i => i.id !== item.id)
  for (const target of targets) {
    const candidate = candidates?.[target]
    if (!candidate) continue
    const key = restoreTargets[target]
    const checked = checks[target]
    const claimed = others.some(i => i.sync?.[key] === candidate.id || i.restoreReview?.[target]?.id === candidate.id)
    const status = claimed ? 'claimed' : checked?.id !== candidate.id ? 'unavailable' : checked.status ?? (checked.reason ? 'unavailable' : undefined)
    if (status) {
      delete next.sync![key]
      review[target] = { id: candidate.id, status, reason: status, verifiedRemoved: checked?.id === candidate.id && checked.verifiedRemoved === true }
    } else {
      next.sync![key] = candidate.id
      delete review[target]
    }
  }
  next.restoreReview = Object.keys(review).length ? review : undefined
  return next
}

export function commitRestore(db: DB, before: TrashEntry, checks: RestoreChecks): Item {
  const id = before.item.id
  const current = db.trash?.find(e => e.item.id === id)
  if (!current || JSON.stringify(current) !== JSON.stringify(before) || db.items.some(i => i.id === id))
    throw new Error('恢复期间记录已变化，本次未覆盖，请刷新')
  const item = reviewRefs(db, current.item, checks, true)
  // Do not replay old writes, even for verified refs. Keep only matching three-way evidence.
  item.pendingContentSync = item.pendingReminderSync = item.pendingCalendarMoveId = item.pendingStateSync = undefined
  const baselines = { ...item.syncBaselines }
  for (const target of ['calendar', 'reminder'] as const) {
    if (baselines[target]?.id !== item.sync?.[restoreTargets[target]]) delete baselines[target]
  }
  item.syncBaselines = Object.keys(baselines).length ? baselines : undefined
  if (item.calendarCompletion?.eventId !== item.sync?.calendarEventId) item.calendarCompletion = undefined
  db.items = [...db.items, item]
  db.trash = db.trash!.filter(e => e.item.id !== id)
  cancelDeletion(db, id)
  return item
}

export function commitRestoreReview(db: DB, before: Item, checks: RestoreChecks) {
  const index = db.items.findIndex(i => i.id === before.id)
  if (index < 0 || JSON.stringify(db.items[index]) !== JSON.stringify(before) || db.pendingDeletions?.some(p => p.id === before.id))
    throw new Error('条目已变化，本次未覆盖，请刷新')
  db.items[index] = reviewRefs(db, db.items[index], checks, false)
}
export function markDone(db: DB, id: string) {
  const item = db.items.find(i => i.id === id)
  if (!item) throw new Error('条目已不存在')
  if (db.pendingDeletions?.some(p => p.id === id)) throw new Error('记录已变化')
  item.done = !item.done
  item.pendingStateSync = item.done ? 'complete' : 'reopen'
}
