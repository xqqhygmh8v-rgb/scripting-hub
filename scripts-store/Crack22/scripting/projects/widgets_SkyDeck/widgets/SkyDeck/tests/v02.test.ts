// SkyDeck v0.2 单测：月出月落 / 流星雨 / 潮汐 / 大号新增行不重叠
// 月出月落已知值来源：weather.com 2026-12-25 每日摘要（与 0.1.0 日出日落同一来源）
//   北京 月出 18:13 / 月落 08:47；伦敦 月出 17:39 / 月落 09:39。
// 断言容差 10 分钟，实测算法误差 ≤1 分钟（见 README 精度说明）。

import { test, expect } from "bun:test";
import { moonTimes } from "../lib/moon";
import { meteorInfo, isActiveOn, METEOR_SHOWERS } from "../lib/astro-tables";
import { tideExtremes, buildModel, type TideHour } from "../lib/model";
import { parseMarine } from "../lib/tide";
import { drawLarge, REF_SIZE } from "../lib/skydeck";
import { dictFor } from "../lib/i18n";

test("月出月落对照已知值（误差 ≤10 分钟，实测 ≤1 分钟）", () => {
  const beijing = moonTimes(39.9042, 116.4074, 2026, 12, 25, 480);
  expect(Math.abs(beijing.riseMin! - (18 * 60 + 13))).toBeLessThanOrEqual(10);
  expect(Math.abs(beijing.setMin! - (8 * 60 + 47))).toBeLessThanOrEqual(10);
  const london = moonTimes(51.5074, -0.1278, 2026, 12, 25, 0);
  expect(Math.abs(london.riseMin! - (17 * 60 + 39))).toBeLessThanOrEqual(10);
  expect(Math.abs(london.setMin! - (9 * 60 + 39))).toBeLessThanOrEqual(10);
});

test("无月出/无月落的日期返回 null（北京 2027 年 1 月实测）", () => {
  expect(moonTimes(39.9042, 116.4074, 2027, 1, 28, 480).riseMin).toBeNull();
  expect(moonTimes(39.9042, 116.4074, 2027, 1, 15, 480).setMin).toBeNull();
});

test("流星雨：跨年活跃、极大日、下一场", () => {
  const quad = METEOR_SHOWERS.find((s) => s.id === "quadrantids")!;
  expect(isActiveOn(quad, 12, 30)).toBe(true); // 跨年活跃期
  expect(isActiveOn(quad, 1, 3)).toBe(true);
  expect(isActiveOn(quad, 6, 1)).toBe(false);

  const peakDay = meteorInfo(2026, 8, 13);
  expect(peakDay.next.id).toBe("perseids");
  expect(peakDay.daysToPeak).toBe(0);
  expect(peakDay.active?.id).toBe("perseids");
  expect(peakDay.highlight).toBe(true);

  const newYear = meteorInfo(2026, 12, 30);
  expect(newYear.active?.id).toBe("quadrantids");
  expect(newYear.next.id).toBe("quadrantids");
  expect(newYear.daysToPeak).toBe(5);
  expect(newYear.peakDate).toEqual({ y: 2027, mo: 1, d: 4 });

  const quiet = meteorInfo(2026, 3, 1);
  expect(quiet.active).toBeNull();
  expect(quiet.next.id).toBe("lyrids");
  expect(quiet.highlight).toBe(false);
});

function sineTide(): TideHour[] {
  const out: TideHour[] = [];
  for (let i = -2; i < 26; i++) {
    const day = i < 0 ? "2026-12-24" : i >= 24 ? "2026-12-26" : "2026-12-25";
    const hh = ((i % 24) + 24) % 24;
    out.push({
      time: `${day}T${String(hh).padStart(2, "0")}:00`,
      height: Math.sin((i / 12.42) * 2 * Math.PI) * 1.4,
    });
  }
  return out;
}

test("潮汐极值：正弦海平面求高低潮，抛物线插值细化", () => {
  const ex = tideExtremes(sineTide(), 2026, 12, 25);
  expect(ex.length).toBeGreaterThanOrEqual(3);
  expect(ex.length).toBeLessThanOrEqual(4);
  for (const e of ex) {
    expect(e.min).toBeGreaterThanOrEqual(0);
    expect(e.min).toBeLessThan(1440);
    expect(Math.abs(e.height)).toBeGreaterThan(1.2);
    expect(Math.abs(e.height)).toBeLessThanOrEqual(1.41);
  }
  // 高低交替
  for (let i = 1; i < ex.length; i++) expect(ex[i].kind).not.toBe(ex[i - 1].kind);
});

