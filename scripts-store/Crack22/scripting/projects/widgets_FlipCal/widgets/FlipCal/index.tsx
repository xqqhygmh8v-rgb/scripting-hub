// FlipCal · 主脚本入口
// 入口必须是：Navigation.present(<HomeView />)（JSX 元素，不能直接调用组件函数），
// 出错时 Dialog.alert 显示，最后 Script.exit()。沿用 StatusMetro 约定。

import { Navigation, Script } from "scripting";
import { HomeView } from "./lib/ui";

async function main() {
  try {
    await Navigation.present(<HomeView />);
  } catch (e: any) {
    try {
      await Dialog.alert({
        title: "FlipCal",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      });
    } catch { /* ignore */ }
  } finally {
    Script.exit();
  }
}

void main();
