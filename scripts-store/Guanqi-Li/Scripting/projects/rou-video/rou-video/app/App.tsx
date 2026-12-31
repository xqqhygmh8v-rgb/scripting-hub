// App layer: composition root — native five-tab shell （首页、视频、
// 剧集、分类、搜索）, each tab its own navigation stack.

import { Tab as NativeTab, TabView, useObservable } from "scripting"
import { TabShell } from "./containers/TabShell"

const TABS = [
  { title: "首页", icon: "house.fill" },
  { title: "视频", icon: "play.rectangle.fill" },
  { title: "剧集", icon: "tv.fill" },
  { title: "分类", icon: "square.grid.2x2.fill" },
  { title: "搜索", icon: "magnifyingglass" },
]

export function App() {
  const selection = useObservable<number>(0)
  return <TabView selection={selection}>
    {TABS.map((tab, index) =>
      <NativeTab key={tab.title} title={tab.title}
        systemImage={tab.icon} value={index}>
        <TabShell index={index} active={selection.value === index} />
      </NativeTab>)}
  </TabView>
}
