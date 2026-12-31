// UI only: filter rows + card grid + load-more. Filter selection
// rules and paging flow live in the app controller.

import {
  Button, HStack, LazyVStack, ScrollView, Text,
} from "scripting"
import type {
  FilterOption, FilterRow, ImageLoader, Item, TabDef,
} from "../../domain/types"
import { ACCENT } from "../theme"
import { ContentGrid } from "../components/ContentGrid"
import { LoadMore, StateView } from "../components/StateView"

export type ListViewProps = {
  tab: TabDef
  filters: FilterRow[]
  selected: Record<string, string>
  items: Item[]
  loading: boolean
  error: string
  page: number
  total: number
  settledY: number
  loader: ImageLoader
  onPickFilter: (rowName: string, option: FilterOption) => void
  onOpenTagPicker: () => void
  onOpenItem: (item: Item) => void
  onRetry: () => void
  onLoadMore: () => void
  onScrollY: (y: number) => void
}

export function ListView(props: ListViewProps) {
  return <ScrollView scrollDismissesKeyboard="immediately"
    onScrollPhaseChange={(_old: unknown, _next: unknown, ctx: { geometry: { contentOffset: { y: number } } }) => props.onScrollY(ctx.geometry.contentOffset.y)}
    frame={{ maxWidth: "infinity", maxHeight: "infinity" }} background="systemBackground">
    <LazyVStack alignment="leading" spacing={12} padding={{ top: 130, leading: 12, trailing: 12, bottom: 110 }}>
      {props.filters.map(row =>
        <HStack key={row.name} spacing={8} alignment="center">
          <Text font="footnote" foregroundStyle="secondaryLabel"
            frame={{ width: 36 }}>{row.label}</Text>
          <ScrollView axes="horizontal" scrollIndicator="never">
            <HStack spacing={8}>
              {row.options.map(option => {
                const activeOption = (props.selected[row.name] ?? row.options[0].label) === option.label
                return <Button key={option.label} buttonStyle="plain"
                  action={() => props.onPickFilter(row.name, option)}>
                  <Text font="footnote" padding={{ horizontal: 12, vertical: 6 }}
                    foregroundStyle={activeOption ? "white" : "primary"}
                    background={activeOption ? ACCENT : "secondarySystemBackground"}
                    clipShape={{ type: "rect", cornerRadius: 14 }}>{option.label}</Text>
                </Button>
              })}
              {row.name === "tag" ? <Button buttonStyle="plain"
                action={props.onOpenTagPicker}>
                <Text font="footnote" foregroundStyle={ACCENT}
                  padding={{ horizontal: 12, vertical: 6 }}>查看更多 ›</Text>
              </Button> : null}
            </HStack>
          </ScrollView>
        </HStack>)}
      <StateView loading={props.loading} error={props.error}
        empty={!props.items.length} onRetry={props.onRetry} />
      {props.items.length ? <>
        <ContentGrid items={props.items} cols={props.tab.cols}
          settledY={props.settledY} loader={props.loader}
          onOpen={props.onOpenItem} />
        <LoadMore loading={props.loading} hasMore={props.page < props.total}
          onLoad={props.onLoadMore} />
      </> : null}
    </LazyVStack>
  </ScrollView>
}
