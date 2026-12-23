// app_intents.tsx — 桌面小组件点击刷新

import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadChinaTelecomSettings, loadTelecomAccounts } from "./settings"
import { noteRefreshFailure, refreshAllAccounts } from "./telecomApi"

type RefreshIntentParams = { accountId?: string } | string | undefined
const INTENT_REFRESH_BUDGET_MS = 7500

export const RefreshTelecomIntent = AppIntentManager.register({
  name: "RefreshTelecomIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (params: RefreshIntentParams) => {
    const started = Date.now()
    const deadline = started + INTENT_REFRESH_BUDGET_MS
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const settings = loadChinaTelecomSettings()
      const { cache } = settings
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
      const requested = target ? [target] : accounts
      const summary = await Promise.race([refreshAllAccounts(requested, deadline, settings), timeout])
      if (!summary) {
        for (const account of requested) noteRefreshFailure(account, started, true)
      }
    } finally {
      if (timer !== undefined) clearTimeout(timer)
      await Widget.reloadAll()
    }
  },
})
