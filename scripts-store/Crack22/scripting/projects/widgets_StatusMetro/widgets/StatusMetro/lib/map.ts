// StatusMetro · 地铁线路图几何（纯计算 + Canvas 绘制）
//
// 视觉：两条 L 形线路，直角拐弯（圆角），站点圆点按状态着色，
// 换乘站（Discord）是两线共用的空心大环。地图底有极淡网格。

import { LINES, type LineDef } from "./config";
import type { Snapshot, Severity } from "./status";
import { palette, statusColor, type Palette, type Scheme } from "./palette";
import type { Labels } from "./i18n";
import {
  type Ctx2D,
  type Pt,
  fillRoundRect,
  roundRect,
  strokeRoundRect,
  strokePolyline,
  fillCircle,
  strokeCircle,
  drawText,
  textWidth,
  fitText,
  drawGrid,
} from "./drawkit";

export type Family = "small" | "medium" | "large";

/** 三尺寸的参考逻辑尺寸（优先用 Widget.displaySize） */
export const REF_SIZE: Record<Family, { width: number; height: number }> = {
  small: { width: 170, height: 170 },
  medium: { width: 360, height: 170 },
  large: { width: 360, height: 382 },
};

export interface StationView {
  domain: string;
  name: string;
  severity: Severity;
  description: string;
  incident?: string;
}

export interface ViewModel {
  line: LineDef;
  /** 该线 5 站（1–4 主站 + 5 换乘站） */
  stations: StationView[];
  /** 该线聚合 */
  agg: {
    overall: Severity;
    abnormal: number;
    maintenance: number;
    unknown: number;
    ok: number;
    allOk: boolean;
    worstName: string | null;
  };
  /** 快照时间（ms），null = 无数据 */
  fetchedAt: number | null;
  /** 当前时间（ms） */
  now: number;
  /** 是否离线/失败（本次同步失败或数据 stale） */
  offline: boolean;
  /** 是否有任何快照数据 */
  hasData: boolean;
  /** 全局聚合（不按线） */
  globalAgg: ViewModel["agg"];
}

export function prettyName(domain: string, fallback: string): string {
  return fallback || domain;
}

/** 构建某条线的视图模型 */
export function buildViewModel(
  snapshot: Snapshot | null,
  lineIndex: number,
  now: number,
  opts: { offline?: boolean } = {},
): ViewModel {
  const line = LINES[lineIndex] ?? LINES[0];
  const stations: StationView[] = line.stations.map((s) => {
    const st = snapshot?.stations?.[s.domain];
    return {
      domain: s.domain,
      name: s.name,
      severity: (st?.severity ?? "unknown") as Severity,
      description: st?.description ?? "",
      incident: st?.incident,
    };
  });
  const agg = sumUp(stations);
  const globalAgg = snapshot ? sumUp(allStationViews(snapshot)) : emptyAgg();
  return {
    line,
    stations,
    agg,
    fetchedAt: snapshot?.fetchedAt ?? null,
    now,
    offline: opts.offline ?? false,
    hasData: !!snapshot,
    globalAgg,
  };
}

/** 全站视图（按 STATIONS 顺序，换乘站只出现一次） */
export function allStationViews(snapshot: Snapshot): StationView[] {
  const out: StationView[] = [];
  const seen = new Set<string>();
  for (const line of LINES) {
    for (const s of line.stations) {
      if (seen.has(s.domain)) continue;
      seen.add(s.domain);
      const st = snapshot.stations[s.domain];
      out.push({
        domain: s.domain,
        name: s.name,
        severity: (st?.severity ?? "unknown") as Severity,
        description: st?.description ?? "",
        incident: st?.incident,
      });
    }
  }
  return out;
}

function emptyAgg(): ViewModel["agg"] {
  return { overall: "unknown", abnormal: 0, maintenance: 0, unknown: 0, ok: 0, allOk: false, worstName: null };
}

