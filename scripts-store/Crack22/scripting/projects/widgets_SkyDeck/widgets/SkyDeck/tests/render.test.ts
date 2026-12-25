// SkyDeck · 绘制桩测（bun test）
// 用记录型 Canvas 桩跑三尺寸 × 深浅 × 四语言 × 示意/离线/极昼，
// 断言不抛异常且没有 NaN 坐标。真机渲染仍需用户确认。

import { test, expect } from "bun:test";
import { drawSmall, drawMedium, drawLarge, REF_SIZE } from "../lib/skydeck";
import { buildModel, makeDemoSnapshot, DEFAULT_PLACE } from "../lib/model";
import { dictFor } from "../lib/i18n";

function stubCtx() {
  let calls = 0;
  let nan = 0;
  const chk = (...a: any[]) => {
    calls++;
    for (const v of a) if (typeof v === "number" && !isFinite(v)) nan++;
  };
  return {
    get calls() { return calls; },
    get nan() { return nan; },
    fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: null as any, textAlign: "", textBaseline: "", globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo: chk, lineTo: chk, arc: chk, arcTo: chk, quadraticCurveTo: chk, rect: chk,
    fill() { calls++; }, stroke() { calls++; }, fillRect: chk, clip() {},
    fillText: (_t: string, x: number, y: number) => chk(x, y),
    measureText: (t: string) => ({ width: t.length * 6 }),
    setLineDash() {},
  };
}

test("三尺寸 × 深浅 × 四语言 × 示意/离线/极昼 绘制无 NaN", () => {
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const models = [
    buildModel(makeDemoSnapshot(now), { ...DEFAULT_PLACE }, false, now),
    buildModel(null, { ...DEFAULT_PLACE }, true, now),
    buildModel(null, { name: "Tromsø", lat: 69.65, lon: 18.96, timezone: "Europe/Oslo" }, false, Date.UTC(2026, 5, 21, 10, 0)),
  ];
  const draws = { small: drawSmall, medium: drawMedium, large: drawLarge } as const;
  for (const lang of ["zh-Hans", "zh-Hant", "en", "ja"] as const) {
    for (const scheme of ["dark", "light"] as const) {
      models.forEach((model, i) => {
        for (const fam of ["small", "medium", "large"] as const) {
          const ctx = stubCtx();
          draws[fam](ctx as any, REF_SIZE[fam], model, scheme, dictFor(lang), i === 0);
          expect(ctx.nan).toBe(0);
          expect(ctx.calls).toBeGreaterThan(50);
        }
      });
    }
  }
});

// ---------------------------------------------------------------------------
// 0.1.1 真机反馈回归：镇江 20:00 场景，断言关键行不重叠、轨迹不出图表区
// ---------------------------------------------------------------------------

function recordingCtx() {
  const texts: { text: string; x: number; y: number; size: number; align: string; baseline: string }[] = [];
  const points: { x: number; y: number }[] = [];
  const stroked: { x: number; y: number }[] = [];
  let path: { x: number; y: number }[] = [];
  const arcs: { x: number; y: number; r: number }[] = [];
  const ctx: any = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: null, textAlign: "", textBaseline: "", globalAlpha: 1,
    save() {}, restore() {}, beginPath() { path = []; }, closePath() {},
    moveTo: (x: number, y: number) => { points.push({ x, y }); path.push({ x, y }); },
    lineTo: (x: number, y: number) => { points.push({ x, y }); path.push({ x, y }); },
    arc: (x: number, y: number, r: number) => arcs.push({ x, y, r }),
    arcTo() {}, quadraticCurveTo() {}, rect() {},
    fill() {}, stroke() { stroked.push(...path); }, fillRect() {}, clip() {},
    fillText: (text: string, x: number, y: number) =>
      texts.push({ text, x, y, size: ctx.font?.size ?? 12, align: ctx.textAlign, baseline: ctx.textBaseline }),
    measureText: (t: string) => {
      const size = typeof ctx.font === "number" ? ctx.font : ctx.font?.size ?? 12;
      return { width: [...t].reduce((sum, ch) => sum + (/[ᄀ-￿]/.test(ch) ? size : size * 0.56), 0) };
    },
    setLineDash() {},
  };
  return { ctx, texts, points, arcs, stroked };
}

function zhenjiangModel() {
  const place = { name: "镇江（江苏 · 中国）", lat: 32.2044, lon: 119.4528, timezone: "Asia/Shanghai" };
  const now = Date.UTC(2026, 11, 25, 12, 0); // 北京时间 20:00
  const cloud = Array.from({ length: 16 }, (_, i) => {
    const day = 16 + i >= 24 ? "2026-12-26" : "2026-12-25";
    return { time: `${day}T${String((16 + i) % 24).padStart(2, "0")}:00`, cloud: 3, precipProb: 0 };
  });
  return buildModel({ place, fetchedAt: now, cloud }, place, false, now);
}

