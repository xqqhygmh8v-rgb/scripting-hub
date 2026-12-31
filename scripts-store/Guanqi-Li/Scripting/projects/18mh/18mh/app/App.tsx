// Composition root: root controller (调度) + page containers,
// handed to the root view (UI) as elements.

import { Navigation, Text } from "scripting"
import { RootView } from "../ui/RootView"
import {
  DecryptorHost, DetailPage, HomePage, ListPage, SearchPage,
} from "./pages"
import { useRootController } from "./use-root-controller"

export function App() {
  const dismiss = Navigation.useDismiss()
  const root = useRootController()
  const tab = root.activeTab
  return <RootView
    activeTab={tab}
    notice={root.notice}
    decryptorHosts={<><DecryptorHost /><DecryptorHost /></>}
    pageContent={tab.key === "home"
      ? <HomePage active epoch={root.epoch} onOpenItem={root.openDetail} />
      : <ListPage key={tab.key} tab={tab} active epoch={root.epoch}
          resetSignal={root.resetSignal} onOpenItem={root.openDetail} />}
    detailPresented={root.detailItem != null}
    onDetailPresentedChange={presented => {
      if (!presented) root.setDetailItem(null)
    }}
    detailContent={root.detailItem
      ? <DetailPage key={root.detailItem.path} initial={root.detailItem}
          onTagJump={root.onTagJump} />
      : <Text>加载中…</Text>}
    showBar={root.detailItem == null}
    shownIndex={root.shownIndex}
    onExit={() => dismiss()}
    onResetFilters={root.onResetFilters}
    onSettings={root.openSettings}
    onSearch={() => {
      void Navigation.present({
        element: <SearchPage onTagJump={root.onTagJump} />,
        modalPresentationStyle: "fullScreen",
      })
    }}
    onPickBar={root.onPickBar}
    onDragBar={root.onDragBar}
    onDragBarEnd={root.onDragBarEnd}
  />
}
