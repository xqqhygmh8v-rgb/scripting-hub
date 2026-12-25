// SkyDeck · 天文单测（bun test）
// 已知值来源：
// - 北京 2026-12-25 日出 07:34 / 日落 16:54（weather.com 北京页当日数据，
//   坐标 39.9042,116.4074，Asia/Shanghai）。
// - 上海 2026-06-21（夏至）日出约 04:49 / 日落约 19:01（公开天文历常用值）。
// - 伦敦 2026-06-21 日出约 04:43 / 日落约 21:21（BST，公开天文历常用值）。
// - 月相：2026-08-12 日全食（新月）、2026-08-28 月偏食（满月）为已知食历日期。
// 断言容差：日出日落 ≤ 2 分钟，照度新月 < 2%、满月 > 98%。

import { test, expect } from "bun:test";
import {
  sunDay,
  sunAltitude,
  sunCurve,
  formatMinutes,
  tzOffsetMinutes,
  localParts,
} from "../lib/astro";
import { moonPhase } from "../lib/moon";

function hm(h: number, m: number): number {
  return h * 60 + m;
}

test("北京 2026-12-25 日出日落误差 ≤2 分钟", () => {
  const s = sunDay(39.9042, 116.4074, 2026, 12, 25, 480);
  expect(s.sunriseMin).not.toBeNull();
  expect(s.sunsetMin).not.toBeNull();
  expect(Math.abs((s.sunriseMin as number) - hm(7, 34))).toBeLessThanOrEqual(2);
  expect(Math.abs((s.sunsetMin as number) - hm(16, 54))).toBeLessThanOrEqual(2);
  // 昼长约 9 小时 20 分
  expect(Math.abs(s.dayLengthMin - hm(9, 20))).toBeLessThanOrEqual(3);
  // 晨昏暮光在日出之前 / 日落之后，黄金时刻在日出之后 / 日落之前
  expect(s.civilDawnMin as number).toBeLessThan(s.sunriseMin as number);
  expect(s.civilDuskMin as number).toBeGreaterThan(s.sunsetMin as number);
  expect(s.goldenMorningEndMin as number).toBeGreaterThan(s.sunriseMin as number);
  expect(s.goldenEveningStartMin as number).toBeLessThan(s.sunsetMin as number);
  expect(s.polar).toBeNull();
});

test("上海夏至 / 伦敦夏至日出日落误差 ≤2 分钟", () => {
  const sh = sunDay(31.2304, 121.4737, 2026, 6, 21, 480);
  expect(Math.abs((sh.sunriseMin as number) - hm(4, 49))).toBeLessThanOrEqual(2);
  expect(Math.abs((sh.sunsetMin as number) - hm(19, 1))).toBeLessThanOrEqual(2);

  const ld = sunDay(51.5074, -0.1278, 2026, 6, 21, 60);
  expect(Math.abs((ld.sunriseMin as number) - hm(4, 43))).toBeLessThanOrEqual(2);
  expect(Math.abs((ld.sunsetMin as number) - hm(21, 21))).toBeLessThanOrEqual(2);
});

test("极昼 / 极夜不产生 NaN", () => {
  const jun = sunDay(69.65, 18.96, 2026, 6, 21, 120); // 特罗姆瑟
  expect(jun.polar).toBe("day");
  expect(jun.sunriseMin).toBeNull();
  expect(jun.dayLengthMin).toBe(1440);

  const dec = sunDay(69.65, 18.96, 2026, 12, 21, 60);
  expect(dec.polar).toBe("night");
  expect(dec.dayLengthMin).toBe(0);
});

test("太阳高度：北京冬至正午约 26–27°，午夜在地平线下", () => {
  const noonAlt = sunAltitude(39.9042, 116.4074, Date.UTC(2026, 11, 25, 4, 15)); // 12:15 CST
  expect(noonAlt).toBeGreaterThan(25);
  expect(noonAlt).toBeLessThan(28);
  const midAlt = sunAltitude(39.9042, 116.4074, Date.UTC(2026, 11, 25, 16, 0)); // 次日 00:00 CST
  expect(midAlt).toBeLessThan(-10);
});

test("太阳高度曲线覆盖全天且正午最高", () => {
  const curve = sunCurve(39.9042, 116.4074, 2026, 12, 25, 480, 30);
  expect(curve.length).toBe(49);
  const max = curve.reduce((a, b) => (b.alt > a.alt ? b : a));
  expect(max.min).toBeGreaterThanOrEqual(hm(11, 30));
  expect(max.min).toBeLessThanOrEqual(hm(13, 0));
});

test("时区偏移含夏令时，无效时区返回 null", () => {
  expect(tzOffsetMinutes("Asia/Shanghai", Date.UTC(2026, 11, 25))).toBe(480);
  expect(tzOffsetMinutes("America/New_York", Date.UTC(2026, 6, 1))).toBe(-240); // EDT
  expect(tzOffsetMinutes("America/New_York", Date.UTC(2026, 0, 1))).toBe(-300); // EST
  expect(tzOffsetMinutes("Bad/Zone", 0)).toBeNull();
});

test("localParts 按位置时区算当地日期", () => {
  const p = localParts(Date.UTC(2026, 11, 25, 16, 30), "Asia/Shanghai");
  expect([p.y, p.mo, p.d]).toEqual([2026, 12, 26]);
  expect(p.minutes).toBe(30);
});

test("formatMinutes 取模与空值", () => {
  expect(formatMinutes(hm(7, 34))).toBe("07:34");
  expect(formatMinutes(1440 + 65)).toBe("01:05");
  expect(formatMinutes(null)).toBe("--:--");
});

test("月相：已知新月起点与日食 / 月食日期", () => {
  const epoch = moonPhase(Date.UTC(2000, 0, 6, 18, 14));
  expect(epoch.illumination).toBeLessThan(0.01);
  expect(epoch.phaseIndex).toBe(0);

  const solarEclipse = moonPhase(Date.UTC(2026, 7, 12, 17, 47)); // 2026-08-12 日全食
  expect(solarEclipse.illumination).toBeLessThan(0.02);

  const lunarEclipse = moonPhase(Date.UTC(2026, 7, 28, 4, 14)); // 2026-08-28 月偏食
  expect(lunarEclipse.illumination).toBeGreaterThan(0.98);
  expect(lunarEclipse.phaseIndex).toBe(4);
});

test("月相：北京 2026-12-25 为满月前后（亏凸）", () => {
  const m = moonPhase(Date.UTC(2026, 11, 25, 4, 0)); // 12:00 CST
  expect(m.illumination).toBeGreaterThan(0.95);
  expect(m.waxing).toBe(false);
});
