import type { CurrentKind } from "./kinds"
export type Kind = CurrentKind | "pickup"

export interface SyncRefs {
  calendarEventId?: string
  reminderId?: string
  alarmId?: string
}

export interface SyncTargets {
  calendar: boolean
  reminder: boolean
  alarm: boolean
}

export type SyncDestination = "calendar" | "reminder" | "both" | "none"

export interface Item {
  advanceMinutes?: number[]
  id: string
  title: string
  kind: Kind
  /** 绝对时间戳（毫秒），没有明确时间则为 null */
  dueAt: number | null
  /** 仅日期，无具体时刻；日历按全天、提醒按日期保存。 */
  dateOnly?: boolean
  allDay?: boolean
  /** 结束时间（毫秒）；只对日历有意义，没填则默认开始后 1 小时 */
  endAt?: number | null
  /** 旧版本编号兼容，新识别不再生成专用字段。 */
  code?: string
  place?: string
  amount?: number
  note?: string
  done: boolean
  createdAt: number
  /** 录入原文明确指定的去向；仅用于初次自动创建，不限制后续手动切换。 */
  syncDestination?: SyncDestination
  /** 原始输入，便于重新分析 */
  raw?: string
  /** 截图落盘路径 */
  imagePath?: string
  /** 附件（原图 / PDF 等）：本机工作副本 + iCloud Drive 归档 */
  attachments?: Attachment[]
  /** 票据信息（车次/座位/检票口），用于基础记录展示。 */
  ticket?: TicketInfo
  /** 已同步到系统的对象 id，用于撤回 */
  sync?: SyncRefs
  /** Unverified old refs are quarantined here, never passed to automatic sync. */
  restoreReview?: RestoreReview
  /** Per-target three-way evidence; never infer legacy baselines from timestamps. */
  syncBaselines?: Partial<Record<BidirectionalTarget, SyncBaseline>>
  calendarCompletion?: { eventId: string; endAt: number; suppressed?: boolean }
  /** 手动目标日历 ID，保留供重建使用；现存事件仅本次明确 moveCalendar=true 时移动。 */
  calendarId?: string
  /** 完成/恢复状态已保存但系统同步未确认；成功后清除，旧数据缺省。 */
  /** Content retry is target-specific and may only update existing refs, never create. */
  pendingContentSync?: ("calendar" | "reminder")[]
  /** Explicit reminder configuration intent; separate from content convergence. */
  pendingReminderSync?: Partial<Record<BidirectionalTarget, string>>
  /** Explicit unfinished move only; historical calendarId never authorizes retry movement. */
  pendingCalendarMoveId?: string
  pendingStateSync?: "complete" | "reopen"
  /** 本条的通知提前量（分钟）；不填就用全局默认（10） */
  leadMinutes?: number
  /** 自定义本地通知提前量（整数分钟），第一项也是日历主提醒。
   * 仅在用户保存提醒设置时写入，不批量迁移；缺省严格沿用旧字段。
   * 关闭多次提醒只保存第一项，其余未保存草稿由页面保留。 */
  reminderOffsetsMinutes?: number[]
  /** 本条是否多次提醒（提前 1 天 / 1 小时 / leadMinutes）；不填用全局默认 */
  multiReminder?: boolean
}

export type BidirectionalTarget = "calendar" | "reminder"
export type SharedField = "title" | "date" | "location" | "note" | "done"
export type SharedDate = { dueAt: number | null; endAt?: number | null; allDay: boolean }
export type SharedValue = string | boolean | SharedDate
export type SharedFields = Partial<Record<SharedField, SharedValue>>
export interface SyncMapping {
  titleSuffix: string
  notesPrefix: string
  notesSuffix: string
}
export interface SyncBaseline {
  id: string
  local: SharedFields
  remote: SharedFields
  mapping?: SyncMapping
}

export interface TicketInfo {
  /** 车次 / 航班号 / 场次 */
  no?: string
  /** 座位：04车13D号、二等座 13A */
  seat?: string
  /** 检票口 / 登机口 / 入场口 */
  gate?: string
}

