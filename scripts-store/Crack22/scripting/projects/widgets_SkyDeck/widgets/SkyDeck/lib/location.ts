// SkyDeck · 当前位置（主脚本用，组件进程不定位、不引用本文件）
// Scripting 全局 Location API（无需 import）：
//   Location.requestCurrent({ forceRequest: true }) -> { latitude, longitude, timestamp } | null
//   Location.reverseGeocode({ latitude, longitude, locale }) -> placemark[] | null
// 文档：https://scriptingapp.github.io/guide/Changelog/3.1.0/Location/
// 本文件只放纯函数（placemark 解析/兜底命名），方便单测；调用在 ui.tsx。

import type { Place } from "./model";
import { isValidLatLon } from "./geo";

export interface PlacemarkLike {
  locality?: string;
  subLocality?: string;
  administrativeArea?: string;
  subAdministrativeArea?: string;
  country?: string;
  name?: string;
  timeZone?: string;
}

function clean(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/**
 * 由定位坐标 + 反查 placemark 组装 Place（纯函数）。
 * 城市名优先 locality，其次 subLocality / administrativeArea / name；
 * 地区后缀拼 administrativeArea · country（与城市搜索的命名格式一致，去重）。
 * placemark 缺失时用 fallbackName + 经纬度兜底；时区优先 placemark.timeZone，
 * 否则用设备时区。坐标非法返回 null。
 */
export function placeFromLocation(
  lat: number,
  lon: number,
  placemarks: PlacemarkLike[] | null | undefined,
  fallbackName: string,
  fallbackTimezone: string,
): Place | null {
  if (!isValidLatLon(lat, lon)) return null;
  const pm = Array.isArray(placemarks) && placemarks.length > 0 ? placemarks[0] : null;
  const city = clean(pm?.locality) || clean(pm?.subLocality) || clean(pm?.administrativeArea) || clean(pm?.name);
  const regionParts: string[] = [];
  for (const part of [clean(pm?.administrativeArea), clean(pm?.country)]) {
    if (part && part !== city && !regionParts.includes(part)) regionParts.push(part);
  }
  const name = city
    ? regionParts.length
      ? `${city}（${regionParts.join(" · ")}）`
      : city
    : `${fallbackName} ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  const timezone = clean(pm?.timeZone) || fallbackTimezone || "Asia/Shanghai";
  return { name, lat, lon, timezone };
}
