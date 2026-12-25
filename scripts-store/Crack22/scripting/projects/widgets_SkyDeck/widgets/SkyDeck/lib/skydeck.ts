// SkyDeck · 三尺寸绘制（纯 Canvas，不联网）
// 小号：月相盘 + 照度 + 观星指数；中号：月相盘 + 日出日落 + 今晚云量条；
// 大号：地平线弧 + 太阳轨迹 + 当前太阳位置 + 观星窗口。
// 排版原则（0.1.1 真机反馈修复）：
// - 星点只撒无文字区（顶部条 / 图表区），不压字；
// - 每行文字预留独立 y 区间，徽章与文字行不重叠；
// - 大号轨迹严格裁剪在图表矩形内，夜间段不冲进底部文字区。

import { formatMinutes, formatDayLength } from "./astro";
import type { SkyModel } from "./model";
import { palette, gradeColor, type Palette, type Scheme } from "./palette";
import { gradeName, type Dict, type Locale } from "./i18n";
import {
  type Ctx2D,
  drawText,
  drawStars,
  drawMoon,
  fillCircle,
  fillRoundRect,
  fitText,
  strokeCircle,
  textWidth,
} from "./drawkit";

export type Family = "small" | "medium" | "large";

export const REF_SIZE: Record<Family, { width: number; height: number }> = {
  small: { width: 170, height: 170 },
  medium: { width: 360, height: 170 },
  large: { width: 360, height: 382 },
};

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function bg(ctx: Ctx2D, w: number, h: number, p: Palette, starRegion: Rect): void {
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, w, h);
  const count = Math.max(6, Math.round((starRegion.w * starRegion.h) / 2600));
  drawStars(ctx, w, h, p.star, count, p.scheme === "dark" ? 0.8 : 0.18, starRegion);
}

function header(ctx: Ctx2D, w: number, model: SkyModel, p: Palette, d: Dict, demo: boolean, k: number): void {
  const place = model.isDefaultPlace && !demo ? d.defaultPlaceHint : model.place.name;
  // 小号宽度紧，离线状态已由指数徽章表达，顶栏不再挤离线标记（避免地点被截断）
  const badge = demo ? d.demo : model.cloudOffline && w >= 300 * k ? d.offline : "";
  const badgeW = badge ? textWidth(ctx, badge, 10 * k) + 10 * k : 0;
  drawText(ctx, fitText(ctx, place, 12 * k, w - 28 * k - badgeW), 14 * k, 19 * k, {
    size: 12 * k,
    color: p.textDim,
    weight: "semibold",
    baseline: "middle",
  });
  if (badge) {
    drawText(ctx, badge, w - 14 * k, 19 * k, {
      size: 10 * k,
      color: p.textFaint,
      align: "right",
      baseline: "middle",
    });
  }
}

/** 观星指数徽章；返回实际宽度，方便同行文字避让 */
function gradePill(
  ctx: Ctx2D,
  x: number,
  y: number,
  model: SkyModel,
  p: Palette,
  d: Dict,
  k: number,
  align: "left" | "center" = "left",
  maxW = 170 * k,
): number {
  const label = `${d.stargazing} · ${gradeName(model.grade, d)}`;
  const size = 12 * k;
  const w = Math.min(maxW, textWidth(ctx, label, size) + 20 * k);
  const left = align === "center" ? x - w / 2 : x;
  fillRoundRect(ctx, left, y, w, 24 * k, 12 * k, gradeColor(p, model.grade));
  drawText(ctx, fitText(ctx, label, size, w - 12 * k), left + w / 2, y + 12 * k, {
    size,
    color: p.scheme === "dark" ? "#0A1128" : "#FFFFFF",
    weight: "bold",
    align: "center",
    baseline: "middle",
  });
  return w;
}

function cloudColor(p: Palette, cloud: number): string {
  if (cloud < 30) return p.cloudLow;
  if (cloud <= 60) return p.cloudMid;
  return p.cloudHigh;
}

