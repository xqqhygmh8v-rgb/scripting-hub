import { Item, Settings, SyncRefs, SyncMapping, SharedDate } from "./types"
import { BidirectionalAccess, SystemSnapshot, syncEqual } from './bidirectional' 
import { sharedDateOf, toNativeCalendarEnd, fromNativeCalendarEnd, reminderAlarmBase } from "./sync-date"
import { offsetsFor } from "./reminders"
import { creationOffsets } from "./advance"
import { resolveCalendar, resolveManualCalendar } from "./calendar-routing"
import { isCalendarPermissionError } from './ui-message'

function titleOf(item: Item): string {
  return item.code ? `${item.title} ${item.code}` : item.title
}

/** Attachments are app-only; this envelope contains no generated filenames or links. */
function notesOf(item: Item): string {
  return [
    item.place,
    item.note,
    "来自记得",
  ]
    .filter(Boolean)
    .join(" ｜ ")
}

function setEventFields(event: CalendarEvent, item: Item) {
  event.title = titleOf(item)
  const date = sharedDateOf(item, true)
  event.isAllDay = date.allDay
  event.startDate = new Date(date.dueAt!)
  event.endDate = new Date(toNativeCalendarEnd(date.endAt!, date.allDay))
  event.notes = notesOf(item)
  event.location = item.place ?? ""
}

function setReminderFields(r: Reminder, item: Item) {
  r.title = titleOf(item)
  r.notes = notesOf(item)
  r.isCompleted = item.done
  r.dueDateComponents = null
  if (item.dueAt != null) {
    const d = new Date(sharedDateOf(item, false).dueAt!)
    r.dueDateComponents = new DateComponents({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
      ...(item.dateOnly || item.allDay ? {} : { hour: d.getHours(), minute: d.getMinutes() }),
    })
  }
}

async function createCalendarEvent(item: Item, settings: Settings, access: SyncAccess): Promise<string | undefined> {
  if (!item.dueAt) return undefined
  try {
    const { calendar: cal } = await resolveCalendar(item, settings, calendarReadAccess(access))
    if (!cal) return undefined
    if (!access.newCalendarEvent) throw new Error("未注入日历创建能力")
    const event = access.newCalendarEvent()
    setEventFields(event, item)
    event.calendar = cal
    setCalendarAlarms(event, creationOffsets(item, settings, "calendar"), access)
    await event.save()
    return event.identifier
  } catch (e) {
    if (isCalendarPermissionError(e)) throw new Error('请在 iPhone 设置中检查日历访问权限。')
    throw e
  }
}

async function createReminder(item: Item, settings: Settings): Promise<string | undefined> {
  const cal = await Calendar.defaultForReminders()
  if (!cal) return undefined
  const r = new Reminder()
  r.calendar = cal
  setReminderFields(r, item)
  const base = reminderAlarmBase(sharedDateOf(item, false))
  r.alarms = base == null ? [] : creationOffsets(item, settings, "reminder").map(minutes => {
    const fire = new Date(base - minutes * 60000)
    if (!Number.isFinite(fire.getTime())) throw new Error("提醒时间无效")
    return EventAlarm.fromAbsoluteDate(fire)
  })
  await r.save()
  return r.identifier
}

export type SyncTarget = "calendar" | "reminder" | "alarm"
export type SyncOutcome = {
  ok: SyncTarget[]
  missing: SyncTarget[]
  failed: { target: SyncTarget; message: string }[]
  unavailable: SyncTarget[]
}

