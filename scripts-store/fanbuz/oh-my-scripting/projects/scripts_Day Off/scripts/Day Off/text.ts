import { Device } from "scripting"
import { addDays, CustomGroup, Day, daysBetween, Holiday, nextBreak, Pattern, Specials, toDate, toRanges } from "./days"

export const isChinese = Device.systemLanguageCode === "zh"
const locale = isChinese ? "zh-CN" : "en-US"

const zh = {
  title: "上班吗",
  close: "关闭",
  retry: "重试",
  failedTitle: "放假安排加载失败",
  failedMessage: "请检查网络连接。",
  today: "今天",
  tomorrow: "明天",
  work: "上班",
  off: "休息",
  workBadge: "班",
  offBadge: "休",
  weekend: "周末",
  workday: "普通工作日",
  holiday: (name: string) => `${name}放假`,
  makeup: (name: string) => `${name}调休补班`,
  makeupLabel: (name: string) => `${name}补班`,
  lastWorkday: (day: string, length: number) => `${day}上完，休 ${length} 天`,
  untilBreak: (day: string, workdays: number, length: number) => `${day.replace("天", "")}起连上 ${workdays} 天，休 ${length} 天`,
  breakUntil: (date: string) => `休到${date}`,
  lastDayOff: "休息的最后一天",
  nextWeeks: (months: string) => `近四周 · ${months}`,
  holidays: "放假安排",
  consecutive: (days: number) => (days > 1 ? `连休 ${days} 天` : "休 1 天"),
  inTotal: (days: number) => `共休 ${days} 天`,
  makeupOn: (dates: string) => `补班：${dates}`,
  daysLeft: (days: number) => `还有 ${days} 天`,
  now: "放假中",
  notPublished: "之后的放假安排还没有公布，公布后会自动更新。",
  source: "放假安排来自苹果日历，适用于中国大陆。",
  settings: "我的安排",
  rest: "平时休息",
  restOptions: { double: "双休", single: "单休（周日）", alternate: "大小周" },
  thisSaturday: "本周六",
  remind: "补班和值班提醒",
  remindNote: "补班或值班前一晚 8 点提醒您，记得定闹钟。",
  remindFailed: "无法开启提醒，请在系统设置中允许 Scripting 发送通知。",
  remindTitle: "明天要上班",
  remindBody: (date: string, name: string) => `${date}是${name}调休补班，记得定闹钟。`,
  remindCustomBody: (date: string) => `${date}要上班，记得定闹钟。`,
  widgetEmpty: "打开脚本即可显示",
  year: "全年日历",
  yearNote: "点一下切换上班和休息，再点一下恢复。",
  customDays: "自定义日期",
  customNote: "值班、加班、年假或公司放假都可以设置，优先于官方安排。",
  holidayDuty: (name: string) => `${name}值班`,
  dutyOn: (dates: string) => `值班：${dates}`,
  pickDays: "在日历上点选",
  addRange: "添加一段日期",
  customOff: "自定义休息",
  customWork: "自定义上班",
  name: "名称",
  offPrompt: "例如：公司放假（可不填）",
  workPrompt: "例如：值班（可不填）",
  start: "开始",
  end: "结束",
  save: "保存",
  cancel: "取消",
  remove: "删除",
  separator: "、",
}

const en: typeof zh = {
  title: "Day Off",
  close: "Close",
  retry: "Retry",
  failedTitle: "Couldn't Load Holidays",
  failedMessage: "Check your internet connection.",
  today: "Today",
  tomorrow: "Tomorrow",
  work: "Workday",
  off: "Day off",
  workBadge: "Work",
  offBadge: "Off",
  weekend: "Weekend",
  workday: "Regular workday",
  holiday: (name) => name,
  makeup: (name) => `Make-up day for ${name}`,
  makeupLabel: () => "Make-up day",
  lastWorkday: (_, length) => `Then ${length} day${length === 1 ? "" : "s"} off`,
  untilBreak: (_, workdays, length) => `${workdays} workdays, then ${length} off`,
  breakUntil: (date) => `Off until ${date}`,
  lastDayOff: "Last day off",
  nextWeeks: (months) => `Next Four Weeks · ${months}`,
  holidays: "Holidays",
  consecutive: (days) => `${days} day${days === 1 ? "" : "s"} off`,
  inTotal: (days) => `${days} days off`,
  makeupOn: (dates) => `Make-up: ${dates}`,
  daysLeft: (days) => `In ${days} day${days === 1 ? "" : "s"}`,
  now: "Now",
  notPublished: "Later holidays haven't been announced yet. They will appear here automatically.",
  source: "Holidays come from Apple's calendar and apply to China mainland.",
  settings: "My Schedule",
  rest: "Days off",
  restOptions: { double: "Sat and Sun", single: "Sunday only", alternate: "Every other Saturday" },
  thisSaturday: "This Saturday",
  remind: "Workday reminders",
  remindNote: "Get a reminder at 8 PM the evening before a make-up day or holiday duty.",
  remindFailed: "Couldn't turn on reminders. Allow notifications for Scripting in Settings.",
  remindTitle: "You Work Tomorrow",
  remindBody: (date, name) => `${date} is a make-up day for ${name}. Remember to set an alarm.`,
  remindCustomBody: (date) => `You work on ${date}. Remember to set an alarm.`,
  widgetEmpty: "Open the script once to show this",
  year: "Full Year",
  yearNote: "Tap a day to switch between work and off. Tap again to undo.",
  customDays: "Custom Days",
  customNote: "Set holiday duty, extra workdays, leave or company holidays. They replace the official schedule.",
  holidayDuty: (name) => `On duty, ${name}`,
  dutyOn: (dates) => `On duty: ${dates}`,
  pickDays: "Pick on Calendar",
  addRange: "Add Date Range",
  customOff: "Custom day off",
  customWork: "Custom workday",
  name: "Name",
  offPrompt: "Company holiday (optional)",
  workPrompt: "On duty (optional)",
  start: "Start",
  end: "End",
  save: "Save",
  cancel: "Cancel",
  remove: "Delete",
  separator: " · ",
}

