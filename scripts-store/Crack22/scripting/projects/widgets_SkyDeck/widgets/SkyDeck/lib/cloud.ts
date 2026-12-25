// SkyDeck · 云量预报拉取（网络文件之一，另一个是 geo.ts）
// Open-Meteo forecast（免费无 key）：逐小时 cloud_cover + precipitation_probability，
// 时区用位置的 IANA 时区，返回的当地时间字符串可直接与今晚窗口比较。

import { fetchJson, type FetchLike } from "./geo";
import type { CloudHour, Place } from "./model";

export function forecastUrl(place: Place): string {
  const tz = encodeURIComponent(place.timezone);
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
    `&hourly=cloud_cover,precipitation_probability&timezone=${tz}&forecast_days=3`
  );
}

/** 解析 forecast 响应为逐小时云量（纯函数，可单测）；结构不对返回 null */
export function parseForecast(json: any): CloudHour[] | null {
  const hourly = json?.hourly;
  const times = hourly?.time;
  const clouds = hourly?.cloud_cover;
  if (!Array.isArray(times) || !Array.isArray(clouds)) return null;
  const probs = Array.isArray(hourly?.precipitation_probability) ? hourly.precipitation_probability : [];
  const out: CloudHour[] = [];
  for (let i = 0; i < times.length; i++) {
    const cloud = Number(clouds[i]);
    if (typeof times[i] !== "string" || !isFinite(cloud)) continue;
    const prob = probs[i] == null ? NaN : Number(probs[i]);
    out.push({
      time: times[i],
      cloud: Math.max(0, Math.min(100, cloud)),
      precipProb: isFinite(prob) ? Math.max(0, Math.min(100, prob)) : null,
    });
  }
  return out.length ? out : null;
}

/** 拉取云量预报（失败抛错，由 sync 层降级为沿用旧快照） */
export async function fetchCloud(fetchFn: FetchLike, place: Place): Promise<CloudHour[]> {
  const json = await fetchJson(fetchFn, forecastUrl(place));
  const cloud = parseForecast(json);
  if (!cloud) throw new Error("unexpected payload");
  return cloud;
}
