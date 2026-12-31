// UI only: paged card list rendering. State comes from
// app/use-paged-cards; this view only renders and forwards intent.

import { LazyVStack, ScrollView } from "scripting"
import type { ImageLoader, VideoItem } from "../../domain/types"
import { CardGrid } from "../components/Cards"
import { LoadMoreFooter } from "../components/LoadMoreFooter"
import { StateView } from "../components/StateView"

export type PagedCardsViewProps = {
  items: VideoItem[]
  loading: boolean
  loadingMore: boolean
  error: string
  moreError: string
  hasMore: boolean
  showEmpty: boolean
  header?: unknown
  topInset?: number
  emptyText?: string
  loader: ImageLoader
  onOpen: (item: VideoItem) => void
  onRefresh: () => Promise<void>
  onRetry: () => void
  onRetryMore: () => void
  onLoadMore: () => void
}

export function PagedCardsView(props: PagedCardsViewProps) {
  const { header, topInset, emptyText, loader, onOpen } = props

  return <ScrollView
    refreshable={props.onRefresh}>
    <LazyVStack alignment="leading" spacing={14}
      padding={{ top: topInset ?? 10, bottom: 36 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {header as never}
      {props.loading && !props.items.length
        ? <StateView loading />
        : props.error && !props.items.length
          ? <StateView error={props.error} onRetry={props.onRetry} />
          : props.showEmpty
            ? <StateView empty={emptyText || "暂时没有内容"} />
            : <>
                <CardGrid items={props.items} onOpen={onOpen} loader={loader} />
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
