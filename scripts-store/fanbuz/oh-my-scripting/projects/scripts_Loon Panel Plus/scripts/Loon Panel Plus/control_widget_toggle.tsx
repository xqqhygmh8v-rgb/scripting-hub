import { ControlWidget, ControlWidgetToggle } from "scripting"
import { ToggleGlobalModeIntent } from "./app_intents"
import { cachedLoon, loadLoon } from "./loon"

async function run() {
  const { data } = await Promise.race([
    loadLoon({ full: false }),
    new Promise<{ data: null; error: string }>((resolve) => setTimeout(() => resolve({ data: null, error: "" }), 4_000)),
  ])
  const isGlobal = (data ?? cachedLoon())?.mode === 2
  ControlWidget.present(
    <ControlWidgetToggle
      intent={ToggleGlobalModeIntent({ value: !isGlobal })}
      label={{ title: "Loon 全局模式", systemImage: isGlobal ? "globe" : "arrow.triangle.branch" }}
      activeValueLabel={{ title: "全局代理" }}
      inactiveValueLabel={{ title: "自动分流" }}
    />,
  )
}

run()
