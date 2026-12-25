// SkyDeck 0.2.1 · 月面细节绘制桩测
// 断言：纹理坐标在月盘内、满月/弦月/新月双主题无 NaN、照亮区 clip 正确触发。

import { test, expect } from "bun:test";
import { drawMoon, MOON_MARIA, MOON_CRATERS, withAlpha, moonTextureBoost } from "../lib/drawkit";
import { palette } from "../lib/palette";

function recordingCtx(withGradient = true) {
  const points: { x: number; y: number }[] = [];
  const arcs: { x: number; y: number; r: number }[] = [];
  let clips = 0;
  let fills = 0;
  let nan = 0;
  const chk = (...a: number[]) => {
    for (const v of a) if (!isFinite(v)) nan++;
  };
  const ctx: any = {
    fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "", lineJoin: "",
    font: null, textAlign: "", textBaseline: "", globalAlpha: 1,
    save() {}, restore() {}, beginPath() {}, closePath() {},
    moveTo: (x: number, y: number) => { chk(x, y); points.push({ x, y }); },
    lineTo: (x: number, y: number) => { chk(x, y); points.push({ x, y }); },
    arc: (x: number, y: number, r: number) => { chk(x, y, r); arcs.push({ x, y, r }); },
    arcTo() {}, quadraticCurveTo() {}, rect() {},
    fill() { fills++; }, stroke() {}, fillRect: chk,
    clip() { clips++; },
    fillText() {}, measureText: (t: string) => ({ width: t.length * 6 }),
    setLineDash() {},
  };
  if (withGradient) {
    ctx.createRadialGradient = (...a: number[]) => {
      chk(...a);
      return { addColorStop(_o: number, _c: string) {} };
    };
  }
  return { ctx, points, arcs, get clips() { return clips; }, get fills() { return fills; }, get nan() { return nan; } };
}

test("月海/环形山归一化坐标都在月盘内", () => {
  for (const f of MOON_MARIA) {
    expect(Math.hypot(f.x, f.y)).toBeLessThanOrEqual(1);
    expect(f.rx).toBeGreaterThan(0);
    expect(f.ry).toBeGreaterThan(0);
  }
  for (const c of MOON_CRATERS) {
    expect(Math.hypot(c.x, c.y) + c.r).toBeLessThanOrEqual(1.02);
  }
  // 标志性位置：危海右上、雨海左上、第谷下方
  expect(MOON_MARIA[9].x).toBeGreaterThan(0.5);
  expect(MOON_MARIA[1].x).toBeLessThan(0);
  expect(MOON_MARIA[1].y).toBeLessThan(0);
  expect(MOON_CRATERS[0].y).toBeGreaterThan(0.4);
});

test("满月/弦月/新月 × 双主题 × 有无渐变：无 NaN，纹理点在盘内", () => {
  for (const scheme of ["dark", "light"] as const) {
    const p = palette(scheme);
    for (const progress of [0, 0.12, 0.25, 0.5, 0.75, 0.98]) {
      for (const grad of [true, false]) {
        const rec = recordingCtx(grad);
        const cx = 100, cy = 100, r = 27; // 小号盘径
        drawMoon(rec.ctx, cx, cy, r, progress, p.moonLit, p.moonDark, p.grid, {
          maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow,
        });
        expect(rec.nan).toBe(0);
        expect(rec.fills).toBeGreaterThan(30); // 月海+环形山确实画了
        // 所有路径点（月海多边形/辐射纹/界线）在月盘内（留 0.5pt 描边余量）
        for (const pt of rec.points) {
          expect(Math.hypot(pt.x - cx, pt.y - cy)).toBeLessThanOrEqual(r + 0.5);
        }
        // 圆心在盘内；只有月晕圆半径可超过 r
        for (const a of rec.arcs) {
          expect(Math.hypot(a.x - cx, a.y - cy)).toBeLessThanOrEqual(r + 0.5);
          expect(a.r).toBeLessThanOrEqual(r * 1.23);
        }
        // 暗面 clip 必有；非新月时亮面 clip 也有
        expect(rec.clips).toBeGreaterThanOrEqual(progress === 0 ? 1 : 2);
        expect(rec.ctx.globalAlpha).toBe(1);
      }
    }
  }
});

