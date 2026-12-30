import { Button, Device, Label, Navigation, NavigationStack, Script, Tab, TabView, useEffect, useObservable, useState, VStack, Widget } from "scripting"
import { readLoonIcon } from "./icon"
import { cachedLoon, loadLoon, LoonData, modeLabel, switchMember, switchMode, testNode } from "./loon"
import { listPlanViews, syncDuePlans } from "./plans"
import { getLook, getPrefs, Look, patchLook, patchPrefs, Prefs } from "./settings"
import { HomePage } from "./pages/home"
import { PoliciesPage } from "./pages/policies"
import { SettingsPage } from "./pages/settings"
import { AppState } from "./pages/shared"
import { UsagePage } from "./pages/usage"

const hasTabs = parseInt(Device.systemVersion, 10) >= 18

// iOS 17 shows a blank page for Tab, so the page carries its own label there.
function tabPage(title: string, systemImage: string, value: number, content: JSX.Element) {
  return hasTabs
    ? <Tab title={title} systemImage={systemImage} value={value}>{content}</Tab>
    : <VStack tag={value} tabItem={<Label title={title} systemImage={systemImage} />} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>{content}</VStack>
}

// Which tab a widget opens. Some of these names come from widgets made by earlier versions.
const TABS: Record<string, number> = { home: 0, connection: 0, activity: 0, policies: 1, routes: 1, usage: 2, plans: 2, studio: 3 }

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback)

function App() {
  const dismiss = Navigation.useDismiss()
  const { page = "", group } = Script.queryParameters
  const tab = useObservable<number>(group ? 1 : (TABS[page] ?? 0))

  const [prefs, setPrefs] = useState<Prefs>(getPrefs)
  const [look, setLook] = useState<Look>(getLook)
  const [loon, setLoon] = useState<LoonData | null>(cachedLoon)
  const [loonErr, setLoonErr] = useState("")
  const [plans, setPlans] = useState(listPlanViews)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState("")

  const refreshPlans = () => setPlans(listPlanViews())

  function updatePrefs(patch: Partial<Prefs>) {
    setPrefs(patchPrefs(patch))
    Widget.reloadAll()
  }

  function updateLook(patch: Partial<Look>) {
    setLook(patchLook(patch))
    Widget.reloadAll()
  }

  const reload: AppState["reload"] = async (options = {}) => {
    if (busy) return
    setBusy(true)
    try {
      const [result] = await Promise.all([loadLoon({ group: options.group, probe: options.probe }), options.syncPlans ? syncDuePlans().catch(() => undefined) : undefined])
      setLoon(result.data)
      setLoonErr(result.error)
      refreshPlans()
      if (!result.error) Widget.reloadAll()
    } finally {
      setBusy(false)
    }
  }

  // Runs a change in Loon and shows the state it ends up in, also when it fails.
  async function change(run: () => Promise<LoonData>, onDone: (data: LoonData) => string, failure: string) {
    if (busy) return
    setBusy(true)
    try {
      const data = await run()
      setLoon(data)
      setLoonErr("")
      HapticFeedback.notificationSuccess()
      setToast(onDone(data))
    } catch (e) {
      setToast(messageOf(e, failure))
      const result = await loadLoon()
      setLoon(result.data)
      setLoonErr(result.error)
    } finally {
      setBusy(false)
      Widget.reloadAll()
    }
  }

  const confirm = async (title: string, message?: string) => !prefs.confirmSwitch || (await Dialog.confirm({ title, message: message ?? "", confirmLabel: "切换", cancelLabel: "取消" }))

  const app: AppState = {
    loon,
    loonErr,
    plans,
    prefs,
    look,
    busy,
    toast,
    notify: setToast,
    clearToast: () => setToast(""),
    reload,
    updatePrefs,
    updateLook,
    refreshPlans,
    async switchMode(mode) {
      if (!(await confirm(`切换到${modeLabel(mode)}？`))) return
      await change(() => switchMode(mode), () => `已切换到${modeLabel(mode)}`, "没有切换成功")
    },
    async switchMember(name, node) {
      if (!(await confirm("切换节点？", `${name} 将使用 ${node}。`))) return
      await change(() => switchMember(name, node), () => `已切换到 ${node}`, "没有切换成功")
    },
    test: (node) =>
      change(
        () => testNode(node),
        (data) => (data.nodes[node]?.ok ? `${data.nodes[node].ms} ms` : "节点超时"),
        "没有测速成功",
      ),
    closeButton: <Button title="关闭" systemImage="xmark" action={() => dismiss()} />,
  }

  useEffect(() => {
    void reload({ group, syncPlans: true })
    void readLoonIcon()
  }, [])

  return (
    <TabView selection={tab} preferredColorScheme="dark">
      {tabPage("概览", "gauge.with.dots.needle.67percent", 0, <NavigationStack><HomePage app={app} isConnecting={page === "connection"} showsActivity={page === "activity"} /></NavigationStack>)}
      {tabPage("策略组", "arrow.triangle.branch", 1, <NavigationStack><PoliciesPage app={app} initialGroup={group} /></NavigationStack>)}
      {tabPage("用量", "chart.bar.fill", 2, <NavigationStack><UsagePage app={app} /></NavigationStack>)}
      {tabPage("设置", "gearshape.fill", 3, <NavigationStack><SettingsPage app={app} /></NavigationStack>)}
    </TabView>
  )
}

async function main() {
  await Navigation.present({ element: <App />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "dismiss" })
  Script.exit()
}

main()
