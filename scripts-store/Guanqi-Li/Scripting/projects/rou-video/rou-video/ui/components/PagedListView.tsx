// UI layer: paged-list rendering. Pagination state and fetching are
// scheduled by app/use-paged-list.ts; this view only renders the
// items it is given and reports retry / load-more / open intents.

import { Button, LazyVStack, ScrollView, Text, VStack } from "scripting"
import type { Item } from "../../domain/types"
import { ACCENT, BG } from "../theme"
import { GridRows } from "./Cards"
import { StateView } from "./StateView"

export function PagedListView({ header, items, cols, loading, error, hasMore,
  onRetry, onLoadMore, onOpen }: {
  header?: unknown
  items: Item[]
  cols: number
  loading: boolean
  error: string
  hasMore: boolean
  onRetry: () => void
  onLoadMore: () => void
  onOpen: (item: Item) => void
}) {
  // header（分类 chip + 排序/状态行）放在滚动区内随列表一起滚动
  // （用户不要固定表头）。header 容器垫页面底色并抬到卡片层之上
  // （视觉不变），避免排序行点击漏到下面卡片。
  return <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
    <LazyVStack alignment="leading" spacing={14}
      padding={{ top: 10, bottom: 40 }}>
      {header
        ? <VStack alignment="leading" spacing={0} background={BG} zIndex={1}
            frame={{ maxWidth: "infinity", alignment: "leading" }}>
            {header as never}
          </VStack>
        : null}
      <VStack alignment="leading" spacing={14} padding={{ horizontal: 12 }}>
        <StateView loading={loading} error={error}
          empty={!items.length} onRetry={onRetry} />
        {items.length
          ? <GridRows items={items} cols={cols} onOpen={onOpen} />
          : null}
        {hasMore
          ? <Button buttonStyle="plain" action={onLoadMore}>
              <Text font="footnote"
                foregroundStyle={error ? ACCENT : "secondaryLabel"}
                padding={10}
                frame={{ maxWidth: "infinity", alignment: "center" }}
                onScrollVisibilityChange={{
                  threshold: 0.1,
                  onChanged: (visible: boolean) => {
                    if (visible && !error && !loading) onLoadMore()
                  },
                }}>
                {loading ? "加载中…"
                  : error ? "加载失败，点按重试" : "加载更多"}
              </Text>
            </Button>
          : items.length
            ? <Text font="footnote" foregroundStyle="secondaryLabel" padding={10}
                frame={{ maxWidth: "infinity", alignment: "center" }}>
                已经到底了
              </Text>
            : null}
      </VStack>
    </LazyVStack>
  </ScrollView>
}
