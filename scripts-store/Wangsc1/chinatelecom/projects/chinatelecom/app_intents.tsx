// app_intents.tsx — 桌面小组件点击一键刷新意图

import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { loadCarrierData } from "./telecomApi"

export const RefreshTelecomIntent = AppIntentManager.register({
  name: "RefreshTelecomIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    try {
      await loadCarrierData({ forceRefresh: true })
    } finally {
      await Widget.reloadAll()
    }
  },
})
