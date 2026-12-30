import { Device, Label, Navigation, NavigationStack, Script, Tab, TabView, useEffect, useObservable, VStack } from "scripting"
import { useHub } from "./hub"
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

function App() {
  const dismiss = Navigation.useDismiss()
  const tab = useObservable<number>(DISCOVER)
  const app = useHub({ close: () => dismiss() })

  useEffect(() => {
    void app.refreshAll({ silent: true })
    void app.scan()
  }, [])

  useEffect(() => {
    const check = (value: number) => {
      if (value !== INSTALLED) return
      app.syncFromStorage()
      void app.verify(undefined, { silent: true })
    }
    tab.subscribe(check)
    return () => tab.unsubscribe(check)
  }, [])

  return (
    <TabView selection={tab}>
      {tabPage(t.discover, "storefront", DISCOVER, <NavigationStack><DiscoverPage app={app} /></NavigationStack>)}
      {tabPage(t.installed, "tray.2", INSTALLED, <NavigationStack><InstalledPage app={app} /></NavigationStack>)}
      {tabPage(t.settings, "gearshape", SOURCES, <NavigationStack><SourcesPage app={app} /></NavigationStack>)}
    </TabView>
  )
}

async function main() {
  await Navigation.present({ element: <App />, modalPresentationStyle: "fullScreen", swipeBackBehavior: "disabled" })
  Script.exit()
}

main()