/** 仅用于自检替换宿主读写；生产始终走默认实现。 */
export type SyncAccess = {
  calendar: (id: string) => Promise<CalendarEvent | null | undefined>
  reminder: (id: string) => Promise<Reminder | null | undefined>
  /** Must prove full read permission; absent/unknown never certifies a null as missing. */
  readPermission?: (target: "calendar" | "reminder") => Promise<"full" | "denied" | "unknown">
  absoluteAlarm?: (date: Date) => EventAlarm
  cancel: (id: string) => Promise<boolean>
  alarms: () => Promise<{ id: string }[]>
  available: () => boolean
  /** Missing injection never falls through to real host APIs. */
  calendars?: () => Promise<Calendar[]>
  defaultCalendar?: () => Promise<Calendar | null>
  newCalendarEvent?: () => CalendarEvent
  relativeAlarm?: (seconds: number) => EventAlarm
  createReminder?: (item: Item, settings: Settings) => Promise<string | undefined>
  createAlarm?: (item: Item) => Promise<string | undefined>
}
export const systemAccess: SyncAccess = {
  calendar: id => CalendarEvent.get(id),
  reminder: id => Reminder.get(id),
  cancel: id => AlarmManager.cancel(id),
  alarms: () => AlarmManager.alarms(),
  available: () => AlarmManager.isAvailable,
  calendars: () => Calendar.forEvents(),
  defaultCalendar: () => Calendar.defaultForEvents(),
  newCalendarEvent: () => new CalendarEvent(),
  absoluteAlarm: date => EventAlarm.fromAbsoluteDate(date),
  readPermission: async () => "unknown",
  relativeAlarm: seconds => EventAlarm.fromRelativeOffset(seconds),
  createReminder,
}
/** Do not merge partial test fakes with production access. */
function calendarReadAccess(access: SyncAccess) {
  return {
    calendars: async () => {
      if (!access.calendars) throw new Error("未注入日历列表能力")
      return access.calendars()
    },
    defaultCalendar: async () => {
      if (!access.defaultCalendar) throw new Error("未注入默认日历能力")
      return access.defaultCalendar()
    },
  }
}
async function createTarget(t: SyncTarget, item: Item, settings: Settings, access: SyncAccess) {
  if (t === "calendar") return createCalendarEvent(item, settings, access)
  if (t === "alarm") throw new Error("已停用闹钟创建，仅保留历史清理")
  const create = access.createReminder
  if (!create) throw new Error("未注入系统创建能力")
  return create(item, settings)
}

function setCalendarAlarms(event: CalendarEvent, minutes: readonly number[], access: SyncAccess) {
  const make = access.relativeAlarm
  if (minutes.length && !make) throw new Error("未注入日历提醒能力")
  event.alarms = minutes.map(n => make!(-n * 60))
}

/** Existing objects must NEVER use new-object deletion compensation.
 * Every save checks the ID, including content-only edits and sync-driven changes.
 */
export async function saveExistingCalendarEvent(
  event: CalendarEvent, item: Item, refs: SyncRefs, persist: PersistRefs, access: SyncAccess, settings?: Settings, alarmsOnly = false
): Promise<void> {
  if (!alarmsOnly && (item.dueAt == null || !Number.isFinite(item.dueAt))) throw new Error("已有日历事件不能清空时间；未删除原事件")
  if (!alarmsOnly && item.calendarId && item.calendarId !== event.calendar?.identifier) {
    event.calendar = await resolveManualCalendar(item.calendarId, calendarReadAccess(access))
  }
  if (!alarmsOnly) setEventFields(event, item)
  // Only an explicit reminder edit may replace an existing event's alarms.
  if (alarmsOnly && settings) setCalendarAlarms(event, offsetsFor(item, settings), access)
  await event.save()
  const savedId = event.identifier
  if (!savedId) throw new Error("事件已保存但未返回有效 ID；未删除或重建原事件")
  if (savedId !== refs.calendarEventId) {
    refs.calendarEventId = savedId
    try { await persist({ ...refs }, { target: "calendar", id: savedId, previousId: item.sync?.calendarEventId }) } catch {
      throw new SyncWriteError(`已有事件已保存，但新 ID 写盘失败；恢复引用 ${savedId}，禁止删除原事件或盲目重建`)
    }
  }
}

/** One-shot explicit UI operation. Retain stored calendarId for future rebuilds.
 * updateSynced ignores that stored preference unless its final moveCalendar argument is true.
 */
export async function moveSyncedCalendar(
  item: Item, calendarId: string, persist: PersistRefs, access: SyncAccess = systemAccess
): Promise<void> {
  if (!calendarId || !item.sync?.calendarEventId) throw new Error("缺少目标日历或已有事件 ID")
  const event = await readSyncedObject("calendar", item.sync.calendarEventId, access)
  if (!event) throw new Error("原事件不存在；不自动新建")
  if (!item.dueAt) throw new Error("条目没有有效事件时间")
  await saveExistingCalendarEvent(event as CalendarEvent, { ...item, calendarId }, { ...item.sync }, persist, access)
}

