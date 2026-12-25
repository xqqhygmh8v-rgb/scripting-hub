// SkyDeck · Canvas 绘制工具（沿用 StatusMetro 的 Ctx2D 约定）
// 坐标使用 Canvas 的 size 参数（pt），不依赖 Window。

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
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  rect(x: number, y: number, w: number, h: number): void;
  fill(): void;
  stroke(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  measureText(text: string): { width: number };
  setLineDash(d: number[]): void;
  createRadialGradient?(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): any;
  createLinearGradient?(x0: number, y0: number, x1: number, y1: number): any;
}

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
    maxWidth?: number;
  },
): void {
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

export function textWidth(ctx: Ctx2D, text: string, size: number): number {
  try {
    if (typeof ctx.measureText === "function") {
      const prevFont = ctx.font;
      ctx.font = size;
      let m: any = null;
      try {
        m = ctx.measureText(text);
      } finally {
        ctx.font = prevFont;
      }
      if (m && typeof m.width === "number" && isFinite(m.width)) return m.width;
    }
  } catch {
    /* ignore */
  }
  let w = 0;
  for (const ch of text) w += /[ᄀ-￿]/.test(ch) ? size : size * 0.56;
  return w;
}

export function fitText(ctx: Ctx2D, text: string, size: number, maxWidth: number): string {
  if (textWidth(ctx, text, size) <= maxWidth) return text;
  let s = text;
  while (s.length > 1 && textWidth(ctx, s + "…", size) > maxWidth) s = s.slice(0, -1);
  return s + "…";
}

/** 确定性星点（伪随机但每次渲染一致，不闪烁）。
 * region 限定撒星区域：只撒在无文字区（顶部/图表区），避免星点压字。 */
export function drawStars(
  ctx: Ctx2D,
  w: number,
  h: number,
  color: string,
  count: number,
  alpha: number,
  region?: { x: number; y: number; w: number; h: number },
): void {
  const rx = region?.x ?? 0;
  const ry = region?.y ?? 0;
  const rw = region?.w ?? w;
  const rh = region?.h ?? h;
  ctx.save();
  ctx.fillStyle = color;
  let seed = 20261225;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < count; i++) {
    const x = rx + rand() * rw;
    const y = ry + rand() * rh;
    const r = 0.6 + rand() * 1.1;
    ctx.globalAlpha = alpha * (0.35 + rand() * 0.65);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 月面细节（0.2.1）：按真实月海相对位置的暗斑、第谷环形山与辐射纹、
 * 确定性小环形山、临边昏暗与月晕。坐标归一化到月盘半径（北上、东右，
 * 与北半球目视一致：危海在右上、雨海在左上、第谷在下方）。
 * 纹理只画在照亮区（clip 明暗界线），暗面保留极淡地球反照纹理。
 */
export interface MoonFeature { x: number; y: number; rx: number; ry: number; rot?: number }

/** 主要月海：中心 + 半轴（归一化），绘制时多圆叠加成不规则暗斑 */
export const MOON_MARIA: MoonFeature[] = [
  { x: -0.60, y: 0.02, rx: 0.34, ry: 0.52, rot: 0.15 }, // 风暴洋（西缘）
  { x: -0.36, y: -0.40, rx: 0.27, ry: 0.24, rot: -0.3 }, // 雨海
  { x: 0.30, y: -0.36, rx: 0.20, ry: 0.18, rot: 0.2 }, // 澄海
  { x: 0.40, y: -0.04, rx: 0.27, ry: 0.24, rot: -0.2 }, // 静海
  { x: 0.64, y: 0.20, rx: 0.19, ry: 0.24, rot: 0.35 }, // 丰富海
  { x: -0.16, y: 0.40, rx: 0.21, ry: 0.19, rot: 0.1 }, // 云海
  { x: -0.50, y: 0.34, rx: 0.13, ry: 0.12 }, // 湿海
  { x: 0.02, y: -0.16, rx: 0.12, ry: 0.10 }, // 汽海
  { x: 0.08, y: -0.74, rx: 0.34, ry: 0.09, rot: -0.08 }, // 冷海（北缘长条）
  { x: 0.72, y: -0.30, rx: 0.13, ry: 0.11, rot: 0.4 }, // 危海
  { x: 0.18, y: 0.28, rx: 0.13, ry: 0.11 }, // 酒海一带
];

/** 标志性环形山：x/y/r 归一化 */
export const MOON_CRATERS: { x: number; y: number; r: number; name: string }[] = [
  { x: -0.12, y: 0.60, r: 0.055, name: "tycho" }, // 第谷（亮点 + 辐射纹）
  { x: -0.30, y: 0.02, r: 0.045, name: "copernicus" }, // 哥白尼
  { x: -0.56, y: 0.10, r: 0.035, name: "kepler" }, // 开普勒
  { x: -0.62, y: -0.16, r: 0.030, name: "aristarchus" }, // 阿里斯塔克
  { x: -0.24, y: -0.60, r: 0.050, name: "plato" }, // 柏拉图
  { x: -0.14, y: 0.80, r: 0.065, name: "clavius" }, // 克拉维
  { x: 0.12, y: -0.52, r: 0.032, name: "aristoteles" },
  { x: 0.34, y: 0.52, r: 0.040, name: "theophilus" },
  { x: -0.44, y: -0.08, r: 0.028, name: "eratosthenes" },
  { x: 0.02, y: 0.18, r: 0.026, name: "ptolemaeus" },
];

export interface MoonDetailColors {
  maria: string;
  crater: string;
  rim: string;
  glow: string;
}

/** 颜色字符串 → rgba 并调透明度（支持 #hex 与 rgba()） */
export function withAlpha(color: string, a: number): string {
  const c = (color ?? "").trim();
  if (c.startsWith("#")) {
    let hex = c.slice(1);
    if (hex.length === 3) hex = hex.split("").map((x) => x + x).join("");
    const r = parseInt(hex.slice(0, 2), 16) || 0;
    const g = parseInt(hex.slice(2, 4), 16) || 0;
    const b = parseInt(hex.slice(4, 6), 16) || 0;
    return `rgba(${r},${g},${b},${a})`;
  }
  const m = /rgba?\(([^)]+)\)/.exec(c);
  if (m) {
    const parts = m[1].split(",").map((s) => s.trim());
    const base = parts.length >= 4 ? parseFloat(parts[3]) : 1;
    return `rgba(${parts[0]},${parts[1]},${parts[2]},${(isFinite(base) ? base : 1) * a})`;
  }
  return c;
}

/** 颜色向白/黑混合（t>0 变亮，t<0 变暗），只处理 #hex，其余原样返回 */
function shade(color: string, t: number): string {
  const c = (color ?? "").trim();
  if (!c.startsWith("#")) return c;
  let hex = c.slice(1);
  if (hex.length === 3) hex = hex.split("").map((x) => x + x).join("");
  const ch = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) || 0);
  const out = ch.map((v) => Math.round(Math.max(0, Math.min(255, t >= 0 ? v + (255 - v) * t : v * (1 + t)))));
  return `rgb(${out[0]},${out[1]},${out[2]})`;
}

