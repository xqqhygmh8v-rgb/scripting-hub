// SkyDeck · 存储（Storage 全局对象，不要 import）
// 只做读写，不联网：同步逻辑在 sync.ts（主脚本用），组件只读这里的快照。

import { DEFAULT_PLACE, type Place, type Snapshot } from "./model";
import { normalizeLangPref, type LangPref } from "./i18n";

export const KEY_SNAPSHOT = "skydeck.snapshot.v1";
export const KEY_PREFS = "skydeck.prefs.v1";

export interface Prefs {
  /** 用户设置的位置；null = 还没设置，用默认北京 */
  place: Place | null;
  lang: LangPref;
  /** 潮汐显示开关（v0.2 新增，旧 prefs 无此字段时默认关，仅沿海有数据） */
  tideEnabled: boolean;
}

function storageGet<T>(key: string): T | null {
  try {
    return Storage.get<T>(key) ?? null;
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

function isPlace(p: any): p is Place {
  return (
    !!p &&
    typeof p.name === "string" &&
    typeof p.lat === "number" &&
    typeof p.lon === "number" &&
    typeof p.timezone === "string"
  );
}

export function loadPrefs(): Prefs {
  const p = storageGet<any>(KEY_PREFS);
  if (!p || typeof p !== "object") return { place: null, lang: "auto", tideEnabled: false };
  return { place: isPlace(p.place) ? p.place : null, lang: normalizeLangPref(p.lang), tideEnabled: p.tideEnabled === true };
}

export function savePrefs(p: Prefs): void {
  storageSet(KEY_PREFS, p);
}

/** 当前生效位置（未设置时默认北京） */
export function effectivePlace(prefs: Prefs): { place: Place; isDefault: boolean } {
  return prefs.place ? { place: prefs.place, isDefault: false } : { place: { ...DEFAULT_PLACE }, isDefault: true };
}

export function loadSnapshot(): Snapshot | null {
  const s = storageGet<any>(KEY_SNAPSHOT);
  if (!s || typeof s !== "object" || !isPlace(s.place)) return null;
  return {
    place: s.place,
    fetchedAt: typeof s.fetchedAt === "number" ? s.fetchedAt : 0,
    cloud: Array.isArray(s.cloud) ? s.cloud : null,
    cloudError: typeof s.cloudError === "string" ? s.cloudError : undefined,
    tide: Array.isArray(s.tide) ? s.tide : null,
    tideError: typeof s.tideError === "string" ? s.tideError : undefined,
  };
}

export function saveSnapshot(s: Snapshot): void {
  storageSet(KEY_SNAPSHOT, s);
}
