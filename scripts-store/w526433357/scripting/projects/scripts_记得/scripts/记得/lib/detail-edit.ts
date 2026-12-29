import { syncEqual } from './bidirectional'
import { applyDraft, fmtDueText, itemDraft, type ItemDraft } from './edit'
import { dayStart } from './sync-date'
import { clearDateHint, isPendingDeletion, targetActionHint } from './target-action'
import type { DB, Item } from './types'
import { UserError } from './ui-message'

export type DetailDraft = ItemDraft & { calendarId?: string }

export function startEdit(item: Item) {
  const baseline: DetailDraft = { ...itemDraft(item), calendarId: item.calendarId }
  return { item, baseline, draft: baseline }
}

export type DetailEdit = ReturnType<typeof startEdit>

export function hasEdits(edit: DetailEdit | undefined) {
  return !!edit && !syncEqual(edit.baseline, edit.draft)
}

/** Inside mutateDB: validate the entire change before applying any part of it. */
export function commitDetailEdit(db: DB, edit: DetailEdit, raw: string): string | undefined {
  const { item: before, baseline, draft } = edit
  const latest = db.items.find(i => i.id === before.id)
  if (!latest) throw new UserError(targetActionHint('missing'))
  if (isPendingDeletion(db, before.id)) throw new UserError(targetActionHint('deleting'))
  const stale = () => new UserError('记录刚有更新，请重新载入后核对。')
  if (latest.sync?.calendarEventId !== before.sync?.calendarEventId ||
      latest.sync?.reminderId !== before.sync?.reminderId ||
      !syncEqual(latest.restoreReview, before.restoreReview)) throw stale()

  const { item: next, timeWarning } = applyDraft(before, draft)
  const timeChanged = draft.due !== baseline.due || draft.end !== baseline.end || draft.dateOnly !== baseline.dateOnly
  const patch: Partial<Item> = {}
  // System notes and imported titles can be longer than the parser's input limits.
  if (draft.note !== baseline.note) next.note = draft.note || undefined
  if (draft.place !== baseline.place) next.place = draft.place.trim() || undefined
  if (draft.title !== baseline.title) next.title = draft.title.trim() || '未命名'
  if (timeChanged) {
    if (next.dueAt == null && latest.sync?.calendarEventId) throw new UserError(clearDateHint)
    if (next.allDay && next.dueAt != null) next.dueAt = dayStart(next.dueAt)
    // Both pickers specify a full date. Never infer an overnight range from an earlier end.
    if (timeWarning || (draft.end && (next.endAt == null || fmtDueText(next.endAt) !== draft.end)))
      throw new UserError('请检查开始时间和结束时间。')
  }
  const keys = ['kind', 'title', 'place', 'note', 'dueAt', 'endAt', 'dateOnly', 'allDay'] as const
  for (const key of keys) {
    const changed = key === 'dueAt' || key === 'endAt' || key === 'dateOnly' || key === 'allDay'
      ? timeChanged : draft[key] !== baseline[key]
    if (!changed) continue
    if (!syncEqual(latest[key], before[key]) && !syncEqual(latest[key], next[key])) throw stale()
    Object.assign(patch, { [key]: next[key] })
  }
  const contentChanged = Object.keys(patch).length > 0
  if (raw !== (before.raw ?? '')) {
    if (latest.raw !== before.raw && latest.raw !== raw) throw stale()
    patch.raw = raw
  }
  if (draft.calendarId !== baseline.calendarId) {
    if (latest.calendarId !== before.calendarId || latest.pendingCalendarMoveId !== before.pendingCalendarMoveId) throw stale()
    if (latest.restoreReview?.calendar) throw new UserError('请先到回收站确认原来的日程。')
    patch.calendarId = draft.calendarId
    patch.pendingCalendarMoveId = latest.sync?.calendarEventId ? draft.calendarId : undefined
  }
  const pending = new Set(latest.pendingContentSync)
  if (latest.sync?.calendarEventId && (contentChanged || patch.pendingCalendarMoveId)) pending.add('calendar')
  if (latest.sync?.reminderId && contentChanged) pending.add('reminder')
  Object.assign(latest, patch)
  if (pending.size) latest.pendingContentSync = [...pending]
  return patch.pendingCalendarMoveId
}
