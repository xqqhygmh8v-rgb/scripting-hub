// ============================================================
// App.tsx — 根 TabView
// 页面元素 useMemo 固定引用，切 Tab 不做整树重建
// ============================================================

import {
  NavigationStack,
  Tab,
  TabView,
  ZStack,
  useEffect,
  useMemo,
  useObservable,
  useState,
} from "scripting"
import { LibraryView } from "./views/LibraryView"
import { BrowseView } from "./views/BrowseView"
import { SearchView } from "./views/SearchView"
import { SettingsView } from "./views/SettingsView"
import { ReleaseGate } from "./components/ReleaseGate"
import { StorageManager } from "./storage/StorageManager"
import { scheduleAutoSync } from "./utils/iCloudSync"
import { maybeAutoBackup } from "./utils/backup"
import { maybeAutoCheckUpdates } from "./utils/updateChecker"
import { translationHostInstance } from "./utils/translator"
import { ACCENT } from "./utils/theme"

export function App() {
  const tabSelection = useObservable<number>(0)
  const [colorScheme, setColorScheme] = useState<"light" | "dark" | undefined>(() => appearanceOf())

  function appearanceOf(): "light" | "dark" | undefined {
    try {
      const g = StorageManager.getGeneralSettings()
      if (g.useSystemAppearance) return undefined
      return g.appearance === 1 ? "dark" : "light"
    } catch {
      return undefined
    }
  }

  useEffect(() => {
    const refresh = () => setColorScheme(appearanceOf())
    scheduleAutoSync(600)
    // 延后执行自动备份，避开启动首帧与切 Tab 的重渲染
    const autoBackupTimer = setTimeout(() => {
      void maybeAutoBackup()
    }, 3000)
    const autoUpdateTimer = setTimeout(() => {
      void maybeAutoCheckUpdates()
    }, 6000)
    const unsub = StorageManager.subscribe(() => {
      refresh()
      scheduleAutoSync(1800)
    })
    return () => {
      clearTimeout(autoBackupTimer)
      clearTimeout(autoUpdateTimer)
      unsub()
    }
  }, [])

  const tabs = useMemo(
    () => [
      <Tab key="library" title="书架" systemImage="books.vertical.fill" value={0}>
        <NavigationStack preferredColorScheme={colorScheme}>
          <LibraryView showClose />
        </NavigationStack>
      </Tab>,
      <Tab key="browse" title="发现" systemImage="globe" value={1}>
        <NavigationStack preferredColorScheme={colorScheme}>
          <BrowseView showClose />
        </NavigationStack>
      </Tab>,
      <Tab key="settings" title="设置" systemImage="gearshape.fill" value={2}>
        <NavigationStack preferredColorScheme={colorScheme}>
          <SettingsView showClose />
        </NavigationStack>
      </Tab>,
      <Tab key="search" title="搜索" systemImage="magnifyingglass" value={3} role="search">
        <NavigationStack preferredColorScheme={colorScheme}>
          <SearchView showClose />
        </NavigationStack>
      </Tab>,
    ],
    [colorScheme],
  )

  return (
    <ZStack translationHost={translationHostInstance}>
      <TabView
        selection={tabSelection}
        tint={ACCENT}
        tabBarMinimizeBehavior="onScrollDown"
        tabViewSearchActivation="searchTabSelection"
      >
        {tabs}
      </TabView>
      <ReleaseGate />
    </ZStack>
  )
}
