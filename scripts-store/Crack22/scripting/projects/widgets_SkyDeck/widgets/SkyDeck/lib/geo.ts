// SkyDeck · 城市搜索与经纬度校验（网络文件之一，另一个是 cloud.ts）
// 城市搜索走 Open-Meteo geocoding（免费无 key），返回经纬度与 IANA 时区。

import type { Place } from "./model";

export type FetchLike = (
  url: string,
  init?: { headers?: Record<string, string>; timeout?: number },
) => Promise<{ ok: boolean; status?: number; text?: () => Promise<string>; json?: () => Promise<any> }>;

/** 读取响应为 JSON；接口返回 error 字段（如限流）时抛错，由调用方降级 */
export async function fetchJson(fetchFn: FetchLike, url: string, timeout = 9000): Promise<any> {
  let timer: any;
  const timeoutP = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeout);
  });
  try {
    const res: any = await Promise.race([
      fetchFn(url, { headers: { Accept: "application/json" }, timeout }),
      timeoutP,
    ]);
    if (!res) throw new Error("timeout");
    if (res.ok === false) throw new Error(`HTTP ${res.status ?? "?"}`);
    let j: any = null;
    try {
      if (typeof res.json === "function") j = await res.json();
    } catch {
      /* fallthrough */
    }
    if (j == null && typeof res.text === "function") {
      try {
        j = JSON.parse(await res.text());
      } catch {
        /* ignore */
      }
    }
    if (j == null) throw new Error("invalid JSON");
    if (j.error) throw new Error(String(j.reason ?? "API error"));
    return j;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** 经纬度合法性：纬度 -90–90，经度 -180–180 */
export function isValidLatLon(lat: number, lon: number): boolean {
  return isFinite(lat) && isFinite(lon) && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
}

/** 解析用户手填的经纬度（"39.9042, 116.4074" / "39.9042 116.4074"），非法返回 null */
export function parseLatLonInput(text: string): { lat: number; lon: number } | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,，\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text ?? "");
  if (!m) return null;
  const lat = parseFloat(m[1]);
  const lon = parseFloat(m[2]);
  return isValidLatLon(lat, lon) ? { lat, lon } : null;
}

export function geocodingUrl(name: string, language: string): string {
  const lang = language === "ja" ? "ja" : language === "en" ? "en" : "zh";
  return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=${lang}&format=json`;
}

/** 解析 geocoding 响应为候选地点列表（纯函数，可单测） */
export function parseGeocoding(json: any): Place[] {
  const results = Array.isArray(json?.results) ? json.results : [];
  const places: Place[] = [];
  for (const r of results) {
    const lat = Number(r?.latitude);
    const lon = Number(r?.longitude);
    if (!isValidLatLon(lat, lon)) continue;
    const region = [r?.admin1, r?.country].filter((x) => typeof x === "string" && x).join(" · ");
    places.push({
      name: region ? `${r.name}（${region}）` : String(r?.name ?? ""),
      lat,
      lon,
      timezone: typeof r?.timezone === "string" && r.timezone ? r.timezone : "Asia/Shanghai",
    });
  }
  return places;
}

/** 搜索城市，返回候选列表（失败抛错，由主脚本页提示，不影响已有快照） */
export async function searchCity(fetchFn: FetchLike, name: string, language: string): Promise<Place[]> {
  const q = (name ?? "").trim();
  if (!q) return [];
  const json = await fetchJson(fetchFn, geocodingUrl(q, language));
  return parseGeocoding(json);
}
