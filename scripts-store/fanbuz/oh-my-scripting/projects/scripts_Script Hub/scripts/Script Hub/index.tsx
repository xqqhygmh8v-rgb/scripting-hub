import { Device, Label, Navigation, NavigationStack, Script, Tab, TabView, useEffect, useObservable, useRef, VStack } from "scripting"
import { useEntryVisibility, useVisibleResume } from "./checks"
import type { EntryVisibility } from "./checks"
import { useHub } from "./hub"
import type { Startup } from "./hub"
import { HubLaunch } from "./pages/components"
import { t } from "./i18n"
import { DiscoverPage } from "./pages/discover"
import { InstalledPage } from "./pages/installed"
import { SourcesPage } from "./pages/sources"

const DISCOVER = 0
const INSTALLED = 1
const SOURCES = 2
const hasTabs = parseInt(Device.systemVersion, 10) >= 18

// iOS 17 shows a blank page for Tab, so the page carries its own label there.
function tabPage(title: string, systemImage: string, value: number, content: JSX.Element) {
  return hasTabs
    ? <Tab title={title} systemImage={systemImage} value={value}>{content}</Tab>
    : <VStack tag={value} tabItem={<Label title={title} systemImage={systemImage} />} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>{content}</VStack>
}

// Mount a tab on first selection, then keep its navigation stack alive.
function TabContent({ tab, value, children }: { tab: Observable<number>; value: number; children: JSX.Element }) {
  const mounted = useRef(false)
  if (tab.value === value) mounted.current = true
  return mounted.current ? children : <VStack />
}

function App() {
  const dismiss = Navigation.useDismiss()
  const entry = useEntryVisibility()
  return <HubLaunch close={() => dismiss()} content={(startup) => <ReadyApp startup={startup} entry={entry} close={() => dismiss()} />} />
}

function ReadyApp({ startup, entry, close }: { startup: Startup; entry: EntryVisibility; close: () => void }) {
  const tab = useObservable<number>(DISCOVER)
  const app = useHub({ close, startup })
  useVisibleResume(app, entry)

  useEffect(() => {
    const check = (value: number) => {
      if (value !== INSTALLED) return
      void app.syncFromStorageAsync().then(() => app.scan()).then(app.verify)
    }
    tab.subscribe(check)
    return () => tab.unsubscribe(check)
  }, [])

  return (
    <TabView selection={tab}>
      {tabPage(t.discover, "storefront", DISCOVER, <NavigationStack><DiscoverPage app={app} activeTab={{ tab, value: DISCOVER }} /></NavigationStack>)}
      {tabPage(t.installed, "tray.2", INSTALLED, <TabContent tab={tab} value={INSTALLED}><NavigationStack><InstalledPage app={app} activeTab={{ tab, value: INSTALLED }} /></NavigationStack></TabContent>)}
      {tabPage(t.settings, "gearshape", SOURCES, <TabContent tab={tab} value={SOURCES}><NavigationStack><SourcesPage app={app} activeTab={{ tab, value: SOURCES }} /></NavigationStack></TabContent>)}
    </TabView>
  )
}

async function main() {
  await Navigation.present({ element: <App />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "disabled" })
  Script.exit()
}

main()
