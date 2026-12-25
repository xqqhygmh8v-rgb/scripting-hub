// 交互式小组件按钮：沿用额度脚本 1.0.13 已验证架构——写 refreshing、
// 手动 reload 一次显示小菊花、抓取、写 success/failed 后 return，
// 靠 perform 返回后系统自动重载显示对勾/感叹号；每轮手动 reloadAll ≤1。
// 桌面点刷新强制全源重查（force），不复用判定缓存。
import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { refreshStatus } from "./data"

export const RefreshIntent = AppIntentManager.register({
  name: "RefreshIpStatusIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    try {
      await refreshStatus(() => Widget.reloadAll(), { force: true })
    } catch (_) {}
  },
})
