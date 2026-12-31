// UI only: one section's paged grid. Loading decisions are the
// app layer's; this view renders state and reports intent.

import { LazyVStack, ScrollView } from "scripting"
import type { ImageLoader, Item } from "../../domain/types"
import { GridRows } from "../components/DramaGrid"
import { LoadMoreFooter } from "../components/LoadMoreFooter"
import { StateView } from "../components/StateView"

export type SectionViewProps = {
  items: Item[]
  loading: boolean
  error: string
  hasMore: boolean
  loader: ImageLoader
  onOpenItem: (item: Item) => void
  onRetry: () => void
  onLoadMore: () => void
  onLoadMoreVisible: () => void
}

export function SectionView(props: SectionViewProps) {
  return <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <LazyVStack alignment="leading" spacing={14}
      padding={{ top: 10, leading: 12, trailing: 12, bottom: 40 }}>
      <StateView loading={props.loading} error={props.error}
        empty={!props.items.length} onRetry={props.onRetry} />
      {props.items.length
        ? <GridRows items={props.items} cols={3} loader={props.loader}
            onOpen={props.onOpenItem} />
        : null}
      <LoadMoreFooter loading={props.loading} error={props.error}
        hasMore={props.hasMore} showEnded={props.items.length > 0}
        onLoadMore={props.onLoadMore} onVisible={props.onLoadMoreVisible} />
    </LazyVStack>
  </ScrollView>
}