const targets: SyncTarget[] = ["calendar", "reminder", "alarm"]
const keys = { calendar: "calendarEventId", reminder: "reminderId", alarm: "alarmId" } as const
const labels = { calendar: "日历", reminder: "提醒事项", alarm: "闹钟" }
function message(e: any): string { return e?.message ?? String(e) }
function outcome(): SyncOutcome { return { ok: [], missing: [], failed: [], unavailable: [] } }
export function outcomeErrors(out: SyncOutcome): string[] {
  return [
    ...out.failed.map(f => labels[f.target] + "：" + f.message),
    ...out.unavailable.map(t => labels[t] + "：宿主能力当前不可用，原 id 已保留"),
  ]
}
export function refsAfterRemove(refs: SyncRefs | undefined, out: SyncOutcome): SyncRefs {
  const next = { ...refs }
  for (const t of out.ok) next[keys[t]] = undefined
  return next
}
export function refsAfterComplete(refs: SyncRefs | undefined, out: SyncOutcome): SyncRefs {
  const next = refsAfterReopen(refs, out)
  if (out.ok.includes("alarm")) next.alarmId = undefined
  return next
}
/** Completion/reopen retain live refs; only confirmed missing clears them. */
export function refsAfterReopen(refs: SyncRefs | undefined, out: SyncOutcome): SyncRefs {
  const next = { ...refs }
  for (const target of out.missing) next[keys[target]] = undefined
  return next
}

/** 每个目标独立尝试。只依赖回读/布尔结果，不匹配本地化错误文案。 */
export async function removeSynced(refs?: SyncRefs, access = systemAccess): Promise<SyncOutcome> {
  const out = outcome()
  for (const t of targets) {
    const id = refs?.[keys[t]]
    if (!id) continue
    try {
      if (t === "alarm") {
        if (!access.available()) { out.unavailable.push(t); continue }
        let cancelled = false
        let failure: unknown
        try { cancelled = await access.cancel(id) } catch (e) { failure = e }
        if (!cancelled) {
          if ((await access.alarms()).some(a => a.id === id)) {
            throw failure ?? new Error("取消未成功，闹钟仍存在")
          }
          out.missing.push(t)
        }
      } else {
        const obj = await readSyncedObject(t, id, access)
        if (!obj) out.missing.push(t)
        else {
          if (obj.identifier !== id) throw new Error('系统事项已变化，请刷新后再试')
          // Only a resolved explicit remove plus a null readback bypasses the
          // full-permission requirement. No-op removal and read errors retain refs.
          let removalFailure: unknown
          let removed = false
          try { await obj.remove(); removed = true } catch (e) { removalFailure = e }
          if (removed) {
            const after = await (t === "calendar" ? access.calendar(id) : access.reminder(id))
            if (after) throw new Error("删除后对象仍存在")
          } else {
            if (await readSyncedObject(t, id, access)) throw removalFailure
            out.missing.push(t)
          }
        }
      }
      out.ok.push(t)
    } catch (e) { out.failed.push({ target: t, message: message(e) }) }
  }
  return out
}

async function setCompletion(refs: SyncRefs | undefined, done: boolean, access: SyncAccess): Promise<SyncOutcome> {
  const out = outcome()
  if (refs?.reminderId) {
    try {
      const r = await readSyncedObject("reminder", refs.reminderId, access) as Reminder | null
      if (!r) out.missing.push("reminder")
      else {
        r.isCompleted = done
        let failure: unknown
        try { await r.save() } catch (e) { failure = e }
        const saved = await readSyncedObject("reminder", refs.reminderId, access) as Reminder | null
        if (!saved) out.missing.push("reminder")
        else if (saved.isCompleted !== done) throw failure ?? new Error("完成状态未保存")
      }
      out.ok.push("reminder")
    } catch (e) { out.failed.push({ target: "reminder", message: message(e) }) }
  }
  if (!done && refs?.calendarEventId) {
    try {
      if (!await readSyncedObject("calendar", refs.calendarEventId, access)) out.missing.push("calendar")
    } catch (e) { out.failed.push({ target: "calendar", message: message(e) }) }
  }
  return out
}

