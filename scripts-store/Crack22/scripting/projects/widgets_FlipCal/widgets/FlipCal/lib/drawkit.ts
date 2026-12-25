// FlipCal · Canvas 绘制工具（翻页块 / 进度条 / 虚线撕边 / 文字）
// 坐标使用 Canvas 的 size 参数（pt）。字体写法沿用 StatusMetro 真机验证过的口径：
// ctx.font = { name, size }，中文回落系统字体。

import type { Palette } from "./palette";

export interface Ctx2D {
  fillStyle: any;
  strokeStyle: any;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  font: any;
  textAlign: string;
  textBaseline: string;
  globalAlpha: number;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  setLineDash(d: number[]): void;
}

/** 圆角矩形路径（arcTo 不可用时退回方角） */
export function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof (ctx as any).arcTo !== "function" || rr === 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function fillRoundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, color: string): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strokeRoundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, color: string, lw = 1): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

export function fillCircle(ctx: Ctx2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export interface TextOpts {
  size: number;
  color: string;
  weight?: "regular" | "medium" | "semibold" | "bold";
  align?: "left" | "center" | "right";
  baseline?: "top" | "middle" | "bottom" | "alphabetic";
  maxWidth?: number;
}

export function drawText(ctx: Ctx2D, text: string, x: number, y: number, opts: TextOpts): void {
  const weight = opts.weight ?? "regular";
  ctx.font = {
    name: weight === "bold" ? "HelveticaNeue-Bold" : weight === "semibold" ? "HelveticaNeue-Medium" : "HelveticaNeue",
    size: opts.size,
  } as any;
  ctx.fillStyle = opts.color;
  ctx.textAlign = opts.align ?? "left";
  ctx.textBaseline = opts.baseline ?? "alphabetic";
  try {
    ctx.fillText(text, x, y, opts.maxWidth);
  } catch {
    ctx.fillText(text, x, y);
  }
}

/** 文本宽度（优先 measureText，不可用时估算） */
export function textWidth(ctx: Ctx2D, text: string, size: number): number {
  try {
    if (typeof ctx.measureText === "function") {
      const prevFont = ctx.font;
      ctx.font = size;
      let m: any = null;
      try { m = ctx.measureText(text); } finally { ctx.font = prevFont; }
      if (m && typeof m.width === "number" && isFinite(m.width)) return m.width;
    }
  } catch { /* ignore */ }
  let w = 0;
  for (const ch of text) w += /[　-鿿豈-﫿＀-￯]/.test(ch) ? size : size * 0.56;
  return w;
}

/** 截断到最大宽度（加 …） */
export function fitText(ctx: Ctx2D, text: string, size: number, maxWidth: number): string {
  if (textWidth(ctx, text, size) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && textWidth(ctx, s + "…", size) > maxWidth) s = s.slice(0, -1);
  return s + "…";
}

/** 虚线（撕历撕边） */
export function dashedLine(ctx: Ctx2D, x0: number, y: number, x1: number, color: string): void {
  ctx.save();
  try {
    if (typeof ctx.setLineDash === "function") ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x1, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
  } catch { /* ignore */ }
  ctx.restore();
}

/** 年度进度条 */
export function progressBar(ctx: Ctx2D, x: number, y: number, w: number, h: number, ratio: number, p: Palette): void {
  fillRoundRect(ctx, x, y, w, h, h / 2, p.barTrack);
  const filled = Math.max(h, Math.min(w, w * Math.max(0, Math.min(1, ratio))));
  fillRoundRect(ctx, x, y, filled, h, h / 2, p.barFill);
}

/**
 * 日期块：深色是翻页块（中间横缝 + 两侧小缺口），浅色是撕历纸面（顶部红头由调用方画）。
 * 只画块体与横缝，数字由调用方画。
 */
export function dateBlock(ctx: Ctx2D, x: number, y: number, w: number, h: number, p: Palette): void {
  fillRoundRect(ctx, x, y, w, h, 14, p.panel);
  strokeRoundRect(ctx, x, y, w, h, 14, p.panelLine, 1);
  if (p.scheme === "dark") {
    // 翻页横缝
    const midY = y + h / 2;
    ctx.fillStyle = p.seam;
    ctx.fillRect(x + 2, midY - 1, w - 4, 2);
    // 两侧转轴缺口
    fillCircle(ctx, x, midY, 4, p.bg);
    fillCircle(ctx, x + w, midY, 4, p.bg);
  }
}

/** 胶囊标签，返回胶囊宽度 */
export function pill(ctx: Ctx2D, x: number, y: number, text: string, size: number, fg: string, bg: string): number {
  const w = textWidth(ctx, text, size) + size * 1.4;
  const h = size * 1.9;
  fillRoundRect(ctx, x, y, w, h, h / 2, bg);
  drawText(ctx, text, x + w / 2, y + h / 2, { size, color: fg, weight: "semibold", align: "center", baseline: "middle" });
  return w;
}
