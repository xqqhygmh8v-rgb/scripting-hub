import {
  Button,
  GridItem,
  HStack,
  LazyVGrid,
  ProgressView,
  ScrollView,
  Spacer,
  Text,
  TextField,
  VStack,
  useEffect,
  useRef,
  useState,
} from "scripting"
import { moduleManager } from "../core/moduleManager"
import { appStore } from "../core/store"
import { matchesDramaTag, normalizeTagText } from "../core/tags"
import { CARD_SIZE_RANGES, type Drama } from "../core/types"
import { DetailView } from "./DetailView"
import { PosterCard } from "./PosterCard"

export function SearchView({
  sourceId,
  initialTag = "",
  seedDrama = null,
}: {
  sourceId: string
  initialTag?: string
  seedDrama?: Drama | null
}) {
  const [initialTagValue] = useState(initialTag.trim())
  const [query, setQuery] = useState(initialTagValue)
  const [results, setResults] = useState<Drama[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [recent, setRecent] = useState<string[]>(appStore.settings.recentSearches)
  const [cardSize, setCardSize] = useState(appStore.settings.cardSize || "default")
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [selectedDrama, setSelectedDrama] = useState<Drama | null>(null)
  const [category, setCategory] = useState("")
  const [tag, setTag] = useState(initialTagValue)
  const [tagLimited, setTagLimited] = useState(false)
  const tagTopicRef = useRef<string | null | undefined>(undefined)
  const seedRef = useRef<Drama | null>(seedDrama)
  const searchSeqRef = useRef(0)

  const modInfo = moduleManager.getModule(sourceId)
  const searchCategories = modInfo?.manifest.searchCategories || []
  const blurMode = appStore.settings.coverBlurMode
  const blurred = blurMode === "all" || (blurMode === "adult" && !!modInfo?.manifest.adult)

  useEffect(() => {
    return appStore.subscribe(() => {
      setRecent(appStore.settings.recentSearches)
      setCardSize(appStore.settings.cardSize || "default")
    })
  }, [])

  useEffect(() => {
    const trimmed = query.trim()
    if (tag || !trimmed || !moduleManager.hasCapability(sourceId, "suggestions")) {
      setSuggestions([])
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      moduleManager
        .suggestions(sourceId, trimmed)
        .then((items) => {
          if (!cancelled) setSuggestions(items)
        })
        .catch(() => {
          if (!cancelled) setSuggestions([])
        })
    }, 280)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, sourceId, tag])

  const runSearch = async (kw: string, targetPage = 1, cat = category) => {
    const q = kw.trim()
    if (!q) return
    const seq = ++searchSeqRef.current
    setQuery(q)
    setLoading(true)
    setErrorMsg(null)
    setHasSearched(true)
    if (targetPage === 1) {
      setSuggestions([])
      appStore.addRecentSearch(q)
    }
    try {
      const res = await moduleManager.search(sourceId, targetPage, q, cat || undefined)
      if (seq !== searchSeqRef.current) return
      if (targetPage === 1) {
        setResults(res.items || [])
      } else {
        setResults((prev) => [...prev, ...(res.items || [])])
      }
      setPage(targetPage)
      setHasMore(!!res.hasMore)
      if (res.warning) setErrorMsg(res.warning)
    } catch (err) {
      if (seq !== searchSeqRef.current) return
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      if (seq === searchSeqRef.current) setLoading(false)
    }
  }

  const runTagSearch = async (targetPage = 1) => {
    const t = tag.trim()
    const key = normalizeTagText(t)
    if (!key) return
    const seq = ++searchSeqRef.current
    setQuery(t)
    setLoading(true)
    setErrorMsg(null)
    setHasSearched(true)
    if (targetPage === 1) setSuggestions([])
    try {
      let topicId = tagTopicRef.current
      if (topicId === undefined) {
        try {
          const cats = await moduleManager.categories(sourceId, false)
          const found = cats.find((c) => c.id.startsWith("tag:") && normalizeTagText(c.name) === key)
          topicId = found?.id ?? null
        } catch {
          topicId = null
        }
        tagTopicRef.current = topicId
        if (seq !== searchSeqRef.current) return
      }
      if (topicId) {
        setTagLimited(false)
        const res = await moduleManager.catalogPage(sourceId, targetPage, topicId)
        if (seq !== searchSeqRef.current) return
        if (targetPage === 1) {
          setResults(res.items || [])
        } else {
          setResults((prev) => {
            const seen = new Set(prev.map((d) => d.id))
            return [...prev, ...(res.items || []).filter((d) => !seen.has(d.id))]
          })
        }
        setPage(targetPage)
        setHasMore(!!res.hasMore)
        if (res.warning) setErrorMsg(res.warning)
        return
      }
      setTagLimited(true)
      let res: { items?: Drama[]; hasMore?: boolean; warning?: string } | null = null
      let failure: unknown = null
      try {
        res = await moduleManager.search(sourceId, targetPage, t)
      } catch (err) {
        failure = err
      }
      if (seq !== searchSeqRef.current) return
      if (!res) {
        if (targetPage > 1) throw failure
        const local = localTagMatches(t)
        if (local.length === 0) throw failure
        setResults(local)
        setPage(1)
        setHasMore(false)
        setErrorMsg("标签检索暂不可用，已显示本地同标签剧集")
        return
      }
      const matched = (res.items || []).filter((d) => matchesDramaTag(d, t))
      if (targetPage === 1) {
        const seen = new Set<string>()
        const combined: Drama[] = []
        for (const item of [...localTagMatches(t), ...matched]) {
          if (seen.has(item.id)) continue
          seen.add(item.id)
          combined.push(item)
        }
        setResults(combined)
      } else {
        setResults((prev) => {
          const seen = new Set(prev.map((d) => d.id))
          return [...prev, ...matched.filter((d) => !seen.has(d.id))]
        })
      }
      setPage(targetPage)
      setHasMore(!!res.hasMore)
      if (res.warning) setErrorMsg(res.warning)
    } catch (err) {
      if (seq !== searchSeqRef.current) return
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      if (seq === searchSeqRef.current) setLoading(false)
    }
  }

  const localTagMatches = (t: string): Drama[] => {
    const out: Drama[] = []
    const seen = new Set<string>()
    const seed = seedRef.current
    if (seed && (seed.source || seed.id.split(":")[0]) === sourceId && matchesDramaTag(seed, t)) {
      seen.add(seed.id)
      out.push(seed)
    }
    for (const item of moduleManager.cachedDramas(sourceId)) {
      if (seen.has(item.id)) continue
      if (!matchesDramaTag(item, t)) continue
      seen.add(item.id)
      out.push(item)
    }
    return out
  }

  const submitSearch = (kw: string) => {
    const q = kw.trim()
    if (!q) return
    if (tag && normalizeTagText(q) === normalizeTagText(tag)) {
      void runTagSearch(1)
      return
    }
    if (tag) {
      setTag("")
      setTagLimited(false)
      tagTopicRef.current = undefined
    }
    void runSearch(q, 1)
  }

  useEffect(() => {
    if (initialTagValue) void runTagSearch(1)
  }, [])

  const cardRange = CARD_SIZE_RANGES[cardSize] || CARD_SIZE_RANGES.default
  const columns: GridItem[] = [
    { size: { type: "adaptive", min: cardRange.min, max: cardRange.max }, spacing: 12, alignment: "top" },
  ]

  return (
    <ScrollView
      navigationTitle={`搜索 · ${modInfo?.manifest.name || sourceId}`}
      navigationBarTitleDisplayMode="inline"
      navigationDestination={{
        isPresented: selectedDrama !== null,
        onChanged: (presented) => {
          if (!presented) setSelectedDrama(null)
        },
        content: selectedDrama ? <DetailView initialDrama={selectedDrama} /> : <VStack />,
      }}
    >
      <VStack alignment="leading" spacing={14} padding={16}>
        <HStack spacing={8}>
          <TextField
            title="搜索关键词"
            prompt="输入剧名、演员或关键词"
            value={query}
            onChanged={setQuery}
            textFieldStyle="roundedBorder"
            submitLabel="search"
            onSubmit={() => submitSearch(query)}
          />
          <Button
            title="搜索"
            buttonStyle="borderedProminent"
            action={() => submitSearch(query)}
          />
        </HStack>

        {tag ? (
          <VStack alignment="leading" spacing={4}>
            <HStack spacing={8}>
              <Text font={13} bold foregroundStyle="secondaryLabel">
                {`标签：${tag}`}
              </Text>
              <Button
                title="移除标签"
                controlSize="small"
                buttonStyle="bordered"
                action={() => {
                  setTag("")
                  setTagLimited(false)
                  tagTopicRef.current = undefined
                  if (query.trim()) void runSearch(query, 1)
                }}
              />
            </HStack>
            {tagLimited ? (
              <Text font={11} foregroundStyle="tertiaryLabel">
                当前显示已加载内容中的同标签剧集
              </Text>
            ) : null}
          </VStack>
        ) : null}

        {!tag && searchCategories.length > 0 ? (
          <VStack alignment="leading" spacing={6}>
            <Text font={13} bold foregroundStyle="secondaryLabel">
              搜索分类
            </Text>
            <ScrollView axes="horizontal" scrollIndicator="hidden">
              <HStack spacing={8}>
                <Button
                  title="全部"
                  buttonStyle={category === "" ? "borderedProminent" : "bordered"}
                  controlSize="small"
                  action={() => {
                    setCategory("")
                    if (query.trim() && hasSearched) void runSearch(query, 1, "")
                  }}
                />
                {searchCategories.map((cat) => (
                  <Button
                    key={cat.id}
                    title={cat.name}
                    buttonStyle={category === cat.id ? "borderedProminent" : "bordered"}
                    controlSize="small"
                    action={() => {
                      setCategory(cat.id)
                      if (query.trim() && hasSearched) void runSearch(query, 1, cat.id)
                    }}
                  />
                ))}
              </HStack>
            </ScrollView>
          </VStack>
        ) : null}

        {suggestions.length > 0 && results.length === 0 ? (
          <VStack alignment="leading" spacing={8}>
            <Text font={13} bold foregroundStyle="secondaryLabel">
              搜索联想
            </Text>
            <ScrollView axes="horizontal" scrollIndicator="hidden">
              <HStack spacing={8}>
                {suggestions.map((item) => (
                  <Button
                    key={item}
                    title={item}
                    buttonStyle="bordered"
                    controlSize="small"
                    action={() => submitSearch(item)}
                  />
                ))}
              </HStack>
            </ScrollView>
          </VStack>
        ) : null}

        {recent.length > 0 && results.length === 0 ? (
          <VStack alignment="leading" spacing={8}>
            <HStack>
              <Text font={13} bold foregroundStyle="secondaryLabel">
                最近搜索
              </Text>
              <Spacer />
              <Button
                title="清空"
                controlSize="small"
                action={() => appStore.clearRecentSearches()}
              />
            </HStack>
            <ScrollView axes="horizontal" scrollIndicator="hidden">
              <HStack spacing={8}>
                {recent.map((item) => (
                  <Button
                    key={item}
                    title={item}
                    buttonStyle="bordered"
                    controlSize="small"
                    action={() => submitSearch(item)}
                  />
                ))}
              </HStack>
            </ScrollView>
          </VStack>
        ) : null}

        {loading && results.length === 0 ? (
          <HStack spacing={8} padding={{ vertical: 20 }}>
            <ProgressView />
            <Text font={13} foregroundStyle="secondaryLabel">
              搜索中…
            </Text>
          </HStack>
        ) : null}

        {errorMsg ? (
          <Text font={13} foregroundStyle="systemOrange">
            {errorMsg}
          </Text>
        ) : null}

        {results.length > 0 ? (
          <VStack spacing={12}>
            <LazyVGrid columns={columns} spacing={14} alignment="leading">
              {results.map((item) => (
                <Button
                  key={item.id}
                  buttonStyle="plain"
                  action={() => setSelectedDrama(item)}
                >
                  <PosterCard drama={item} blurred={blurred} />
                </Button>
              ))}
            </LazyVGrid>

            {hasMore ? (
              <Button
                title={loading ? "加载中…" : "加载更多"}
                buttonStyle="bordered"
                disabled={loading}
                action={() =>
                  tag ? void runTagSearch(page + 1) : void runSearch(query, page + 1, category)
                }
              />
            ) : null}
          </VStack>
        ) : !loading && hasSearched ? (
          <VStack spacing={12}>
            <Text font={13} foregroundStyle="secondaryLabel">
              {tag ? "未找到同标签剧集" : "未找到相关结果"}
            </Text>
            {hasMore ? (
              <Button
                title="加载更多"
                buttonStyle="bordered"
                disabled={loading}
                action={() => (tag ? void runTagSearch(page + 1) : void runSearch(query, page + 1, category))}
              />
            ) : null}
          </VStack>
        ) : !loading && query.trim() ? (
          <Text font={13} foregroundStyle="secondaryLabel">
            按回车或点击搜索查看结果
          </Text>
        ) : null}
      </VStack>
    </ScrollView>
  )
}