export async function completeSynced(refs?: SyncRefs, access = systemAccess): Promise<SyncOutcome> {
  const out = await setCompletion(refs, true, access)
  const alarm = await removeSynced({ alarmId: refs?.alarmId }, access)
  out.ok.push(...alarm.ok)
  out.missing.push(...alarm.missing)
  out.failed.push(...alarm.failed)
  out.unavailable.push(...alarm.unavailable)
  return out
}
export async function reopenSynced(refs?: SyncRefs, access = systemAccess): Promise<SyncOutcome> {
  return setCompletion(refs, false, access)
}

export type RefPatch = { target: SyncTarget; id: string | undefined; previousId: string | undefined }
/** Second argument is an atomic target patch; legacy whole-ref callbacks should migrate. */
export type PersistRefs = (refs: SyncRefs, patch?: RefPatch) => Promise<void>
export type PersistContent = (target: SyncTarget, pending: boolean) => Promise<void>

export async function readSyncedObject(target: "calendar" | "reminder", id: string, access: SyncAccess = systemAccess): Promise<CalendarEvent | Reminder | null> {
  const obj = await (target === "calendar" ? access.calendar(id) : access.reminder(id))
  if (obj) return obj
  if (await access.readPermission?.(target) !== "full") throw new Error("无法确认完整读取权限，空结果不代表已删除；原引用已保留")
  return null
}
class SyncWriteError extends Error {}

/** 新建成功但 id 写盘失败时，只补偿本次新建的对象；不能假装跨系统事务。 */
async function persistCreated(
  item: Item, refs: SyncRefs, t: SyncTarget, id: string,
  persist: PersistRefs, access: SyncAccess
): Promise<void> {
  const key = keys[t]
  const previous = refs[key]
  refs[key] = id
  try { await persist({ ...refs }, { target: t, id, previousId: previous }) } catch (e) {
    const cleanup = await removeSynced({ [key]: id }, access)
    const residual = outcomeErrors(cleanup)
    if (cleanup.ok.includes(t)) refs[key] = previous
    throw new SyncWriteError(
      `「${item.title}」${labels[t]} id 保存失败：${message(e)}` +
      (residual.length ? `；补偿撤回失败，系统中可能残留 ${id}：${residual.join("；")}` : "；本次新建对象已撤回")
    )
  }
}

/** 生产入口先保存条目，再传 persist 逐项保存新 id；无 persist 仅供系统自检探针。 */
export async function syncItem(
  item: Item, settings: Settings, errors: string[] = [],
  persist: PersistRefs = async () => {}, access = systemAccess
): Promise<SyncRefs> {
  const refs: SyncRefs = { ...item.sync }
  for (const t of targets) {
    if (!settings.sync[t] || refs[keys[t]] || (t === "calendar" && item.dueAt == null) || t === "alarm") continue
    try {
      const id = await createTarget(t, item, settings, access)
      if (!id) throw new Error("未能创建，请检查权限、宿主能力或时间")
      await persistCreated(item, refs, t, id, persist, access)
    } catch (e) {
      if (e instanceof SyncWriteError) throw e
      errors.push(labels[t] + "：" + message(e))
    }
  }
  return refs
}

