// widget.tsx —— FlipCal 小组件入口
//
// 小组件是一次性渲染：读偏好/事件/节假日缓存 → 本地算今天的模型 → 一块 Canvas 画完。
// 不做网络请求（节假日由主脚本刷新到 Storage）；日期计算全在本地，跨天自动正确。
// 深浅色：偏好可强制，自动档用 EnvironmentValuesReader 读 SwiftUI 真实 colorScheme
// （沿用 TrainBoard 的真机经验，Device.colorScheme 可能误报）。

import { Canvas, EnvironmentValuesReader, Widget } from "scripting";
import { localDateStr, parseDateStr } from "./lib/model";
import { loadEvents, loadHolidayCaches, loadPrefs, mergeHolidayDays } from "./lib/store";
import { resolveLocale } from "./lib/i18n";
import { buildViewModel, drawFlipCal, REF_SIZE, type Family } from "./lib/flipcal";
import { dyn, palette, type Scheme } from "./lib/palette";
import type { Ctx2D } from "./lib/drawkit";

/** 测试/预览可注入的选项（真机为 undefined） */
const OPTS: any = (globalThis as any).__FLIPCAL_OPTS || {};

function familyOf(): Family {
  try {
    const f = (Widget as any).family;
    if (f === "systemMedium" || f === "accessoryRectangular") return "medium";
    if (f === "systemLarge" || f === "systemExtraLarge" || f === "systemExtraLargePortrait") return "large";
    return "small";
  } catch {
    return "small";
  }
}

function sizeOf(family: Family): { width: number; height: number } {
  try {
    const d = (Widget as any).displaySize;
    if (d && d.width > 0 && d.height > 0) return { width: d.width, height: d.height };
  } catch { /* ignore */ }
  return REF_SIZE[family];
}

/** 次日 00:01 刷新，让日期跨天自动翻页 */
function reloadPolicy(now: number): any {
  const d = new Date(now);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 1, 0);
  return { policy: "after", date: next };
}

export function FlipCalView(props: { family: Family; size: { width: number; height: number }; scheme: Scheme }) {
  const now = OPTS.now ?? Date.now();
  const today = OPTS.today ?? localDateStr(now);
  const prefs = loadPrefs();
  const lang = OPTS.lang ? resolveLocale(OPTS.lang) : resolveLocale(prefs.lang);
  const caches = loadHolidayCaches();
  const holidayDays = mergeHolidayDays(caches);
  const offline = !caches[String(parseDateStr(today).year)]?.days?.length;
  const vm = buildViewModel({
    today,
    holidayDays,
    events: loadEvents(),
    payday: prefs.payday,
    lang,
    offline,
  });
  const p = palette(props.scheme);
  const draw = (ctx: Ctx2D, s: { width: number; height: number }) => {
    try {
      drawFlipCal(ctx, s, vm, props.scheme, props.family, holidayDays);
    } catch {
      // 任何绘制异常：画兜底底图 + 名称，不让组件空白
      try {
        ctx.fillStyle = p.bg;
        ctx.fillRect(0, 0, s.width, s.height);
        ctx.fillStyle = p.dim;
        ctx.fillText("FlipCal", 12, 20);
      } catch { /* ignore */ }
    }
  };
  return (
    <Canvas
      frame={{ width: props.size.width, height: props.size.height }}
      draw={draw}
      widgetBackground={dyn(palette("light").bg, palette("dark").bg)}
    />
  );
}

function render() {
  const now = Date.now();
  const prefs = loadPrefs();
  const family = familyOf();
  const size = sizeOf(family);
  const forced: Scheme | null = prefs.theme === "dark" ? "dark" : prefs.theme === "light" ? "light" : null;

  let node: any;
  if (forced || OPTS.scheme) {
    node = <FlipCalView family={family} size={size} scheme={OPTS.scheme ?? forced} />;
  } else {
    node = (
      <EnvironmentValuesReader keys={["colorScheme"]}>
        {(env: any) => {
          let scheme: Scheme;
          if (env && env.colorScheme === "light") scheme = "light";
          else if (env && env.colorScheme === "dark") scheme = "dark";
          else scheme = (Device as any).colorScheme === "light" ? "light" : "dark";
          return <FlipCalView family={family} size={size} scheme={scheme} />;
        }}
      </EnvironmentValuesReader>
    );
  }

  try {
    (Widget as any).present(node, reloadPolicy(now));
  } catch {
    Widget.present(node);
  }
}

render();