/** 今晚云量条：标题行 + 逐小时柱 + 小时刻度，全部落在 (x, y, w, h) 内；无数据时显示离线文案 */
function cloudBar(
  ctx: Ctx2D,
  x: number,
  y: number,
  w: number,
  h: number,
  model: SkyModel,
  p: Palette,
  d: Dict,
  k: number,
): void {
  const hours = model.tonight.hours;
  drawText(ctx, fitText(ctx, d.tonightCloud, 11 * k, w * 0.55), x, y, {
    size: 11 * k,
    color: p.textDim,
    weight: "semibold",
    baseline: "top",
  });
  if (model.tonight.avgCloud != null) {
    drawText(ctx, d.avgCloud(Math.round(model.tonight.avgCloud)), x + w, y, {
      size: 11 * k,
      color: p.textDim,
      align: "right",
      baseline: "top",
    });
  }
  const barY = y + 17 * k;
  const barH = Math.max(6 * k, h - 17 * k - 15 * k);
  if (hours.length === 0) {
    drawText(ctx, fitText(ctx, d.gradeOffline, 12 * k, w), x, barY + barH / 2, {
      size: 12 * k,
      color: p.textFaint,
      baseline: "middle",
    });
    return;
  }
  const gap = 3 * k;
  const bw = (w - gap * (hours.length - 1)) / hours.length;
  hours.forEach((hour, i) => {
    const bx = x + i * (bw + gap);
    const bh = Math.max(3 * k, (barH * hour.cloud) / 100);
    fillRoundRect(ctx, bx, barY + barH - bh, bw, bh, 2 * k, cloudColor(p, hour.cloud));
    const hh = hour.time.slice(11, 13);
    if (i % 3 === 0 || i === hours.length - 1) {
      drawText(ctx, hh, bx + bw / 2, barY + barH + 3 * k, {
        size: 9 * k,
        color: p.textFaint,
        align: "center",
        baseline: "top",
      });
    }
  });
}

function sunTimesText(model: SkyModel, d: Dict): string {
  if (model.sun.polar === "day") return d.polarDay;
  if (model.sun.polar === "night") return d.polarNight;
  return `${d.sunrise} ${formatMinutes(model.sun.sunriseMin)} · ${d.sunset} ${formatMinutes(model.sun.sunsetMin)}`;
}

function bestRange(model: SkyModel): string | null {
  if (!model.tonight.best || model.cloudOffline) return null;
  return `${model.tonight.best.startISO.slice(11, 16)}–${model.tonight.best.endISO.slice(11, 16)}`;
}

export function drawSmall(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
  locale: Locale = "zh-Hans",
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = Math.min(w, h) / 170;
  // 星点只在顶部条，文字区不撒星
  bg(ctx, w, h, p, { x: 0, y: 0, w, h: 30 * k });
  header(ctx, w, model, p, d, demo, k);

  // 从底部往上预留：徽章 → 照度行 → 相位名 → 月相盘（盘径随剩余空间收缩）
  const pillY = h - 36 * k;
  const illumY = pillY - 15 * k;
  const phaseY = illumY - 21 * k;
  const moonTop = 32 * k;
  const moonBottom = phaseY - 13 * k;
  const r = Math.max(14 * k, Math.min(27 * k, (moonBottom - moonTop) / 2));
  const cy = moonTop + (moonBottom - moonTop) / 2;
  drawMoon(ctx, w / 2, cy, r, model.moon.progress, p.moonLit, p.moonDark, p.grid, { maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow });

  drawText(ctx, fitText(ctx, d.moonNames[model.moon.phaseIndex] ?? "", 15 * k, w - 20 * k), w / 2, phaseY, {
    size: 15 * k,
    color: p.text,
    weight: "bold",
    align: "center",
    baseline: "middle",
  });
  drawText(
    ctx,
    fitText(
      ctx,
      `${d.illumination} ${Math.round(model.moon.illumination * 100)}% · ${d.moonAge(model.moon.ageDays.toFixed(1))}`,
      11 * k,
      w - 16 * k,
    ),
    w / 2,
    illumY,
    { size: 11 * k, color: p.textDim, align: "center", baseline: "middle" },
  );
  gradePill(ctx, w / 2, pillY, model, p, d, k, "center", w - 24 * k);
}

