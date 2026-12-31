// App containers: wire each controller hook (调度) to its view (UI)
// and own navigation presentation. Layout stays in ui/pages.

import {
  Navigation, Text, VStack, useEffect, useMemo,
} from "scripting"
import type { Chapter, Detail, Item, TabDef } from "../domain/types"
import {
  createDecryptorController, registerDecryptor, unregisterDecryptor,
} from "../services/decryptor-pool"
import {
  attachReader, createReaderController,
} from "../services/reader-bridge"
import { HiddenWebView } from "../ui/components/HiddenWebView"
import { VideoBlock } from "../ui/components/VideoBlock"
import { WebReaderView } from "../ui/components/WebReaderView"
import { DetailView } from "../ui/pages/DetailView"
import { HomeView } from "../ui/pages/HomeView"
import { ListView } from "../ui/pages/ListView"
import { SearchView } from "../ui/pages/SearchView"
import { TagPickerView } from "../ui/pages/TagPickerView"
import { useDetailController } from "./use-detail-controller"
import { useHomeController } from "./use-home-controller"
import { useListController } from "./use-list-controller"
import { useSearchController } from "./use-search-controller"
import { useTagPickerController } from "./use-tag-picker-controller"
import { useVideoController } from "./use-video-controller"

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

export function HomePage({ active, epoch, onOpenItem }: {
  active: boolean
  epoch: number
  onOpenItem: (item: Item) => void
}) {
  const props = useHomeController(active, epoch, onOpenItem)
  return <HomeView {...props} />
}

function TagPickerPage({ kind, title, onPick }: {
  kind: string
  title: string
  onPick: (label: string, href: string) => void
}) {
  const dismiss = Navigation.useDismiss()
  const controller = useTagPickerController(kind)
  return <TagPickerView title={title} {...controller}
    onPick={(label, href) => { onPick(label, href); dismiss() }}
    onClose={() => dismiss()} />
}

export function ListPage({ tab, active, epoch, resetSignal, onOpenItem }: {
  tab: TabDef
  active: boolean
  epoch: number
  resetSignal: number
  onOpenItem: (item: Item) => void
}) {
  const controller = useListController(
    tab, active, epoch, resetSignal, onOpenItem)
  const { pickTag, ...viewProps } = controller
  return <ListView {...viewProps}
    onOpenTagPicker={() => {
      void Navigation.present({
        element: <TagPickerPage kind={tab.key} title={tab.title}
          onPick={pickTag} />,
        modalPresentationStyle: "fullScreen",
      })
    }} />
}

function VideoPage({ item, detail }: { item: Item; detail: Detail }) {
  const props = useVideoController(item, detail)
  return <VideoBlock {...props} />
}

function ReaderPage({ item, chapters, chapter, onBack }: {
  item: Item
  chapters: Chapter[]
  chapter: Chapter
  onBack: () => void
}) {
  const controller = useMemo(() => createReaderController(), [])
  useEffect(() => attachReader(controller, {
    item, chapters, chapter, onBack,
  }), [])
  return <WebReaderView controller={controller} />
}

export function DetailPage({ initial, onTagJump }: {
  initial: Item
  onTagJump: (kind: string, tag: string) => void
}) {
  const controller = useDetailController(initial, onTagJump)
  const { chapter, chapters, closeChapter, openChapter, ...viewProps } =
    controller
  const data = controller.data
  const isReader = !!chapter && !!data
  return <DetailView {...viewProps}
    video={data && controller.current.kind !== "comic" &&
        controller.current.kind !== "novel"
      ? <VideoPage key={controller.current.id}
          item={controller.current} detail={data} />
      : <Text>加载中…</Text>}
    readerPresented={isReader}
    onReaderPresentedChange={presented => {
      if (!presented) closeChapter()
    }}
    readerContent={isReader
      ? <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
          background="white"
          navigationTitle={chapter.label}
          navigationBarTitleDisplayMode="inline"
          toolbarVisibility={{ visibility: "hidden", bars: ["navigationBar"] }}
          statusBarHidden
          persistentSystemOverlays="hidden"
          ignoresSafeArea>
          <ReaderPage key={chapter.path} item={controller.current}
            chapters={chapters} chapter={chapter} onBack={closeChapter} />
        </VStack>
      : <Text>加载中…</Text>} />
}

export function SearchPage({ onTagJump }: {
  onTagJump: (kind: string, tag: string) => void
}) {
  const dismiss = Navigation.useDismiss()
  const controller = useSearchController()
  const { detailItem, setDetailItem, ...viewProps } = controller
  return <SearchView {...viewProps}
    detailPresented={detailItem != null}
    onDetailPresentedChange={presented => {
      if (!presented) setDetailItem(null)
    }}
    detailContent={detailItem
      ? <DetailPage key={detailItem.path} initial={detailItem}
          onTagJump={onTagJump} />
      : <Text>加载中…</Text>}
    onClose={() => dismiss()} />
}
