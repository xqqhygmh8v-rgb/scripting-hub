// app_intents.tsx — 桌面小组件点击一键刷新意图（并发刷新全部账号 + 7.5s 超时保护确保必触发重载）

import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadTelecomAccounts } from "./settings"
import { loadAccountCarrierData, refreshAllAccounts } from "./telecomApi"

type RefreshIntentParams = { accountId?: string } | string | undefined

const INTENT_REFRESH_BUDGET_MS = 7500

export const RefreshTelecomIntent = AppIntentManager.register({
  name: "RefreshTelecomIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (params: RefreshIntentParams) => {
    try {
      const targetId =
        typeof params === "string"
          ? params.trim()
          : params && typeof params === "object" && typeof params.accountId === "string"
            ? params.accountId.trim()
            : ""
      const accounts = loadTelecomAccounts()
      // 1～4 个账号时并发刷新全部，附带单轮 7.5s 预算上限，确保不被系统扩展时限中断且所有小组件一起同步更新
      if (accounts.length <= 4 || !targetId) {
        await refreshAllAccounts({ perAccountTimeoutMs: INTENT_REFRESH_BUDGET_MS })
      } else {
        const target = accounts.find((a) => a.id === targetId)
        if (target) {
          await loadAccountCarrierData(target, { forceRefresh: true, budgetMs: INTENT_REFRESH_BUDGET_MS })
        } else {
          await refreshAllAccounts({ perAccountTimeoutMs: INTENT_REFRESH_BUDGET_MS })
        }
      }
    } finally {
      await Widget.reloadAll()
    }
  },
})
