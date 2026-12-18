// StatusMetro · Canvas 绘制工具（颜色/圆角/折线路径/文字）
// 所有坐标使用 Canvas 的 size 参数（pt），不依赖 Window。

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
  shadowColor: any;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  save(): void;
  restore(): void;
  beginPath(): void;
  closePath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw?: boolean): void;
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  setLineDash(d: number[]): void;
  createLinearGradient?(x0: number, y0: number, x1: number, y1: number): any;
}

export type Pt = { x: number; y: number };

/** 把像素值按设备像素比转成 Canvas 点数（size 是 pt） */
export function scaleFor(px: number, k: number): number {
  return px * k;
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

export function strokeRoundRect(
  ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number, color: string, lw = 1,
): void {
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/**
 * 折线「圆角拐弯」路径：沿点列走，在每个拐点用 arcTo 切圆角。
 * 返回路径终点在 ctx 里（beginPath 已调用）。
 */
export function polylinePath(ctx: Ctx2D, pts: Pt[], radius = 9): void {
  ctx.beginPath();
  if (pts.length === 0) return;
  ctx.moveTo(pts[0].x, pts[0].y);
  const hasArcTo = typeof (ctx as any).arcTo === "function";
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1];
    if (!hasArcTo) {
      ctx.lineTo(p1.x, p1.y);
      continue;
    }
    // 拐点两侧的可用长度
    const d0 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const d1 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const r = Math.min(radius, d0 / 2, d1 / 2);
    if (r < 0.5) {
      ctx.lineTo(p1.x, p1.y);
      continue;
    }
    ctx.arcTo(p1.x, p1.y, p2.x, p2.y, r);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

export function strokePolyline(ctx: Ctx2D, pts: Pt[], color: string, width: number, radius = 9): void {
  polylinePath(ctx, pts, radius);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

/** 圆点 */
export function fillCircle(ctx: Ctx2D, x: number, y: number, r: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function strokeCircle(ctx: Ctx2D, x: number, y: number, r: number, color: string, lw: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

/** 文字（带对齐/基线/可选最大宽度），返回是否绘制 */
export function drawText(
  ctx: Ctx2D,
  text: string,
  x: number,
  y: number,
  opts: {
    size: number;
    color: string;
    weight?: "regular" | "medium" | "semibold" | "bold";
    align?: "left" | "center" | "right";
    baseline?: "top" | "middle" | "bottom" | "alphabetic";
    mono?: boolean;
    maxWidth?: number;
  },
): void {
  const weight = opts.weight ?? "regular";
  // Canvas ctx.font 只接受：数字 / 文本样式名 / {name,size}
  ctx.font = {
    // SwiftUI 字体名（系统默认）——weight 通过 name 派生不一定有效，这里用 size + 单独字重不可传，
    // 因此用 systemFont 家族名兜底（Canvas 文档：font 可传 { name, size }）。
    name: weight === "bold" ? "HelveticaNeue-Bold" : weight === "semibold" ? "HelveticaNeue-Medium" : weight === "medium" ? "HelveticaNeue" : "HelveticaNeue",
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

/** 文本宽度（优先 measureText；不可用时按字符估算） */
export function textWidth(ctx: Ctx2D, text: string, size: number): number {
  try {
    if (typeof ctx.measureText === "function") {
      // measureText 用当前 ctx.font。测量前设字号，测完恢复（不污染调用方后续 drawText 的字重）。
      const prevFont = ctx.font;
      ctx.font = size;
      let m: any = null;
      try { m = ctx.measureText(text); } finally { ctx.font = prevFont; }
      if (m && typeof m.width === "number" && isFinite(m.width)) return m.width;
    }
  } catch {
    /* ignore */
  }
  // 估算：CJK 1em，其余 0.56em
  let w = 0;
  for (const ch of text) w += /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF]/.test(ch) ? size : size * 0.56;
  return w;
}

/** 截断到最大宽度（加 …） */
export function fitText(ctx: Ctx2D, text: string, size: number, maxWidth: number): string {
  if (textWidth(ctx, text, size) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && textWidth(ctx, s + "…", size) > maxWidth) s = s.slice(0, -1);
  return s + "…";
}

/** 极淡网格底纹（地铁图的坐标纸感） */
export function drawGrid(ctx: Ctx2D, w: number, h: number, step: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  const t = 0.6;
  for (let x = step; x < w; x += step) ctx.fillRect(x, 0, t, h);
  for (let y = step; y < h; y += step) ctx.fillRect(0, y, w, t);
  ctx.restore();
}

/** 尝试获取触摸/圆角安全区（给 L 形拐角线路做背景） */
export function withAlpha(color: string, alpha: number): string {
  // 支持 #RRGGBB → rgba；其它原样返回
  const m = /^#([0-9a-fA-F]{6})$/.exec(color);
  if (!m) return color;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
