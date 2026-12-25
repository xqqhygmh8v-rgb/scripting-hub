// FlipCal · 视图模型 + 三尺寸 Canvas 绘制
//
// 视图模型是纯函数（今天/数据/偏好全部参数注入），绘制只读模型。
// 本文件不发网络请求、不读 Storage：数据由 widget.tsx / ui.tsx 准备好传入。

import {
  dayStatus, isoWeekOf, monthGrid, nextHoliday, nextMakeupWorkday, nextPayday,
  nextRestDay, parseDateStr, sortEvents, weekdayOf, yearProgress,
  type DateStr, type DayStatus, type EventOccurrence, type HolidayDay,
  type HolidaySpan, type MakeupWorkday, type MonthCell, type Payday,
  type UserEvent, type YearProgress,
} from "./model";
import { lunarFromDateStr, nextSolarTerm, solarTermOn, type LunarDate, type SolarTerm } from "./lunar";
import { countdownText, dictFor, holidayName, type Dict, type Locale } from "./i18n";
import { palette, type Palette, type Scheme } from "./palette";
import {
  dashedLine, dateBlock, drawText, fillCircle, fillRoundRect, fitText,
  pill, progressBar, type Ctx2D,
} from "./drawkit";

export type Family = "small" | "medium" | "large";

export const REF_SIZE: Record<Family, { width: number; height: number }> = {
  small: { width: 155, height: 155 },
  medium: { width: 329, height: 155 },
  large: { width: 329, height: 345 },
};

export interface FlipCalInput {
  today: DateStr;
  /** 合并后的节假日单日表（可为空 = 离线） */
  holidayDays: HolidayDay[];
  events: UserEvent[];
  /** 发薪日每月几号，null = 不显示 */
  payday: number | null;
  lang: Locale;
  /** 节假日缓存缺失/过期（展示离线标记） */
  offline: boolean;
  /** 示意数据角标 */
  demo?: boolean;
}

export interface ViewModel {
  today: DateStr;
  year: number;
  month: number;
  day: number;
  weekday: number;
  lunar: LunarDate | null;
  solarTerm: string | null;
  nextTerm: SolarTerm | null;
  progress: YearProgress;
  week: number;
  todayStatus: DayStatus;
  holiday: HolidaySpan | null;
  makeup: MakeupWorkday | null;
  rest: { date: DateStr; daysUntil: number; status: DayStatus };
  events: EventOccurrence[];
  nearestEvent: EventOccurrence | null;
  paydayInfo: Payday | null;
  grid: MonthCell[][];
  offline: boolean;
  demo: boolean;
  lang: Locale;
  D: Dict;
}

export function buildViewModel(input: FlipCalInput): ViewModel {
  const { today, holidayDays, lang } = input;
  const { year, month, day } = parseDateStr(today);
  const events = sortEvents(input.events, today);
  return {
    today,
    year,
    month,
    day,
    weekday: weekdayOf(today),
    lunar: lunarFromDateStr(today),
    solarTerm: solarTermOn(year, month, day),
    nextTerm: nextSolarTerm(today),
    progress: yearProgress(today),
    week: isoWeekOf(today),
    todayStatus: dayStatus(today, holidayDays),
    holiday: nextHoliday(today, holidayDays),
    makeup: nextMakeupWorkday(today, holidayDays, 30),
    rest: nextRestDay(today, holidayDays),
    events,
    nearestEvent: events.find((e) => !e.passed) ?? null,
    paydayInfo: nextPayday(today, input.payday),
    grid: monthGrid(year, month),
    offline: input.offline,
    demo: !!input.demo,
    lang,
    D: dictFor(lang),
  };
}

/** 示意数据（预览页用，绝不写 Storage）：固定在 2026-12-25 */
export function makeDemoInput(lang: Locale): FlipCalInput {
  return {
    today: "2026-12-25",
    holidayDays: [
      { name: "元旦", date: "2027-01-01", isOffDay: true },
      { name: "元旦", date: "2027-01-02", isOffDay: true },
      { name: "元旦", date: "2027-01-03", isOffDay: true },
      { name: "元旦", date: "2027-01-04", isOffDay: false },
      { name: "春节", date: "2027-02-05", isOffDay: true },
      { name: "春节", date: "2027-02-06", isOffDay: true },
    ],
    events: [
      { id: "demo1", name: lang === "en" ? "Mom's birthday" : lang === "ja" ? "母の誕生日" : "妈妈生日", date: "1970-01-10", emoji: "🎂", repeat: "yearly" },
      { id: "demo2", name: lang === "en" ? "Trip" : lang === "ja" ? "旅行" : "旅行", date: "2027-01-20", emoji: "✈️", repeat: "once" },
    ],
    payday: 10,
    lang,
    offline: false,
    demo: true,
  };
}

