import { parseCivilDate, dayStart, sharedDateOf } from "./sync-date"
import { createStoreRepository, StoreError } from "./store-repository"
import { removeAttachmentFiles } from "./files"
import { DB, Item, Kind, ParsedItem, Settings, SyncRefs, RestoreTarget, TrashEntry } from "./types"
import { commitRestore, commitRestoreReview, restoreCandidates } from './home-actions'
import type { RestoreChecks } from './home-actions'
import { systemAccess } from './system'
import type { SyncAccess } from './system'
import { isCurrentKind } from "./kinds"

const DIR = FileManager.appGroupDocumentsDirectory + "/Jide"
const IMG_DIR = DIR + "/images"

export { StoreError } from "./store-repository"
const repository = createStoreRepository(DIR, FileManager)
export const { loadDB, saveDB, mutateDB, restoreDBBackup } = repository

/** Complete reference set for any legacy, explicit file cleanup. */
export function attachmentReferenceItems(db: DB): Item[] {
  return [...db.items, ...(db.trash ?? []).map(entry => entry.item)]
}

/** Only lookup original IDs. Never infer deletion from null or use title/date to relink. */
export async function checkRestoreRefs(candidates: RestoreChecks, access: SyncAccess = systemAccess): Promise<RestoreChecks> {
  const targets = Object.keys(candidates) as RestoreTarget[]
  const checks: RestoreChecks = {}
  for (const target of targets) {
    const candidate = candidates[target]
    if (!candidate) continue
    const { id } = candidate
    const verifiedRemoved = candidate.verifiedRemoved === true
    let status: 'removed' | 'missing' | 'unavailable' | 'mismatch' | undefined
    try {
      if (target === 'alarm') {
        if (!access.available()) status = 'unavailable'
        else if (!(await access.alarms()).some(alarm => alarm.id === id)) status = 'missing'
      } else {
        // A null lookup alone never authorizes recreation. Only our own successful
        // remove + empty readback proves removal of this exact ID on older hosts.
        const obj = await access[target](id)
        if (obj) {
          if (obj.identifier !== id) status = 'mismatch'
        } else {
          const permission = await access.readPermission?.(target)
          if (permission === 'denied') status = 'unavailable'
          else if (verifiedRemoved) status = 'removed'
          else status = permission === 'full' ? 'missing' : 'unavailable'
        }
      }
    } catch { status = 'unavailable' }
    checks[target] = { id, status, reason: status, verifiedRemoved }
  }
  return checks
}

export async function restoreTrashEntry(entry: TrashEntry): Promise<DB> {
  const checks = await checkRestoreRefs(restoreCandidates(entry.item, entry.verifiedRemoved))
  return mutateDB(db => { commitRestore(db, entry, checks) })
}

export async function recheckRestoredItem(item: Item): Promise<DB> {
  if (!Object.keys(item.restoreReview ?? {}).length) throw new StoreError('这条记录没有待复核关联')
  const checks = await checkRestoreRefs(item.restoreReview ?? {})
  return mutateDB(db => commitRestoreReview(db, item, checks))
}

export function patchSyncRefs(id: string, before: SyncRefs | undefined, next: SyncRefs | undefined): DB {
  return mutateDB(db => {
    const it = db.items.find(i => i.id === id)
    if (!it) throw new StoreError("同步期间条目已被删除")
    const refs = { ...it.sync }
    let removedStateRef = false
    for (const key of ["calendarEventId", "reminderId", "alarmId"] as const) {
      if (before?.[key] === next?.[key] || refs[key] === next?.[key]) continue
      if (refs[key] !== before?.[key]) throw new StoreError("关联已由另一入口修改，请刷新后重试")
      const reviewTarget = key === 'calendarEventId' ? 'calendar' : key === 'reminderId' ? 'reminder' : 'alarm'
      const review = it.restoreReview?.[reviewTarget]
      if (next?.[key] && review) {
        // Only the explicit rebuild of a verified removed object may retire a review.
        if (before?.[key] || !review.verifiedRemoved || review.status !== 'removed')
          throw new StoreError("请先确认原关联")
        delete it.restoreReview![reviewTarget]
        if (!Object.keys(it.restoreReview!).length) delete it.restoreReview
      }
      refs[key] = next?.[key]
      // No cleanup on a stale, already applied unlink or on ID rotation.
      if (!next?.[key]) {
        if (key !== 'calendarEventId') removedStateRef = true
        if (reviewTarget === 'alarm') continue
        if (it.syncBaselines) delete it.syncBaselines[reviewTarget]
        if (it.pendingReminderSync) {
          delete it.pendingReminderSync[reviewTarget]
          if (!Object.keys(it.pendingReminderSync).length) it.pendingReminderSync = undefined
        }
        it.pendingContentSync = (it.pendingContentSync ?? []).filter(t => t !== reviewTarget)
        if (!it.pendingContentSync.length) it.pendingContentSync = undefined
        if (reviewTarget === 'calendar') { it.pendingCalendarMoveId = undefined; it.calendarCompletion = undefined }
      }
    }
    it.sync = refs
    if (removedStateRef && !refs.reminderId && !(it.pendingStateSync === 'complete' && refs.alarmId))
      it.pendingStateSync = undefined
  })
}
export function refsWriter(item: Item): (next: SyncRefs) => Promise<void> {
  let before = { ...item.sync }
  return async next => { patchSyncRefs(item.id, before, next); before = { ...next } }
}

export function getItem(id: string): Item | undefined { return loadDB().items.find(i => i.id === id) }

