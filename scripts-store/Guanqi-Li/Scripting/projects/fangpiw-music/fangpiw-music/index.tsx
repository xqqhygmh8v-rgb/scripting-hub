// Entry point only: present the app, report a fatal open failure, exit.
// Feature code lives in app/ (调度), ui/, services/, domain/, platform/.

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
        title: "放屁网音乐下载", message: "打开失败，请重试",
        buttonLabel: "知道了",
      })
    } catch { /* ignore */ }
  }
  Script.exit()
}

void main()
