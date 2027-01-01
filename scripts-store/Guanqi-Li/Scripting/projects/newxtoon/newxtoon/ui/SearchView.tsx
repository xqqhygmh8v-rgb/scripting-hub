// ui/SearchView.tsx — UI 层：搜索 tab，按网站搜索浮层来：
// 圆角搜索条 + 最近搜索 + 推荐类型；搜索后展示结果网格，未搜索时展示热门作品。

import {
  Button,
  FlowLayout,
  HStack,
  Image,
  ProgressView,
  ScrollView,
  Spacer,
  Text,
  TextField,
  VStack,
  useState,
} from "scripting"
import { DEFAULT_PARAMS, useComicFeed } from "../app/use-comic-feed"
import { Library } from "../services/library"
import { ROOT_TOP_INSET, RootShell } from "./chrome"
import { ComicGrid } from "./ComicGrid"

const RECOMMENDED_GENRES = ["로맨스", "판타지", "액션", "드라마", "무협"]
const GENRE_LABELS: Record<string, string> = {
  로맨스: "#恋爱",
  판타지: "#奇幻",
  액션: "#动作",
  드라마: "#剧情",
  무협: "#武侠",
}

export function SearchView() {
  const feed = useComicFeed({ ...DEFAULT_PARAMS, sort: "popular" })
  const [keyword, setKeyword] = useState("")
  const [recent, setRecent] = useState<string[]>(() => Library.recentSearches())
  const searching = feed.params.query.trim().length > 0

  function hideKeyboard() {
    try {
      ;(globalThis as any).Keyboard?.hide()
    } catch {
      // 收键盘失败不影响搜索
    }
  }

  function search(word: string) {
    hideKeyboard()
    const query = word.trim()
    if (!query) return
    setKeyword(query)
    Library.recordSearch(query)
    setRecent(Library.recentSearches())
    feed.reload({ ...DEFAULT_PARAMS, query })
  }

  function searchGenre(genre: string) {
    hideKeyboard()
    const option = feed.filters.genres.find((item) => item.label === genre)
    if (!option) return
    feed.reload({ ...DEFAULT_PARAMS, genre: option.value, sort: "popular" })
  }

  function clear() {
    setKeyword("")
    feed.reload({ ...DEFAULT_PARAMS, sort: "popular" })
  }

  return (
    <RootShell title="搜索">
    <ScrollView scrollDismissesKeyboard="immediately">
      <VStack alignment="leading" spacing={14} padding={{ horizontal: 16, top: ROOT_TOP_INSET, bottom: 78 }} frame={{ maxWidth: "infinity", minHeight: 700, alignment: "topLeading" }} contentShape="rect" onTapGesture={hideKeyboard}>
        <HStack
          spacing={8}
          padding={{ horizontal: 12, vertical: 10 }}
          background={{
            style: "secondarySystemBackground",
            shape: { type: "capsule" },
          }}
        >
          <Image systemName="magnifyingglass" foregroundStyle="secondaryLabel" />
          <TextField
            title="搜索作品、作者、平台"
            value={keyword}
            onChanged={(value: string) => {
              setKeyword(value)
              if (!value.trim() && searching) clear()
            }}
            onSubmit={() => search(keyword)}
            onBlur={hideKeyboard}
            submitLabel="search"
            autocorrectionDisabled
            frame={{ maxWidth: "infinity" }}
          />
          {keyword ? (
            <Button accessibilityLabel="清除" buttonStyle="plain" action={clear}>
              <Image systemName="xmark.circle.fill" foregroundStyle="tertiaryLabel" />
            </Button>
          ) : null}
        </HStack>

        {!searching && recent.length > 0 ? (
          <VStack alignment="leading" spacing={10}>
            <HStack>
              <Text font="headline">最近搜索</Text>
              <Spacer />
              <Button
                buttonStyle="plain"
                action={() => {
                  Library.clearSearches()
                  setRecent([])
                }}
              >
                <Text font="caption" foregroundStyle="secondaryLabel">
                  全部删除
                </Text>
              </Button>
            </HStack>
            <FlowLayout spacing={8}>
              {recent.map((word) => (
                <Button key={word} buttonStyle="plain" action={() => search(word)}>
                  <Text
                    font="subheadline"
                    lineLimit={1}
                    fixedSize={{ horizontal: true, vertical: false }}
                    padding={{ horizontal: 14, vertical: 7 }}
                    background={{
                      style: "secondarySystemBackground",
                      shape: { type: "capsule" },
                    }}
                  >
                    {word}
                  </Text>
                </Button>
              ))}
            </FlowLayout>
          </VStack>
        ) : null}

        {!searching ? (
          <VStack alignment="leading" spacing={10}>
            <Text font="headline">推荐类型</Text>
            <FlowLayout spacing={8}>
              {RECOMMENDED_GENRES.map((genre) => (
                <Button key={genre} buttonStyle="plain" action={() => searchGenre(genre)}>
                  <Text
                    font="subheadline"
                    lineLimit={1}
                    fixedSize={{ horizontal: true, vertical: false }}
                    padding={{ horizontal: 14, vertical: 7 }}
                    background={{
                      style: "secondarySystemBackground",
                      shape: { type: "capsule" },
                    }}
                  >
                    {GENRE_LABELS[genre]}
                  </Text>
                </Button>
              ))}
            </FlowLayout>
          </VStack>
        ) : null}

        <Text font="headline">
          {searching ? `「${feed.params.query}」的结果` : "热门作品"}
        </Text>
        {!feed.loading && feed.comics.length === 0 && !feed.error ? (
          <Text font="subheadline" foregroundStyle="secondaryLabel">
            没有找到作品，换个关键词试试
          </Text>
        ) : (
          <ComicGrid comics={feed.comics} onReachEnd={feed.loadMore} />
        )}

        {feed.loading ? (
          <HStack spacing={12}>
            <ProgressView progressViewStyle="circular" />
            <Text>加载中…</Text>
          </HStack>
        ) : null}
        {feed.error ? (
          <VStack alignment="leading" spacing={8}>
            <Text>{feed.error}</Text>
            <Button title="重试" action={feed.retry} />
          </VStack>
        ) : null}
      </VStack>
    </ScrollView>
    </RootShell>
  )
}
