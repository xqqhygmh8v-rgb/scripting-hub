// UI only: search box, history chips, result grid.
// Search execution and history persistence are the app layer's.

import {
  Button, HStack, Image, LazyVStack, NavigationStack, ScrollView,
  Text, TextField, VStack,
} from "scripting"
import type { ImageLoader, Item } from "../../domain/types"
import { GridRows } from "../components/DramaGrid"
import { LoadMoreFooter } from "../components/LoadMoreFooter"
import { StateView } from "../components/StateView"
import { ACCENT, PINK_BG } from "../theme"

export type SearchViewProps = {
  keyword: string
  items: Item[]
  loading: boolean
  error: string
  searched: boolean
  history: string[]
  hasMore: boolean
  loader: ImageLoader
  detailPresented: boolean
  detailContent: JSX.Element
  onDetailPresentedChange: (presented: boolean) => void
  onKeywordChange: (value: string) => void
  onSearch: () => void
  onPickHistory: (word: string) => void
  onOpenItem: (item: Item) => void
  onRetry: () => void
  onLoadMore: () => void
  onLoadMoreVisible: () => void
  onClose: () => void
}

export function SearchView(props: SearchViewProps) {
  return <NavigationStack>
    <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      background={PINK_BG} navigationContainerBackground={PINK_BG}
      tabBarVisibility="hidden"
      navigationTitle="搜索"
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: props.detailPresented,
        onChanged: props.onDetailPresentedChange,
        content: props.detailContent,
      }}
      toolbar={{
        cancellationAction: <Button title="关闭" action={props.onClose} />,
      }}>
      <HStack spacing={8} padding={{ horizontal: 16, vertical: 12 }}
        background="white" clipShape="capsule"
        shadow={{ color: "rgba(244,63,110,0.18)", radius: 8, x: 0, y: 2 }}>
        <Image systemName="magnifyingglass" foregroundStyle={ACCENT} />
        <TextField title="搜索" prompt="搜索短剧…"
          value={props.keyword} onChanged={props.onKeywordChange}
          onSubmit={props.onSearch} />
        {props.keyword
          ? <Button buttonStyle="plain" accessibilityLabel="清除"
              action={() => props.onKeywordChange("")}>
              <Image systemName="xmark.circle.fill" foregroundStyle="tertiaryLabel" />
            </Button>
          : null}
        <Button buttonStyle="plain" action={props.onSearch}>
          <Text font="subheadline" foregroundStyle="white"
            padding={{ horizontal: 14, vertical: 6 }}
            background={ACCENT} clipShape="capsule">搜索</Text>
        </Button>
      </HStack>
      <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <LazyVStack alignment="leading" spacing={14}
          padding={{ top: 10, leading: 12, trailing: 12, bottom: 40 }}>
          {!props.searched && props.history.length
            ? <VStack alignment="leading" spacing={10}>
                <Text font="headline">搜索历史</Text>
                {[0, 4, 8].map(start =>
                  <HStack key={start} spacing={8}>
                    {props.history.slice(start, start + 4).map(word =>
                      <Button key={word} buttonStyle="plain"
                        action={() => props.onPickHistory(word)}>
                        <Text font="footnote" padding={{ horizontal: 12, vertical: 6 }}
                          background="rgba(255,255,255,0.85)" clipShape="capsule">
                          {word}
                        </Text>
                      </Button>)}
                  </HStack>)}
              </VStack>
            : null}
          <StateView loading={props.loading} error={props.error}
            empty={props.searched && !props.items.length}
            onRetry={props.onRetry} />
          {props.items.length
            ? <GridRows items={props.items} cols={3} loader={props.loader}
                onOpen={props.onOpenItem} />
            : null}
          <LoadMoreFooter loading={props.loading} error={props.error}
            hasMore={props.hasMore} showEnded={false}
            onLoadMore={props.onLoadMore} onVisible={props.onLoadMoreVisible} />
        </LazyVStack>
      </ScrollView>
    </VStack>
  </NavigationStack>
}