test("潮汐无数据：全 null / 数据不足返回空，不编假数据", () => {
  expect(parseMarine({ hourly: { time: ["2026-12-25T00:00"], sea_level_height_msl: [null] } })).toBeNull();
  expect(parseMarine(null)).toBeNull();
  expect(tideExtremes(null, 2026, 12, 25)).toEqual([]);
  expect(tideExtremes([], 2026, 12, 25)).toEqual([]);
  const parsed = parseMarine({
    hourly: {
      time: ["2026-12-25T00:00", "2026-12-25T01:00", "2026-12-25T02:00", "2026-12-25T03:00"],
      sea_level_height_msl: [-0.63, -0.03, 0.77, null],
    },
  });
  expect(parsed?.length).toBe(3);
});

test("buildModel：潮汐开关默认关、旧快照无 tide 字段兼容", () => {
  const place = { name: "青岛", lat: 36.07, lon: 120.38, timezone: "Asia/Shanghai" };
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const off = buildModel({ place, fetchedAt: now, cloud: null, tide: sineTide() }, place, false, now);
  expect(off.tideEnabled).toBe(false);
  expect(off.tide).toEqual([]);
  const on = buildModel({ place, fetchedAt: now, cloud: null, tide: sineTide() }, place, false, now, { tideEnabled: true });
  expect(on.tide.length).toBeGreaterThanOrEqual(3);
  expect(on.tideNoData).toBe(false);
  const noData = buildModel({ place, fetchedAt: now, cloud: null }, place, false, now, { tideEnabled: true });
  expect(noData.tideNoData).toBe(true);
  // 月出月落与流星雨恒有值
  expect(on.moonTimes.riseMin).not.toBeNull();
  expect(on.meteor.next).toBeTruthy();
});

// 大号新增行（月出月落/流星雨/潮汐）与既有行不重叠：2026-12-25 小熊座活跃期 + 潮汐开启
test("大号 v0.2：月出月落/流星雨/潮汐行互不重叠且不出界", () => {
  const place = { name: "镇江（江苏 · 中国）", lat: 32.2044, lon: 119.4528, timezone: "Asia/Shanghai" };
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const cloud = Array.from({ length: 16 }, (_, i) => ({
    time: `${16 + i >= 24 ? "2026-12-26" : "2026-12-25"}T${String((16 + i) % 24).padStart(2, "0")}:00`,
    cloud: 3,
    precipProb: 0,
  }));
  const model = buildModel({ place, fetchedAt: now, cloud, tide: sineTide() }, place, false, now, { tideEnabled: true });
  expect(model.meteor.highlight).toBe(true); // 小熊座活跃期至 12-26

  for (const size of [REF_SIZE.large, { width: 329, height: 345 }, { width: 360, height: 640 }]) {
    const texts: { text: string; x: number; y: number; size: number }[] = [];
    const ctx: any = {
      fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
      font: null, textAlign: "", textBaseline: "", globalAlpha: 1,
      save() {}, restore() {}, beginPath() {}, closePath() {},
      moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, quadraticCurveTo() {}, rect() {},
      fill() {}, stroke() {}, fillRect() {}, clip() {},
      fillText: (text: string, x: number, y: number) =>
        texts.push({ text, x, y, size: ctx.font?.size ?? 12 }),
      measureText: (t: string) => {
        const size = typeof ctx.font === "number" ? ctx.font : ctx.font?.size ?? 12;
        return { width: [...t].reduce((sum, ch) => sum + (/[ᄀ-￿]/.test(ch) ? size : size * 0.56), 0) };
      },
      setLineDash() {},
    };
    drawLarge(ctx, size, model, "dark", dictFor("zh-Hans"), false, "zh-Hans");
    const find = (re: RegExp) => texts.find((t) => re.test(t.text));
    const events = find(/日出/);
    const twilight = find(/晨光始/);
    const moon = find(/月出/);
    const meteor = find(/流星雨/);
    const tide = find(/高潮|低潮/);
    const best = find(/最佳窗口/);
    const cloudTitle = find(/^今晚云量$/);
    expect(events && twilight && moon && meteor && tide && best && cloudTitle).toBeTruthy();
    const rows = [events!, twilight!, moon!, meteor!, tide!, best!];
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].y).toBeGreaterThan(rows[i - 1].y + 12);
    }
    expect(best!.y).toBeLessThan(cloudTitle!.y - 8);
    for (const t of texts) {
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeLessThanOrEqual(size.height);
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThanOrEqual(size.width);
    }
  }
});
