import type { Item, Settings, CalendarRule } from "./types"
import { isCalendarPermissionError } from './ui-message'

/** Metadata-only shape: accepts host Calendar objects and plain test fixtures. */
export interface RoutingCalendar {
  identifier: string
  title: string
  isForEvents: boolean
  allowsContentModifications: boolean
  source?: { identifier: string; title: string; type: string }
}
export type CalendarChoice = { id: string; title: string; account: string }
export type CalendarOption = CalendarChoice & { label: string; ambiguous: boolean }
export function calendarDisplayName(value: string, fallback = '未命名日历') {
  const name = value.trim()
  return name && !/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i.test(name) ? name : fallback
}
export function calendarChoices(calendars: readonly CalendarChoice[]): CalendarOption[] {
  const byId = Array.from(new Map(calendars.map(c => [c.id, c])).values())
  const names = byId.map(c => calendarDisplayName(c.title))
  const labels = byId.map((c, i) => ({ ...c, label: names.indexOf(names[i]) !== names.lastIndexOf(names[i])
    ? `${names[i]}（${calendarDisplayName(c.account, '未知账号')}）` : names[i] }))
  return labels.map(c => ({ ...c, ambiguous: labels.some(other => other.id !== c.id && other.label === c.label) }))
}

/** Share the same writable menu options between settings and individual calendar selection. */
export async function loadCalendarChoices(
  read: () => Promise<readonly RoutingCalendar[]> = () => Calendar.forEvents()
): Promise<CalendarOption[]> {
  return calendarChoices(writableCalendars(await read()).map(c => ({
    id: c.identifier, title: c.title, account: c.source?.title ?? '',
  })))
}

export type CalendarRoutingInput = Pick<Item, "calendarId" | "raw" | "title" | "note">
export type CalendarRoutingSettings = Pick<Settings, "defaultCalendarId" | "calendarRules">
export type CalendarRouteReason = "manual" | "explicit" | "keyword" | "configured-default" | "personal" | "system-default" | "unavailable"
export interface CalendarRoute<T> { calendar: T | null; reason: CalendarRouteReason }

export const BUILTIN_CALENDAR_RULES: readonly CalendarRule[] = [
  {
    calendarTitle: "工作",
    keywords: [
      "会议", "开会", "例会", "工作", "项目", "验收", "协调", "工程",
      "评审", "汇报", "出差", "培训", "客户", "合同", "招标", "投标",
      "报销", "签字", "加班", "值班", "施工", "现场",
    ],
  },
  {
    calendarTitle: "家庭",
    keywords: [
      "家庭", "家人", "孩子", "宝宝", "家长会", "接送", "爸妈", "父母",
      "老人", "亲戚", "聚餐", "婚礼", "喜酒", "生日", "纪念日", "幼儿园",
      "学校", "兴趣班", "辅导班", "居家", "装修", "家具",
    ],
  },
  {
    calendarTitle: "出行",
    keywords: [
      "出行", "旅游", "旅行", "机票", "航班", "火车票", "高铁", "动车",
      "酒店", "入住", "民宿", "登机", "机场", "火车站", "车票",
    ],
  },
  {
    calendarTitle: "健康",
    keywords: [
      "体检", "复查", "看病", "医院", "诊所", "中医", "挂号", "牙科",
      "疫苗", "买药", "就医",
    ],
  },
  {
    calendarTitle: "学习",
    keywords: [
      "考试", "课程", "上课", "讲座", "学习", "报名", "面试", "复习",
    ],
  },
]

const CALENDAR_KEYWORD_PRESETS: readonly { match: readonly string[]; keywords: readonly string[] }[] = [
  { match: ["工作", "办公", "公司", "业务"], keywords: BUILTIN_CALENDAR_RULES[0].keywords },
  { match: ["家庭", "家事", "家人", "家里"], keywords: BUILTIN_CALENDAR_RULES[1].keywords },
  { match: ["出行", "旅行", "旅游", "差旅", "行程"], keywords: BUILTIN_CALENDAR_RULES[2].keywords },
  { match: ["健康", "医疗", "医院", "看病"], keywords: BUILTIN_CALENDAR_RULES[3].keywords },
  { match: ["学习", "课程", "考试", "成长"], keywords: BUILTIN_CALENDAR_RULES[4].keywords },
  {
    match: ["个人", "生活", "日常"],
    keywords: ["理发", "保养", "洗车", "年检", "换胎", "银行", "缴费", "水电", "运动", "健身", "快递", "取件"],
  },
]

export function suggestedKeywordsForCalendar(calendarTitle: string): string[] {
  const title = calendarTitle.trim()
  if (!title) return []
  const exact = CALENDAR_KEYWORD_PRESETS.find(preset => preset.match.some(name => title === name))
  if (exact) return [...exact.keywords]
  const partial = CALENDAR_KEYWORD_PRESETS.find(preset => preset.match.some(name => title.includes(name)))
  return partial ? [...partial.keywords] : []
}