test("大盘径细节更密、小盘径不报错", () => {
  const p = palette("dark");
  const detail = { maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow };
  const big = recordingCtx();
  drawMoon(big.ctx, 60, 60, 34, 0.5, p.moonLit, p.moonDark, p.grid, detail);
  const small = recordingCtx();
  drawMoon(small.ctx, 60, 60, 16, 0.5, p.moonLit, p.moonDark, p.grid, detail);
  expect(big.fills).toBeGreaterThan(small.fills);
  expect(small.nan).toBe(0);
  expect(small.fills).toBeGreaterThan(15);
});

test("withAlpha：hex 与 rgba 都正确缩放透明度", () => {
  expect(withAlpha("#F2E8C9", 0.5)).toBe("rgba(242,232,201,0.5)");
  expect(withAlpha("rgba(122,130,152,0.34)", 0.5)).toBe("rgba(122,130,152,0.17)");
  expect(withAlpha("rgba(1,2,3,1)", 0)).toBe("rgba(1,2,3,0)");
});

test("小盘径纹理增强分档：r<=30 加深，中/大号不变（0.2.2）", () => {
  expect(moonTextureBoost(27)).toBeGreaterThanOrEqual(1.6);
  expect(moonTextureBoost(30)).toBeGreaterThanOrEqual(1.6);
  expect(moonTextureBoost(31)).toBe(1); // 大号
  expect(moonTextureBoost(32)).toBe(1); // 中号
  // 实际绘制时小号月海 alpha 明显高于中号
  const p = palette("dark");
  const detail = { maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow };
  const maxMariaAlpha = (r: number) => {
    const styles: string[] = [];
    const rec = recordingCtx();
    const orig = Object.getOwnPropertyDescriptor(rec.ctx, "fillStyle");
    void orig;
    let cur = "";
    Object.defineProperty(rec.ctx, "fillStyle", {
      get: () => cur,
      set: (v: any) => { cur = String(v); styles.push(cur); },
    });
    drawMoon(rec.ctx, 60, 60, r, 0.5, p.moonLit, p.moonDark, p.grid, detail);
    const alphas = styles
      .map((s) => /rgba\(122,130,152,([\d.]+)\)/.exec(s))
      .filter(Boolean)
      .map((m) => parseFloat(m![1]));
    return Math.max(...alphas);
  };
  const smallA = maxMariaAlpha(27);
  const mediumA = maxMariaAlpha(32);
  expect(mediumA).toBeCloseTo(0.34, 2);
  expect(smallA / mediumA).toBeGreaterThanOrEqual(1.6);
  // 小号环形山最小半径加大：除月晕/月盘外存在 >=1.15pt 的环形山圆
  const rec = recordingCtx();
  drawMoon(rec.ctx, 60, 60, 27, 0.5, p.moonLit, p.moonDark, p.grid, detail);
  const craterArcs = rec.arcs.filter((a) => a.r < 27 * 0.5);
  expect(craterArcs.some((a) => Math.abs(a.r - 1.15) < 0.01)).toBe(true); // 最小环形山半径被抬到 1.15
});

test("主脚本打开时主动刷新组件且 Widget 已导入（防 0.1.1 漏导入回归）", async () => {
  const ui = await Bun.file(new URL("../lib/ui.tsx", import.meta.url)).text();
  expect(ui).toMatch(/import\s*\{[^}]*\bWidget\b[^}]*\}\s*from\s*"scripting"/s);
  expect(ui).toContain("reloadWidget();");
  // useEffect 挂载即刷新（在 stale 判断之前）
  const effect = ui.slice(ui.indexOf("useEffect(() => {"));
  expect(effect.indexOf("reloadWidget()")).toBeLessThan(effect.indexOf("const stale"));
});
