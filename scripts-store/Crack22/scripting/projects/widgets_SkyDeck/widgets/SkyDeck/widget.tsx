// SkyDeck · 小组件入口
// 一次性渲染：读偏好 + 快照 → 本地算天文 → 一块 Canvas 画完。不发网络请求。
// 深浅色沿用 TrainBoard：EnvironmentValuesReader 读 SwiftUI 环境 colorScheme，
// 读不到回落深色星盘（组件进程里 Device.colorScheme 可能误报）。

import { EnvironmentValuesReader, Widget } from "scripting";
import { SkyDeckView } from "./lib/view";
import { REF_SIZE, type Family } from "./lib/skydeck";

function familyFromWidget(): Family {
  const f = Widget.family as any;
  if (f === "systemMedium" || f === "accessoryRectangular") return "medium";
  if (f === "systemLarge" || f === "systemExtraLarge" || f === "systemExtraLargePortrait") return "large";
  return "small";
}

const fam = familyFromWidget();
const ds: any = (Widget as any).displaySize;
const size = ds && ds.width > 0 && ds.height > 0 ? { width: ds.width, height: ds.height } : REF_SIZE[fam];

const OPTS: any = (globalThis as any).__SKY_OPTS || {};

const node = OPTS.scheme ? (
  <SkyDeckView family={fam} size={size} now={OPTS.now} scheme={OPTS.scheme} lang={OPTS.lang} demo={OPTS.demo} />
) : (
  <EnvironmentValuesReader keys={["colorScheme"]}>
    {(env: any) => {
      const scheme: "light" | "dark" = env && env.colorScheme === "light" ? "light" : "dark";
      return <SkyDeckView family={fam} size={size} now={OPTS.now} scheme={scheme} lang={OPTS.lang} demo={OPTS.demo} />;
    }}
  </EnvironmentValuesReader>
);

// 30 分钟后让系统重新请求（届时本地重算天文，太阳位置/月相保持新鲜）
Widget.present(node, {
  policy: "after",
  date: new Date(Date.now() + 1000 * 60 * 30),
});