/** 把截图落到 App Group，详情页能回看原图 */
export function saveImage(id: string, data: Data): string | undefined {
  try {
    FileManager.createDirectorySync(IMG_DIR, true)
    const p = IMG_DIR + "/" + id + ".jpg"
    FileManager.writeAsDataSync(p, data)
    return p
  } catch (e) {
    console.log("saveImage failed: " + String(e))
    return undefined
  }
}

export function deleteImageIfUnused(path?: string): void {
  if (!path) return
  removeAttachmentFiles({ id: "legacy-image", name: "image", kind: "image", bytes: 0, addedAt: 0, localPath: path }, attachmentReferenceItems(loadDB()))
}

export function deleteImage(path?: string): void {
  // Legacy entry must obey the same managed-path and live-reference checks.
  deleteImageIfUnused(path)
}

export function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}



/** 把 AI 解析结果转成可存储的 Item，任何非法字段一律降级而不是抛错 */
export function normalizeItem(p: ParsedItem, raw?: string): Item {
  const kind: Kind = isCurrentKind(p.kind) ? p.kind : "todo"
  let dueAt: number | null = null
  if (p.dueAt) {
    const date = p.dueAt.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    const t = date ? new Date(Number(date[1]), Number(date[2])-1, Number(date[3])).getTime() : Date.parse(p.dueAt)
    if (!isNaN(t)) {
      const now = Date.now()
      // 拒绝明显荒谬的时间：一年前 ~ 三年后
      if (t > now - 365 * 86400000 && t < now + 3 * 365 * 86400000) dueAt = t
    }
  }
  const amount =
    typeof p.amount === "number" && isFinite(p.amount) ? p.amount : undefined
  const ticket = p.ticket
    ? {
        no: p.ticket.no ? String(p.ticket.no).trim().slice(0, 24) : undefined,
        seat: p.ticket.seat ? String(p.ticket.seat).trim().slice(0, 32) : undefined,
        gate: p.ticket.gate ? String(p.ticket.gate).trim().slice(0, 24) : undefined,
      }
    : undefined
  const hasTicket = !!ticket && !!(ticket.no || ticket.seat || ticket.gate)
  let endAt: number | null = null
  if (p.endAt && dueAt != null) {
    const e = parseCivilDate(p.endAt)
    // 结束时间必须晚于开始且不超过 24 小时
    if (!isNaN(e) && e > dueAt && (p.dateOnly || p.allDay || /^\d{4}-\d{2}-\d{2}$/.test(p.dueAt ?? "") || e - dueAt <= 86400000)) endAt = e
  }
  return {
    id: makeId(),
    title: (p.title || "未命名").trim().slice(0, 80),
    kind,
    dueAt: dueAt != null && (p.dateOnly || p.allDay) ? dayStart(dueAt) : dueAt,
    dateOnly: dueAt != null && (p.dateOnly === true || p.allDay === true || /^\d{4}-\d{2}-\d{2}$/.test(p.dueAt ?? "")),
    allDay: dueAt != null && (p.allDay === true || p.dateOnly === true || /^\d{4}-\d{2}-\d{2}$/.test(p.dueAt ?? "")),
    endAt,
    place: p.place ? String(p.place).trim().slice(0, 60) : undefined,
    amount,
    ticket: hasTicket ? ticket : undefined,
    note: p.note ? String(p.note).trim().slice(0, 200) : undefined,
    done: false,
    createdAt: Date.now(),
    ...(Array.isArray((p as any).advanceMinutes)?{advanceMinutes:(p as any).advanceMinutes}:{}),
    syncDestination: p.syncDestination ?? undefined,
    ...(raw && raw.trim() ? { raw: raw.trim() } : {}),
  }
}

export function sortItems(items: Item[]): Item[] {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    if (a.dueAt && b.dueAt) return a.dueAt - b.dueAt
    if (a.dueAt) return -1
    if (b.dueAt) return 1
    return b.createdAt - a.createdAt
  })
}

export function pendingItems(items: Item[]): Item[] {
  return sortItems(items.filter(i => !i.done))
}

export type ItemGroup = "today" | "future" | "past" | "older" | "unscheduled" | "done"

/** 列表分组：今日 / 未来 / 历史（3 天内）/ 更久之前 / 待安排 / 已完成 */
export function groupOf(item: Item, now = Date.now()): ItemGroup {
  if (item.done) return "done"
  if (item.dueAt == null) return "unscheduled"
  const today = dayStart(now)
  // 首页按本地自然日分组：今天尚未完成的事项不进历史。
  const date = sharedDateOf(item, true)
  const startDay = dayStart(item.dueAt)
  if (startDay > today) return "future"
  const homeDay = date.allDay ? dayStart(date.endAt! - 1) : startDay
  if (homeDay >= today) return "today"
  const d = new Date(today)
  const recent = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 3).getTime()
  return homeDay >= recent ? "past" : "older"
}

export function groupItems(items: Item[], now = Date.now()): Record<ItemGroup, Item[]> {
  const out: Record<ItemGroup, Item[]> = { today: [], future: [], past: [], older: [], unscheduled: [], done: [] }
  for (const it of sortItems(items)) out[groupOf(it, now)].push(it)
  // 已完成按事项时间倒序；没有安排时间时使用创建时间。
  out.done.sort((a, b) => (b.dueAt ?? b.createdAt) - (a.dueAt ?? a.createdAt) || b.createdAt - a.createdAt)
  return out
}

export function settingsFrom(db: DB): Settings {
  return db.settings
}

