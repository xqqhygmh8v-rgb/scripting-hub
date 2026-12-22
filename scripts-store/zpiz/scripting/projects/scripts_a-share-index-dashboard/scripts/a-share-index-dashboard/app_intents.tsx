// app_intents.tsx — 小组件按钮的 AppIntent：刷新行情 / 切换周期 / 切换主指数 / 置顶某只指数
import { AppIntentManager, AppIntentProtocol, Widget } from "scripting"
import { SYMBOLS, loadModel, loadPrefs, savePrefs, nextPeriod } from "./data"

function reloadWidgets() {
  try {
    Widget.reloadAll()
  } catch {
    try { Widget.reloadUserWidgets() } catch { /* 忽略 */ }
  }
}

export const RefreshQuotesIntent = AppIntentManager.register({
  name: "AshareRefreshQuotes",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    try { await loadModel({ force: true }) } catch { /* 保留旧缓存 */ }
    reloadWidgets()
  },
})

export const CyclePeriodIntent = AppIntentManager.register({
  name: "AshareCyclePeriod",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    const prefs = await loadPrefs()
    await savePrefs({ hero: prefs.hero, period: nextPeriod(prefs.period), updatedAt: Date.now() })
    reloadWidgets()
  },
})

export const CycleHeroIntent = AppIntentManager.register({
  name: "AshareCycleHero",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (_params: undefined) => {
    const prefs = await loadPrefs()
    await savePrefs({ hero: (prefs.hero + 1) % SYMBOLS.length, period: prefs.period, updatedAt: Date.now() })
    reloadWidgets()
  },
})

export const SetHeroIntent = AppIntentManager.register({
  name: "AshareSetHero",
  protocol: AppIntentProtocol.AppIntent,
  perform: async (params: { index: number }) => {
    const idx = Number(params && params.index)
    if (!Number.isInteger(idx) || idx < 0 || idx >= SYMBOLS.length) return
    const prefs = await loadPrefs()
    if (prefs.hero === idx) return
    await savePrefs({ hero: idx, period: prefs.period, updatedAt: Date.now() })
    reloadWidgets()
  },
})