export function drawMedium(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
  locale: Locale = "zh-Hans",
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = h / 170;
  // 星点只撒顶部条，右侧文字区与云量条不撒星
  bg(ctx, w, h, p, { x: 0, y: 0, w, h: 30 * k });
  header(ctx, w, model, p, d, demo, k);

  // 左：月相盘 + 相位/照度（从底部预留，避免贴边）
  const r = 32 * k;
  const cx = 16 * k + r;
  const pctY = h - 22 * k;
  const phaseY = pctY - 18 * k;
  const cy = Math.min(34 * k + r, phaseY - 12 * k - r);
  drawMoon(ctx, cx, cy, r, model.moon.progress, p.moonLit, p.moonDark, p.grid, { maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow });
  drawText(ctx, fitText(ctx, d.moonNames[model.moon.phaseIndex] ?? "", 13 * k, r * 2 + 16 * k), cx, phaseY, {
    size: 13 * k,
    color: p.text,
    weight: "bold",
    align: "center",
    baseline: "middle",
  });
  drawText(ctx, `${Math.round(model.moon.illumination * 100)}%`, cx, pctY, {
    size: 11 * k,
    color: p.textDim,
    align: "center",
    baseline: "middle",
  });

  // 右：日出日落 + 云量条 + 指数/最佳窗口
  const rx = cx + r + 18 * k;
  const rw = w - rx - 14 * k;
  drawText(ctx, fitText(ctx, sunTimesText(model, d), 14 * k, rw), rx, 44 * k, {
    size: 14 * k,
    color: p.text,
    weight: "semibold",
    baseline: "middle",
  });
  const sub =
    model.sun.polar != null
      ? `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)}`
      : `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)} · ${d.goldenHour} ${formatMinutes(model.sun.goldenEveningStartMin)}–${formatMinutes(model.sun.sunsetMin)}`;
  drawText(ctx, fitText(ctx, sub, 11 * k, rw), rx, 63 * k, {
    size: 11 * k,
    color: p.textDim,
    baseline: "middle",
  });
  const pillY = h - 36 * k;
  cloudBar(ctx, rx, 74 * k, rw, pillY - 74 * k - 6 * k, model, p, d, k);
  const pillW = gradePill(ctx, rx, pillY, model, p, d, k, "left", rw * 0.58);
  const range = bestRange(model);
  if (range) {
    const avail = rw - pillW - 12 * k;
    if (avail >= 56 * k) {
      drawText(ctx, fitText(ctx, d.bestWindow(range), 10.5 * k, avail), w - 14 * k, pillY + 12 * k, {
        size: 10.5 * k,
        color: p.textDim,
        align: "right",
        baseline: "middle",
      });
    }
  }
}

