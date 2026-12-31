// App containers: wire each controller hook (调度) to its view (UI)
// and own navigation presentation. Layout stays in ui/pages.

import { Navigation, Text, useEffect, useMemo, useObservable } from "scripting"
import type { Item, Section } from "../domain/types"
import {
  createDecryptorController, registerDecryptor, unregisterDecryptor,
} from "../services/image-loader"
import { HiddenWebView } from "../ui/components/HiddenWebView"
import { DetailView } from "../ui/pages/DetailView"
import { SearchView } from "../ui/pages/SearchView"
import { SectionTabView } from "../ui/pages/SectionTabView"
import { SectionView } from "../ui/pages/SectionView"
import { useDetailController } from "./use-detail-controller"
import { useSearchController } from "./use-search-controller"
import { useSectionController } from "./use-section-controller"

/** One hidden WebView decryptor; the root mounts two for the pool. */
export function DecryptorHost() {
  const controller = useMemo(() => createDecryptorController(), [])
  useEffect(() => {
    if (!controller) return
    void registerDecryptor(controller)
    return () => unregisterDecryptor(controller)
  }, [])
  return <HiddenWebView controller={controller} />
}

export function DetailPage({ initial }: { initial: Item }) {
  const props = useDetailController(initial)
  return <DetailView {...props} />
}

function SectionPage({ sectionId, active, onOpenItem }: {
  sectionId: number
  active: boolean
  onOpenItem: (item: Item) => void
}) {
  const props = useSectionController(sectionId, active, onOpenItem)
  return <SectionView {...props} />
}

export function SearchPage() {
  const dismiss = Navigation.useDismiss()
  const controller = useSearchController()
  const { detailItem, setDetailItem, ...viewProps } = controller
  return <SearchView {...viewProps}
    detailPresented={detailItem != null}
    onDetailPresentedChange={presented => {
      if (!presented) setDetailItem(null)
    }}
    detailContent={detailItem
      ? <DetailPage key={detailItem.id} initial={detailItem} />
      : <Text>加载中…</Text>}
    onClose={() => dismiss()} />
}

export function TabPage({ section, active, notice, onSettings }: {
  section: Section
  active: boolean
  notice: string
  onSettings: () => void
}) {
  const dismiss = Navigation.useDismiss()
  const detailItem = useObservable<Item | null>(null)
  return <SectionTabView
    notice={notice}
    detailPresented={detailItem.value != null}
    onDetailPresentedChange={presented => {
      if (!presented) detailItem.setValue(null)
    }}
    detailContent={detailItem.value
      ? <DetailPage key={detailItem.value.id} initial={detailItem.value} />
      : <Text>加载中…</Text>}
    onExit={() => dismiss()}
    onSearch={() => {
      void Navigation.present({
        element: <SearchPage />,
        modalPresentationStyle: "fullScreen",
      })
    }}
    onSettings={onSettings}
    content={<SectionPage key={section.id} sectionId={section.id}
      active={active} onOpenItem={item => detailItem.setValue(item)} />}
  />
}
