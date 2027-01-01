// index.tsx — 薄入口：全屏呈现 App，启动失败弹窗提示，关闭后退出。
// 业务按职责拆分：domain/ 类型与格式化，services/ 数据与本地库，ui/ 展示，app/ 组装与调度。

import { Dialog, Navigation, Script } from "scripting"
import { App } from "./app/App"

async function main() {
  try {
    await Navigation.present({
      element: <App />,
      modalPresentationStyle: "fullScreen",
    })
  } catch (error) {
    await Dialog.alert({
      title: "启动失败",
      message: error instanceof Error ? error.message : String(error),
    })
  } finally {
    Script.exit()
  }
}

main()
