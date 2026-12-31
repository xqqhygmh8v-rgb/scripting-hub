// Entry point only: restore the saved login, present the app,
// and shut down cleanly (abort long tasks, disconnect) on close.
// Feature code lives in app/ (调度), ui/, services/, domain/,
// platform/, plus the legacy modules classified in README.md.

import { Navigation, Script } from "scripting"
import { App } from "./app/App"
import { closeClient } from "./app/runtime"
import type { Runtime } from "./app/runtime"
import { explain, loadLogin } from "./telegram"
import type { SavedLogin } from "./telegram"

declare const Dialog: {
  alert(options: {
    title: string; message: string; buttonLabel: string
  }): Promise<void>
}

async function main() {
  const runtime: Runtime = { closing: false }
  let initial: SavedLogin | null = null
  let startupError: string | undefined
  try {
    try { initial = loadLogin() }
    catch (error) { startupError = explain(error, "无法读取本机登录会话。") }
    await Navigation.present({
      element: <App runtime={runtime} saved={initial} startupError={startupError} />,
      modalPresentationStyle: "fullScreen",
    })
  } catch {
    await Dialog.alert({
      title: "Telegram聊天记录筛选",
      message: "脚本界面启动失败，请更新 Scripting 后重试。",
      buttonLabel: "好",
    })
  } finally {
    runtime.closing = true
    runtime.work?.abort()
    runtime.channelsWork?.abort()
    await closeClient(runtime)
    Script.exit()
  }
}

void main()
