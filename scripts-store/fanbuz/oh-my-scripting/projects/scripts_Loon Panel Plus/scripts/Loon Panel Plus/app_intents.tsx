import { AppIntentManager, AppIntentProtocol, ControlWidget, Widget } from "scripting"
import {
  clearActionNote,
  getPickerPage,
  getWidgetFocus,
  markForceRefresh,
  modeLabel,
  setPickerPage,
  setWidgetFocus,
  switchChain,
  switchMember,
  switchMode,
  testCurrent,
  testNode,
  writeActionNote,
} from "./loon"

function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : "操作未完成"
}

export const RefreshPanelIntent = AppIntentManager.register({
  name: "LoonPlusRefreshIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async () => {
    clearActionNote()
    markForceRefresh()
    Widget.reloadAll()
  },
})

export const TestNodeIntent = AppIntentManager.register<{ node?: string }>({
  name: "LoonPlusTestNodeIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ node }) => {
    clearActionNote()
    try {
      const next = node ? await testNode(node) : await testCurrent()
      const target = node || Object.keys(next.nodes)[0]
      const res = target ? next.nodes[target] : undefined
      writeActionNote(res?.ok ? `延迟 ${res.ms} ms` : "节点超时", Boolean(res?.ok))
    } catch (e) {
      writeActionNote(errorMessage(e), false)
    }
    Widget.reloadAll()
    ControlWidget.reloadButtons()
  },
})

export const SwitchModeIntent = AppIntentManager.register<{ mode: number }>({
  name: "LoonPlusSwitchModeIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ mode }) => {
    clearActionNote()
    try {
      await switchMode(mode)
      writeActionNote(`已切换到${modeLabel(mode)}`, true)
    } catch (e) {
      writeActionNote(errorMessage(e), false)
    }
    Widget.reloadAll()
    ControlWidget.reloadToggles()
  },
})

export const ToggleGlobalModeIntent = AppIntentManager.register<{ value: boolean }>({
  name: "LoonPlusToggleGlobalIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ value }) => {
    clearActionNote()
    try {
      await switchMode(value ? 2 : 1)
    } catch (e) {
      writeActionNote(errorMessage(e), false)
    }
    Widget.reloadAll()
    ControlWidget.reloadToggles()
  },
})

export const SwitchRouteIntent = AppIntentManager.register<{ group: string; node: string; via?: string }>({
  name: "LoonPlusSwitchRouteIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ group, node, via }) => {
    clearActionNote()
    try {
      if (via) {
        const hops = JSON.parse(via) as { group: string; node: string }[]
        await switchChain([...hops, { group, node }])
      } else {
        await switchMember(group, node)
      }
      setWidgetFocus(null)
      writeActionNote(`已切换到 ${node}`, true)
    } catch (e) {
      writeActionNote(errorMessage(e), false)
    }
    Widget.reloadAll()
  },
})

export const WidgetNavIntent = AppIntentManager.register<{
  op: "open" | "close" | "enter" | "leave" | "pickPage"
  group?: string
  size?: string
  step?: number
}>({
  name: "LoonPlusWidgetNavIntent",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ op, group, size, step }) => {
    clearActionNote()
    if (op === "open" && group && size) {
      setWidgetFocus({ size, stack: [group], t: Date.now() })
      setPickerPage(0)
    } else if (op === "close") {
      setWidgetFocus(null)
    } else if (op === "enter" && group && size) {
      const cur = getWidgetFocus(size)
      const stack = cur ? [...cur.stack, group] : [group]
      setWidgetFocus({ size, stack, t: Date.now() })
      setPickerPage(0)
    } else if (op === "leave" && size) {
      const cur = getWidgetFocus(size)
      if (cur && cur.stack.length > 1) {
        setWidgetFocus({ size, stack: cur.stack.slice(0, -1), t: Date.now() })
        setPickerPage(0)
      } else {
        setWidgetFocus(null)
      }
    } else if (op === "pickPage") {
      setPickerPage(Math.max(0, getPickerPage() + (step ?? 1)))
    }
    Widget.reloadAll()
  },
})

// Backward compatibility with v1.0.0 cached widget intents
export const PanelAction = AppIntentManager.register<{ action: string }>({
  name: "LoonPlusPanelAction",
  protocol: AppIntentProtocol.AppIntent,
  perform: async ({ action }) => {
    clearActionNote()
    if (action === "test") {
      try {
        await testCurrent()
      } catch (e) {
        writeActionNote(errorMessage(e), false)
      }
    } else if (action === "refresh") {
      markForceRefresh()
    }
    Widget.reloadAll()
  },
})