// ---------------------------------------------------------------------------
// 文案小件
// ---------------------------------------------------------------------------

/** 农历行：冬月十七 · 丙午马年（节气日优先显示节气） */
export function lunarLine(vm: ViewModel): string {
  if (!vm.lunar) return vm.solarTerm ?? "";
  const base = vm.lang === "en" || vm.lang === "ja"
    ? `${vm.lunar.shortText} · ${vm.lunar.zodiac}`
    : `${vm.lunar.shortText} · ${vm.lunar.ganZhi}${vm.lunar.zodiac}年`;
  return vm.solarTerm ? `${vm.solarTerm} · ${base}` : base;
}

/** 下一个假期主文案，如「元旦 · 还有 7 天」；无数据返回离线/休息日文案 */
export function holidayLine(vm: ViewModel): string {
  const D = vm.D;
  if (vm.holiday) {
    const name = holidayName(vm.holiday.name, vm.lang);
    if (vm.holiday.ongoing) return `${name} · ${D.holidayOngoing(vm.holiday.remainingDays)}`;
    return `${name} · ${countdownText(vm.holiday.daysUntil, vm.lang)}`;
  }
  if (vm.offline) return D.holidayOffline;
  const p = parseDateStr(vm.rest.date);
  return `${D.nextRest} ${D.monthDay(p.month, p.day)} · ${countdownText(vm.rest.daysUntil, vm.lang)}`;
}

/** 调休警告文案，无则 null */
export function makeupLine(vm: ViewModel): string | null {
  if (!vm.makeup) return null;
  if (vm.makeup.daysUntil === 0) return vm.D.makeupToday;
  const p = parseDateStr(vm.makeup.date);
  return vm.D.makeupWarn(vm.D.monthDay(p.month, p.day), vm.D.weekdays[weekdayOf(vm.makeup.date)]);
}

/** 最近事件文案，如「🎂 妈妈生日 · 还有 16 天」 */
export function eventLine(vm: ViewModel): string | null {
  const e = vm.nearestEvent;
  if (!e) return null;
  const years = e.years != null && e.years > 0 ? ` · ${vm.D.yearsN(e.years)}` : "";
  return `${e.event.emoji} ${e.event.name}${years} · ${countdownText(e.daysUntil, vm.lang)}`;
}

/** 发薪日文案 */
export function paydayLine(vm: ViewModel): string | null {
  const p = vm.paydayInfo;
  if (!p) return null;
  if (p.daysUntil === 0) return `💰 ${vm.D.paydayToday}`;
  return `💰 ${vm.D.payday} · ${countdownText(p.daysUntil, vm.lang)}`;
}

// ---------------------------------------------------------------------------
// 绘制
// ---------------------------------------------------------------------------

function drawHeader(ctx: Ctx2D, w: number, vm: ViewModel, p: Palette, headerH: number): void {
  const D = vm.D;
  ctx.fillStyle = p.headerBg;
  ctx.fillRect(0, 0, w, headerH);
  drawText(ctx, D.yearMonth(vm.year, vm.month), 12, headerH / 2, {
    size: 13, color: p.headerText, weight: "bold", baseline: "middle",
  });
  const right = vm.demo ? D.demo : D.weekN(vm.week);
  drawText(ctx, right, w - 12, headerH / 2, {
    size: 11, color: p.headerText, weight: "semibold", align: "right", baseline: "middle",
  });
  if (p.scheme === "light") dashedLine(ctx, 8, headerH + 5, w - 8, p.tear);
}

/** 小号：大号「日」+ 星期/农历 + 距假期 */
export function drawSmall(ctx: Ctx2D, size: { width: number; height: number }, vm: ViewModel, scheme: Scheme): void {
  const p = palette(scheme);
  const D = vm.D;
  const { width: w, height: h } = size;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  const headerH = 26;
  drawHeader(ctx, w, vm, p, headerH);

  // 日期块 + 大号日数字
  const blockY = headerH + 8;
  const blockH = h - blockY - 34;
  dateBlock(ctx, 12, blockY, w - 24, blockH, p);
  drawText(ctx, String(vm.day), w / 2, blockY + blockH / 2 - 4, {
    size: Math.min(58, blockH * 0.72), color: p.text, weight: "bold", align: "center", baseline: "middle",
  });
  drawText(ctx, `${D.weekdays[vm.weekday]}${vm.lunar ? ` · ${vm.lunar.shortText}` : ""}`, w / 2, blockY + blockH - 11, {
    size: 11, color: p.dim, weight: "semibold", align: "center", baseline: "middle", maxWidth: w - 20,
  });

  // 底部：距假期
  const line = fitText(ctx, holidayLine(vm), 12, w - 24);
  drawText(ctx, line, w / 2, h - 15, {
    size: 12, color: vm.holiday ? p.accent : p.dim, weight: "bold", align: "center", baseline: "middle",
  });
}

