// SkyDeck · 模型 / 地理 / 云量单测（bun test）
// 接口样本按 Open-Meteo 实际返回结构构造（geocoding 北京一条为实测字段）。

import { test, expect } from "bun:test";
import { stargazingGrade, tonightWindow, buildModel, makeDemoSnapshot, snapshotForPlaceChange, DEFAULT_PLACE, type CloudHour } from "../lib/model";
import { placeFromLocation } from "../lib/location";
import { parseLatLonInput, isValidLatLon, parseGeocoding } from "../lib/geo";
import { parseForecast } from "../lib/cloud";
import { syncCloud } from "../lib/sync";

test("观星指数四档规则", () => {
  expect(stargazingGrade(10, 0.1)).toBe("excellent"); // 云少月暗
  expect(stargazingGrade(10, 0.9)).toBe("fair"); // 云少但月亮
  expect(stargazingGrade(45, 0.1)).toBe("fair"); // 云量中等
  expect(stargazingGrade(80, 0.1)).toBe("poor"); // 云量高
  expect(stargazingGrade(null, 0.1)).toBe("offline"); // 无云量
  expect(stargazingGrade(30, 0.1)).toBe("fair"); // 边界：30 不算 <30
  expect(stargazingGrade(60, 0.1)).toBe("fair"); // 边界：60 不算 >60
});

function hours(date: string, clouds: number[], startHour: number): CloudHour[] {
  return clouds.map((cloud, i) => {
    const total = startHour + i;
    const day = total >= 24 ? "2026-12-26" : date;
    return { time: `${day}T${String(total % 24).padStart(2, "0")}:00`, cloud, precipProb: null };
  });
}

test("今晚窗口：日落后至次日 04:00 聚合与最佳窗口", () => {
  // 16:00 起 16 小时：傍晚多云、深夜转晴
  const cloud = hours("2026-12-25", [80, 70, 60, 50, 40, 20, 10, 10, 10, 15, 20, 25, 60, 70, 80, 90], 16);
  // 日落 16:54 → 窗口从 18:00 起
  const w = tonightWindow(cloud, 2026, 12, 25, 20 * 60, 16 * 60 + 54);
  expect(w.startISO).toBe("2026-12-25T18:00");
  expect(w.endISO).toBe("2026-12-26T04:00");
  expect(w.hours.length).toBe(10); // 18:00–03:00
  expect(w.avgCloud).not.toBeNull();
  expect(w.best).toEqual({ startISO: "2026-12-25T21:00", endISO: "2026-12-26T03:00" });
});

test("今晚窗口：凌晨打开指昨晚那一夜；无云量时 avgCloud 为 null", () => {
  const w = tonightWindow(null, 2026, 12, 26, 2 * 60, 16 * 60 + 55);
  expect(w.startISO).toBe("2026-12-25T18:00");
  expect(w.avgCloud).toBeNull();
  expect(w.best).toBeNull();
});

test("buildModel：云量失败降级，月相与日落照常", () => {
  const now = Date.UTC(2026, 11, 25, 12, 0); // 20:00 CST
  const m = buildModel(
    { place: { ...DEFAULT_PLACE }, fetchedAt: 0, cloud: null, cloudError: "Daily API request limit exceeded" },
    { ...DEFAULT_PLACE },
    true,
    now,
  );
  expect(m.grade).toBe("offline");
  expect(m.cloudOffline).toBe(true);
  expect(m.sun.sunsetMin).not.toBeNull();
  expect(m.moon.illumination).toBeGreaterThan(0.9);
});

test("buildModel：示意快照可算出指数且不离线", () => {
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const m = buildModel(makeDemoSnapshot(now), { ...DEFAULT_PLACE }, true, now);
  expect(m.cloudOffline).toBe(false);
  expect(m.tonight.avgCloud).not.toBeNull();
  // 满月前后照度高 → 即使云量低也只是「一般」或更差，不会是「优」
  expect(m.grade).not.toBe("excellent");
});

test("经纬度校验与解析", () => {
  expect(isValidLatLon(39.9, 116.4)).toBe(true);
  expect(isValidLatLon(91, 0)).toBe(false);
  expect(parseLatLonInput("31.2304, 121.4737")).toEqual({ lat: 31.2304, lon: 121.4737 });
  expect(parseLatLonInput("-33.86 151.21")).toEqual({ lat: -33.86, lon: 151.21 });
  expect(parseLatLonInput("北京")).toBeNull();
  expect(parseLatLonInput("999, 999")).toBeNull();
});

