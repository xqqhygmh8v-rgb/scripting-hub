// UI only: topics paged list rendering.

import { LazyVStack, ScrollView } from "scripting"
import type { ImageLoader, TopicItem } from "../../domain/types"
import { TopicGrid } from "../components/Cards"
import { LoadMoreFooter } from "../components/LoadMoreFooter"
import { StateView } from "../components/StateView"

export type TopicsViewProps = {
  items: TopicItem[]
  loading: boolean
  loadingMore: boolean
  error: string
  moreError: string
  hasMore: boolean
  showEmpty: boolean
  loader: ImageLoader
  onOpenTopic: (item: TopicItem) => void
  onRefresh: () => Promise<void>
  onRetry: () => void
  onRetryMore: () => void
  onLoadMore: () => void
}

export function TopicsView(props: TopicsViewProps) {
  return <ScrollView refreshable={props.onRefresh}>
    <LazyVStack alignment="leading" spacing={14}
      padding={{ top: 10, bottom: 36 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {props.loading && !props.items.length
        ? <StateView loading />
        : props.error && !props.items.length
          ? <StateView error={props.error} onRetry={props.onRetry} />
          : props.showEmpty
            ? <StateView empty="暂时没有专题" />
            : <>
                <TopicGrid items={props.items} onOpen={props.onOpenTopic} loader={props.loader} />
                <LoadMoreFooter
                  loading={props.loadingMore}
                  error={props.moreError}
                  hasMore={props.hasMore}
                  onRetry={props.onRetryMore}
                  onVisible={props.onLoadMore}
                />
              </>}
    </LazyVStack>
  </ScrollView>
}
