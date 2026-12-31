// UI only: search layout. Search flow and history rules live in
// the app controller; the detail page arrives as an element.

import {
  Button, HStack, Image, LazyVStack, NavigationStack, ScrollView,
  Text, TextField, VStack,
} from "scripting"
import type { ImageLoader, Item, Kind } from "../../domain/types"
import { ACCENT } from "../theme"
import { ContentGrid } from "../components/ContentGrid"
import { LoadMore, StateView } from "../components/StateView"

export type SearchKind = Kind | "all"

const CHIPS: { key: SearchKind; title: string }[] = [
  { key: "all", title: "全部" },
  { key: "comic", title: "漫画" },
  { key: "cartoon", title: "动漫" },
  { key: "drama", title: "短剧" },
  { key: "novel", title: "小说" },
  { key: "mv", title: "视频" },
]

export type SearchViewProps = {
  keyword: string
  kind: SearchKind
  items: Item[]
  loading: boolean
  error: string
  searched: string
  history: string[]
  page: number
  total: number
  settledY: number
  loader: ImageLoader
  detailPresented: boolean
  detailContent: JSX.Element
  onDetailPresentedChange: (presented: boolean) => void
  onClose: () => void
  onKeywordChange: (value: string) => void
  onSubmit: () => void
  onPickKind: (kind: SearchKind) => void
  onPickHistory: (word: string) => void
  onOpenItem: (item: Item) => void
  onRetry: () => void
  onLoadMore: () => void
  onScrollY: (y: number) => void
}

export function SearchView(props: SearchViewProps) {
  return <NavigationStack>
    <VStack spacing={10} padding={12}
      frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "top" }}
      background="systemBackground" navigationContainerBackground="systemBackground"
      navigationTitle="搜索" navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: props.detailPresented,
        onChanged: props.onDetailPresentedChange,
        content: props.detailContent,
      }}
      toolbar={{
        cancellationAction: <Button title="取消" action={props.onClose} />,
      }}>
      <HStack spacing={8} padding={{ horizontal: 12 }} frame={{ height: 42 }}
        background="secondarySystemBackground" clipShape={{ type: "rect", cornerRadius: 10 }}>
        <Image systemName="magnifyingglass" foregroundStyle="secondaryLabel" />
        <TextField title="搜索" prompt="搜索漫画、小说、视频..."
          value={props.keyword} onChanged={props.onKeywordChange}
          onSubmit={props.onSubmit} />
        {props.keyword ? <Button accessibilityLabel="清空" buttonStyle="plain"
          action={() => props.onKeywordChange("")}>
          <Image systemName="xmark.circle.fill" foregroundStyle="secondaryLabel" />
        </Button> : null}
      </HStack>

      <ScrollView axes="horizontal" frame={{ height: 34 }}>
        <HStack spacing={8}>
          {CHIPS.map(chip =>
            <Button key={chip.key} buttonStyle="plain"
              action={() => props.onPickKind(chip.key)}>
              <Text font="footnote" padding={{ horizontal: 14, vertical: 7 }}
                foregroundStyle={props.kind === chip.key ? "white" : "primary"}
                background={props.kind === chip.key ? ACCENT : "secondarySystemBackground"}
                clipShape={{ type: "rect", cornerRadius: 14 }}>
                {chip.title}
              </Text>
            </Button>)}
        </HStack>
      </ScrollView>

      <ScrollView scrollDismissesKeyboard="immediately"
        onScrollPhaseChange={(_old: unknown, _next: unknown, ctx: { geometry: { contentOffset: { y: number } } }) => props.onScrollY(ctx.geometry.contentOffset.y)}
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <LazyVStack alignment="leading" spacing={12}>
          {!props.searched && props.history.length
            ? <VStack alignment="leading" spacing={8}>
            <Text font="subheadline">历史记录</Text>
            <HStack spacing={8}>
              {props.history.slice(0, 5).map(word =>
                <Button key={word} buttonStyle="plain"
                  action={() => props.onPickHistory(word)}>
                  <Text font="caption" padding={{ horizontal: 10, vertical: 6 }}
                    background="secondarySystemBackground"
                    clipShape={{ type: "rect", cornerRadius: 12 }}>{word}</Text>
                </Button>)}
            </HStack>
          </VStack> : null}
          <StateView loading={props.loading} error={props.error}
            empty={!props.items.length && !!props.searched}
            onRetry={props.onRetry} />
          {props.items.length ? <>
            <ContentGrid items={props.items} cols={3} showKind
              settledY={props.settledY} loader={props.loader}
              onOpen={props.onOpenItem} />
            <LoadMore loading={props.loading}
              hasMore={props.page < props.total}
              onLoad={props.onLoadMore} />
          </> : null}
        </LazyVStack>
      </ScrollView>
    </VStack>
  </NavigationStack>
}
