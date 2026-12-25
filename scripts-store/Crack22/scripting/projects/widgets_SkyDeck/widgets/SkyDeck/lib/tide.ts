// SkyDeck · 潮汐拉取（网络文件，组件不引用）
// Open-Meteo Marine（免费无 key）：逐小时 sea_level_height_msl（米，相对平均海平面）。
// 仅沿海网格有数据：内陆/陆地网格逐小时全为 null，解析为 null，
// 调用方明确提示「此地无潮汐数据」，绝不编造。潮高为模式值，非验潮站实测。

import { fetchJson, type FetchLike } from "./geo";
import type { Place, TideHour } from "./model";

export function marineUrl(place: Place): string {
  const tz = encodeURIComponent(place.timezone);
  return (
    `https://marine-api.open-meteo.com/v1/marine?latitude=${place.lat}&longitude=${place.lon}` +
    `&hourly=sea_level_height_msl&timezone=${tz}&forecast_days=3`
  );
}

/** 解析 Marine 响应（纯函数，可单测）；无有效数据点返回 null */
export function parseMarine(json: any): TideHour[] | null {
  const hourly = json?.hourly;
  const times = hourly?.time;
  const heights = hourly?.sea_level_height_msl;
  if (!Array.isArray(times) || !Array.isArray(heights)) return null;
  const out: TideHour[] = [];
  for (let i = 0; i < times.length; i++) {
    if (typeof times[i] !== "string" || heights[i] == null) continue;
    const height = Number(heights[i]);
    if (!isFinite(height)) continue;
    out.push({ time: times[i], height });
  }
  return out.length >= 3 ? out : null;
}

/** 拉取潮汐（失败抛错由 sync 层降级；无数据返回 null，不抛错） */
export async function fetchTide(fetchFn: FetchLike, place: Place): Promise<TideHour[] | null> {
  const json = await fetchJson(fetchFn, marineUrl(place));
  return parseMarine(json);
}