export const t = isChinese ? zh : en

const ENGLISH_NAMES: Record<string, string> = {
  元旦: "New Year's Day",
  春节: "Spring Festival",
  清明: "Qingming Festival",
  清明节: "Qingming Festival",
  劳动节: "Labor Day",
  端午节: "Dragon Boat Festival",
  中秋节: "Mid-Autumn Festival",
  国庆节: "National Day",
}

export const holidayName = (name: string) => (isChinese ? name : ENGLISH_NAMES[name] ?? name) || t.customOff
export const formatDate = (date: string) => toDate(date).toLocaleDateString(locale, { month: isChinese ? "long" : "short", day: "numeric" })
export const formatWeekday = (date: string) => toDate(date).toLocaleDateString(locale, { weekday: "short" })
export const formatFull = (date: string) => (isChinese ? `${formatDate(date)}（${formatWeekday(date)}）` : `${formatWeekday(date)}, ${formatDate(date)}`)

export function formatRange({ start, end }: { start: string; end: string }): string {
  if (start === end) return formatFull(start)
  const sameMonth = start.slice(0, 7) === end.slice(0, 7)
  return `${formatDate(start)}–${sameMonth ? `${toDate(end).getDate()}${isChinese ? "日" : ""}` : formatDate(end)}`
}

// Lists dates without repeating the month, as in 2月1日、3日、5日. A single date also gets its weekday.
export function formatDates(dates: string[]): string {
  const ranges = toRanges(dates)
  if (ranges.length === 1) return formatRange(ranges[0])
  const short = (date: string) => `${toDate(date).getDate()}${isChinese ? "日" : ""}`
  let month = ""
  return ranges
    .map(({ start, end }) => {
      const isNewMonth = start.slice(0, 7) !== month
      month = end.slice(0, 7)
      const from = isNewMonth ? formatDate(start) : short(start)
      return start === end ? from : `${from}–${start.slice(0, 7) === month ? short(end) : formatDate(end)}`
    })
    .join(t.separator)
}

export function relativeDay(date: string, today: string): string {
  return date === today ? t.today : date === addDays(today, 1) ? t.tomorrow : formatDate(date)
}

// Chinese fits the day into the answer. In English that is too long for a widget, so the day goes above it.
export function answer(day: Day, today: string): string {
  const result = day.off ? t.off : t.work
  return isChinese ? relativeDay(day.date, today) + result : result
}

export function answerLabel(day: Day, today: string): string {
  return isChinese ? formatFull(day.date) : `${relativeDay(day.date, today)} · ${formatFull(day.date)}`
}

export const formatYearMonth = (date: string) => toDate(date).toLocaleDateString(locale, { year: "numeric", month: "long" })
export const formatMonth = (date: string) => toDate(date).toLocaleDateString(locale, { month: "short" })

export function formatMonths(start: string, end: string): string {
  return start.slice(0, 7) === end.slice(0, 7) ? formatMonth(start) : `${formatMonth(start)}–${formatMonth(end)}`
}

export function groupName({ off, name, onDuty }: Pick<CustomGroup, "off" | "name" | "onDuty">): string {
  if (name) return name
  return onDuty ? t.holidayDuty(holidayName(onDuty)) : off ? t.customOff : t.customWork
}

export function reason(day: Day): string {
  const { kind, name, custom } = day
  if (custom) return groupName({ off: day.off, name: name ?? "", onDuty: day.onDuty })
  if (kind === "holiday") return t.holiday(holidayName(name!))
  if (kind === "makeup") return t.makeup(holidayName(name!))
  return kind === "weekend" ? t.weekend : t.workday
}

// The line above the answer: the date, and what is special about it.
export function eyebrow(day: Day, today: string): string {
  if (day.kind === "work" || day.kind === "weekend") return answerLabel(day, today)
  const label = day.kind === "makeup" && !day.custom ? t.makeupLabel(holidayName(day.name!)) : day.custom ? reason(day) : holidayName(day.name!)
  return isChinese ? `${formatDate(day.date)} ${formatWeekday(day.date)} · ${label}` : `${relativeDay(day.date, today)} · ${label}`
}

// What comes after `day`: how long until a break, or how long the current one lasts.
export function outlook(day: Day, today: string, specials: Specials, pattern: Pattern): string {
  const { workdays, end, length } = nextBreak(day.date, specials, pattern)
  if (day.off) return end === day.date ? t.lastDayOff : t.breakUntil(formatFull(end))
  const start = relativeDay(day.date, today)
  return workdays === 1 ? t.lastWorkday(start, length) : t.untilBreak(start, workdays, length)
}

export const formatLength = ({ length, isSplit }: Holiday) => (isSplit ? t.inTotal(length) : t.consecutive(length))

export function countdown(holiday: Holiday, today: string): string {
  const days = daysBetween(today, holiday.start)
  return days > 0 ? t.daysLeft(days) : t.now
}