export interface Attachment {
  id: string
  /** 文件名（含扩展名） */
  name: string
  kind: "image" | "pdf" | "other"
  bytes: number
  addedAt: number
  /** iCloud Drive 归档路径；iCloud 不可用时为空 */
  iCloudPath?: string
  /** App Group 本地副本；不按时间自动清理。 */
  localPath?: string
  /** 手动生成的分享链接 */
  shareUrl?: string
}

export type ParsedItem = {
  advanceMinutes?: number[]
  syncDestination?: SyncDestination | null
  title: string
  kind?: string
  dueAt?: string | null
  dateOnly?: boolean
  allDay?: boolean
  endAt?: string | null
  code?: string | null
  place?: string | null
  amount?: number | null
  note?: string | null
  ticket?: { no?: string | null; seat?: string | null; gate?: string | null } | null
}

export interface CalendarRule {
  calendarId?: string
  calendarTitle: string
  keywords: string[]
}

export type AIProviderId = 'deepseek' | 'openai' | 'google' | 'alibaba-cn' | 'moonshotai-cn' | 'openrouter' | 'custom'
export type AIProviderConfig = { model?: string; apiKey?: string; api?: string }

export interface Settings {
  aiProvider?: AIProviderId
  aiProviders?: Partial<Record<Exclude<AIProviderId, 'deepseek'>, AIProviderConfig>>
  smartRouting?: boolean
  /** 用户暂不提示的关联核验指纹；不改变系统关联。 */
  dismissedAssociationIssues?: string[]
  /** 仅绑定系统已有可写日历；缺省不迁移旧数据。 */
  defaultCalendarId?: string
  calendarRules?: CalendarRule[]
  /** 旧版字段，仅用于 DeepSeek。 */
  apiKey: string
  /** 默认提前多少分钟提醒（条目可单独覆盖；设置页不展示） */
  leadMinutes: number
  /** 默认自定义提前量（整数分钟）；仅用户保存时写入，不批量迁移。
   * DEFAULT_SETTINGS 不预填该字段，避免合并旧库时覆盖 leadMinutes/multiReminder。 */
  reminderOffsetsMinutes?: number[]
  /** 旧版字段，仅用于 DeepSeek。 */
  model: string
  /** 自动写入哪些系统 App */
  sync: SyncTargets
  /** 附件本地副本保留天数（从结束时间算；不在设置页展示） */
  archiveDays: number
  /** 多次提醒的全局默认值（条目可单独覆盖） */
  multiReminder: boolean
}

export const restoreTargets = {
  calendar: 'calendarEventId', reminder: 'reminderId', alarm: 'alarmId',
} as const
export type RestoreTarget = keyof typeof restoreTargets
export type ReviewStatus = 'removed' | 'missing' | 'unavailable' | 'claimed' | 'mismatch'
export type RestoreReview = Partial<Record<RestoreTarget, {
  id: string
  reason: string
  status?: ReviewStatus
  verifiedRemoved?: boolean
}>>
export type PendingDeletion = {
  id: string
  requestedAt: number
  /** Missing only on requests saved by older versions. */
  requestId?: string
  refs?: SyncRefs
}
export interface TrashEntry {
  verifiedRemoved?: RestoreTarget[]
  item: Item
  deletedAt: number
}

export interface DB {
  /** Same journaled transaction as items; absence is valid for existing databases. */
  trash?: TrashEntry[]
  /** Persistent undo intent; entries stay in items (and retain attachments) until committed. */
  pendingDeletions?: PendingDeletion[]
  revision?: number
  items: Item[]
  settings: Settings
}

export const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  leadMinutes: 10,
  model: "deepseek-flash",
  sync: { calendar: true, reminder: true, alarm: false },
  archiveDays: 30,
  multiReminder: false,
}

/** 日历要的结束时间：有 endAt 就用，否则默认开始后 1 小时（至少 15 分钟） */
export function endOf(item: Item, fallbackMinutes = 60): number | null {
  if (item.dueAt == null) return null
  if (item.endAt != null && item.endAt > item.dueAt) return item.endAt
  return item.dueAt + fallbackMinutes * 60000
}

/** 本地副本的过期锤点：优先结束时间，其次开始时间，最后创建时间 */
export function retentionAnchor(item: Item): number {
  return item.endAt ?? item.dueAt ?? item.createdAt
}