/** 中号：左侧日期块 + 右侧假期/事件/进度 */
export function drawMedium(ctx: Ctx2D, size: { width: number; height: number }, vm: ViewModel, scheme: Scheme): void {
  const p = palette(scheme);
  const D = vm.D;
  const { width: w, height: h } = size;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  const headerH = 26;
  drawHeader(ctx, w, vm, p, headerH);

  // 左侧日期块
  const blockX = 12, blockY = headerH + 10, blockW = 104, blockH = h - blockY - 12;
  dateBlock(ctx, blockX, blockY, blockW, blockH, p);
  drawText(ctx, String(vm.day), blockX + blockW / 2, blockY + blockH / 2 - 10, {
    size: 52, color: p.text, weight: "bold", align: "center", baseline: "middle",
  });
  drawText(ctx, D.weekdays[vm.weekday], blockX + blockW / 2, blockY + blockH - 24, {
    size: 12, color: p.accent, weight: "bold", align: "center", baseline: "middle",
  });
  if (vm.lunar) {
    drawText(ctx, vm.lunar.shortText, blockX + blockW / 2, blockY + blockH - 10, {
      size: 10.5, color: p.dim, align: "center", baseline: "middle",
    });
  }

  // 右侧信息列
  const x = blockX + blockW + 14;
  const colW = w - x - 12;
  let y = blockY + 2;
  drawText(ctx, D.nextHoliday, x, y, { size: 10.5, color: p.faint, weight: "semibold", baseline: "top" });
  y += 15;
  drawText(ctx, fitText(ctx, holidayLine(vm), 19, colW), x, y, {
    size: 19, color: p.text, weight: "bold", baseline: "top",
  });
  y += 26;
  const subParts: string[] = [];
  if (vm.holiday && !vm.holiday.ongoing) subParts.push(D.spanDays(vm.holiday.totalDays));
  const mk = makeupLine(vm);
  if (mk) subParts.push(`⚠ ${mk}`);
  if (subParts.length) {
    drawText(ctx, fitText(ctx, subParts.join(" · "), 11, colW), x, y, {
      size: 11, color: mk ? p.warn : p.dim, baseline: "top",
    });
    y += 17;
  }
  const ev = eventLine(vm);
  const pay = paydayLine(vm);
  const second = ev ?? pay;
  if (second) {
    drawText(ctx, fitText(ctx, second, 13, colW), x, y, {
      size: 13, color: p.dim, weight: "semibold", baseline: "top",
    });
    y += 19;
  }
  if (ev && pay) {
    drawText(ctx, fitText(ctx, pay, 11.5, colW), x, y, { size: 11.5, color: p.faint, baseline: "top" });
    y += 16;
  }

  // 底部年度进度
  const barY = h - 24;
  progressBar(ctx, x, barY, colW, 5, vm.progress.percent / 100, p);
  drawText(ctx, `${D.yearProgress(Math.round(vm.progress.percent))} · ${D.dayOfYear(vm.progress.dayOfYear, vm.progress.totalDays)}`,
    x, barY + 9, { size: 10, color: p.faint, baseline: "top", maxWidth: colW });
}

