// Thin entry: present the app full-screen, report startup
// failure, and exit. All logic lives in app/ + ui/ + services/.

import { Navigation, Script } from "scripting"
import { App } from "./app/App"
import { runtime } from "./platform/runtime"

async function main() {
  try {
    await Navigation.present({
      element: <App />,
      modalPresentationStyle: "fullScreen",
    })
  } catch {
    try {
      await runtime.Dialog?.alert({
        title: "黄果短剧",
        message: "脚本界面启动失败，请更新 Scripting 后重试。",
        buttonLabel: "好",
      })
    } catch { /* ignore */ }
  } finally {
    Script.exit()
  }
}

void main()
