// app_intents.tsx — 桌面小组件点击刷新

import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadChinaTelecomSettings, loadTelecomAccounts } from "./settings"
import { refreshAllAccounts } from "./telecomApi"

type RefreshIntentParams = { accountId?: string } | string | undefined
const INTENT_REFRESH_BUDGET_MS = 7500

export const RefreshTelecomIntent = AppIntentManager.register({
  name: "RefreshTelecomIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (params: RefreshIntentParams) => {
    const deadline = Date.now() + INTENT_REFRESH_BUDGET_MS
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const { cache } = loadChinaTelecomSettings()
      // 关闭缓存时结果不能传给 Widget，直接交由时间线重新查询。
      if (!cache.enabled || cache.mode === "cache_only") return
      const targetId = (typeof params === "string" ? params : params?.accountId || "").trim()
      const accounts = loadTelecomAccounts()
      const target = accounts.length > 4 ? accounts.find((a) => a.id === targetId) : undefined
      const remaining = deadline - Date.now()
      if (remaining <= 0) return
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(() => resolve(), remaining)
      })
      await Promise.race([refreshAllAccounts(target ? [target] : accounts, deadline), timeout])
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      await Widget.reloadAll()
    }
  },
})
