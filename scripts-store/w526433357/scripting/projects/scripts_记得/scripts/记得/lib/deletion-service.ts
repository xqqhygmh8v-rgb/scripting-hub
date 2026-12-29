import { cancelDeletion, commitDeletion, requestKey, sameBatch } from './home-actions'
import { loadDB, mutateDB } from './store'
import { applyRemovedSyncRef } from './bidirectional'
import { withSyncLease } from './sync-coordinator'
import { outcomeErrors, removeSynced } from './system'
import { restoreTargets, type DB, type Item, type PendingDeletion, type RestoreTarget } from './types'
import { UserError } from './ui-message'

const targets = Object.keys(restoreTargets) as RestoreTarget[]
const stale = () => new UserError('记录刚有更新，请刷新后重新选择')

/** Both cancellation and commit hold the same lease, including native awaits.
 * Check the request again inside each DB transaction, never just the item ID. */
export async function deleteUnderLease(before: Item, request: PendingDeletion | undefined, deps: {
  read: () => DB
  mutate: (change: (db: DB) => void) => DB
  remove: typeof removeSynced
}) {
  let expected = before
  function current(db: DB) {
    const pending = db.pendingDeletions?.find(p => p.id === before.id)
    const item = db.items.find(i => i.id === before.id)
    if ((request ? !pending || requestKey(pending) !== requestKey(request) : !!pending) ||
        !item || JSON.stringify(item) !== JSON.stringify(expected)) throw stale()
    return item
  }
  const original = current(deps.read())
  if (request?.refs && targets.some(t => request.refs![restoreTargets[t]] !== original.sync?.[restoreTargets[t]])) throw stale()
  for (const target of targets) {
    const key = restoreTargets[target]
    const id = expected.sync?.[key]
    if (!id) continue
    const db = deps.read()
    current(db)
    if (db.items.some(other => other.id !== before.id && other.sync?.[key] === id)) throw stale()
    const result = await deps.remove({ [key]: id })
    if (outcomeErrors(result).length || !result.ok.includes(target)) {
      throw new UserError('部分系统事项未能移除，请在详情中核对后重试')
    }
    // Persist each confirmed removal before attempting another target. A partial
    // failure remains recoverable even if the user keeps the local record.
    const saved = deps.mutate(d => {
      const item = current(d)
      applyRemovedSyncRef(item, target)
      const queued = d.pendingDeletions?.find(p => p.id === item.id)
      if (queued?.refs) delete queued.refs[key]
      if (target !== 'alarm' && !result.missing.includes(target)) {
        item.restoreReview = { ...item.restoreReview, [target]: { id, verifiedRemoved: true, status: 'removed', reason: 'removed' } }
      }
    })
    expected = saved.items.find(i => i.id === before.id)!
  }
  deps.mutate(d => { commitDeletion(d, current(d)) })
}

const production = { read: loadDB, mutate: mutateDB, remove: removeSynced }
export function deleteImmediately(item: Item) {
  return withSyncLease(() => deleteUnderLease(item, undefined, production))
}

export function finishBatch(batch: PendingDeletion[]) {
  return withSyncLease(async () => {
    const db = loadDB()
    if (!sameBatch(db.pendingDeletions ?? [], batch)) throw stale()
    let failed = 0
    for (const request of batch) {
      try {
        const item = db.items.find(i => i.id === request.id)
        if (!item) throw stale()
        await deleteUnderLease(item, request, production)
      } catch {
        // Make failed records visible again. Do not silently retry deletion later.
        mutateDB(d => {
          if (d.pendingDeletions?.some(p => p.id === request.id && requestKey(p) === requestKey(request))) cancelDeletion(d, request.id)
        })
        failed++
      }
    }
    return failed
  })
}
