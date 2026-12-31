// App container: picks the page for a tab index and wires exit.

import { Navigation } from "scripting"
import { TabShellView } from "../../ui/pages/TabShellView"
import { CategoryPage } from "./CategoryPage"
import { HomePage } from "./HomePage"
import { SeriesListPage, VideoListPage } from "./ListPages"
import { SearchPage } from "./SearchPage"

export function TabShell({ index, active }: {
  index: number
  active: boolean
}) {
  const dismiss = Navigation.useDismiss()
  return <TabShellView onExit={() => dismiss()}>
    {index === 0
      ? <HomePage active={active} />
      : index === 1
        ? <VideoListPage initialOrder="createdAt" title="视频"
            active={active} embedded />
        : index === 2
          ? <SeriesListPage initialTag="" fresh={false} title="剧集"
              active={active} embedded />
          : index === 3
            ? <CategoryPage active={active} />
            : <SearchPage active={active} />}
  </TabShellView>
}