test("geocoding 解析（北京实测样本）", () => {
  const places = parseGeocoding({
    results: [
      {
        name: "北京",
        latitude: 39.9075,
        longitude: 116.39723,
        timezone: "Asia/Shanghai",
        admin1: "北京市",
        country: "中国",
      },
      { name: "坏数据", latitude: 999, longitude: 0 },
    ],
  });
  expect(places.length).toBe(1);
  expect(places[0].timezone).toBe("Asia/Shanghai");
  expect(places[0].name).toContain("北京");
  expect(parseGeocoding({})).toEqual([]);
});

test("forecast 解析与结构校验", () => {
  const cloud = parseForecast({
    hourly: {
      time: ["2026-12-25T18:00", "2026-12-25T19:00"],
      cloud_cover: [20, 130],
      precipitation_probability: [10, null],
    },
  });
  expect(cloud).toEqual([
    { time: "2026-12-25T18:00", cloud: 20, precipProb: 10 },
    { time: "2026-12-25T19:00", cloud: 100, precipProb: null },
  ]);
  expect(parseForecast({ error: true })).toBeNull();
  expect(parseForecast(null)).toBeNull();
});

test("syncCloud 失败沿用旧快照、换位置作废旧云量", async () => {
  const failing = async () => ({ ok: true, json: async () => ({ error: true, reason: "limit exceeded" }) });
  const prev = makeDemoSnapshot(Date.UTC(2026, 11, 25, 0, 0));

  const same = await syncCloud(failing as any, { ...DEFAULT_PLACE }, prev, Date.UTC(2026, 11, 25, 12, 0));
  expect(same.ok).toBe(false);
  expect(same.snapshot.cloud).toEqual(prev.cloud); // 沿用
  expect(same.snapshot.cloudError).toContain("limit");

  const moved = await syncCloud(
    failing as any,
    { name: "上海", lat: 31.2304, lon: 121.4737, timezone: "Asia/Shanghai" },
    prev,
    Date.UTC(2026, 11, 25, 12, 0),
  );
  expect(moved.snapshot.cloud).toBeNull(); // 旧位置云量作废
  expect(moved.snapshot.fetchedAt).toBe(0);
});


test("换位置快照立即生效：新地点 + 旧云量作废 + 指数离线", () => {
  const zhenjiang = { name: "镇江（江苏 · 中国）", lat: 32.2044, lon: 119.4528, timezone: "Asia/Shanghai" };
  const snap = snapshotForPlaceChange(zhenjiang);
  expect(snap.place.name).toContain("镇江");
  expect(snap.cloud).toBeNull();
  expect(snap.fetchedAt).toBe(0);
  const model = buildModel(snap, zhenjiang, false, Date.UTC(2026, 11, 25, 12, 0));
  expect(model.place.name).toContain("镇江");
  expect(model.isDefaultPlace).toBe(false);
  expect(model.grade).toBe("offline");
  expect(model.sun.sunsetMin).not.toBeNull(); // 天文照常本地算
});

test("placeFromLocation：placemark 命名/时区与兜底", () => {
  const pm = [{ locality: "镇江", administrativeArea: "江苏", country: "中国", timeZone: "Asia/Shanghai" }];
  expect(placeFromLocation(32.2044, 119.4528, pm, "当前位置", "UTC")).toEqual({
    name: "镇江（江苏 · 中国）",
    lat: 32.2044,
    lon: 119.4528,
    timezone: "Asia/Shanghai",
  });
  // 无 placemark：兜底命名 + 设备时区
  const fallback = placeFromLocation(32.2044, 119.4528, null, "当前位置", "Asia/Shanghai");
  expect(fallback?.name).toBe("当前位置 32.2044, 119.4528");
  expect(fallback?.timezone).toBe("Asia/Shanghai");
  // 空数组 / 只有省名 / 地区与城市同名去重
  expect(placeFromLocation(31.23, 121.47, [], "当前位置", "Asia/Shanghai")?.name).toContain("当前位置");
  expect(
    placeFromLocation(31.23, 121.47, [{ locality: "上海", administrativeArea: "上海", country: "中国" }], "当前位置", "Asia/Shanghai")?.name,
  ).toBe("上海（中国）");
  // 非法坐标
  expect(placeFromLocation(999, 0, pm, "当前位置", "UTC")).toBeNull();
  expect(placeFromLocation(NaN, 0, pm, "当前位置", "UTC")).toBeNull();
});

test("回归：ui.tsx 必须从 scripting 导入 Widget（漏导入会让 reloadAll 静默失效）", async () => {
  const src = await Bun.file(new URL("../lib/ui.tsx", import.meta.url)).text();
  expect(src).toMatch(/import \{[^}]*\bWidget\b[^}]*\} from "scripting"/s);
  expect(src).toContain("reloadAll");
  expect(src).toContain("snapshotForPlaceChange");
  expect(src).toContain("requestCurrent");
});