export function drawLarge(
  ctx: Ctx2D,
  size: { width: number; height: number },
  model: SkyModel,
  scheme: Scheme,
  d: Dict,
  demo = false,
  locale: Locale = "zh-Hans",
): void {
  const p = palette(scheme);
  const { width: w, height: h } = size;
  const k = w / 360;
  const plotX = 16 * k;
  const plotW = w - 32 * k;

  // 底部文字区从下往上预留独立行：云量条 / 最佳窗口 / [潮汐] / [流星雨] /
  // 月出月落 / 晨昏行 / 日出行 / 轴标签。条件行只在有内容时占行，图表区随之收缩。
  const showMeteor = model.meteor.highlight;
  const showTide = model.tideEnabled && model.tide.length > 0;
  const cloudH = 52 * k;
  const cloudY = h - 14 * k - cloudH;
  const bestY = cloudY - 13 * k;
  const tideY = showTide ? bestY - 20 * k : bestY;
  const meteorY = showMeteor ? tideY - 20 * k : tideY;
  const moonY = meteorY - 20 * k;
  const twilightY = moonY - 20 * k;
  const eventsY = twilightY - 22 * k;
  const axisY = eventsY - 20 * k;
  const plotBottom = axisY - 5 * k;
  const plotH = Math.max(70 * k, Math.min(260 * k, plotBottom - 124 * k));
  const plotY = plotBottom - plotH;

  // 星点只撒顶部条 + 图表区，底部文字区不撒星
  bg(ctx, w, h, p, { x: 0, y: 0, w, h: 30 * k });
  drawStars(ctx, w, h, p.star, Math.round((plotW * plotH) / 2600), p.scheme === "dark" ? 0.8 : 0.18, {
    x: plotX,
    y: plotY,
    w: plotW,
    h: plotH,
  });
  header(ctx, w, model, p, d, demo, k);

  // 顶部：月相 + 相位/照度 + 指数（r=31 > 小盘径增强阈值 30，大号保持原浓度）
  const r = 31 * k;
  drawMoon(ctx, 16 * k + r, 34 * k + r, r, model.moon.progress, p.moonLit, p.moonDark, p.grid, { maria: p.moonMaria, crater: p.moonCrater, rim: p.moonRim, glow: p.moonGlow });
  const tx = 16 * k + r * 2 + 14 * k;
  const tw = w - tx - 14 * k;
  drawText(ctx, fitText(ctx, d.moonNames[model.moon.phaseIndex] ?? "", 17 * k, tw), tx, 47 * k, {
    size: 17 * k,
    color: p.text,
    weight: "bold",
    baseline: "middle",
  });
  drawText(
    ctx,
    fitText(
      ctx,
      `${d.illumination} ${Math.round(model.moon.illumination * 100)}% · ${d.moonAge(model.moon.ageDays.toFixed(1))}`,
      12 * k,
      tw,
    ),
    tx,
    68 * k,
    { size: 12 * k, color: p.textDim, baseline: "middle" },
  );
  gradePill(ctx, tx, 80 * k, model, p, d, k, "left", tw);

  // 中部：地平线弧 + 太阳轨迹（严格裁剪在图表矩形内）
  const maxAlt = Math.max(20, ...model.curve.map((c) => c.alt)) + 8;
  const minAlt = -22;
  const clampAlt = (alt: number) => Math.max(minAlt, Math.min(maxAlt, alt));
  const xOf = (min: number) => plotX + (plotW * Math.max(0, Math.min(1440, min))) / 1440;
  const yOf = (alt: number) => plotY + (plotH * (maxAlt - clampAlt(alt))) / (maxAlt - minAlt);

  ctx.save();
  ctx.beginPath();
  ctx.rect(plotX, plotY, plotW, plotH);
  ctx.clip();

  // 晨昏暮光带（-6°–0°）与地平线
  ctx.fillStyle = p.grid;
  ctx.fillRect(plotX, yOf(0), plotW, yOf(-6) - yOf(0));
  ctx.strokeStyle = p.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(plotX, yOf(0));
  ctx.lineTo(plotX + plotW, yOf(0));
  ctx.stroke();

  // 太阳轨迹（高度角钳制到图表范围，夜间段贴图表底边走，不冲出）
  ctx.beginPath();
  model.curve.forEach((c, i) => {
    const x = xOf(c.min);
    const y = yOf(c.alt);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = p.sun;
  ctx.lineWidth = 2.2 * k;
  ctx.lineCap = "round";
  ctx.stroke();

  // 日出 / 日落标记
  for (const min of [model.sun.sunriseMin, model.sun.sunsetMin]) {
    if (min == null) continue;
    fillCircle(ctx, xOf(((min % 1440) + 1440) % 1440), yOf(0), 3.5 * k, p.sun);
  }
  // 当前太阳位置（圆点钳制在图表区内，不压底部文字）
  const nowX = Math.max(plotX + 10 * k, Math.min(plotX + plotW - 10 * k, xOf(model.local.minutes)));
  const nowY = Math.max(plotY + 10 * k, Math.min(plotBottom - 10 * k, yOf(model.sunAltNow)));
  fillCircle(ctx, nowX, nowY, 6 * k, p.sun);
  strokeCircle(ctx, nowX, nowY, 9.5 * k, p.sun, 1.2 * k);
  ctx.restore();

  // 小时刻度（图表区下方独立一行）
  for (const hh of [0, 6, 12, 18, 24]) {
    drawText(ctx, `${hh}`, xOf(hh * 60), axisY, {
      size: 9 * k,
      color: p.textFaint,
      align: hh === 0 ? "left" : hh === 24 ? "right" : "center",
      baseline: "top",
    });
  }

  // 日出日落 + 昼长
  const dayLen = `${d.dayLength} ${formatDayLength(model.sun.dayLengthMin)}`;
  const dayLenW = textWidth(ctx, dayLen, 12 * k);
  drawText(ctx, fitText(ctx, sunTimesText(model, d), 13 * k, plotW - dayLenW - 14 * k), plotX, eventsY, {
    size: 13 * k,
    color: p.text,
    weight: "semibold",
    baseline: "middle",
  });
  drawText(ctx, dayLen, plotX + plotW, eventsY, {
    size: 12 * k,
    color: p.textDim,
    align: "right",
    baseline: "middle",
  });

  // 晨昏 / 黄金时刻（独立一行）
  const twilight =
    model.sun.polar != null
      ? ""
      : `${d.civilDawn} ${formatMinutes(model.sun.civilDawnMin)} · ${d.civilDusk} ${formatMinutes(model.sun.civilDuskMin)} · ${d.goldenHour} ${formatMinutes(model.sun.goldenEveningStartMin)}–${formatMinutes(model.sun.sunsetMin)}`;
  if (twilight) {
    drawText(ctx, fitText(ctx, twilight, 11 * k, plotW), plotX, twilightY, {
      size: 11 * k,
      color: p.textDim,
      baseline: "middle",
    });
  }

  // 月出 / 月落（独立一行；当天无月出/月落显示对应文案）
  const moonLine =
    `${model.moonTimes.riseMin != null ? `${d.moonrise} ${formatMinutes(model.moonTimes.riseMin)}` : d.noMoonrise}` +
    ` · ${model.moonTimes.setMin != null ? `${d.moonset} ${formatMinutes(model.moonTimes.setMin)}` : d.noMoonset}`;
  drawText(ctx, fitText(ctx, moonLine, 11 * k, plotW), plotX, moonY, {
    size: 11 * k,
    color: p.textDim,
    baseline: "middle",
  });

  // 流星雨提示（活跃期或临近极大时一行）
  if (showMeteor) {
    const shower = model.meteor.active ?? model.meteor.next;
    const days = model.meteor.active && model.meteor.next.id !== shower.id ? -1 : model.meteor.daysToPeak;
    const hint =
      days < 0
        ? d.meteorActive(shower.names[locale], shower.zhr)
        : d.meteorHint(shower.names[locale], days);
    drawText(ctx, fitText(ctx, hint, 11 * k, plotW), plotX, meteorY, {
      size: 11 * k,
      color: gradeColor(p, "excellent"),
      weight: "semibold",
      baseline: "middle",
    });
  }

  // 潮汐（开关开启且有数据时一行：今日高低潮时刻）
  if (showTide) {
    const tideLine = model.tide
      .map((t) => `${t.kind === "high" ? d.tideHigh : d.tideLow} ${formatMinutes(t.min)}`)
      .join(" · ");
    drawText(ctx, fitText(ctx, tideLine, 11 * k, plotW), plotX, tideY, {
      size: 11 * k,
      color: p.textDim,
      baseline: "middle",
    });
  }

  // 最佳窗口（独立一行，不与晨昏行重叠）
  const range = bestRange(model);
  if (range) {
    drawText(ctx, fitText(ctx, d.bestWindow(range), 11 * k, plotW), plotX, bestY, {
      size: 11 * k,
      color: gradeColor(p, model.grade),
      weight: "semibold",
      baseline: "middle",
    });
  }

  // 底部：今晚云量条
  cloudBar(ctx, plotX, cloudY, plotW, cloudH, model, p, d, k);
}