/** Only updates existing refs. Missing never creates; clearing calendar dueAt never deletes. */
export async function updateSynced(
  item: Item, settings: Settings, persist: PersistRefs, access = systemAccess,
  moveCalendar = false, persistContent?: PersistContent, onlyTargets?: SyncTarget[]
): Promise<string[]> {
  const refs = { ...item.sync }
  const errors: string[] = []
  for (const t of targets) {
    const key = keys[t], id = refs[key]
    if (!id || t === "alarm" || (onlyTargets && !onlyTargets.includes(t))) continue
    try {
      if (t === "calendar" && (item.dueAt == null || !Number.isFinite(item.dueAt)))
        throw new Error("已有日历事件不能清空时间；未删除原事件")
      const obj = await readSyncedObject(t, id, access)
      if (!obj) {
        await persist({ ...refs, [key]: undefined }, { target: t, id: undefined, previousId: id })
        refs[key] = undefined
      } else if (t === "calendar") {
        await saveExistingCalendarEvent(obj as CalendarEvent,
          { ...item, calendarId: moveCalendar ? item.calendarId : undefined }, refs, persist, access)
      } else {
        const reminder=obj as Reminder
        const previous=reminderAlarmBase(snapshotOf('reminder',reminder,item).fields.date as SharedDate)
        const next=reminderAlarmBase(sharedDateOf(item,false))
        const alarms=reminder.alarms??[]
        if(previous!==next){
          if(next==null)reminder.alarms=alarms.filter(a=>!!a.structuredLocation)
          else if(previous!=null){
            for(const a of alarms)if(!a.structuredLocation&&a.absoluteDate)a.absoluteDate=new Date(a.absoluteDate.getTime()+next-previous)
            reminder.alarms=alarms
          }else if(alarms.some(a=>!a.structuredLocation&&a.absoluteDate))throw Error('无原日期，无法确定提醒偏移，请在系统内核对')
          else if(item.reminderOffsetsMinutes?.length&&access.absoluteAlarm){
            reminder.alarms=[...alarms,...item.reminderOffsetsMinutes.map(m=>access.absoluteAlarm!(new Date(next-m*60000)))]
          }
        }
        setReminderFields(reminder, item)
        await obj.save()
        const savedId = obj.identifier
        if (!savedId) throw new Error("提醒事项保存后未返回有效 ID；未重建")
        if (savedId !== id) {
          refs[key] = savedId
          await persist({ ...refs }, { target: t, id: savedId, previousId: id })
        }
      }
      await persistContent?.(t, false)
    } catch (e) {
      errors.push(labels[t] + "：" + message(e))
      try { await persistContent?.(t, true) } catch (markError) {
        errors.push(labels[t] + "：重试标记写盘失败：" + message(markError))
      }
    }
  }
  return errors
}

/** Mapping for all new writes, including bidirectional content updates. */
export function systemSyncMapping(item: Item): SyncMapping {
  return { titleSuffix: item.code ? ' ' + item.code : '', notesPrefix: item.place ? item.place + ' ｜ ' : '', notesSuffix: (item.note ? ' ｜ ' : '') + '来自记得' }
}

/** Exact legacy envelope. Never split arbitrary remote notes on ` · `.
 * A mismatch is a visible conflict containing the full user text.
 */
