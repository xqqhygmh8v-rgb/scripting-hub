// StatusMetro · 小组件入口
// 渲染快照（Storage）——组件里不做网络请求。
// 视图数极少：每个尺寸只有 1 个 Canvas 视图。

import { Widget } from "scripting";
import { StatusMetroView } from "./lib/view";
import { REF_SIZE, type Family } from "./lib/map";

function familyFromWidget(): Family {
  const f = Widget.family as any;
  if (f === "systemMedium" || f === "accessoryRectangular") return "medium";
  if (f === "systemLarge" || f === "systemExtraLarge" || f === "systemExtraLargePortrait") return "large";
  return "small";
}

const fam = familyFromWidget();
const ds: any = (Widget as any).displaySize;
const size = ds && ds.width > 0 && ds.height > 0 ? { width: ds.width, height: ds.height } : REF_SIZE[fam];

// 时间线：30 分钟后让系统重新请求（届时仍渲染同一份快照）
const OPTS: any = (globalThis as any).__SM_OPTS || {};
Widget.present(<StatusMetroView family={fam} size={size} now={OPTS.now} scheme={OPTS.scheme} lang={OPTS.lang} demo={OPTS.demo} demoBadge={OPTS.demoBadge} lineIndex={OPTS.lineIndex} offline={OPTS.offline} />, {
  policy: "after",
  date: new Date(Date.now() + 1000 * 60 * 30),
});
