// SkyDeck · 主脚本入口
// Navigation.present(<HomeView />)，出错 Dialog.alert，最后 Script.exit()。

import { Navigation, Script } from "scripting";
import { HomeView } from "./lib/ui";

const OPTS: any = (globalThis as any).__SKY_OPTS || {};

async function main() {
  try {
    await Navigation.present(<HomeView autoSync={OPTS.autoSync} />);
  } catch (e: any) {
    try {
      await Dialog.alert({
        title: "SkyDeck",
        message: e instanceof Error ? e.message + "\n" + (e.stack || "") : String(e),
      });
    } catch { /* ignore */ }
  } finally {
    Script.exit();
  }
}

void main();
