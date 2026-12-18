// StatusMetro · 组件视图（widget.tsx 用）
// 每个尺寸 = 1 个 Canvas（全部绘制在里面）→ 视图数极少（1）。
// 不用 hooks（widget 是一次性渲染）。

import { Canvas } from "scripting";
import {
  buildViewModel, drawSmall, drawMedium, drawLarge, REF_SIZE,
  type Family, type ViewModel,
} from "./map";
import { LINES } from "./config";
import { loadPrefs, loadSnapshot } from "./store";
import type { Snapshot } from "./status";
import { palette, dyn } from "./palette";
import { labelsFor, resolveLocale, type Locale } from "./i18n";
import type { Ctx2D } from "./drawkit";

export interface WidgetProps {
  family: Family;
  /** 渲染尺寸（pt）。默认取 REF_SIZE */
  size?: { width: number; height: number };
  /** 是否用示例数据（预览/调试用，绝不写 Storage） */
  demo?: Snapshot | null;
  /** 是否显示「示意数据」角标 */
  demoBadge?: boolean;
  /** 指定语言（zh-Hans / zh-Hant / en / ja；兼容 "zh"）；不传则按偏好 + 设备语言 */
  lang?: Locale | "zh" | "auto";
  /** 覆盖本地时间（测试/预览用） */
  now?: number;
  /** 屏幕外观 */
  scheme?: "light" | "dark";
  /** 中号用哪条线（0 AI / 1 Dev）；默认取偏好 */
  lineIndex?: number;
  /** 是否离线（上次同步失败/过期） */
  offline?: boolean;
  /** 外部传入的快照（测试用）；默认从 Storage 读 */
  snapshot?: Snapshot | null;
}

/** 大号用的全站 VM：10 条站视图，按 LINES[0].stations(5) + LINES[1].stations(5) */
function buildLargeVM(snapshot: Snapshot | null, now: number, offline: boolean): ViewModel {
  const vm = buildViewModel(snapshot, 0, now, { offline });
  const all: ViewModel["stations"] = [];
  for (const line of LINES) {
    for (const s of line.stations) {
      const st = snapshot?.stations?.[s.domain];
      all.push({
        domain: s.domain,
        name: s.name,
        severity: st?.severity ?? "unknown",
        description: st?.description ?? "",
        incident: st?.incident,
      });
    }
  }
  return { ...vm, stations: all };
}

/** 解析最终语言：props.lang 优先，否则 prefs.lang（auto 时跟随 Device.preferredLanguages） */
export function resolveLang(lang?: string): Locale {
  return resolveLocale(lang);
}

/** 粗略离线判断：快照里本次同步有失败，或快照太旧 */
export function isOfflineFlavor(snapshot: Snapshot | null, now: number): boolean {
  if (!snapshot) return false;
  if (snapshot.errors && Object.keys(snapshot.errors).length > 0) return true;
  return now - snapshot.fetchedAt > 1000 * 60 * 35;
}

export function StatusMetroView(props: WidgetProps) {
  const fam: Family = props.family === "medium" ? "medium" : props.family === "large" ? "large" : "small";
  const size = props.size ?? REF_SIZE[fam];
  const prefs = loadPrefs();
  const scheme: "light" | "dark" = props.scheme ?? ((Device as any).colorScheme === "light" ? "light" : "dark");
  const lang: Locale = props.lang ? resolveLocale(props.lang) : resolveLocale(prefs.lang);
  const L = labelsFor(lang);
  const now = props.now ?? Date.now();
  const snapshot = props.snapshot !== undefined ? props.snapshot : loadSnapshot();
  const demo = !!props.demo || !!props.demoBadge;
  const offline = props.offline ?? (!props.demo && isOfflineFlavor(snapshot, now));
  const lineIndex = props.lineIndex ?? prefs.line ?? 0;

  const P = palette(scheme);
  const demoSnap = props.demo ?? null;

  const draw = (ctx: Ctx2D, s: { width: number; height: number }) => {
    try {
      const snap = demoSnap ?? snapshot;
      if (fam === "small") {
        drawSmall(ctx, s, buildViewModel(snap, 0, now, { offline }), scheme, L, demo);
      } else if (fam === "medium") {
        drawMedium(ctx, s, buildViewModel(snap, lineIndex, now, { offline }), scheme, L, demo);
      } else {
        drawLarge(ctx, s, buildLargeVM(snap, now, offline), scheme, L, demo);
      }
    } catch (e) {
      // 任何绘制异常：画兜底底图 + 文字，不让组件空白
      try {
        ctx.fillStyle = P.bg;
        ctx.fillRect(0, 0, s.width, s.height);
        ctx.fillStyle = P.unknown;
        ctx.fillText("StatusMetro", 12, 20);
      } catch { /* ignore */ }
    }
  };

  return (
    <Canvas
      frame={{ width: size.width, height: size.height }}
      draw={draw}
      widgetBackground={dyn(P.bg, P.bg)}
    />
  );
}