export function sumUp(list: StationView[]): ViewModel["agg"] {
  const rk: Record<string, number> = { ok: 0, maintenance: 1, minor: 2, major: 3, critical: 4, unknown: -1 };
  let abnormal = 0, maintenance = 0, unknown = 0, ok = 0;
  let worst: StationView | null = null;
  for (const s of list) {
    if (s.severity === "unknown") unknown++;
    else if (s.severity === "ok") ok++;
    else {
      if (s.severity === "maintenance") maintenance++;
      else abnormal++;
      if (!worst || (rk[s.severity] ?? -1) > (rk[worst.severity] ?? -1)) worst = s;
    }
  }
  let overall: Severity = "ok";
  if (abnormal > 0) overall = worst!.severity;
  else if (maintenance > 0) overall = "maintenance";
  else if (unknown > 0) overall = "unknown";
  return {
    overall,
    abnormal,
    maintenance,
    unknown,
    ok,
    allOk: abnormal === 0 && maintenance === 0 && unknown === 0,
    worstName: worst ? worst.name : null,
  };
}

// ---------------------------------------------------------------------------
// 文案（词典在 ./i18n；Labels 类型从那里来）
// ---------------------------------------------------------------------------

export type { Labels };

/** 状态短语（聚合结果 → 主文案） */
export function aggText(agg: ViewModel["agg"], L: Labels): string {
  if (agg.overall === "ok") return L.allOk;
  if (agg.abnormal > 0) return L.abnormalN(agg.abnormal);
  if (agg.maintenance > 0) return L.maintenanceN(agg.maintenance);
  return L.noData;
}

/** 简短时间格式 HH:MM（本地时区） */
export function clockHM(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours().toString().padStart(2, "0");
  const m = d.getMinutes().toString().padStart(2, "0");
  return `${h}:${m}`;
}

// ---------------------------------------------------------------------------
// 绘制：小号（状态牌）
// ---------------------------------------------------------------------------