export function legacySyncMapping(item: Item): SyncMapping {
  const files = (item.attachments ?? []).map(a => a.name)
  const link = (item.attachments ?? []).find(a => a.shareUrl)?.shareUrl
  const tail = [files.length ? '附件：' + files.join('、') : '', link ? '附件链接：' + link : '', '来自 Yore Lite'].filter(Boolean).join(' · ')
  return { titleSuffix: item.code ? ' ' + item.code : '', notesPrefix: item.place ? item.place + ' · ' : '', notesSuffix: (item.note ? ' · ' : '') + tail }
}
function snapshotOf(target: 'calendar' | 'reminder', obj: CalendarEvent | Reminder, item: Item): SystemSnapshot {
  const baseline = item.syncBaselines?.[target]
  const mapping = baseline?.id === obj.identifier ? baseline.mapping : undefined
  const rawNotes = obj.notes ?? '', rawTitle = obj.title
  const currentMapping = systemSyncMapping(item)
  const s: SystemSnapshot = { id: obj.identifier, fields: {}, blocked: {}, mapping: mapping ?? currentMapping }
  const suffix = s.mapping!.titleSuffix
  if (!suffix) s.fields.title = rawTitle
  else if (rawTitle.endsWith(suffix)) s.fields.title = rawTitle.slice(0, -suffix.length)
  else { s.fields.title = rawTitle; s.blocked!.title = '旧编号映射不匹配，保留全文' }
  const legacy = legacySyncMapping(item)
  const legacyNotes = legacy.notesPrefix + (item.note ?? '') + legacy.notesSuffix
  // Read both old envelopes exactly, even when no stored baseline exists.
  // Keep the legacy brand here only for compatibility; all new writes use 记得.
  const oldJide: SyncMapping = { ...currentMapping, notesPrefix: item.place ? item.place + ' · ' : '', notesSuffix: (item.note ? ' · ' : '') + '来自 记得' }
  const oldJideNotes = oldJide.notesPrefix + (item.note ?? '') + oldJide.notesSuffix
  const oldPlain: SyncMapping = { ...oldJide, notesSuffix: (item.note ? ' · ' : '') + '来自 Yore Lite' }
  const oldPlainNotes = oldPlain.notesPrefix + (item.note ?? '') + oldPlain.notesSuffix
  const exactLegacy = rawNotes === notesOf(item) || rawNotes === legacyNotes || rawNotes === oldPlainNotes || rawNotes === oldJideNotes
  if (exactLegacy) { s.fields.note = item.note ?? ''; s.mapping = rawNotes === notesOf(item) ? currentMapping : rawNotes === oldPlainNotes ? oldPlain : rawNotes === oldJideNotes ? oldJide : legacy }
  else if (mapping && rawNotes.startsWith(mapping.notesPrefix) && rawNotes.endsWith(mapping.notesSuffix) && rawNotes.length >= mapping.notesPrefix.length + mapping.notesSuffix.length) {
    s.fields.note = rawNotes.slice(mapping.notesPrefix.length, rawNotes.length - mapping.notesSuffix.length)
  } else {
    s.fields.note = rawNotes; s.blocked!.note = '未能证明备注映射，保留系统全文'
  }
  if (target === 'calendar') {
    const e = obj as CalendarEvent
    s.fields.date = { dueAt: e.startDate.getTime(), endAt: fromNativeCalendarEnd(e.endDate.getTime(), e.isAllDay), allDay: e.isAllDay }
    // Keep the actual native end for completion evidence and the raw CAS token.
    // Only the shared date field uses the domain's exclusive boundary.
    s.endAt = e.endDate.getTime(); s.fields.location = e.location ?? ''
  } else {
    const r = obj as Reminder, d = r.dueDateComponents
    const allDay = !!d && d.hour == null && d.minute == null
    let dueAt: number | null = null
    if (d) {
      if (d.year == null || d.month == null || d.day == null || ((d.hour == null) !== (d.minute == null))) throw new Error('提醒日期组件不完整，未修改')
      // DateComponents.date may be null for a date-only value. Read the civil fields
      // explicitly instead of treating that computed getter as proof of no date.
      const civil = new Date(d.year, d.month - 1, d.day, allDay ? 0 : d.hour!, allDay ? 0 : d.minute!)
      if (!Number.isFinite(civil.getTime()) || civil.getFullYear() !== d.year || civil.getMonth() !== d.month - 1 || civil.getDate() !== d.day || (!allDay && (civil.getHours() !== d.hour || civil.getMinutes() !== d.minute))) throw new Error('提醒日期组件无效，未修改')
      dueAt = allDay ? civil.getTime() : d.date?.getTime() ?? civil.getTime()
      if (!Number.isFinite(dueAt)) throw new Error('提醒日期无效，未修改')
    }
    s.fields.date = { dueAt, allDay }
    s.fields.done = r.isCompleted
    // Reminder exposes no independent location field. Legacy place is opaque note metadata.
  }
  if (!s.blocked!.note && !s.blocked!.title) {
    const desired = systemSyncMapping(item)
    // Canonical generated envelope always reserves a note slot, even when empty.
    if (!item.note) desired.notesSuffix = ' ｜ ' + desired.notesSuffix
    s.desiredMapping = desired
  }
  s.token = JSON.stringify({ title: rawTitle, notes: rawNotes, fields: s.fields, endAt: s.endAt, alarms: (obj.alarms ?? []).map(a => ({ absolute: a.absoluteDate?.getTime() ?? null, relative: a.relativeOffset, proximity: a.proximity, location: !!a.structuredLocation })) })
  return s
}
/** EventKit has no atomic CAS. This adapter re-reads immediately before save and verifies
 * afterward; OS edits in the save window cannot be excluded. Use repository shared locks
 * for app writers. No claim of a distributed transaction, no creates or alarm mutations.
 */
