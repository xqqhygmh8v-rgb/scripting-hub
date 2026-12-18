// StatusMetro · 主脚本入口
// 入口必须是：Navigation.present(<Home />)（JSX 元素，不能直接调用组件函数），
// 出错时 Dialog.alert 显示，最后 Script.exit()。

import { Navigation, Script } from "scripting";
import { HomeView } from "./lib/ui";

/** 测试/预览可注入的选项（真机为 undefined） */
const OPTS: any = (globalThis as any).__SM_OPTS || {};

async function main() {
  try {
    await Navigation.present(<HomeView autoSync={OPTS.autoSync} />);
  } catch (e: any) {
    try {
      await Dialog.alert({
        title: "StatusMetro",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      });
    } catch { /* ignore */ }
  } finally {
    Script.exit();
  }
}

void main();
