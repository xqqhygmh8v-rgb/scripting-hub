import { Script, Widget } from "scripting"
import { refreshDeepSeekSummary, type RefreshOutcome } from "./src/deepseek"
import { loadPrefs, loadSnapshot } from "./src/store"
import { DeepSeekWidgetView } from "./src/widgetView"
import { RefreshDeepSeekIntent } from "./app_intents"

let hasPresented = false

function presentOnce(outcome: RefreshOutcome | null) {
  if (hasPresented) return
  hasPresented = true
  const prefs = loadPrefs()
  const summary = outcome ? outcome.summary : loadSnapshot()
  const openUrl = Script.createRunSingleURLScheme(Script.name, { action: "open" })

  Widget.present(
    <DeepSeekWidgetView
      family={Widget.family || "systemSmall"}
      summary={summary}
      error={outcome?.error}
      authIssue={outcome?.authIssue}
      fromCache={outcome?.fromCache}
      showTopModels={prefs.showTopModels}
      showWalletBar={prefs.showWalletBar}
      bgTheme={prefs.bgTheme}
      width={Widget.displaySize?.width}
      height={Widget.displaySize?.height}
      openUrl={openUrl}
      refreshIntent={RefreshDeepSeekIntent(undefined)}
    />,
    {
      policy: "after",
      date: new Date(Date.now() + prefs.refreshMinutes * 60 * 1000),
    },
  )
}

async function runWidget() {
  const cached = loadSnapshot()
  try {
    const outcome = await refreshDeepSeekSummary({
      budgetMs: cached ? 10000 : 15000,
    })
    presentOnce(outcome)
  } catch {
    presentOnce(null)
  }
}

runWidget().catch(() => {
  presentOnce(null)
})
