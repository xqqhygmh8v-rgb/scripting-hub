// 家庭设备看板 2.2 · 交互式 App Intent（点击小组件刷新按钮触发）
import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadDashboard } from "./shared"

export const RefreshDashboardIntent = AppIntentManager.register({
  name: "RefreshHomeLabDashboardIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    await loadDashboard({ notify: true })
    try {
      Widget.reloadAll()
    } catch {
      try {
        await Widget.reloadUserWidgets()
      } catch {
        // 忽略重载异常
      }
    }
  },
})
