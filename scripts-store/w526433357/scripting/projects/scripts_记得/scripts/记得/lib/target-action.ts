import type { BidirectionalTarget, DB, Item } from './types'
import { UserError } from './ui-message'

type Target = BidirectionalTarget

export const targetRefKeys = { calendar: 'calendarEventId', reminder: 'reminderId' } as const

export type TargetAction = { itemId: string; target: Target } & (
  { action: 'add'; expectedId?: undefined } | { action: 'remove'; expectedId: string }
)

export function targetActionFor(item: Item, target: Target): TargetAction {
  const id = item.sync?.[targetRefKeys[target]]
  return id ? { itemId: item.id, target, action: 'remove', expectedId: id } : { itemId: item.id, target, action: 'add' }
}

export function isPendingDeletion(db: Pick<DB, 'pendingDeletions'>, itemId: string): boolean {
  return !!db.pendingDeletions?.some(entry => entry.id === itemId)
}

export type TargetActionBlock = 'missing' | 'deleting' | 'changed' | 'restore' | 'conflict' | 'pending-sync' | 'no-date' | 'completed'

export function targetActionBlock(intent: TargetAction, db: Pick<DB, 'items' | 'pendingDeletions'>,
  conflicts: readonly { target: Target }[] = []): TargetActionBlock | undefined {
  const item = db.items.find(i => i.id === intent.itemId)
  if (!item) return 'missing'
  if (isPendingDeletion(db, intent.itemId)) return 'deleting'
  const current = targetActionFor(item, intent.target)
  if (current.action !== intent.action || current.expectedId !== intent.expectedId) return 'changed'
  const target = intent.target
  const key = targetRefKeys[target]
  if (intent.action === 'remove' && db.items.some(other => other.id !== item.id && other.sync?.[key] === intent.expectedId)) return 'changed'
  if (item.restoreReview?.[target]) return 'restore'
  if (conflicts.some(c => c.target === target)) return 'conflict'
  if (item.pendingContentSync?.includes(target) || item.pendingReminderSync?.[target]
    || (target === 'calendar' ? item.pendingCalendarMoveId : item.pendingStateSync)) return 'pending-sync'
  if (intent.action === 'add') {
    if (target === 'calendar' && item.dueAt == null) return 'no-date'
    if (target === 'reminder' && item.done) return 'completed'
  }
}

export function targetActionHint(reason: TargetActionBlock): string {
  switch (reason) {
    case 'missing': return '找不到这条记录。'
    case 'deleting': return '这条记录正在删除。'
    case 'changed': return '同步状态已变化，请查看后再操作。'
    case 'restore': return '请先到回收站确认原来的系统事项。'
    case 'conflict': return '请先选择保留哪一版内容。'
    case 'pending-sync': return '请先重试这条记录的系统同步。'
    case 'no-date': return '设置日期后可添加到日历。'
    case 'completed': return '恢复为未完成后可添加。'
  }
}

export const clearDateHint = '请先在详情的「系统日历」中点「移出」，再清空日期。'

/** Keep the rendered intent through confirmation and the lease wait. Obtain a
 * fresh snapshot again after the asynchronous conflict read, before any write. */
export async function performTargetAction(intent: TargetAction, deps: {
  withLease: (work: () => Promise<void>) => Promise<void>
  read: () => DB
  readConflicts: (id: string) => Promise<readonly { target: Target }[]>
  apply: (intent: TargetAction, item: Item, db: DB) => Promise<void>
}): Promise<void> {
  const check = (db: DB, conflicts?: readonly { target: Target }[]) => {
    const block = targetActionBlock(intent, db, conflicts)
    if (block) throw new UserError(targetActionHint(block))
  }
  await deps.withLease(async () => {
    const before = deps.read()
    check(before)
    const itemBefore = before.items.find(i => i.id === intent.itemId)!
    const conflicts = itemBefore.sync?.calendarEventId || itemBefore.sync?.reminderId
      ? await deps.readConflicts(intent.itemId) : []
    const db = deps.read()
    check(db, conflicts)
    const item = db.items.find(i => i.id === intent.itemId)!
    // Conflict evidence from an earlier record snapshot is not sufficient to remove.
    if (JSON.stringify(itemBefore) !== JSON.stringify(item)) throw new UserError(targetActionHint('changed'))
    await deps.apply(intent, item, db)
  })
}
