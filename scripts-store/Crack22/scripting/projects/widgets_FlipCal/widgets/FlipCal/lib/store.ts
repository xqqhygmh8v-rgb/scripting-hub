// FlipCal · 存储（Storage 是 Scripting 全局对象，不要 import）
//
// 用户事件、发薪日、偏好、节假日缓存都只存本机，不上传。
// 读到坏数据时逐字段校验回落默认值，不抛异常。

import { isValidDateStr, MAX_EVENTS, type HolidayDay, type UserEvent } from "./model";
import { normalizeLangPref, type LangPref } from "./i18n";
import type { HolidayCaches } from "./holiday";

export const KEY_PREFS = "flipcal.prefs.v1";
export const KEY_EVENTS = "flipcal.events.v1";
export const KEY_HOLIDAY = "flipcal.holiday.v1";

export type ThemePref = "auto" | "dark" | "light";

export interface Prefs {
  /** 界面语言：auto / zh-Hans / zh-Hant / en / ja */
  lang: LangPref;
  /** 皮肤：auto 跟随系统 / dark 黑胶翻页钟 / light 红头撕历纸 */
  theme: ThemePref;
  /** 发薪日每月几号（1..31）；null = 不显示 */
  payday: number | null;
}

const DEFAULT_PREFS: Prefs = { lang: "auto", theme: "auto", payday: null };

function storageGet<T>(key: string): T | null {
  try {
    const raw = Storage.get<T>(key);
    return raw ?? null;
  } catch {
    return null;
  }
}

function storageSet<T>(key: string, v: T): boolean {
  try {
    return Storage.set<T>(key, v) as boolean;
  } catch {
    return false;
  }
}

export function normalizeThemePref(v: unknown): ThemePref {
  return v === "dark" || v === "light" ? v : "auto";
}

export function normalizePayday(v: unknown): number | null {
  const n = typeof v === "number" ? Math.round(v) : NaN;
  if (!isFinite(n) || n < 1 || n > 31) return null;
  return n;
}

export function loadPrefs(): Prefs {
  const p = storageGet<any>(KEY_PREFS);
  if (!p || typeof p !== "object") return { ...DEFAULT_PREFS };
  return {
    lang: normalizeLangPref(p.lang),
    theme: normalizeThemePref(p.theme),
    payday: normalizePayday(p.payday),
  };
}

export function savePrefs(p: Prefs): void {
  storageSet(KEY_PREFS, p);
}

// ---------------------------------------------------------------------------
// 用户事件
// ---------------------------------------------------------------------------

/** 校验/清洗事件列表：丢坏条目、补默认值、截断到上限 */
export function sanitizeEvents(raw: unknown): UserEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: UserEvent[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const name = typeof item.name === "string" ? item.name.trim().slice(0, 24) : "";
    if (!name || !isValidDateStr(item.date)) continue;
    let id = typeof item.id === "string" && item.id ? item.id : `e${out.length + 1}`;
    while (seenIds.has(id)) id = `${id}x`;
    seenIds.add(id);
    out.push({
      id,
      name,
      date: item.date,
      emoji: typeof item.emoji === "string" && item.emoji.trim() ? item.emoji.trim().slice(0, 8) : "📌",
      repeat: item.repeat === "once" ? "once" : "yearly",
    });
    if (out.length >= MAX_EVENTS) break;
  }
  return out;
}

export function loadEvents(): UserEvent[] {
  return sanitizeEvents(storageGet<any>(KEY_EVENTS));
}

export function saveEvents(events: UserEvent[]): UserEvent[] {
  const clean = sanitizeEvents(events);
  storageSet(KEY_EVENTS, clean);
  return clean;
}

// ---------------------------------------------------------------------------
// 节假日缓存
// ---------------------------------------------------------------------------

/** 校验/清洗节假日缓存表 */
export function sanitizeHolidayCaches(raw: unknown): HolidayCaches {
  if (!raw || typeof raw !== "object") return {};
  const out: HolidayCaches = {};
  for (const key of Object.keys(raw as any)) {
    const cache = (raw as any)[key];
    if (!cache || typeof cache !== "object" || !Array.isArray(cache.days)) continue;
    const year = Number(key);
    if (!isFinite(year)) continue;
    const days = cache.days.filter(
      (d: any) => d && typeof d.name === "string" && isValidDateStr(d.date) && typeof d.isOffDay === "boolean",
    );
    if (!days.length) continue;
    out[key] = {
      year,
      days,
      fetchedAt: typeof cache.fetchedAt === "number" ? cache.fetchedAt : 0,
      papers: Array.isArray(cache.papers) ? cache.papers.filter((p: any) => typeof p === "string") : [],
    };
  }
  return out;
}

export function loadHolidayCaches(): HolidayCaches {
  return sanitizeHolidayCaches(storageGet<any>(KEY_HOLIDAY));
}

export function saveHolidayCaches(caches: HolidayCaches): void {
  storageSet(KEY_HOLIDAY, caches);
}

/** 把多年的缓存合并成一份按日期排序的单日表（组件/模型用；放这里使组件不依赖 holiday.ts 的网络代码） */
export function mergeHolidayDays(caches: HolidayCaches): HolidayDay[] {
  const out: HolidayDay[] = [];
  const seen = new Set<string>();
  for (const key of Object.keys(caches ?? {}).sort()) {
    const cache = caches[key];
    if (!cache || !Array.isArray(cache.days)) continue;
    for (const d of cache.days) {
      if (!d || seen.has(d.date)) continue;
      seen.add(d.date);
      out.push(d);
    }
  }
  out.sort((a, b) => (a.date < b.date ? -1 : 1));
  return out;
}