/** 把归一化点钳制进月盘（纹理坐标断言与 clip 双保险） */
function clampDisc(x: number, y: number, maxR = 0.985): [number, number] {
  const d = Math.hypot(x, y);
  if (d <= maxR || d === 0) return [x, y];
  return [(x / d) * maxR, (y / d) * maxR];
}

/**
 * 小盘径纹理对比增强系数（0.2.2）：小号 r=27 时月海 alpha 0.34 在真机小尺寸下
 * 几乎看不出（用户反馈中/大号生效、小号没生效）。r<=30 时整体加深约 1.65 倍，
 * 中号 r=32 / 大号 r=31 保持 0.2.1 浓度不变。
 */
export function moonTextureBoost(r: number): number {
  return r <= 30 ? 1.65 : 1;
}

/** 不规则暗斑：椭圆多边形 + 确定性抖动，顶点钳制在盘内；edgeAlpha>0 时描边让边缘更实 */
function mariaBlob(ctx: Ctx2D, cx: number, cy: number, r: number, f: MoonFeature, seedBase: number, edgeAlpha = 0): void {
  const steps = 22;
  const rot = f.rot ?? 0;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    // 确定性抖动：同一月海每次渲染形状一致
    const jitter = 1 + 0.10 * Math.sin(a * 3 + seedBase) + 0.06 * Math.sin(a * 5 + seedBase * 1.7);
    const ex = Math.cos(a) * f.rx * jitter;
    const ey = Math.sin(a) * f.ry * jitter;
    const [nx, ny] = clampDisc(
      f.x + ex * Math.cos(rot) - ey * Math.sin(rot),
      f.y + ex * Math.sin(rot) + ey * Math.cos(rot),
    );
    const px = cx + nx * r;
    const py = cy + ny * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (edgeAlpha > 0) {
    ctx.globalAlpha = Math.min(1, edgeAlpha);
    ctx.lineWidth = Math.max(0.8, r * 0.035);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** 月面纹理层：月海 + 环形山 + 第谷辐射纹。alphaScale 控制整体浓淡（地球反照用小值） */
function drawMoonTexture(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  r: number,
  detail: MoonDetailColors,
  alphaScale: number,
): void {
  const dense = r >= 23; // 小号 27pt 全细节，更小只留月海与大环形山避免糊成一团
  const boost = moonTextureBoost(r);
  const small = boost > 1;
  // 地球反照（alphaScale 很小）只轻微增强，仍保持极淡
  const aScale = alphaScale < 0.5 ? alphaScale * (small ? 1.4 : 1) : alphaScale * boost;
  ctx.save();
  // 月海：主斑 + 偏移小斑叠加，边缘不规则；小盘径加深并描边让边缘更实
  MOON_MARIA.forEach((f, i) => {
    ctx.fillStyle = withAlpha(detail.maria, aScale);
    ctx.strokeStyle = withAlpha(detail.maria, aScale);
    mariaBlob(ctx, cx, cy, r, f, i * 1.93 + 0.7, small ? aScale * 0.4 : 0);
    ctx.fillStyle = withAlpha(detail.maria, aScale * (small ? 0.55 : 0.35));
    mariaBlob(ctx, cx, cy, r, { ...f, x: f.x + f.rx * 0.35, y: f.y - f.ry * 0.3, rx: f.rx * 0.62, ry: f.ry * 0.62 }, i * 2.71 + 1.3);
  });
  // 第谷辐射纹（先于环形山本体，淡淡放射）
  const tycho = MOON_CRATERS[0];
  if (dense) {
    ctx.strokeStyle = withAlpha(detail.rim, Math.min(1, aScale * (small ? 0.85 : 0.5)));
    ctx.lineWidth = Math.max(small ? 0.9 : 0.6, r * (small ? 0.034 : 0.022));
    ctx.lineCap = "round";
    const rays: [number, number][] = [
      [-2.6, 0.42], [-1.9, 0.34], [-1.2, 0.46], [-0.5, 0.30],
      [0.25, 0.40], [0.9, 0.33], [1.7, 0.44], [2.5, 0.36],
    ];
    for (const [ang, len] of rays) {
      const [ex, ey] = clampDisc(tycho.x + Math.cos(ang) * len, tycho.y + Math.sin(ang) * len, 0.97);
      ctx.beginPath();
      ctx.moveTo(cx + tycho.x * r, cy + tycho.y * r);
      ctx.lineTo(cx + ex * r, cy + ey * r);
      ctx.stroke();
    }
  }
  // 环形山：暗内壁 + 偏光亮缘
  const crater = (nx: number, ny: number, nr: number, a: number) => {
    const px = cx + nx * r;
    const py = cy + ny * r;
    // 小盘径环形山最小半径加大，否则 1pt 上下的坑在真机上直接消失
    const pr = Math.max(small ? 1.15 : 0.7, nr * r * (small ? 1.3 : 1));
    ctx.fillStyle = withAlpha(detail.crater, Math.min(1, a));
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlpha(detail.rim, Math.min(1, a * (small ? 1.45 : 0.9)));
    ctx.lineWidth = Math.max(small ? 0.8 : 0.5, pr * (small ? 0.38 : 0.28));
    ctx.beginPath();
    ctx.arc(px - pr * 0.18, py - pr * 0.18, pr * 0.92, Math.PI * 0.7, Math.PI * 1.85);
    ctx.stroke();
  };
  for (const c of MOON_CRATERS) {
    if (!dense && c.r < 0.04) continue;
    crater(c.x, c.y, c.r, aScale * (c.name === "tycho" ? 0.75 : 0.95));
    if (c.name === "tycho") {
      // 第谷亮点
      ctx.fillStyle = withAlpha(detail.rim, Math.min(1, aScale * (small ? 1.3 : 1)));
      ctx.beginPath();
      ctx.arc(cx + c.x * r, cy + c.y * r, Math.max(small ? 1.2 : 0.8, c.r * r * (small ? 0.55 : 0.42)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 确定性伪随机小环形山（高地区撒点，种子固定不跳动）
  if (dense) {
    let seed = 987654321;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const count = r >= 30 ? 26 : 16;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 0.86;
      const nx = Math.cos(a) * d;
      const ny = Math.sin(a) * d;
      const nr = small ? 0.022 + rand() * 0.030 : 0.014 + rand() * 0.024;
      crater(nx, ny, nr, aScale * (0.45 + rand() * 0.45));
    }
  }
  ctx.restore();
}

/** 明暗界线路径（亮面区域）：外侧半圆 + 界线椭圆弧采样多边形 */
function litPath(ctx: Ctx2D, cx: number, cy: number, r: number, progress: number): void {
  const waxing = progress < 0.5;
  const s = waxing ? 1 : -1;
  const t = Math.cos(2 * Math.PI * progress);
  const steps = 48;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    const x = cx + s * r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = -Math.PI / 2 + (Math.PI * i) / steps;
    ctx.lineTo(cx + s * t * r * Math.cos(a), cy + r * Math.sin(a));
  }
  ctx.closePath();
}

/**
 * 月相盘：月晕 + 暗面（地球反照纹理）+ 亮面（径向渐变临边昏暗 +
 * 月海/环形山纹理，clip 到照亮区）+ 明暗界线柔边。
 * progress 0 新月 / 0.25 上弦 / 0.5 满月 / 0.75 下弦；盈时亮面在右，亏时在左。
 * 盘径与位置与 0.2.0 一致，只增强盘内细节，不影响排版。
 */
export function drawMoon(
  ctx: Ctx2D,
  cx: number,
  cy: number,
  r: number,
  progress: number,
  litColor: string,
  darkColor: string,
  ringColor: string,
  detail?: MoonDetailColors,
): void {
  const d: MoonDetailColors = detail ?? {
    maria: "rgba(122,130,152,0.34)",
    crater: "rgba(96,92,80,0.38)",
    rim: "rgba(255,251,235,0.55)",
    glow: withAlpha(litColor, 0.20),
  };
  const illumination = (1 - Math.cos(2 * Math.PI * progress)) / 2;
  ctx.save();
  // 月晕：照度越高越明显，径向渐变优先，无渐变时同心圆兜底
  const glowR = r * 1.22;
  try {
    if (typeof ctx.createRadialGradient === "function") {
      const g = ctx.createRadialGradient(cx, cy, r * 0.85, cx, cy, glowR);
      g.addColorStop(0, withAlpha(d.glow, 0.25 + illumination * 0.75));
      g.addColorStop(1, withAlpha(d.glow, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
      ctx.fill();
    } else {
      for (let i = 3; i >= 1; i--) {
        ctx.fillStyle = withAlpha(d.glow, (0.10 + illumination * 0.16) / i);
        ctx.beginPath();
        ctx.arc(cx, cy, r + ((glowR - r) * i) / 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } catch { /* 月晕失败不影响月盘 */ }

  // 暗面底：中心微亮的径向渐变 + 极淡地球反照纹理
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  try {
    if (typeof ctx.createRadialGradient === "function") {
      const g = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, r * 0.1, cx, cy, r * 1.05);
      g.addColorStop(0, shade(darkColor, 0.16));
      g.addColorStop(1, shade(darkColor, -0.10));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = darkColor;
    }
  } catch {
    ctx.fillStyle = darkColor;
  }
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  drawMoonTexture(ctx, cx, cy, r, d, 0.10);
  ctx.restore();

  // 亮面：clip 到照亮区，渐变底 + 全纹理 + 临边昏暗 + 界线柔边
  if (illumination > 0.001) {
    ctx.save();
    litPath(ctx, cx, cy, r, progress);
    ctx.clip();
    try {
      if (typeof ctx.createRadialGradient === "function") {
        const g = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.28, r * 0.08, cx, cy, r * 1.08);
        g.addColorStop(0, shade(litColor, 0.14));
        g.addColorStop(0.62, litColor);
        g.addColorStop(1, shade(litColor, -0.20));
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = litColor;
      }
    } catch {
      ctx.fillStyle = litColor;
    }
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    drawMoonTexture(ctx, cx, cy, r, d, 1);
    // 明暗界线柔边：沿界线椭圆弧粗描边（clip 内只留亮面一侧的半宽）
    const waxing = progress < 0.5;
    const s = waxing ? 1 : -1;
    const t = Math.cos(2 * Math.PI * progress);
    if (Math.abs(t) < 0.97) {
      for (const [lw, a] of [[0.20, 0.10], [0.10, 0.12]] as const) {
        ctx.strokeStyle = withAlpha(darkColor, a);
        ctx.lineWidth = Math.max(1, r * lw);
        ctx.beginPath();
        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const ang = -Math.PI / 2 + (Math.PI * i) / steps;
          const x = cx + s * t * r * Math.cos(ang);
          const y = cy + r * Math.sin(ang);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  strokeCircle(ctx, cx, cy, r, ringColor, 1);
}