export function presetCalendarRules(options: readonly CalendarOption[]): CalendarRule[] {
  const rules: CalendarRule[] = []
  for (const option of options) {
    if (option.ambiguous) continue
    const keywords = suggestedKeywordsForCalendar(option.title)
    if (!keywords.length) continue
    rules.push({ calendarId: option.id, calendarTitle: option.title, keywords })
  }
  return rules
}
export function writableCalendars<T extends RoutingCalendar>(calendars: readonly T[]): T[] {
  return calendars.filter(c => !!c.identifier && c.isForEvents && c.allowsContentModifications)
}
function uniqueBy<T>(values: readonly T[], key: (value: T) => string): T | null {
  const ids = new Map(values.map(value => [key(value), value]))
  return ids.size === 1 ? ids.values().next().value ?? null : null
}
function unique<T extends RoutingCalendar>(calendars: readonly T[]): T | null {
  return uniqueBy(calendars, calendar => calendar.identifier)
}
/** Both the settings label and routing use the same legacy title / exact ID rules. */
function findRuleCalendar<T extends { title: string }>(rule: CalendarRule, calendars: readonly T[], id: (calendar: T) => string): T | null {
  return uniqueBy(calendars.filter(c => rule.calendarId ? id(c) === rule.calendarId : c.title === rule.calendarTitle.trim()), id)
}
export function calendarForRule<T extends CalendarChoice>(rule: CalendarRule, options: readonly T[]): T | null {
  return findRuleCalendar(rule, options, c => c.id)
}
function systemRoute<T extends RoutingCalendar>(systemDefault: T | null): CalendarRoute<T> {
  return systemDefault && writableCalendars([systemDefault]).length ?
    { calendar: systemDefault, reason: "system-default" } : { calendar: null, reason: "unavailable" }
}
/** Pure, deterministic, no host APIs, network, storage or calendar creation.
 * Explicit/keyword ambiguity goes to the default chain, never first-match wins.
 * A stale manual target keeps the legacy system-default fallback for new events only.
 */
export function selectCalendar<T extends RoutingCalendar>(
  item: CalendarRoutingInput, settings: CalendarRoutingSettings,
  calendars: readonly T[], systemDefault: T | null
): CalendarRoute<T> {
  const writable = writableCalendars(calendars)
  const fallback = (): CalendarRoute<T> => {
    const configured = settings.defaultCalendarId && unique(writable.filter(c => c.identifier === settings.defaultCalendarId))
    if (configured) return { calendar: configured, reason: "configured-default" }
    const personal = unique(writable.filter(c => c.title === "个人"))
    return personal ? { calendar: personal, reason: "personal" } : systemRoute(systemDefault)
  }
  if (item.calendarId) {
    const manual = unique(writable.filter(c => c.identifier === item.calendarId))
    return manual ? { calendar: manual, reason: "manual" } : systemRoute(systemDefault)
  }
  const raw = item.raw ?? ""
  // Only original input can explicitly request a calendar; AI-generated text cannot.
  const titles = Array.from(new Set(calendars.map(c => c.title).filter(Boolean)))
  const explicitTitles = titles.filter(title => raw.includes(title + "分类") || raw.includes(title + "日历"))
  if (explicitTitles.length) {
    const explicit = explicitTitles.length === 1 ? unique(writable.filter(c => c.title === explicitTitles[0])) : null
    return explicit ? { calendar: explicit, reason: "explicit" } : fallback()
  }
  const custom = settings.calendarRules ?? []
  const text = [item.raw, item.title, item.note].filter(Boolean).join("\n").toLowerCase()
  const matches = (rule: CalendarRule) => rule.keywords.some(value => {
    const keyword = value.trim().toLowerCase()
    return keyword !== '' && text.includes(keyword)
  })
  // A user's matching rule takes precedence over the built-in suggestions.
  // A rule for a built-in title still replaces that rule, even with no keywords.
  const matched = custom.filter(matches)
  if (!matched.length) matched.push(...BUILTIN_CALENDAR_RULES.filter(rule =>
    !custom.some(candidate => candidate.calendarTitle.trim() === rule.calendarTitle) && matches(rule)))
  if (matched.length) {
    const resolved = matched.map(rule => findRuleCalendar(rule, writable, c => c.identifier))
    const target = resolved.every(Boolean) ? unique(resolved as T[]) : null
    return target ? { calendar: target, reason: "keyword" } : fallback()
  }
  return fallback()
}

export interface CalendarReadAccess<T extends RoutingCalendar> {
  calendars: () => Promise<T[]>
  defaultCalendar: () => Promise<T | null>
}
/** Reads are separately injectable. A list failure bypasses rules/personal and uses system default. */
export async function resolveCalendar<T extends RoutingCalendar>(
  item: CalendarRoutingInput, settings: CalendarRoutingSettings, access: CalendarReadAccess<T>
): Promise<CalendarRoute<T>> {
  let permissionError: unknown
  let calendars: T[] | undefined
  try { calendars = await access.calendars() } catch (e) {
    if (isCalendarPermissionError(e)) permissionError = e
  }
  if (calendars) {
    const routed = selectCalendar(item, settings, calendars, null)
    if (routed.calendar) return routed
  }
  let def: T | null = null
  try { def = await access.defaultCalendar() } catch (e) {
    if (isCalendarPermissionError(e)) permissionError = e
  }
  const fallback = systemRoute(def)
  if (!fallback.calendar && permissionError) throw permissionError
  return fallback
}

/** Existing events never apply automatic routing or default fallback. */
export async function resolveManualCalendar<T extends RoutingCalendar>(
  calendarId: string, access: Pick<CalendarReadAccess<T>, "calendars">
): Promise<T> {
  const target = unique(writableCalendars(await access.calendars()).filter(c => c.identifier === calendarId))
  if (!target) throw new Error("所选日历不存在、不可写或不可唯一匹配；原事件不迁移")
  return target
}