test("小号：地点不截断、照度行与指数徽章不重叠", () => {
  const { ctx, texts } = recordingCtx();
  drawSmall(ctx, REF_SIZE.small, zhenjiangModel(), "dark", dictFor("zh-Hans"));
  const place = texts.find((t) => t.text.includes("镇江"));
  expect(place?.text).toBe("镇江（江苏 · 中国）"); // 完整显示，不带省略号
  const illum = texts.find((t) => t.text.includes("照度"));
  const pill = texts.find((t) => t.text.includes("观星指数"));
  expect(illum && pill).toBeTruthy();
  // 照度行底边 < 徽章顶边（徽章高 24，文字居中）
  expect(illum!.y + illum!.size / 2).toBeLessThan(pill!.y - 12);
  const phase = texts.find((t) => t.text === "满月");
  expect(phase!.y + phase!.size / 2).toBeLessThan(illum!.y - illum!.size / 2);
  for (const t of texts) {
    expect(t.y).toBeGreaterThanOrEqual(0);
    expect(t.y).toBeLessThanOrEqual(REF_SIZE.small.height);
  }
});

test("小号默认地点文案缩短不截断", () => {
  const now = Date.UTC(2026, 11, 25, 12, 0);
  const model = buildModel(null, { ...DEFAULT_PLACE }, true, now);
  for (const lang of ["zh-Hans", "zh-Hant", "en", "ja"] as const) {
    const { ctx, texts } = recordingCtx();
    drawSmall(ctx, REF_SIZE.small, model, "dark", dictFor(lang));
    expect(texts[0].text).not.toContain("…");
  }
});

test("中号：最佳窗口与指数徽章同行不重叠、不贴边", () => {
  for (const lang of ["zh-Hans", "en", "ja"] as const) {
    const { ctx, texts } = recordingCtx();
    drawMedium(ctx, REF_SIZE.medium, zhenjiangModel(), "dark", dictFor(lang));
    const pill = texts.find((t) => /观星指数|Stargazing|星空指数/.test(t.text));
    const best = texts.find((t) => /最佳窗口|Best|最適/.test(t.text));
    expect(pill && best).toBeTruthy();
    expect(best!.x).toBeLessThanOrEqual(REF_SIZE.medium.width - 14); // 右边距
    // 最佳窗口左边缘在徽章右边缘之后（徽章宽按文字宽 + 24 估算上限）
    const pillRight = pill!.x + (pill!.text.length * pill!.size) / 2 + 12;
    const bestLeft = best!.x - best!.text.length * best!.size * 0.56;
    expect(bestLeft).toBeGreaterThan(pillRight - 36);
    expect(best!.text).not.toContain("…");
    for (const t of texts) expect(t.y).toBeLessThanOrEqual(REF_SIZE.medium.height);
  }
});

test("大号/特大：轨迹与太阳圆点不出图表区，最佳窗口与晨昏行不重叠", () => {
  for (const size of [REF_SIZE.large, { width: 360, height: 640 }, { width: 329, height: 345 }]) {
    const { ctx, texts, arcs, stroked } = recordingCtx();
    drawLarge(ctx, size, zhenjiangModel(), "dark", dictFor("zh-Hans"));
    const k = size.width / 360;
    // 底部文字区起点（云量条标题行 y）之上才是图表区
    const cloudTitle = texts.find((t) => t.text === "今晚云量");
    expect(cloudTitle).toBeTruthy();
    // 描边折线（太阳轨迹 + 地平线）不得进入底部文字区
    expect(stroked.length).toBeGreaterThan(20);
    for (const pt of stroked) expect(pt.y).toBeLessThan(cloudTitle!.y - 60 * k);
    // 太阳圆点（r=6k 的圆）中心在图表区内
    const sunDot = arcs.find((a) => Math.abs(a.r - 6 * k) < 0.01);
    expect(sunDot).toBeTruthy();
    expect(sunDot!.y).toBeLessThan(cloudTitle!.y - 60 * k);
    const best = texts.find((t) => t.text.includes("最佳窗口"));
    const twilight = texts.find((t) => t.text.includes("晨光始"));
    const events = texts.find((t) => t.text.includes("日出"));
    expect(best && twilight && events).toBeTruthy();
    expect(events!.y).toBeLessThan(twilight!.y - 14 * k);
    expect(twilight!.y).toBeLessThan(best!.y - 14 * k);
    expect(best!.y).toBeLessThan(cloudTitle!.y - 8 * k);
    for (const t of texts) {
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeLessThanOrEqual(size.height);
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.x).toBeLessThanOrEqual(size.width);
    }
  }
});