/** 大号：日期头 + 月历网格 + 年度进度 */
export function drawLarge(
  ctx: Ctx2D,
  size: { width: number; height: number },
  vm: ViewModel,
  scheme: Scheme,
  holidayDays: HolidayDay[],
): void {
  const p = palette(scheme);
  const D = vm.D;
  const { width: w, height: h } = size;
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  const headerH = 26;
  drawHeader(ctx, w, vm, p, headerH);

  // 顶部：大日数字 + 星期/农历/假期
  const topY = headerH + 8;
  const blockW = 76, blockH = 76;
  dateBlock(ctx, 12, topY, blockW, blockH, p);
  drawText(ctx, String(vm.day), 12 + blockW / 2, topY + blockH / 2 - 6, {
    size: 40, color: p.text, weight: "bold", align: "center", baseline: "middle",
  });
  drawText(ctx, D.weekdays[vm.weekday], 12 + blockW / 2, topY + blockH - 12, {
    size: 11, color: p.accent, weight: "bold", align: "center", baseline: "middle",
  });

  const x = 12 + blockW + 14;
  const colW = w - x - 12;
  let y = topY + 2;
  drawText(ctx, fitText(ctx, holidayLine(vm), 18, colW), x, y, {
    size: 18, color: p.text, weight: "bold", baseline: "top",
  });
  y += 25;
  drawText(ctx, fitText(ctx, lunarLine(vm), 12, colW), x, y, { size: 12, color: p.dim, baseline: "top" });
  y += 18;
  const mk = makeupLine(vm);
  const ev = eventLine(vm);
  const third = mk ? `⚠ ${mk}` : ev ?? paydayLine(vm);
  if (third) {
    drawText(ctx, fitText(ctx, third, 12, colW), x, y, {
      size: 12, color: mk ? p.warn : p.dim, weight: "semibold", baseline: "top",
    });
  }

  // 月历网格
  const gridTop = topY + blockH + 12;
  const footerH = 40;
  const gridH = h - gridTop - footerH;
  const rows = vm.grid.length;
  const cellW = (w - 24) / 7;
  const headH = 16;
  const cellH = (gridH - headH) / rows;
  for (let i = 0; i < 7; i++) {
    drawText(ctx, D.weekdaysShortMon[i], 12 + cellW * i + cellW / 2, gridTop + headH / 2, {
      size: 10.5, color: i >= 5 ? p.accent : p.faint, weight: "bold", align: "center", baseline: "middle",
    });
  }
  // 事件发生日集合（本月标记）
  const eventDates = new Set(vm.events.filter((e) => !e.passed).map((e) => e.date));
  const paydayDate = vm.paydayInfo?.date;
  vm.grid.forEach((row, r) => {
    row.forEach((cell, c) => {
      const cx = 12 + cellW * c + cellW / 2;
      const cy = gridTop + headH + cellH * r + cellH / 2;
      const status = dayStatus(cell.date, holidayDays);
      const isToday = cell.date === vm.today;
      if (isToday) {
        fillCircle(ctx, cx, cy - 3, Math.min(cellW, cellH) * 0.36, p.todayBg);
      }
      drawText(ctx, String(cell.day), cx, cy - 3, {
        size: 13,
        color: isToday ? p.todayText : !cell.inMonth ? p.cellDim : status.off ? p.accent : p.cellText,
        weight: isToday || status.off ? "bold" : "regular",
        align: "center",
        baseline: "middle",
      });
      // 标记行：假期红点 / 调休「班」/ 事件点 / 发薪点
      const markY = cy + Math.min(cellW, cellH) * 0.34;
      if (cell.inMonth && status.makeup) {
        drawText(ctx, vm.lang === "en" ? "W" : vm.lang === "ja" ? "勤" : "班", cx, markY, {
          size: 8, color: p.makeup, weight: "bold", align: "center", baseline: "middle",
        });
      } else if (cell.inMonth && status.source === "holiday" && status.off) {
        fillCircle(ctx, cx, markY, 2.2, p.offDot);
      } else if (cell.inMonth && eventDates.has(cell.date)) {
        fillCircle(ctx, cx, markY, 2.2, p.accent);
      } else if (cell.inMonth && paydayDate === cell.date) {
        fillCircle(ctx, cx, markY, 2.2, p.makeup);
      }
    });
  });

  // 底部：年度进度 + 离线/节气提示
  const barY = h - footerH + 6;
  progressBar(ctx, 12, barY, w - 24, 5, vm.progress.percent / 100, p);
  const footLeft = `${D.yearProgress(Math.round(vm.progress.percent))} · ${D.dayOfYear(vm.progress.dayOfYear, vm.progress.totalDays)}`;
  drawText(ctx, footLeft, 12, barY + 10, { size: 10.5, color: p.faint, baseline: "top" });
  const footRight = vm.offline
    ? D.holidayOffline
    : vm.nextTerm
      ? `${vm.nextTerm.name} ${D.monthDay(vm.nextTerm.month, vm.nextTerm.day)}`
      : "";
  if (footRight) {
    drawText(ctx, footRight, w - 12, barY + 10, {
      size: 10.5, color: vm.offline ? p.warn : p.faint, align: "right", baseline: "top",
    });
  }
}

/** 按尺寸分发绘制（异常由调用方兜底） */
export function drawFlipCal(
  ctx: Ctx2D,
  size: { width: number; height: number },
  vm: ViewModel,
  scheme: Scheme,
  family: Family,
  holidayDays: HolidayDay[],
): void {
  if (family === "medium") drawMedium(ctx, size, vm, scheme);
  else if (family === "large") drawLarge(ctx, size, vm, scheme, holidayDays);
  else drawSmall(ctx, size, vm, scheme);
}
