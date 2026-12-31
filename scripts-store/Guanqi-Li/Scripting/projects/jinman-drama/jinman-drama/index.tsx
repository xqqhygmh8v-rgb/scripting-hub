// Entry point only: present the app, report a fatal open failure, exit.
// Feature code lives in app/ (调度), ui/, services/, domain/, platform/,
// plus legacy core.ts / aes.ts / decryptor.ts (see README).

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
    await runtime.Dialog?.alert({
      title: "禁漫短剧",
      message: "脚本界面启动失败，请更新 Scripting 后重试。",
      buttonLabel: "好",
    })
  } finally {
    Script.exit()
  }
}

void main()
