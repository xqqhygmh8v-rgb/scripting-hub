// UI only: generic list / topic detail page shells.
// Content and navigation state arrive as props/elements.

import { LazyVStack, ScrollView, VStack } from "scripting"
import { PAGE_BACKGROUND } from "../../design"
import type { ImageLoader, VideoItem } from "../../domain/types"
import { CardGrid } from "../components/Cards"
import { StateView } from "../components/StateView"

type PushProps = {
  pushPresented: boolean
  pushContent: unknown
  onPushPresentedChange: (presented: boolean) => void
}

export function GenericListView(props: PushProps & {
  title: string
  content: unknown
}) {
  return <VStack spacing={0}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={PAGE_BACKGROUND}
    tabBarVisibility="hidden"
    navigationTitle={props.title}
    navigationBarTitleDisplayMode="inline"
    navigationDestination={{
      isPresented: props.pushPresented,
      onChanged: props.onPushPresentedChange,
      content: props.pushContent,
    }}>
    {props.content as never}
  </VStack>
}

export function TopicDetailView(props: PushProps & {
  title: string
  data: { title: string; items: VideoItem[] } | null
  loading: boolean
  error: string
  loader: ImageLoader
  onOpen: (item: VideoItem) => void
  onRefresh: () => Promise<void>
  onRetry: () => void
}) {
  return <VStack spacing={0}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
    background={PAGE_BACKGROUND}
    tabBarVisibility="hidden"
    navigationTitle={props.data?.title || props.title}
    navigationBarTitleDisplayMode="inline"
    navigationDestination={{
      isPresented: props.pushPresented,
      onChanged: props.onPushPresentedChange,
      content: props.pushContent,
    }}>
    <ScrollView refreshable={props.onRefresh}>
      <LazyVStack alignment="leading" spacing={14}
        padding={{ top: 12, bottom: 36 }}
        frame={{ maxWidth: "infinity", alignment: "leading" }}>
        {props.loading && !props.data
          ? <StateView loading />
          : props.error && !props.data
            ? <StateView error={props.error} onRetry={props.onRetry} />
            : props.data?.items.length
              ? <CardGrid items={props.data.items} loader={props.loader}
                  onOpen={props.onOpen} />
              : <StateView empty="这个专题暂时没有内容" />}
      </LazyVStack>
    </ScrollView>
  </VStack>
}
