// FlipCal · 日期模型（纯函数，「今天」由参数注入，便于单测）
//
// 全部日期用 "YYYY-MM-DD" 字符串表示，内部换算走 UTC，避免时区/夏令时干扰。
// 本文件不读 Storage、不发网络请求；节假日数据由 holiday.ts 拉取后以参数传入。

export type DateStr = string;

/** 法定节假日单日（holiday-cn 的 days 元素） */
export interface HolidayDay {
  name: string;
  date: DateStr;
  /** true = 放假，false = 调休上班 */
  isOffDay: boolean;
}

/** 用户自定义倒数日 */
export interface UserEvent {
  id: string;
  name: string;
  /** 目标日期 "YYYY-MM-DD"（每年重复时取月日） */
  date: DateStr;
  emoji: string;
  /** yearly = 每年重复（生日/纪念日）；once = 一次性 */
  repeat: "yearly" | "once";
}

export const MAX_EVENTS = 10;

// ---------------------------------------------------------------------------
// 基础日期运算
// ---------------------------------------------------------------------------

export function isValidDateStr(s: unknown): s is DateStr {
  if (typeof s !== "string") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return false;
  return true;
}

export function parseDateStr(s: DateStr): { year: number; month: number; day: number } {
  const [y, m, d] = s.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function formatDateStr(year: number, month: number, day: number): DateStr {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** 本地时区下某时刻的日期字符串（组件/主脚本取「今天」用） */
export function localDateStr(now: number): DateStr {
  const d = new Date(now);
  return formatDateStr(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  return [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 30;
}

export function daysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

function toUtcMs(s: DateStr): number {
  const { year, month, day } = parseDateStr(s);
  return Date.UTC(year, month - 1, day);
}

export function addDays(s: DateStr, n: number): DateStr {
  const d = new Date(toUtcMs(s) + n * 86400000);
  return formatDateStr(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** b - a 的天数（可为负） */
export function diffDays(a: DateStr, b: DateStr): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / 86400000);
}

/** 星期：0 = 周日 … 6 = 周六 */
export function weekdayOf(s: DateStr): number {
  return new Date(toUtcMs(s)).getUTCDay();
}

export function isWeekend(s: DateStr): boolean {
  const w = weekdayOf(s);
  return w === 0 || w === 6;
}

// ---------------------------------------------------------------------------
// 今天：年度进度 / 第几周
// ---------------------------------------------------------------------------

export interface YearProgress {
  /** 今年第几天（1 起） */
  dayOfYear: number;
  totalDays: number;
  /** 已过百分比 0..100（保留一位小数口径由展示层决定） */
  percent: number;
  /** 今年还剩多少天（不含今天） */
  remaining: number;
}

export function yearProgress(today: DateStr): YearProgress {
  const { year } = parseDateStr(today);
  const dayOfYear = diffDays(formatDateStr(year, 1, 1), today) + 1;
  const totalDays = daysInYear(year);
  return {
    dayOfYear,
    totalDays,
    percent: (dayOfYear / totalDays) * 100,
    remaining: totalDays - dayOfYear,
  };
}

/** ISO 8601 周数（周一为一周开始） */
export function isoWeekOf(today: DateStr): number {
  const { year, month, day } = parseDateStr(today);
  const d = new Date(Date.UTC(year, month - 1, day));
  // 移到本周四，周四所在年份即 ISO 年
  const dow = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + 4 - dow);
  const isoYear = d.getUTCFullYear();
  const jan1 = Date.UTC(isoYear, 0, 1);
  return Math.ceil(((d.getTime() - jan1) / 86400000 + 1) / 7);
}

// ---------------------------------------------------------------------------
// 节假日：下一个假期 / 调休警告 / 某日休班状态
// ---------------------------------------------------------------------------

export interface HolidaySpan {
  name: string;
  /** 连休第一天 */
  start: DateStr;
  /** 连休最后一天 */
  end: DateStr;
  /** 连休总天数 */
  totalDays: number;
  /** 距连休开始还有几天（假期进行中为 0） */
  daysUntil: number;
  /** 是否正在假期中 */
  ongoing: boolean;
  /** 假期还剩几天（含今天；未开始时等于 totalDays） */
  remainingDays: number;
}

/** 把节假日单日表按「同名 + 日期连续 + 放假」合并成连休段，按开始日期排序 */
export function holidaySpans(days: HolidayDay[]): HolidaySpan[] {
  const off = (days ?? [])
    .filter((d) => d && d.isOffDay && isValidDateStr(d.date))
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const spans: HolidaySpan[] = [];
  for (const d of off) {
    const last = spans[spans.length - 1];
    if (last && last.name === d.name && diffDays(last.end, d.date) === 1) {
      last.end = d.date;
      last.totalDays += 1;
    } else {
      spans.push({
        name: d.name,
        start: d.date,
        end: d.date,
        totalDays: 1,
        daysUntil: 0,
        ongoing: false,
        remainingDays: 1,
      });
    }
  }
  return spans;
}

/**
 * 下一个法定假期（含正在进行的）。
 * 数据为空或全部已过时返回 null（展示层走离线/周末降级）。
 */
export function nextHoliday(today: DateStr, days: HolidayDay[]): HolidaySpan | null {
  for (const span of holidaySpans(days)) {
    if (span.end < today) continue;
    const ongoing = span.start <= today && today <= span.end;
    return {
      ...span,
      ongoing,
      daysUntil: ongoing ? 0 : diffDays(today, span.start),
      remainingDays: ongoing ? diffDays(today, span.end) + 1 : span.totalDays,
    };
  }
  return null;
}

export interface MakeupWorkday {
  /** 对应假期名，如「春节」 */
  name: string;
  date: DateStr;
  daysUntil: number;
}

/** 下一个调休上班日（maxDays 天内，含今天）；没有返回 null */
export function nextMakeupWorkday(today: DateStr, days: HolidayDay[], maxDays = 30): MakeupWorkday | null {
  const hit = (days ?? [])
    .filter((d) => d && !d.isOffDay && isValidDateStr(d.date) && d.date >= today)
    .sort((a, b) => (a.date < b.date ? -1 : 1))[0];
  if (!hit) return null;
  const daysUntil = diffDays(today, hit.date);
  if (daysUntil > maxDays) return null;
  return { name: hit.name, date: hit.date, daysUntil };
}

export interface DayStatus {
  /** 是否休息日 */
  off: boolean;
  /** 判定来源：holiday = 法定数据；weekend = 周末推定；workday = 工作日推定 */
  source: "holiday" | "weekend" | "workday";
  /** 法定数据命中时的假期名 */
  name?: string;
  /** 是否调休上班日 */
  makeup: boolean;
}

/** 某日休/班状态：优先法定数据，无数据时按周末推定（离线降级口径） */
export function dayStatus(date: DateStr, days: HolidayDay[]): DayStatus {
  const hit = (days ?? []).find((d) => d && d.date === date);
  if (hit) {
    return { off: hit.isOffDay, source: "holiday", name: hit.name, makeup: !hit.isOffDay };
  }
  const weekend = isWeekend(date);
  return { off: weekend, source: weekend ? "weekend" : "workday", makeup: false };
}

/** 下一个休息日（法定数据优先，离线时按周末），含今天 */
export function nextRestDay(today: DateStr, days: HolidayDay[]): { date: DateStr; daysUntil: number; status: DayStatus } {
  for (let i = 0; i < 370; i++) {
    const date = addDays(today, i);
    const status = dayStatus(date, days);
    if (status.off) return { date, daysUntil: i, status };
  }
  const status = dayStatus(today, days);
  return { date: today, daysUntil: 0, status };
}

// ---------------------------------------------------------------------------
// 用户事件与发薪日
// ---------------------------------------------------------------------------

export interface EventOccurrence {
  event: UserEvent;
  /** 本次（或下次）发生日期 */
  date: DateStr;
  /** 距发生还有几天（已过为负） */
  daysUntil: number;
  /** 一次性事件是否已过 */
  passed: boolean;
  /** 每年重复事件：第几年（目标年 - 起始年，如生日岁数/纪念周年）；一次性为 null */
  years: number | null;
}

/** 每年重复事件在某年的发生日期（2 月 29 日在平年取 2 月 28 日） */
export function yearlyDateIn(eventDate: DateStr, year: number): DateStr {
  const { month, day } = parseDateStr(eventDate);
  return formatDateStr(year, month, Math.min(day, daysInMonth(year, month)));
}

export function eventOccurrence(event: UserEvent, today: DateStr): EventOccurrence {
  if (event.repeat === "once") {
    const daysUntil = diffDays(today, event.date);
    return { event, date: event.date, daysUntil, passed: daysUntil < 0, years: null };
  }
  const { year: startYear } = parseDateStr(event.date);
  const { year: thisYear } = parseDateStr(today);
  let date = yearlyDateIn(event.date, thisYear);
  let occurYear = thisYear;
  if (date < today) {
    occurYear = thisYear + 1;
    date = yearlyDateIn(event.date, occurYear);
  }
  return {
    event,
    date,
    daysUntil: diffDays(today, date),
    passed: false,
    years: occurYear - startYear,
  };
}

/**
 * 事件按「最近」排序：未发生的按天数升序在前，
 * 已过的一次性事件沉底（刚过的在前），同天按名称稳定排序。
 */
export function sortEvents(events: UserEvent[], today: DateStr): EventOccurrence[] {
  return (events ?? [])
    .filter((e) => e && isValidDateStr(e.date))
    .map((e) => eventOccurrence(e, today))
    .sort((a, b) => {
      if (a.passed !== b.passed) return a.passed ? 1 : -1;
      if (a.daysUntil !== b.daysUntil) {
        return a.passed ? b.daysUntil - a.daysUntil : a.daysUntil - b.daysUntil;
      }
      return a.event.name < b.event.name ? -1 : a.event.name > b.event.name ? 1 : 0;
    });
}

export interface Payday {
  date: DateStr;
  daysUntil: number;
  /** 配置的每月几号（1..31） */
  dayOfMonth: number;
}

/** 某年某月的发薪日（当月没有该日时取月末） */
export function paydayInMonth(year: number, month: number, dayOfMonth: number): DateStr {
  return formatDateStr(year, month, Math.min(dayOfMonth, daysInMonth(year, month)));
}

/**
 * 下一个发薪日（含今天）。dayOfMonth 为 null/非法（未设置）返回 null。
 */
export function nextPayday(today: DateStr, dayOfMonth: number | null | undefined): Payday | null {
  if (!dayOfMonth || !isFinite(dayOfMonth)) return null;
  const dom = Math.max(1, Math.min(31, Math.round(dayOfMonth)));
  const { year, month } = parseDateStr(today);
  let date = paydayInMonth(year, month, dom);
  if (date < today) {
    const nextMonth = month === 12 ? 1 : month + 1;
    const nextYear = month === 12 ? year + 1 : year;
    date = paydayInMonth(nextYear, nextMonth, dom);
  }
  return { date, daysUntil: diffDays(today, date), dayOfMonth: dom };
}

// ---------------------------------------------------------------------------
// 月历网格（大号组件）
// ---------------------------------------------------------------------------

export interface MonthCell {
  date: DateStr;
  day: number;
  /** 是否属于本月（false 为上下月补位） */
  inMonth: boolean;
  /** 星期 0..6（0 = 周日） */
  weekday: number;
}

/** 当月网格：周一起始，5 或 6 行 × 7 列，含上下月补位 */
export function monthGrid(year: number, month: number): MonthCell[][] {
  const first = formatDateStr(year, month, 1);
  // 周一为列首：周日(0) 偏移 6，周一(1) 偏移 0
  const lead = (weekdayOf(first) + 6) % 7;
  const start = addDays(first, -lead);
  const cellCount = Math.ceil((lead + daysInMonth(year, month)) / 7) * 7;
  const rows: MonthCell[][] = [];
  for (let i = 0; i < cellCount; i += 7) {
    const row: MonthCell[] = [];
    for (let j = 0; j < 7; j++) {
      const date = addDays(start, i + j);
      const p = parseDateStr(date);
      row.push({ date, day: p.day, inMonth: p.month === month && p.year === year, weekday: weekdayOf(date) });
    }
    rows.push(row);
  }
  return rows;
}
