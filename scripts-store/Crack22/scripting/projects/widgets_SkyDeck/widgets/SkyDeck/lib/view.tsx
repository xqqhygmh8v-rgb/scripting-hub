// SkyDeck · 组件视图（widget.tsx 用）
// 每个尺寸 = 1 个 Canvas；天文部分用当前时间本地重算，云量读 Storage 快照。
// 本文件及绘制链不发网络请求。

import { Canvas } from "scripting";
import { drawSmall, drawMedium, drawLarge, REF_SIZE, type Family } from "./skydeck";
import { buildModel, makeDemoSnapshot, DEFAULT_PLACE, type Snapshot } from "./model";
import { loadPrefs, loadSnapshot, effectivePlace } from "./store";
import { palette, dyn } from "./palette";
import { dictFor, resolveLocale, type Locale } from "./i18n";
import type { Ctx2D } from "./drawkit";

export interface WidgetProps {
  family: Family;
  size?: { width: number; height: number };
  /** 示意数据（预览用，绝不写 Storage） */
  demo?: boolean;
  lang?: Locale | "zh" | "auto";
  now?: number;
  scheme?: "light" | "dark";
  snapshot?: Snapshot | null;
}

export function SkyDeckView(props: WidgetProps) {
  const fam: Family = props.family === "medium" ? "medium" : props.family === "large" ? "large" : "small";
  const size = props.size ?? REF_SIZE[fam];
  const prefs = loadPrefs();
  const scheme: "light" | "dark" = props.scheme ?? ((Device as any).colorScheme === "light" ? "light" : "dark");
  const lang: Locale = props.lang ? resolveLocale(props.lang) : resolveLocale(prefs.lang);
  const d = dictFor(lang);
  const now = props.now ?? Date.now();

  const demo = !!props.demo;
  const snapshot = demo ? makeDemoSnapshot(now) : props.snapshot !== undefined ? props.snapshot : loadSnapshot();
  const { place, isDefault } = demo
    ? { place: { ...DEFAULT_PLACE }, isDefault: false }
    : effectivePlace(prefs);
  const model = buildModel(snapshot, place, isDefault, now, { tideEnabled: demo ? true : prefs.tideEnabled });
  const p = palette(scheme);

  const draw = (ctx: Ctx2D, s: { width: number; height: number }) => {
    try {
      if (fam === "small") drawSmall(ctx, s, model, scheme, d, demo, lang);
      else if (fam === "medium") drawMedium(ctx, s, model, scheme, d, demo, lang);
      else drawLarge(ctx, s, model, scheme, d, demo, lang);
    } catch {
      // 绘制异常兜底：底色 + 标题，不让组件空白
      try {
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 0, s.width, s.height);
        ctx.fillStyle = p.textDim;
        ctx.fillText("SkyDeck", 12, 20);
      } catch { /* ignore */ }
    }
  };

  return <Canvas frame={{ width: size.width, height: size.height }} draw={draw} widgetBackground={dyn(p.bg, p.bg)} />;
}
