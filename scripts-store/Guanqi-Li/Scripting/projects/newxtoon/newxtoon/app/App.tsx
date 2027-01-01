// app/App.tsx — 组装层：四 tab（主页 Top10 / 漫画 / 书架 / 搜索），每 tab 独立导航栈。

import { NavigationStack, Tab, TabView, useObservable } from "scripting"
import { ComicsView } from "../ui/ComicsView"
import { HomeView } from "../ui/HomeView"
import { SearchView } from "../ui/SearchView"
import { ShelfView } from "../ui/ShelfView"

export function App() {
  const selection = useObservable<number>(0)

  return (
    <TabView selection={selection} tint="systemBlue">
      <Tab title="主页" systemImage="house.fill" value={0}>
        <NavigationStack>
          <HomeView />
        </NavigationStack>
      </Tab>
      <Tab title="漫画" systemImage="square.grid.2x2.fill" value={1}>
        <NavigationStack>
          <ComicsView />
        </NavigationStack>
      </Tab>
      <Tab title="书架" systemImage="books.vertical.fill" value={2}>
        <NavigationStack>
          <ShelfView />
        </NavigationStack>
      </Tab>
      <Tab title="搜索" systemImage="magnifyingglass" value={3} role="search">
        <NavigationStack>
          <SearchView />
        </NavigationStack>
      </Tab>
    </TabView>
  )
}