export function makeBidirectionalAccess(access: SyncAccess = systemAccess): BidirectionalAccess {
  return {
    read: async (target, id, item) => {
      // Automatic sync must not turn an unreadable target into a confirmed deletion.
      const obj = await readSyncedObject(target, id, access)
      return obj ? snapshotOf(target, obj, item) : null
    },
    compareAndPatch: async (target, expected, patch, item) => {
      const obj = await (target === 'calendar' ? access.calendar(expected.id) : access.reminder(expected.id))
      if (!obj) return false
      const fresh = snapshotOf(target, obj, item)
      if (!syncEqual(fresh, expected) || obj.identifier !== expected.id) return false
      // Preserve each user's own offset. Do not replace alarms with global defaults.
      // Geofence alarms are retained untouched, even when removing the due date.
      if (target === 'reminder' && 'date' in patch) {
        const date = patch.date as SharedDate
        const oldDate = fresh.fields.date as SharedDate
        const oldBase = reminderAlarmBase(oldDate)
        const newBase = reminderAlarmBase(date)
        const r = obj as Reminder
        const alarms = r.alarms ?? []
        const timeAlarms = alarms.filter(a => !a.structuredLocation)
        if (date.dueAt != null && oldBase == null && timeAlarms.some(a => a.absoluteDate != null)) throw new Error('提醒原日期为空，无法证明绝对提醒偏移；保留原事项')
        if (date.dueAt != null && !Number.isFinite(date.dueAt)) throw new Error('提醒日期无效')
        if (date.dueAt == null) r.alarms = alarms.filter(a => !!a.structuredLocation)
        else if (oldBase != null && newBase != null) {
          for (const a of timeAlarms) if (a.absoluteDate) a.absoluteDate = new Date(a.absoluteDate.getTime() + newBase - oldBase)
          // Relative alarms stay relative; use the original alarm objects.
          r.alarms = alarms
        }
      }
      const mapping = expected.desiredMapping ?? expected.mapping ?? systemSyncMapping(item)
      if ('title' in patch) obj.title = String(patch.title) + mapping.titleSuffix
      if ('note' in patch) obj.notes = mapping.notesPrefix + String(patch.note) + mapping.notesSuffix
      if ('date' in patch) {
        const d = patch.date as SharedDate
        if (target === 'calendar') {
          if (d.dueAt == null || !Number.isFinite(d.dueAt) || d.endAt == null || !Number.isFinite(d.endAt) || d.endAt <= d.dueAt) throw new Error('日历时间无效，保留原事件')
          const e = obj as CalendarEvent
          e.isAllDay = d.allDay; e.startDate = new Date(d.dueAt); e.endDate = new Date(toNativeCalendarEnd(d.endAt, d.allDay))
        } else {
          const r = obj as Reminder
          if (d.dueAt == null) r.dueDateComponents = null
          else {
            const dt = new Date(d.dueAt)
            if (!Number.isFinite(dt.getTime())) throw new Error('提醒日期无效')
            r.dueDateComponents = new DateComponents({ year: dt.getFullYear(), month: dt.getMonth() + 1, day: dt.getDate(), ...(d.allDay ? {} : { hour: dt.getHours(), minute: dt.getMinutes() }) })
          }
        }
      }
      if (target === 'calendar' && 'location' in patch) (obj as CalendarEvent).location = String(patch.location)
      if (target === 'reminder' && 'done' in patch) (obj as Reminder).isCompleted = patch.done as boolean
      await obj.save()
      const savedId = obj.identifier
      if (!savedId) throw new Error('系统保存后缺少 ID，未重建')
      try {
        const check = await (target === 'calendar' ? access.calendar(savedId) : access.reminder(savedId))
        if (!check) throw new Error('保存后回读为空，未确认基线')
        if (check.identifier !== savedId) throw new Error('保存后回读 ID 不一致，未确认基线')
        const readItem: Item = { ...item, syncBaselines: { ...item.syncBaselines, [target]: { id: savedId, local: {}, remote: {}, mapping } } }
        const after = snapshotOf(target, check, readItem)
        for (const key of Object.keys(patch) as (keyof typeof patch)[]) if (!syncEqual(after.fields[key], patch[key])) throw new Error('保存后字段回读不一致：' + key)
        return savedId === expected.id ? true : { id: savedId }
      } catch (e) {
        // Save already succeeded. Preserve the known ID without acknowledging content.
        return { id: savedId, unconfirmed: message(e) }
      }
    },
  }
}

/** 把分享链接写进日历事件的 url 字段（提醒事项没有 url，只能进备注） */
export async function setEventLink(item: Item, url: string): Promise<string[]> {
  const errors: string[] = []
  if (item.sync?.calendarEventId) {
    try {
      const ev = await CalendarEvent.get(item.sync.calendarEventId)
      if (ev) {
        ev.url = url
        await ev.save()
      }
    } catch (e: any) {
      errors.push("日历链接：" + (e?.message ?? String(e)))
    }
  }
  return errors
}
