// FlipCal · 节假日数据拉取与缓存策略（本项目唯一的网络代码）
//
// 数据源：开源 NateScarlet/holiday-cn 年度 JSON，走 jsDelivr。
// 按年份缓存到 Storage（store.ts 负责读写，本文件只管拉取/解析/策略纯函数）。
// 失败降级：拉取失败沿用旧缓存，绝不抛异常清空界面；完全无缓存时
// 展示层只显示周末/工作日并标注「节假日数据离线」。

import { isValidDateStr, parseDateStr, type DateStr, type HolidayDay } from "./model";

export interface HolidayYearCache {
  year: number;
  days: HolidayDay[];
  /** 拉取成功时刻（毫秒） */
  fetchedAt: number;
  /** 数据源标注的政府公告链接（papers），仅作溯源展示 */
  papers: string[];
}

/** 按年份存放的缓存表：year -> cache */
export type HolidayCaches = Record<string, HolidayYearCache>;

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string>; timeout?: number },
) => Promise<{ ok: boolean; status?: number; text?: () => Promise<string>; json?: () => Promise<any> }>;

export function holidayUrl(year: number): string {
  return `https://cdn.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`;
}

/**
 * 解析 holiday-cn 年度 JSON。形状不对返回 null（不抛异常）。
 * 逐条校验 days，坏条目丢弃；一条可用数据都没有也返回 null。
 */
export function parseHolidayJson(json: any, expectedYear: number): { year: number; days: HolidayDay[]; papers: string[] } | null {
  if (!json || typeof json !== "object" || !Array.isArray(json.days)) return null;
  const year = typeof json.year === "number" ? json.year : expectedYear;
  if (year !== expectedYear) return null;
  const days: HolidayDay[] = [];
  const seen = new Set<string>();
  for (const raw of json.days) {
    if (!raw || typeof raw !== "object") continue;
    const name = typeof raw.name === "string" ? raw.name.trim() : "";
    const date = raw.date;
    if (!name || !isValidDateStr(date) || typeof raw.isOffDay !== "boolean") continue;
    if (parseDateStr(date).year !== expectedYear) continue;
    if (seen.has(date)) continue;
    seen.add(date);
    days.push({ name, date, isOffDay: raw.isOffDay });
  }
  if (!days.length) return null;
  days.sort((a, b) => (a.date < b.date ? -1 : 1));
  const papers = Array.isArray(json.papers)
    ? json.papers.filter((p: any) => typeof p === "string")
    : [];
  return { year, days, papers };
}

async function readJson(res: any): Promise<any> {
  try {
    if (typeof res.json === "function") return await res.json();
  } catch { /* fallthrough */ }
  try {
    if (typeof res.text === "function") return JSON.parse(await res.text());
  } catch { /* ignore */ }
  return null;
}

/** 拉取某一年节假日；任何失败都抛 Error（由 refreshHolidays 统一降级） */
export async function fetchHolidayYear(fetchFn: FetchLike, year: number, timeout = 9000): Promise<HolidayYearCache> {
  let timer: any;
  const timeoutP = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeout);
  });
  try {
    const res: any = await Promise.race([
      fetchFn(holidayUrl(year), { headers: { Accept: "application/json" }, timeout }),
      timeoutP,
    ]);
    if (!res) throw new Error("timeout");
    if (res.ok === false) throw new Error(`HTTP ${res.status ?? "?"}`);
    const json = await readJson(res);
    const parsed = parseHolidayJson(json, year);
    if (!parsed) throw new Error("invalid holiday data");
    return { year, days: parsed.days, fetchedAt: Date.now(), papers: parsed.papers };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * 今天需要哪些年份的数据：
 * - 始终要今年；
 * - 10 月起还要下一年（国庆之后下一个假期就是下一年元旦；
 *   下一年数据通常 11 月才发布，拉不到就降级，不影响今年数据）。
 */
export function yearsNeeded(today: DateStr): number[] {
  const { year, month } = parseDateStr(today);
  return month >= 10 ? [year, year + 1] : [year];
}

/** 缓存是否需要刷新：缺今年数据，或今年缓存超过 maxAgeDays 天 */
export function needsRefresh(today: DateStr, caches: HolidayCaches, now: number, maxAgeDays = 30): boolean {
  const { year } = parseDateStr(today);
  const current = caches?.[String(year)];
  if (!current || !current.days?.length) return true;
  if (now - current.fetchedAt > maxAgeDays * 86400000) return true;
  // 10 月起若还没有下一年缓存，也尝试补拉（拉不到不算失败）
  if (yearsNeeded(today).length > 1 && !caches[String(year + 1)]?.days?.length) return true;
  return false;
}

export interface RefreshResult {
  caches: HolidayCaches;
  okYears: number[];
  failedYears: number[];
  errors: Record<string, string>;
}

/**
 * 刷新需要的年份：成功的写入新缓存，失败的沿用旧缓存（没有旧缓存就保持缺失）。
 * 永不抛异常。只保留今年与下一年，旧年份缓存顺手清掉。
 */
export async function refreshHolidays(
  fetchFn: FetchLike,
  prev: HolidayCaches,
  today: DateStr,
  now: number = Date.now(),
): Promise<RefreshResult> {
  const { year } = parseDateStr(today);
  const keepYears = new Set([String(year), String(year + 1)]);
  const caches: HolidayCaches = {};
  for (const key of Object.keys(prev ?? {})) {
    if (keepYears.has(key) && prev[key]?.days?.length) caches[key] = prev[key];
  }
  const okYears: number[] = [];
  const failedYears: number[] = [];
  const errors: Record<string, string> = {};
  for (const y of yearsNeeded(today)) {
    try {
      const cache = await fetchHolidayYear(fetchFn, y);
      cache.fetchedAt = now;
      caches[String(y)] = cache;
      okYears.push(y);
    } catch (e: any) {
      failedYears.push(y);
      errors[String(y)] = String(e?.message ?? e ?? "error");
    }
  }
  return { caches, okYears, failedYears, errors };
}
