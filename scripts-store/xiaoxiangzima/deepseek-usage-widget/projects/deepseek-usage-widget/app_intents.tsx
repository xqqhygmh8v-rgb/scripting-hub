import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { refreshDeepSeekSummary } from "./src/deepseek"

/**
 * 小组件刷新按钮触发的 App Intent。
 * 在 app_intents 后台环境先尽力拉取最新数据并写入快照，再让系统重载小组件。
 */
export const RefreshDeepSeekIntent = AppIntentManager.register({
  name: "DeepSeekUsageRefreshIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    try {
      await refreshDeepSeekSummary({ budgetMs: 15000 })
    } catch {
      // 异常时保留上次成功快照，仍重载小组件
    } finally {
      Widget.reloadAll()
    }
  },
})