export function drawSmall(ctx: Ctx2D, size: { width: number; height: number }, vm: ViewModel, scheme: Scheme, L: Labels, demo = false): void {
  const P = palette(scheme);
  const W = size.width, H = size.height;
  const cx = W / 2;
  // 垂直分配：卡片内边距 10；顶部徽标行 20；环区 42% 高；主文案 + 副文案
  const k = Math.min(W, H) / 170; // 相对 170pt 基准的缩放

  ctx.save();
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);
  drawGrid(ctx, W, H, 12, P.grid);

  const ag = vm.agg;
  const isOk = ag.overall === "ok";
  const isMaint = ag.overall === "maintenance";
  const isUnknown = ag.overall === "unknown";
  const accent = statusColor(P, ag.overall);
  const ink = "#FFFFFF";

  // 底牌
  fillRoundRect(ctx, 10 * k, 10 * k, W - 20 * k, H - 20 * k, 22 * k, isOk || isUnknown === false ? (isOk ? P.card : accent) : accent);
  if (isUnknown) {
    // 无数据：不用状态色，改用中性卡片
    fillRoundRect(ctx, 10 * k, 10 * k, W - 20 * k, H - 20 * k, 22 * k, P.card);
  }
  strokeRoundRect(ctx, 10 * k, 10 * k, W - 20 * k, H - 20 * k, 22 * k, P.cardStroke, 1);

  // —— 顶部徽标行：左「A 线」小三角 + 右 badge ——
  const topY = 22 * k;
  const lineColor = scheme === "light" ? vm.line.colorLight : vm.line.colorDark;
  // 线路标：小圆角方块 + 代码
  fillRoundRect(ctx, 20 * k, topY - 8 * k, 16 * k, 16 * k, 4.5 * k, isOk ? lineColor : "rgba(255,255,255,0.24)");
  drawText(ctx, vm.line.code, 28 * k, topY + 0.3 * k, {
    size: 10.5 * k, color: isOk ? "#FFFFFF" : "#FFFFFF", weight: "bold", align: "center", baseline: "middle",
  });
  // badge（离线 / 示意）
  const badge = demo ? L.demo : vm.offline && vm.fetchedAt ? L.stale : "";
  if (badge) {
    const bs = 9.5 * k;
    const bw = textWidth(ctx, badge, bs) + 14 * k;
    const bh = bs + 7 * k;
    fillRoundRect(ctx, W - 20 * k - bw, topY - bh / 2, bw, bh, bh / 2, isOk || isUnknown ? "rgba(139,148,158,0.20)" : "rgba(0,0,0,0.20)");
    drawText(ctx, badge, W - 20 * k - bw / 2, topY + 0.5 * k, {
      size: bs, color: isOk || isUnknown ? P.labelDim : "rgba(255,255,255,0.95)", weight: "medium", align: "center", baseline: "middle",
    });
  }

  // —— 环 ——
  const ringR = W * 0.215;
  const ringY = H * 0.385;

  if (isOk) {
    strokeCircle(ctx, cx, ringY, ringR, P.ok, Math.max(3.5, 6.5 * k));
    ctx.beginPath();
    const s = ringR * 0.5;
    ctx.moveTo(cx - s * 0.95, ringY + s * 0.02);
    ctx.lineTo(cx - s * 0.28, ringY + s * 0.68);
    ctx.lineTo(cx + s * 0.95, ringY - s * 0.62);
    ctx.strokeStyle = P.ok;
    ctx.lineWidth = Math.max(3.2, 5.8 * k);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  } else if (isUnknown) {
    ctx.save();
    try { ctx.setLineDash([ringR * 0.36, ringR * 0.3]); } catch { /* ignore */ }
    strokeCircle(ctx, cx, ringY, ringR, P.unknown, Math.max(3.5, 6.5 * k));
    ctx.restore();
    drawText(ctx, "?", cx, ringY + ringR * 0.05, { size: ringR * 1.25, color: P.unknown, weight: "bold", align: "center", baseline: "middle" });
  } else {
    fillCircle(ctx, cx, ringY, ringR, "rgba(255,255,255,0.18)");
    const num = ag.abnormal > 0 ? String(ag.abnormal) : isMaint ? "!" : "!";
    drawText(ctx, num, cx, ringY + ringR * 0.04, {
      size: ringR * (ag.abnormal > 0 ? 1.25 : 1.15), color: ink, weight: "bold", align: "center", baseline: "middle",
    });
  }

  // —— 主文案（环下方） ——
  const main = aggText(ag, L);
  const mainY = H * 0.715;
  drawText(ctx, fitText(ctx, main, 19 * k, W - 30 * k), cx, mainY, {
    size: 19 * k, color: isOk || isUnknown ? P.text : ink, weight: "bold", align: "center", baseline: "middle",
  });

  // —— 副文案（主文案下方） ——
  let sub = "";
  if (isOk) sub = vm.fetchedAt ? clockHM(vm.fetchedAt) : "";
  else if (isUnknown) sub = "";
  else if (ag.worstName) sub = ag.worstName;
  else if (isMaint) sub = L.maintenanceWord;
  if (sub) {
    drawText(ctx, fitText(ctx, sub, 10.5 * k, W - 36 * k), cx, H * 0.845, {
      size: 10.5 * k, color: isOk || isUnknown ? P.textDim : "rgba(255,255,255,0.92)", weight: "medium", align: "center", baseline: "middle",
    });
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 绘制：中号（单线 5 站）
// ---------------------------------------------------------------------------

export interface MediumGeo {
  y: number;
  xs: number[];
  r: number;
  ring: number;
  labelY: number;
  labelSize: number;
}

export function mediumGeometry(W: number, H: number): MediumGeo {
  const n = 5;
  const padL = 26, padR = 26;
  const span = (W - padL - padR) / (n - 1);
  const xs = Array.from({ length: n }, (_, i) => padL + span * i);
  return {
    y: H * 0.44,
    xs,
    r: 9,
    ring: 3,
    labelY: H * 0.44 + 36,
    labelSize: 12.5,
  };
}

export function drawMedium(ctx: Ctx2D, size: { width: number; height: number }, vm: ViewModel, scheme: Scheme, L: Labels, demo = false): void {
  const P = palette(scheme);
  const W = size.width, H = size.height;
  ctx.save();
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);
  drawGrid(ctx, W, H, 12, P.grid);

  const g = mediumGeometry(W, H);
  const lineColor = scheme === "light" ? vm.line.colorLight : vm.line.colorDark;

  // 线路：一条水平线（圆头）
  strokePolyline(ctx, [{ x: g.xs[0] - 8, y: g.y }, { x: g.xs[4] + 8, y: g.y }], lineColor, 7, 12);

  // 顶部：线路代码 + 名称 + 状态胶囊
  const headY = H * 0.16;
  // 线路 code 徽章
  const codeW = 22;
  fillRoundRect(ctx, 16, headY - 11, codeW, 22, 6, lineColor);
  drawText(ctx, vm.line.code, 16 + codeW / 2, headY + 0.5, { size: 12.5, color: scheme === "light" ? "#FFFFFF" : "#0B1016", weight: "bold", align: "center", baseline: "middle" });
  const lineName = vm.line.id === "dev" ? L.lineDev : L.lineAi;
  drawText(ctx, lineName, 16 + codeW + 7, headY + 0.5, { size: 13.5, color: P.text, weight: "bold", align: "left", baseline: "middle" });

  // 右上：聚合状态
  const ag = vm.agg;
  const txt = aggText(ag, L);
  const pillColor = statusColor(P, ag.overall);
  const ts = 12;
  const tw = textWidth(ctx, txt, ts) + 20;
  const pillH = 22;
  fillRoundRect(ctx, W - 16 - tw, headY - pillH / 2, tw, pillH, pillH / 2, pillColor);
  drawText(ctx, txt, W - 16 - tw / 2, headY + 0.5, { size: ts, color: ag.overall === "ok" ? "#FFFFFF" : "#FFFFFF", weight: "bold", align: "center", baseline: "middle" });

  // 站点圆点
  for (let i = 0; i < 5; i++) {
    const st = vm.stations[i];
    const x = g.xs[i];
    const isInterchange = i === 4;
    const sc = statusColor(P, st.severity);
    if (isInterchange) {
      // 换乘站：大白环 + 状态色内芯
      fillCircle(ctx, x, g.y, g.r + 3, P.bg);
      strokeCircle(ctx, x, g.y, g.r + 2.2, P.dotRing, 2.6);
      fillCircle(ctx, x, g.y, g.r - 2.6, sc);
    } else if (st.severity === "ok") {
      fillCircle(ctx, x, g.y, g.r, P.dotRing);
      fillCircle(ctx, x, g.y, g.r - g.ring, P.dotInk);
    } else {
      fillCircle(ctx, x, g.y, g.r, P.dotRing);
      fillCircle(ctx, x, g.y, g.r - g.ring, sc);
    }
    // 异常时加一圈状态色光晕（表示注意）
    if (st.severity !== "ok" && st.severity !== "unknown") {
      ctx.save();
      ctx.globalAlpha = 0.28;
      strokeCircle(ctx, x, g.y, g.r + 5, sc, 3);
      ctx.restore();
    }
  }

  // 站名标签（下方）
  for (let i = 0; i < 5; i++) {
    const st = vm.stations[i];
    const x = g.xs[i];
    const align = i === 0 ? "left" : i === 4 ? "right" : "center";
    const tx = i === 0 ? x - 10 : i === 4 ? x + 10 : x;
    const maxW = i === 0 || i === 4 ? 90 : 72;
    drawText(ctx, fitText(ctx, st.name, g.labelSize, maxW), tx, g.labelY, {
      size: g.labelSize,
      color: st.severity === "unknown" ? P.labelDim : P.label,
      weight: st.severity === "ok" ? "regular" : "bold",
      align,
      baseline: "middle",
    });
  }

  // 底部：时间 / 离线 / demo
  const footY = H - 16;
  const foot = vm.fetchedAt ? L.updatedAt(clockHM(vm.fetchedAt)) : L.noData;
  drawText(ctx, foot, 16, footY, { size: 10.5, color: P.textFaint, weight: "regular", align: "left", baseline: "middle" });
  const badge = demo ? L.demo : vm.offline && vm.fetchedAt ? L.stale : "";
  if (badge) {
    drawText(ctx, badge, W - 16, footY, {
      size: 10.5,
      color: vm.offline ? P.minor : P.textFaint,
      weight: "medium",
      align: "right",
      baseline: "middle",
    });
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 绘制：大号（完整迷你地铁图：两条 S 形线路 + 换乘站）
// ---------------------------------------------------------------------------
//
// 版面（W×H ≈ 360×382）：
//
//   ┌───────────────────────────────────────────────┐
//   │ [● 3 站异常]            STATUS METRO   示意数据 │
//   │ ⓐ AI 线   ○ ○ ● ○ ──────────────● 2 站异常    │
//   │   ●━━●━━●━━●                                   │  上线：4 站横排，最后一个（Cursor）向下拐
//   │           ╲                                    │
//   │            ●⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀                                          │
//   │ ⓓ 开发线   ●━━●━━●━━●                          │  下线：同样 4 站横排
//   │            ○ 换乘站 Discord                        │
//   │ ─────────────────────────────────────────     │
//   │ ● 正常 ● 降级 ● 重大 ● 维护                    │
//   │ 进行中：xxx                                    │
//   └───────────────────────────────────────────────┘
//
// 两条线在上半/下半各有一条水平主线：4 个主站等距横排，第 4 站右侧拐弯到换乘站。
// 换乘站 Discord 是两条线共用的点：A 线从上方拐下来，D 线从下方拐上去。

export interface LargeGeo {
  /** 每条线路径（水平段 → 拐弯 → 换乘站） */
  paths: Pt[][];
  /** 每条线 5 个站点坐标 */
  stationPts: Pt[][];
  /** 换乘站坐标（两线共用） */
  interchange: Pt;
  r: number;
  labelSize: number;
  /** 每条线标题的 y */
  headY: number[];
  legendY: number;
  footerY: number;
}

export function largeGeometry(W: number, H: number): LargeGeo {
  const padL = 16, padR = 16;
  const x0 = padL + 16;             // 第一站 x
  const xI = W - padR - 12;         // 换乘站 x（右边缘）
  const top = 30, bottom = 56;
  const usableH = H - top - bottom;
  const yA = top + usableH * 0.16;     // A 线水平段
  const yD = top + usableH * 0.84;     // D 线水平段
  const yI = H / 2 - 6;                // 换乘站 y（中间）

  const r = Math.max(5.2, Math.min(8.5, W * 0.023));
  const labelSize = Math.max(10.5, Math.min(13.5, W * 0.036));

  // 每条线：4 站横排（x0 .. x4），第 4 站右侧拐弯到换乘站
  const span = xI - x0;
  // 4 站尽量等距，最后一站与拐弯处留出 0.1 间隔
  const xs4 = [x0, x0 + span * 0.255, x0 + span * 0.51, x0 + span * 0.765];

  const mkLine = (yBase: number): { path: Pt[]; pts: Pt[]; } => {
    const pts: Pt[] = [
      { x: xs4[0], y: yBase },
      { x: xs4[1], y: yBase },
      { x: xs4[2], y: yBase },
      { x: xs4[3], y: yBase },
      { x: xI, y: yI },
    ];
    const path: Pt[] = [
      { x: x0 - 14, y: yBase },
      { x: xI, y: yBase },
      { x: xI, y: yI },
    ];
    return { path, pts };
  };
  const a = mkLine(yA), d = mkLine(yD);

  return {
    paths: [a.path, d.path],
    stationPts: [a.pts, d.pts],
    interchange: { x: xI, y: yI },
    r,
    labelSize,
    headY: [yA - 30, yD - 30],
    legendY: H - bottom + 22,
    footerY: H - 14,
  };
}


/** 为大号 4 个标签选字号：尽量大，但相邻标签（按对齐规则展开）互不重叠且不出界 */
function fitLabelSize(ctx: Ctx2D, names: string[], base: number, xs: number[], W: number, li: number): number {
  let size = base;
  for (let iter = 0; iter < 8; iter++) {
    const boxes = names.map((n, i) => {
      const w = textWidth(ctx, n, size);
      const align = i === 0 ? "left" : i === 3 ? "right" : "center";
      let x0 = i === 0 ? Math.max(16, xs[i] - 6) : i === 3 ? Math.min(W - 16, xs[i] + 4) : xs[i];
      if (align === "center") x0 -= w / 2;
      else if (align === "right") x0 -= w;
      return [x0, x0 + w];
    });
    let bad = false;
    for (let i = 0; i < 4; i++) {
      if (boxes[i][0] < 16 || boxes[i][1] > W - 16) bad = true;
      if (i > 0 && boxes[i][0] < boxes[i - 1][1] + 10) bad = true;
    }
    if (!bad) return size;
    size -= 0.5;
  }
  return Math.max(8, size);
}

export function drawLarge(
  ctx: Ctx2D,
  size: { width: number; height: number },
  vm: ViewModel,
  scheme: Scheme,
  L: Labels,
  demo = false,
): void {
  const P = palette(scheme);
  const W = size.width, H = size.height;
  ctx.save();
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);
  drawGrid(ctx, W, H, 12, P.grid);
  ctx.restore();

  const g = largeGeometry(W, H);
  const lineColor = (i: number) => (scheme === "light" ? LINES[i].colorLight : LINES[i].colorDark);

  // — 顶部：全局状态胶囊 + 时间/示意 —
  const ga = vm.globalAgg;
  const topY = 18;
  const gt = aggText(ga, L);
  const gs = 11.5;
  const gw = textWidth(ctx, gt, gs) + 18;
  fillRoundRect(ctx, 16, topY - 10, gw, 20, 10, statusColor(P, ga.overall));
  drawText(ctx, gt, 16 + gw / 2, topY + 0.5, { size: gs, color: "#FFFFFF", weight: "bold", align: "center", baseline: "middle" });
  drawText(ctx, "STATUS METRO", W / 2, topY + 0.5, { size: 9, color: P.textFaint, weight: "semibold", align: "center", baseline: "middle" });
  const rightTxt = demo ? L.demo : vm.fetchedAt ? L.updatedAt(clockHM(vm.fetchedAt)) : L.noData;
  drawText(ctx, rightTxt, W - 16, topY + 0.5, { size: 10.5, color: demo ? P.textFaint : vm.offline ? P.minor : P.textFaint, weight: "medium", align: "right", baseline: "middle" });

  // — 两条线 —
  for (let li = 0; li < 2; li++) {
    const line = LINES[li];
    const color = lineColor(li);
    const st: StationView[] = vm.stations.slice(li * 5, li * 5 + 5);
    const pts = g.stationPts[li];
    const path = g.paths[li];
    const yBase = pts[0].y;

    // 线路标题：徽章 + 名字；右侧：该线聚合文字（位于标题行右端）
    const hy = g.headY[li];
    fillRoundRect(ctx, 16, hy - 8, 16, 16, 4, color);
    drawText(ctx, line.code, 24, hy + 0.5, { size: 10, color: scheme === "light" ? "#FFFFFF" : "#0B1016", weight: "bold", align: "center", baseline: "middle" });
    const lineNameText = line.id === "dev" ? L.lineDev : L.lineAi;
    drawText(ctx, lineNameText, 38, hy + 0.5, { size: 11.5, color: P.text, weight: "bold", align: "left", baseline: "middle" });

    // 该线聚合：紧跟在线路名右侧（状态色圆点 + 文字），避免与右侧竖线重叠
    const la = sumUp(st);
    const lts = aggText(la, L);
    const lx = 38 + textWidth(ctx, lineNameText, 11.5) + 12;
    fillCircle(ctx, lx + 2.4, hy, 2.4, statusColor(P, la.overall));
    drawText(ctx, lts, lx + 9, hy + 0.5, { size: 10.5, color: la.overall === "ok" ? P.textDim : statusColor(P, la.overall), weight: "semibold", align: "left", baseline: "middle" });

    // 线路路径（圆角拐弯）
    strokePolyline(ctx, path, color, Math.max(4.5, W * 0.016), 10);

    // 4 个主站
    // 标签字号自适应：保证相邻标签不重叠（按相邻站距的一半计算）
    const ls = fitLabelSize(ctx, st.slice(0,4).map(x=>x.name), g.labelSize, [pts[0].x, pts[1].x, pts[2].x, pts[3].x], W, li);
    for (let i = 0; i < 4; i++) {
      const p = pts[i];
      const s = st[i];
      const sc = statusColor(P, s.severity);
      fillCircle(ctx, p.x, p.y, g.r, P.dotRing);
      fillCircle(ctx, p.x, p.y, g.r - 2.6, s.severity === "ok" ? P.dotInk : sc);
      if (s.severity !== "ok" && s.severity !== "unknown") {
        ctx.save(); ctx.globalAlpha = 0.3; strokeCircle(ctx, p.x, p.y, g.r + 4.2, sc, 2.6); ctx.restore();
      }
      const ly = p.y + g.r + ls * 0.92;
      const align = i === 0 ? "left" : i === 3 ? "right" : "center";
      const tx = i === 0 ? Math.max(16, p.x - 6) : i === 3 ? Math.min(W - 16, p.x + 4) : p.x;
      drawText(ctx, fitText(ctx, s.name, ls, 86), tx, ly, {
        size: ls, color: s.severity === "unknown" ? P.labelDim : P.label, weight: s.severity === "ok" ? "regular" : "bold", align, baseline: "middle",
      });
    }
  }

  // — 换乘站：两线共用的第 5 站 —
  {
    const p = g.interchange;
    const s = vm.stations[4];
    const sc = statusColor(P, s.severity);
    fillCircle(ctx, p.x, p.y, g.r + 5.5, P.bg);
    strokeCircle(ctx, p.x, p.y, g.r + 3.8, P.dotRing, 2.8);
    fillCircle(ctx, p.x, p.y, g.r - 1.2, s.severity === "ok" ? P.dotInk : sc);
    if (s.severity !== "ok" && s.severity !== "unknown") {
      ctx.save(); ctx.globalAlpha = 0.3; strokeCircle(ctx, p.x, p.y, g.r + 9, sc, 2.6); ctx.restore();
    }
    // 标签放左侧，两行：Discord / 换乘站
    drawText(ctx, fitText(ctx, s.name, g.labelSize, 72), p.x - g.r - 12, p.y - 5, {
      size: g.labelSize, color: s.severity === "ok" ? P.label : statusColor(P, s.severity), weight: s.severity === "ok" ? "semibold" : "bold", align: "right", baseline: "middle",
    });
    drawText(ctx, L.interchange, p.x - g.r - 12, p.y + g.labelSize * 0.9 - 5, {
      size: Math.max(8, g.labelSize * 0.72), color: P.textFaint, weight: "regular", align: "right", baseline: "middle",
    });
  }

  // — 图例 —
  {
    const ly = g.legendY;
    ctx.fillStyle = P.rule;
    ctx.fillRect(16, ly - 12, W - 32, 1);
    const items: [string, string][] = [
      [L.legendOk, P.ok],
      [L.legendDegraded, P.minor],
      [L.legendOutage, P.major],
      [L.legendMaint, P.maintenance],
    ];
    let x = 18;
    const fs = 9.5;
    for (const [txt, col] of items) {
      fillCircle(ctx, x + 4, ly, 3.4, col);
      drawText(ctx, txt, x + 11, ly + 0.5, { size: fs, color: P.textDim, weight: "regular", align: "left", baseline: "middle" });
      x += 11 + textWidth(ctx, txt, fs) + 10;
    }
  }

  // — 页脚：进行中事件 / 离线 —
  {
    const fy = g.footerY;
    let incidentTxt = "";
    for (let i = 0; i < vm.stations.length; i++) {
      const s = vm.stations[i];
      if (s.severity !== "ok" && s.incident) { incidentTxt = s.incident; break; }
    }
    if (incidentTxt) {
      drawText(ctx, fitText(ctx, `${L.incidentPrefix}: ${incidentTxt}`, 9.5, W - 110), 18, fy, {
        size: 9.5, color: P.textDim, weight: "regular", align: "left", baseline: "middle",
      });
    }
    if (vm.offline && vm.fetchedAt) {
      drawText(ctx, L.stale, W - 16, fy, { size: 9.5, color: P.minor, weight: "medium", align: "right", baseline: "middle" });
    }
  }
}
