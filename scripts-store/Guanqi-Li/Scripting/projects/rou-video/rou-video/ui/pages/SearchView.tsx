// UI layer: search page rendering （无历史；热门搜索 + 本周热门，
// 搜索结果列表由容器以 results 元素传入）.

import {
  Button, HStack, Image, LazyVStack, ScrollView, Text, TextField, VStack,
} from "scripting"
import type { Item } from "../../domain/types"
import { GridRows } from "../components/Cards"
import { StateView } from "../components/StateView"
import { ACCENT } from "../theme"

export function SearchView({ keyword, searching, hot, weekly, homeLoading,
  homeError, results, onKeywordChange, onSubmit, onSubmitWord, onClear,
  onRetryHome, onOpen,
  pushPresented, onPushPresentedChange, pushContent }: {
  keyword: string
  searching: boolean
  hot: string[]
  weekly: Item[]
  homeLoading: boolean
  homeError: string
  results: unknown
  onKeywordChange: (value: string) => void
  onSubmit: () => void
  onSubmitWord: (word: string) => void
  onClear: () => void
  onRetryHome: () => void
  onOpen: (item: Item) => void
  pushPresented: boolean
  onPushPresentedChange: (presented: boolean) => void
  pushContent: unknown
}) {
  return <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
      navigationDestination={{
        isPresented: pushPresented,
        onChanged: onPushPresentedChange,
        content: pushContent,
      }}>
    <HStack spacing={8} padding={{ horizontal: 12, vertical: 10 }}>
      <HStack spacing={8} padding={{ horizontal: 12, vertical: 8 }}
        background="rgba(120,120,128,0.12)" clipShape="capsule">
        <Image systemName="magnifyingglass" foregroundStyle="secondaryLabel" />
        <TextField title="搜索" prompt="搜索影片、剧集、标签"
          value={keyword} onChanged={onKeywordChange}
          onSubmit={onSubmit} />
        {keyword
          ? <Button buttonStyle="plain" accessibilityLabel="清除"
              action={onClear}>
              <Image systemName="xmark.circle.fill" foregroundStyle="tertiaryLabel" />
            </Button>
          : null}
      </HStack>
      <Button buttonStyle="plain" action={onSubmit}>
        <Text font="subheadline" foregroundStyle="white"
          padding={{ horizontal: 14, vertical: 8 }}
          background={ACCENT} clipShape="capsule">搜索</Text>
      </Button>
    </HStack>
    {searching
      ? results as never
      : <ScrollView frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
          <LazyVStack alignment="leading" spacing={18}
            padding={{ top: 8, leading: 12, trailing: 12, bottom: 40 }}>
            <StateView loading={homeLoading} error={homeError}
              empty={!hot.length && !weekly.length}
              onRetry={onRetryHome} />
            {hot.length
              ? <VStack alignment="leading" spacing={10}>
                  <Text font="headline">热门搜索</Text>
                  {[0, 1].map(row =>
                    <HStack key={row} spacing={8}>
                      {hot.slice(row * 5, row * 5 + 5).map((word, index) =>
                        <Button key={word} buttonStyle="plain"
                          action={() => onSubmitWord(word)}>
                          <Text font="footnote" padding={{ horizontal: 10, vertical: 6 }}
                            background="rgba(120,120,128,0.12)" clipShape="capsule">
                            {`${String(row * 5 + index + 1).padStart(2, "0")} ${word}`}
                          </Text>
                        </Button>)}
                    </HStack>)}
                </VStack>
              : null}
            {weekly.length
              ? <VStack alignment="leading" spacing={10}>
                  <Text font="headline">本周热门</Text>
                  <GridRows items={weekly} cols={2} onOpen={onOpen} />
                </VStack>
              : null}
          </LazyVStack>
        </ScrollView>}
  </VStack>
}
