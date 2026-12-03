// app_intents.tsx — 桌面小组件点击一键刷新意图（并发刷新全部账号，确保多小组件同步更新）

import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadTelecomAccounts } from "./settings"
import { loadAccountCarrierData, refreshAllAccounts } from "./telecomApi"

type RefreshIntentParams = { accountId?: string } | string | undefined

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
      // 1～4 个账号时并发刷新全部，耗时与单账号接近且保证桌面上所有号码小组件一起同步更新
      if (accounts.length <= 4 || !targetId) {
        await refreshAllAccounts()
      } else {
        const target = accounts.find((a) => a.id === targetId)
        if (target) {
          await loadAccountCarrierData(target, { forceRefresh: true })
        } else {
          await refreshAllAccounts()
        }
      }
    } finally {
      await Widget.reloadAll()
    }
  },
})
