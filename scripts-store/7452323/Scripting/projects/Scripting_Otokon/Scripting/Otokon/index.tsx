// ============================================================
// Otokon — 独立运行入口
// 全屏呈现 + 支持最小化；页面内提供顶部关闭按钮
// ============================================================

import { Navigation, Script } from "scripting"
import { App } from "./App"
import { initDatabase } from "./storage/database"
import { StorageManager } from "./storage/StorageManager"

async function run() {
  await initDatabase()
  try {
    StorageManager.migrateOrphanSourceIds()
  } catch {
    // ignore startup migration failure
  }
  const canMinimize = Script.supportsMinimization()
  if (canMinimize) Script.enableMinimize()
  await Navigation.present({
    element: <App />,
    modalPresentationStyle: "fullScreen",
    swipeBackBehavior: canMinimize ? "minimize" : "disabled",
  })
  Script.exit()
}

run()
