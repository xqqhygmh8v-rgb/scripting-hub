// App container: one bottom tab's navigation shell + page choice.

import { Navigation } from "scripting"
import type { VideoItem } from "../../domain/types"
import { TabShellView } from "../../ui/pages/TabShellView"
import { usePushState } from "../navigation"
import { ChannelTab, HomeTab, RankPage, SearchTab } from "./HomePages"
import { PushContent } from "./PushContent"

export function TabShell(props: { index: number; active: boolean }) {
  const dismiss = Navigation.useDismiss()
  const pushState = usePushState()
  const onOpen = (item: VideoItem) =>
    pushState.onPush({ type: "detail", item })
  const { index, active } = props
  const content = index === 0
    ? <HomeTab active={active} onOpen={onOpen} onPush={pushState.onPush} />
    : index === 1
      ? <ChannelTab active={active} base="/ai-duanju" onOpen={onOpen} />
      : index === 2
        ? <ChannelTab active={active} base="/ai-manju" onOpen={onOpen} />
        : index === 3
          ? <RankPage active={active} withOptions onOpen={onOpen} />
          : <SearchTab active={active} onOpen={onOpen} />
  return <TabShellView
    plainTopBar={index === 0}
    content={content}
    pushPresented={pushState.pushPresented}
    onPushPresentedChange={pushState.onPushPresentedChange}
    pushContent={<PushContent push={pushState.push} onExit={() => dismiss()} />}
    onExit={() => dismiss()}
  />
}
