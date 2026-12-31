// UI only: rank list rendering.

import { LazyVStack, ScrollView } from "scripting"
import { RANK_OPTIONS } from "../../domain/catalog"
import type { ImageLoader, RankItem, VideoItem } from "../../domain/types"
import { RankRow } from "../components/Cards"
import { ChipsRow } from "../components/ChipsRow"
import { StateView } from "../components/StateView"

export type RankViewProps = {
  withOptions?: boolean
  selected: string
  items: RankItem[]
  loading: boolean
  error: string
  showEmpty: boolean
  loader: ImageLoader
  onPick: (value: string) => void
  onOpen: (item: VideoItem) => void
  onRefresh: () => Promise<void>
  onRetry: () => void
}

export function RankView(props: RankViewProps) {
  const { withOptions, loader, onOpen } = props
  return <ScrollView refreshable={props.onRefresh}>
    <LazyVStack alignment="leading" spacing={8}
      padding={{ top: withOptions ? 58 : 10, bottom: 36 }}
      frame={{ maxWidth: "infinity", alignment: "leading" }}>
      {withOptions
        ? <ChipsRow options={RANK_OPTIONS} value={props.selected}
            onPick={props.onPick} />
        : null}
      {props.loading && !props.items.length
        ? <StateView loading />
        : props.error && !props.items.length
          ? <StateView error={props.error}
              onRetry={props.onRetry} />
          : props.showEmpty
            ? <StateView empty="暂时没有排行" />
            : props.items.map(item =>
                <RankRow key={item.id} item={item} onOpen={onOpen} loader={loader} />)}
    </LazyVStack>
  </ScrollView>
}
