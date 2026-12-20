// ============================================================
// SourceBrowseView — 来源浏览
// listing 切换 + 搜索（防抖 + 过期请求丢弃）+ 分页
// ============================================================

import {
  Button,
  HStack,
  Image,
  Label,
  List,
  Menu,
  NavigationLink,
  ScrollView,
  Section,
  Spacer,
  Text,
  TextField,
  Toggle,
  Toolbar,
  ToolbarItem,
  VStack,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "scripting"
import { Listing, Manga, MangaStatus, SourceFilter, SourceFilterValue } from "../types/index"
import { Source } from "../sources/Source"
import { MangaListRow } from "../components/MangaListRow"
import { addSavedSearch, deleteSavedSearch, getSavedSearches, SavedSearch } from "../utils/savedSearch"
import { RemoteImage } from "../utils/RemoteImage"
import { MangaDetailView } from "./MangaDetailView"
import { EmptyState, ErrorState, LoadingState } from "../components/UI"
import { ACCENT, HAS_LIQUID_GLASS, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"
import { subscribeSourceSettingsChanged } from "../utils/sourceSettings"
import { getCachedHome, saveCachedHome } from "../utils/homeCache"
import { SourceSettingsView } from "./SourceSettingsView"

function SourceToolbarIcon({ systemName }: { systemName: string }) {
  const shape = { type: "capsule", style: "continuous" } as const
  return (
    <HStack
      alignment="center"
      frame={{ width: 36, height: 36 }}
      glassEffect={
        HAS_LIQUID_GLASS
          ? { glass: UIGlass.clear().interactive(true), shape }
          : undefined
      }
      background={HAS_LIQUID_GLASS ? undefined : "rgba(118,118,128,0.16)"}
      clipShape={HAS_LIQUID_GLASS ? undefined : shape}
      contentShape="rect"
    >
      <Image systemName={systemName} font={16} fontWeight="semibold" foregroundStyle="label" />
    </HStack>
  )
}

function statusText(status: MangaStatus): string {
  switch (status) {
    case MangaStatus.Completed:
      return "完结"
    case MangaStatus.Ongoing:
      return "连载"
    case MangaStatus.Hiatus:
      return "停更"
    case MangaStatus.Cancelled:
      return "已弃"
    default:
      return ""
  }
}

function rowMeta(manga: Manga): string {
  const parts: string[] = []
  const st = statusText(manga.status)
  if (st) parts.push(st)
  if (manga.authors && manga.authors.length > 0) parts.push(manga.authors.slice(0, 1).join(""))
  if (manga.tags && manga.tags.length > 0) parts.push(manga.tags.slice(0, 2).join(" · "))
  return parts.join(" · ")
}

function HomeMangaCard({
  sourceKey,
  mangaKey,
  title,
  coverUrl,
  width,
  height,
}: {
  sourceKey: string
  mangaKey: string
  title: string
  coverUrl?: string
  width: number
  height: number
}) {
  return (
    <NavigationLink
      destination={
        <MangaDetailView
          sourceKey={sourceKey}
          mangaKey={mangaKey}
          preloadedTitle={title}
          preloadedCover={coverUrl}
        />
      }
    >
      <VStack alignment="leading" spacing={4} frame={{ width }}>
        <RemoteImage
          url={coverUrl}
          sourceKey={sourceKey}
          width={width}
          height={height}
          cornerRadius={8}
          fallbackText={title}
        />
        <Text font="caption" lineLimit={2} frame={{ width, alignment: "leading" }}>
          {title || "未知"}
        </Text>
      </VStack>
    </NavigationLink>
  )
}

export function SourceBrowseView({
  source,
  navigationTitle,
  toolbar,
  largeTitle = false,
  showSettingsEntry = true,
}: {
  source: Source
  navigationTitle?: string
  toolbar?: any
  largeTitle?: boolean
  showSettingsEntry?: boolean
}) {
  const listings = useMemo(() => source.getListings(), [source])
  const listingKey = (listing: Listing) => listing.id || listing.name
  const [selectedListingKey, setSelectedListingKey] = useState<string>(() => {
    const first = source.getListings()[0]
    return first ? listingKey(first) : ""
  })
  const selectedListing = useMemo(() => {
    if (listings.length === 0) return null
    return listings.find((listing) => listingKey(listing) === selectedListingKey) || listings[0]
  }, [listings, selectedListingKey])
  const currentListingKey = selectedListing ? listingKey(selectedListing) : ""
  const [mangaList, setMangaList] = useState<Manga[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [page, setPage] = useState(1)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [reloadTick, setReloadTick] = useState(0)
  const [filters, setFilters] = useState<SourceFilter[]>([])
  const [filterState, setFilterState] = useState<Record<string, any>>({})
  const [filtersExpanded, setFiltersExpanded] = useState(false)
  const [filterSearch, setFilterSearch] = useState<{ title: string; values: SourceFilterValue[] } | null>(null)
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() => getSavedSearches(source.id))
  const [home, setHome] = useState<any | null>(() => getCachedHome(source.id))
  const homeSourceRef = useRef<string>("")

  useEffect(() => {
    return subscribeSourceSettingsChanged((sourceId) => {
      if (sourceId === source.id) setReloadTick((t) => t + 1)
    })
  }, [source.id])

  const effectiveToolbar = useMemo(() => {
    if (toolbar) return toolbar
    if (!showSettingsEntry) return undefined
    return (
      <Toolbar>
        <ToolbarItem placement="topBarTrailing">
          <NavigationLink
            destination={<SourceSettingsView sourceId={source.id} />}
            accessibilityLabel="源设置"
          >
            <SourceToolbarIcon systemName="gear" />
          </NavigationLink>
        </ToolbarItem>
      </Toolbar>
    )
  }, [toolbar, source.id, showSettingsEntry])

  const [query, setQuery] = useState("")
  const [searchPresented, setSearchPresented] = useState(false)
  const [searchResults, setSearchResults] = useState<Manga[]>([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState("")
  const [searchPage, setSearchPage] = useState(1)
  const [searchHasMore, setSearchHasMore] = useState(false)
  const [searchRetryTick, setSearchRetryTick] = useState(0)

  const listingSeq = useRef(0)
  const searchSeq = useRef(0)

  useEffect(() => {
    if (listings.length === 0) {
      if (selectedListingKey !== "") setSelectedListingKey("")
      setSearchPresented(true)
      return
    }
    if (!listings.some((listing) => listingKey(listing) === selectedListingKey)) {
      setSelectedListingKey(listingKey(listings[0]))
    }
  }, [listings, selectedListingKey])

  useEffect(() => {
    if (!selectedListing) return
    let alive = true
    const seq = ++listingSeq.current
    setLoading(true)
    setError("")
    ;(async () => {
      try {
        const result = await source.getMangaListing(selectedListing, 1)
        if (!alive || seq !== listingSeq.current) return
        setMangaList(result.manga)
        setPage(1)
        setHasNextPage(result.hasNextPage)
      } catch (e: any) {
        if (!alive || seq !== listingSeq.current) return
        setError(String(e?.message || e || "加载失败"))
        setMangaList([])
        setHasNextPage(false)
      } finally {
        if (alive && seq === listingSeq.current) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [source, currentListingKey, reloadTick])

  useEffect(() => {
    let alive = true
    setFilters([])
    setFilterState({})
    ;(async () => {
      try {
        if (typeof (source as any).getSourceFilters === "function") {
          const list = await (source as any).getSourceFilters()
          if (alive && Array.isArray(list)) setFilters(list)
        }
      } catch {
        // 过滤器不可用时忽略
      }
    })()
    return () => {
      alive = false
    }
  }, [source, reloadTick])

  useEffect(() => {
    const sourceId = source.id
    const sourceChanged = homeSourceRef.current !== sourceId
    homeSourceRef.current = sourceId
    let alive = true
    const cached = getCachedHome(sourceId)
    if (cached) setHome(cached)
    else if (sourceChanged) setHome(null)
    ;(async () => {
      const tryFetch = async (): Promise<any | null> => {
        try {
          if (typeof (source as any).getHome !== "function") return null
          const layout = await (source as any).getHome()
          return layout && Array.isArray(layout.components) && layout.components.length > 0
            ? layout
            : null
        } catch {
          return null
        }
      }
      let layout = await tryFetch()
      if (!layout && alive) {
        await new Promise<void>((resolve) => setTimeout(() => resolve(), 400))
        if (alive) layout = await tryFetch()
      }
      if (!alive) return
      if (layout) {
        saveCachedHome(sourceId, layout)
        setHome(layout)
      } else if (!cached) {
        setHome(null)
      }
    })()
    return () => {
      alive = false
    }
  }, [source, reloadTick])

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters])
  const filterSignature = useMemo(() => JSON.stringify(filterState), [filterState])

  function buildFilterValues(stateOverride?: Record<string, any>): SourceFilterValue[] {
    const state = stateOverride || filterState
    const out: SourceFilterValue[] = []
    for (const f of filters) {
      if (!f.id || f.kind === "note") continue
      const st = state[f.id]
      if (f.kind === "text") {
        out.push({ kind: "text", id: f.id, value: String(st != null ? st : f.default != null ? f.default : "") })
      } else if (f.kind === "sort") {
        const cur = st || f.sortDefault || { index: 0, ascending: true }
        out.push({ kind: "sort", id: f.id, index: Number(cur.index) || 0, ascending: !!cur.ascending })
      } else if (f.kind === "check") {
        out.push({ kind: "check", id: f.id, value: st != null ? Number(st) : f.default ? 1 : 0 })
      } else if (f.kind === "select") {
        const opts = f.options || []
        const val = st != null ? String(st) : f.default != null ? String(f.default) : opts.length > 0 ? opts[0] : ""
        out.push({ kind: "select", id: f.id, value: val })
      } else if (f.kind === "multi-select") {
        const cur = st || { included: f.defaultIncluded || [], excluded: f.defaultExcluded || [] }
        out.push({
          kind: "multi-select",
          id: f.id,
          included: (cur.included || []).map(String),
          excluded: (cur.excluded || []).map(String),
        })
      } else if (f.kind === "range") {
        const cur = st || {}
        out.push({
          kind: "range",
          id: f.id,
          from: cur.from != null && cur.from !== "" ? Number(cur.from) : null,
          to: cur.to != null && cur.to !== "" ? Number(cur.to) : null,
        })
      }
    }
    return out
  }

  function applyFilterSearch(title: string = "筛选") {
    setQuery("")
    setFilterSearch({ title, values: buildFilterValues() })
    setFiltersExpanded(false)
  }

  async function saveCurrentSearch() {
    const name = await Dialog.prompt({
      title: "保存当前搜索",
      message: "保存当前关键字与筛选条件",
      placeholder: "搜索名称",
      confirmLabel: "保存",
      cancelLabel: "取消",
    })
    if (!name || !name.trim()) return
    addSavedSearch(source.id, name.trim(), query, filterState)
    setSavedSearches(getSavedSearches(source.id))
  }

  function applySavedSearch(s: SavedSearch) {
    setQuery(s.query || "")
    setFilterState(s.filters ? { ...s.filters } : {})
    setFiltersExpanded(false)
    if ((s.query || "").trim()) {
      setSearchPresented(true)
    } else {
      setFilterSearch({ title: s.name, values: buildFilterValues(s.filters || {}) })
    }
  }

  useEffect(() => {
    const q = query.trim()
    if (!q) {
      if (!filterSearch) {
        setSearchResults([])
        setSearching(false)
        setSearchError("")
      }
      return
    }
    let alive = true
    const seq = ++searchSeq.current
    setSearching(true)
    setSearchError("")
    const timer = setTimeout(() => {
      ;(async () => {
        try {
          const result = await source.searchManga(q, 1, buildFilterValues())
          if (!alive || seq !== searchSeq.current) return
          setSearchResults(result.manga)
          setSearchPage(1)
          setSearchHasMore(result.hasNextPage)
        } catch (e: any) {
          if (!alive || seq !== searchSeq.current) return
          setSearchError(String(e?.message || e || "搜索失败"))
          setSearchResults([])
          setSearchHasMore(false)
        } finally {
          if (alive && seq === searchSeq.current) setSearching(false)
        }
      })()
    }, 450)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query, source, searchRetryTick, filtersKey, filterSignature, filterSearch != null])

  useEffect(() => {
    if (!filterSearch || query.trim().length > 0) return
    let alive = true
    const seq = ++searchSeq.current
    setSearching(true)
    setSearchError("")
    ;(async () => {
      try {
        const result = await source.searchManga("", 1, filterSearch.values)
        if (!alive || seq !== searchSeq.current) return
        setSearchResults(result.manga)
        setSearchPage(1)
        setSearchHasMore(result.hasNextPage)
      } catch (e: any) {
        if (!alive || seq !== searchSeq.current) return
        setSearchError(String(e?.message || e || "筛选失败"))
        setSearchResults([])
        setSearchHasMore(false)
      } finally {
        if (alive && seq === searchSeq.current) setSearching(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [filterSearch, source, searchRetryTick, query])

  async function loadNextListingPage() {
    if (!selectedListing || !hasNextPage || loading) return
    const seq = listingSeq.current
    const next = page + 1
    setLoading(true)
    try {
      const result = await source.getMangaListing(selectedListing, next)
      if (seq !== listingSeq.current) return
      setMangaList((prev) => [...prev, ...result.manga])
      setPage(next)
      setHasNextPage(result.hasNextPage)
    } catch (e: any) {
      if (seq === listingSeq.current) setError(String(e?.message || e || "加载失败"))
    } finally {
      if (seq === listingSeq.current) setLoading(false)
    }
  }

  async function loadNextSearchPage() {
    if (!searchHasMore || searching) return
    const seq = searchSeq.current
    const q = query.trim()
    const values = q ? buildFilterValues() : filterSearch ? filterSearch.values : null
    if (!values) return
    const next = searchPage + 1
    setSearching(true)
    try {
      const result = await source.searchManga(q, next, values)
      if (seq !== searchSeq.current) return
      setSearchResults((prev) => [...prev, ...result.manga])
      setSearchPage(next)
      setSearchHasMore(result.hasNextPage)
    } catch (e: any) {
      if (seq === searchSeq.current) setSearchError(String(e?.message || e || "搜索失败"))
    } finally {
      if (seq === searchSeq.current) setSearching(false)
    }
  }

  const isQueryMode = query.trim().length > 0
  const isFilterResultMode = !isQueryMode && !!filterSearch
  const isSearchMode = isQueryMode || isFilterResultMode
  const displayList = isSearchMode ? searchResults : mangaList
  const displayLoading = isSearchMode ? searching : loading
  const displayError = isSearchMode ? searchError : error
  const displayHasMore = isSearchMode ? searchHasMore : hasNextPage

  function homeMangaMeta(m: any, ranking?: number): string {
    const meta = rowMeta({ status: Number(m?.status || 0), authors: m?.authors, tags: m?.tags } as unknown as Manga)
    const prefix = ranking != null ? `#${ranking} · ` : ""
    return prefix + meta
  }

  function renderHomeLinkRow(link: any, idx: number, ranking?: number) {
    const value = link?.value
    const key = `home-row-${idx}-${link?.title || ""}`
    if (value && value.type === "manga" && value.manga) {
      const m = value.manga
      const title = String(m.title || link?.title || "未知")
      return (
        <MangaListRow
          key={key}
          sourceKey={source.id}
          mangaKey={String(m.key || "")}
          title={title}
          coverUrl={m.cover || link?.imageUrl || undefined}
          meta={homeMangaMeta(m, ranking != null ? ranking + 1 : undefined)}
        />
      )
    }
    if (value && value.type === "listing" && value.listing) {
      const targetKey = String(value.listing.id || value.listing.name || "")
      return (
        <Button key={key} buttonStyle="plain" action={() => setSelectedListingKey(targetKey)}>
          <HStack
            spacing={8}
            padding={{ vertical: 4 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            contentShape="rect"
          >
            <Text foregroundStyle="label">{link?.title || value.listing.name || "列表"}</Text>
            <Spacer />
            <Image systemName="chevron.right" font={12} foregroundStyle="tertiaryLabel" />
          </HStack>
        </Button>
      )
    }
    if (value && value.type === "url" && value.url) {
      return (
        <Button key={key} buttonStyle="plain" action={() => Safari.openURL(String(value.url))}>
          <HStack
            spacing={8}
            padding={{ vertical: 4 }}
            frame={{ maxWidth: "infinity", alignment: "leading" }}
            contentShape="rect"
          >
            <Text foregroundStyle="label">{link?.title || String(value.url)}</Text>
            <Spacer />
            <Image systemName="arrow.up.right" font={12} foregroundStyle="tertiaryLabel" />
          </HStack>
        </Button>
      )
    }
    return (
      <HStack key={key} spacing={8} padding={{ vertical: 2 }}>
        <Text foregroundStyle="label">{link?.title || "未命名"}</Text>
        {link?.subtitle ? (
          <Text font="caption" foregroundStyle="secondaryLabel">{link.subtitle}</Text>
        ) : undefined}
      </HStack>
    )
  }

  function renderHomeLinkCard(link: any, idx: number, width: number, height: number) {
    const value = link?.value
    const manga = value && value.type === "manga" ? value.manga : null
    const title = String((manga && manga.title) || link?.title || "未命名")
    const cover = (manga && manga.cover) || link?.imageUrl || undefined
    const key = `home-card-${idx}-${title}`
    if (manga && manga.key) {
      return (
        <HomeMangaCard
          key={key}
          sourceKey={source.id}
          mangaKey={String(manga.key)}
          title={title}
          coverUrl={cover}
          width={width}
          height={height}
        />
      )
    }
    const inner = (
      <VStack key={key} alignment="leading" spacing={4} frame={{ width }} contentShape="rect">
        <RemoteImage
          url={cover}
          sourceKey={source.id}
          width={width}
          height={height}
          cornerRadius={8}
          fallbackText={title}
        />
        <Text font="caption" lineLimit={2} frame={{ width, alignment: "leading" }}>
          {title}
        </Text>
      </VStack>
    )
    if (value && value.type === "listing" && value.listing) {
      const targetKey = String(value.listing.id || value.listing.name || "")
      return (
        <Button key={key} buttonStyle="plain" action={() => setSelectedListingKey(targetKey)}>
          {inner}
        </Button>
      )
    }
    if (value && value.type === "url" && value.url) {
      return (
        <Button key={key} buttonStyle="plain" action={() => Safari.openURL(String(value.url))}>
          {inner}
        </Button>
      )
    }
    return inner
  }

  function renderHomeComponent(comp: any, idx: number) {
    const value = comp?.value
    if (!comp || !value) return undefined
    const kind = String(comp.kind || "")
    const sectionTitle = comp.title || (kind === "filters" ? "快捷筛选" : "推荐")
    const subtitle = comp.subtitle ? (
      <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
        {comp.subtitle}
      </Text>
    ) : undefined
    if (kind === "imageScroller") {
      const links: any[] = Array.isArray(value.links) ? value.links : []
      if (links.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          <ScrollView axes="horizontal">
            <HStack spacing={10} padding={{ vertical: 4 }}>
              {links.map((link, i) => renderHomeLinkCard(link, i, 128, 76))}
            </HStack>
          </ScrollView>
          {subtitle}
        </Section>
      )
    }
    if (kind === "bigScroller") {
      const entries: any[] = Array.isArray(value.entries) ? value.entries : []
      if (entries.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          <ScrollView axes="horizontal">
            <HStack spacing={10} padding={{ vertical: 4 }}>
              {entries.map((m, i) => (
                <HomeMangaCard
                  key={`big-${m.key || i}-${i}`}
                  sourceKey={source.id}
                  mangaKey={String(m.key || "")}
                  title={String(m.title || "未知")}
                  coverUrl={m.cover || undefined}
                  width={132}
                  height={186}
                />
              ))}
            </HStack>
          </ScrollView>
          {subtitle}
        </Section>
      )
    }
    if (kind === "scroller") {
      const entries: any[] = Array.isArray(value.entries) ? value.entries : []
      if (entries.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          <ScrollView axes="horizontal">
            <HStack spacing={10} padding={{ vertical: 4 }}>
              {entries.map((link, i) => renderHomeLinkCard(link, i, 96, 132))}
            </HStack>
          </ScrollView>
          {subtitle}
        </Section>
      )
    }
    if (kind === "mangaList") {
      const entries: any[] = Array.isArray(value.entries) ? value.entries : []
      if (entries.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          {entries.map((link, i) => renderHomeLinkRow(link, i, value.ranking ? i : undefined))}
          {subtitle}
        </Section>
      )
    }
    if (kind === "chapterList") {
      const entries: any[] = Array.isArray(value.entries) ? value.entries : []
      if (entries.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          {entries.slice(0, 20).map((entry, i) => {
            const m = entry?.manga || {}
            const c = entry?.chapter || {}
            return (
              <MangaListRow
                key={`hch-${m.key || i}-${c.key || i}`}
                sourceKey={source.id}
                mangaKey={String(m.key || "")}
                title={String(m.title || c.title || "未命名")}
                coverUrl={m.cover || undefined}
                meta={String(c.title || c.key || "")}
              />
            )
          })}
          {subtitle}
        </Section>
      )
    }
    if (kind === "filters") {
      const items: any[] = Array.isArray(value.items) ? value.items : []
      if (items.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          <ScrollView axes="horizontal">
            <HStack spacing={8} padding={{ vertical: 4 }}>
              {items.map((fi, i) => (
                <Button
                  key={`home-filter-${i}`}
                  buttonStyle="plain"
                  action={() => {
                    const vals: SourceFilterValue[] = Array.isArray(fi?.values)
                      ? fi.values.map((v: any) => ({ ...v }))
                      : []
                    setQuery("")
                    setFilterSearch({ title: String(fi?.title || "筛选"), values: vals })
                  }}
                >
                  <Text
                    font="caption"
                    foregroundStyle="label"
                    padding={{ horizontal: 10, vertical: 5 }}
                    background="rgba(118,118,128,0.16)"
                    clipShape={{ type: "capsule", style: "continuous" }}
                  >
                    {fi?.title || "筛选"}
                  </Text>
                </Button>
              ))}
            </HStack>
          </ScrollView>
          {subtitle}
        </Section>
      )
    }
    if (kind === "links") {
      const links: any[] = Array.isArray(value.links) ? value.links : []
      if (links.length === 0) return undefined
      return (
        <Section key={`home-${idx}`} title={sectionTitle}>
          {links.map((link, i) => renderHomeLinkRow(link, i))}
          {subtitle}
        </Section>
      )
    }
    return undefined
  }

  function renderFilterControl(f: SourceFilter) {
    if (!f.id || f.kind === "note") return undefined
    const label = f.title || f.name || f.id
    const st = filterState[f.id]
    if (f.kind === "text") {
      return (
        <TextField
          key={`filter-${f.id}`}
          title={label}
          prompt={f.placeholder || undefined}
          value={String(st != null ? st : f.default != null ? f.default : "")}
          onChanged={(v: string) => setFilterState((prev) => ({ ...prev, [f.id]: v }))}
          autocorrectionDisabled
          textInputAutocapitalization="never"
        />
      )
    }
    if (f.kind === "sort") {
      const cur = st || f.sortDefault || { index: 0, ascending: true }
      const opts = f.options || []
      return (
        <HStack key={`filter-${f.id}`} spacing={8} alignment="center" padding={{ vertical: 4 }}>
          <Menu
            label={
              <HStack
                spacing={8}
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                contentShape="rect"
              >
                <Text foregroundStyle="label">{label}</Text>
                <Spacer />
                <Text foregroundStyle="secondaryLabel">{opts[Number(cur.index) || 0] || "默认"}</Text>
                <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
              </HStack>
            }
          >
            {opts.map((opt, idx) => (
              <Button
                key={`${f.id}-${idx}`}
                title={opt + (Number(cur.index) === idx ? " ✓" : "")}
                action={() =>
                  setFilterState((prev) => ({
                    ...prev,
                    [f.id]: { index: idx, ascending: !!cur.ascending },
                  }))
                }
              />
            ))}
          </Menu>
          {f.canAscend ? (
            <Button
              buttonStyle="plain"
              accessibilityLabel={cur.ascending ? "升序" : "降序"}
              action={() =>
                setFilterState((prev) => ({
                  ...prev,
                  [f.id]: { index: Number(cur.index) || 0, ascending: !cur.ascending },
                }))
              }
            >
              <Image
                systemName={cur.ascending ? "arrow.up" : "arrow.down"}
                font={14}
                foregroundStyle={ACCENT}
              />
            </Button>
          ) : undefined}
        </HStack>
      )
    }
    if (f.kind === "check") {
      const checked = st != null ? Number(st) > 0 : !!f.default
      return (
        <Toggle
          key={`filter-${f.id}`}
          title={label}
          value={checked}
          onChanged={(v: boolean) => setFilterState((prev) => ({ ...prev, [f.id]: v ? 1 : 0 }))}
        />
      )
    }
    if (f.kind === "select") {
      const opts = f.options || []
      const curVal = st != null ? String(st) : f.default != null ? String(f.default) : opts.length > 0 ? opts[0] : ""
      const currentIdx = Math.max(0, opts.indexOf(curVal))
      return (
        <Menu
          key={`filter-${f.id}`}
          label={
            <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
              <Text foregroundStyle="label">{label}</Text>
              <Spacer />
              <Text foregroundStyle="secondaryLabel">{opts[currentIdx] || curVal || "默认"}</Text>
              <Image systemName="chevron.up.chevron.down" font={12} foregroundStyle="tertiaryLabel" />
            </HStack>
          }
        >
          {opts.map((opt, idx) => (
            <Button
              key={`${f.id}-${idx}`}
              title={opt + (curVal === opt ? " ✓" : "")}
              action={() => setFilterState((prev) => ({ ...prev, [f.id]: opt }))}
            />
          ))}
        </Menu>
      )
    }
    if (f.kind === "multi-select") {
      const cur = st || { included: f.defaultIncluded || [], excluded: f.defaultExcluded || [] }
      const included: string[] = cur.included || []
      const excluded: string[] = cur.excluded || []
      const opts = f.options || []
      return (
        <VStack key={`filter-${f.id}`} alignment="leading" spacing={6} padding={{ vertical: 4 }}>
          <Text font="body">{label}</Text>
          <ScrollView axes="horizontal">
            <HStack spacing={8} padding={{ vertical: 2 }}>
              {opts.map((opt, idx) => {
                const inc = included.includes(opt)
                const exc = excluded.includes(opt)
                return (
                  <Button
                    key={`${f.id}-${idx}`}
                    buttonStyle="plain"
                    action={() => {
                      let nextInc = included.filter((v) => v !== opt)
                      let nextExc = excluded.filter((v) => v !== opt)
                      if (!inc) nextInc = [...nextInc, opt]
                      else if (!exc) nextExc = [...nextExc, opt]
                      setFilterState((prev) => ({ ...prev, [f.id]: { included: nextInc, excluded: nextExc } }))
                    }}
                  >
                    <Text
                      font="caption"
                      fontWeight={inc || exc ? "semibold" : "regular"}
                      foregroundStyle={inc || exc ? "white" : "label"}
                      padding={{ horizontal: 10, vertical: 5 }}
                      background={inc ? ACCENT : exc ? "rgba(255,69,58,0.85)" : "rgba(118,118,128,0.16)"}
                      clipShape={{ type: "capsule", style: "continuous" }}
                    >
                      {opt + (inc ? " ✓" : exc ? " ✕" : "")}
                    </Text>
                  </Button>
                )
              })}
            </HStack>
          </ScrollView>
        </VStack>
      )
    }
    if (f.kind === "range") {
      const cur = st || {}
      return (
        <HStack key={`filter-${f.id}`} spacing={8} alignment="center" padding={{ vertical: 4 }}>
          <Text foregroundStyle="label">{label}</Text>
          <Spacer />
          <TextField
            title="最小"
            value={cur.from != null ? String(cur.from) : ""}
            onChanged={(v: string) => setFilterState((prev) => ({ ...prev, [f.id]: { ...cur, from: v } }))}
            keyboardType="decimalPad"
          />
          <Text foregroundStyle="secondaryLabel">–</Text>
          <TextField
            title="最大"
            value={cur.to != null ? String(cur.to) : ""}
            onChanged={(v: string) => setFilterState((prev) => ({ ...prev, [f.id]: { ...cur, to: v } }))}
            keyboardType="decimalPad"
          />
        </HStack>
      )
    }
    return undefined
  }

  return (
    <List
      navigationTitle={navigationTitle || source.name}
      navigationBarTitleDisplayMode={largeTitle ? "large" : "inline"}
      listStyle="insetGroup"
      toolbar={effectiveToolbar}
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
      searchable={{
        value: query,
        onChanged: setQuery,
        prompt: "在来源中搜索",
        presented: {
          value: searchPresented,
          onChanged: setSearchPresented,
        },
      }}
    >
      {listings.length > 0 && !isSearchMode ? (
        <Section>
          <ScrollView axes="horizontal">
            <HStack spacing={8} padding={{ vertical: 4 }}>
              {listings.map((listing) => {
                const key = listingKey(listing)
                const active = currentListingKey === key
                const shape = { type: "capsule", style: "continuous" } as const
                return (
                  <Button
                    key={key}
                    buttonStyle="plain"
                    action={() => {
                      if (!active) {
                        setSelectedListingKey(key)
                      } else {
                        setReloadTick((t) => t + 1)
                      }
                    }}
                  >
                    <Text
                      font="subheadline"
                      fontWeight={active ? "semibold" : "regular"}
                      foregroundStyle={active ? "white" : "label"}
                      padding={{ horizontal: 14, vertical: 7 }}
                      background={active ? ACCENT : "rgba(118,118,128,0.16)"}
                      clipShape={shape}
                    >
                      {listing.name}
                    </Text>
                  </Button>
                )
              })}
            </HStack>
          </ScrollView>
        </Section>
      ) : undefined}

      {savedSearches.length > 0 || !isQueryMode ? (
        <Section title="保存的搜索">
          {savedSearches.map((s) => (
            <HStack
              key={s.id}
              spacing={8}
              padding={{ vertical: 4 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
              onTapGesture={() => applySavedSearch(s)}
              trailingSwipeActions={{
                allowsFullSwipe: false,
                actions: [
                  <Button
                    key="delete"
                    action={() => {
                      deleteSavedSearch(source.id, s.id)
                      setSavedSearches(getSavedSearches(source.id))
                    }}
                    tint="systemRed"
                  >
                    <Label title="删除" systemImage="trash" />
                  </Button>,
                ],
              }}
            >
              <Image systemName="bookmark.fill" font={14} foregroundStyle={ACCENT} />
              <Text font="subheadline" lineLimit={1}>{s.name}</Text>
              <Spacer />
              {s.query ? (
                <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>{s.query}</Text>
              ) : undefined}
            </HStack>
          ))}
          <Button buttonStyle="plain" action={() => void saveCurrentSearch()}>
            <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
              <Image systemName="bookmark.badge.plus" font={15} foregroundStyle={ACCENT} />
              <Text foregroundStyle={ACCENT}>保存当前搜索</Text>
              <Spacer />
            </HStack>
          </Button>
        </Section>
      ) : undefined}

      {!isSearchMode && home && Array.isArray(home.components)
        ? home.components.slice(0, 10).map((comp: any, idx: number) => renderHomeComponent(comp, idx))
        : undefined}

      {filters.length > 0 && !isQueryMode ? (
        <Section>
          <Button buttonStyle="plain" action={() => setFiltersExpanded((v) => !v)}>
            <HStack
              spacing={8}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
            >
              <Image systemName="line.3.horizontal.decrease.circle" font={16} foregroundStyle={ACCENT} />
              <Text font="body" foregroundStyle="label">筛选</Text>
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">
                {filtersExpanded ? "收起" : "展开"}
              </Text>
              <Image
                systemName={filtersExpanded ? "chevron.up" : "chevron.down"}
                font={12}
                foregroundStyle="tertiaryLabel"
              />
            </HStack>
          </Button>
          {filtersExpanded ? filters.map((f) => renderFilterControl(f)) : undefined}
          {filtersExpanded ? (
            <HStack spacing={10} padding={{ vertical: 4 }} alignment="center">
              <Button
                title="应用筛选"
                buttonStyle="bordered"
                action={() => applyFilterSearch("筛选")}
              />
              <Button
                title="重置"
                buttonStyle="plain"
                action={() => {
                  setFilterState({})
                  setFilterSearch(null)
                }}
              />
            </HStack>
          ) : undefined}
        </Section>
      ) : undefined}

      {displayError ? (
        <Section>
          <ErrorState
            message={displayError}
            onRetry={() => {
              if (isSearchMode) {
                setSearchRetryTick((t) => t + 1)
              } else {
                setReloadTick((t) => t + 1)
              }
            }}
          />
          <NavigationLink destination={<SourceSettingsView sourceId={source.id} />}>
            <HStack
              spacing={8}
              padding={{ vertical: 4 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
            >
              <Image systemName="gearshape" font={14} foregroundStyle={ACCENT} />
              <Text font="subheadline" foregroundStyle={ACCENT}>源设置</Text>
            </HStack>
          </NavigationLink>
        </Section>
      ) : displayLoading && displayList.length === 0 ? (
        <Section>
          <LoadingState text={isSearchMode ? "搜索中…" : "加载中…"} />
        </Section>
      ) : displayList.length > 0 ? (
        <Section
          title={
            isQueryMode
              ? `「${query.trim()}」的搜索结果`
              : isFilterResultMode
                ? `${filterSearch?.title || "筛选"} · 筛选结果`
                : selectedListing?.name || "结果"
          }
        >
          {displayList.map((manga) => (
            <MangaListRow
              key={`${manga.sourceKey}:${manga.key}`}
              sourceKey={manga.sourceKey}
              mangaKey={manga.key}
              title={manga.title}
              coverUrl={manga.cover}
              meta={rowMeta(manga)}
              manga={manga}
            />
          ))}

          {displayHasMore && !displayLoading ? (
            <Button
              title="加载更多"
              systemImage="arrow.down.circle"
              action={isSearchMode ? loadNextSearchPage : loadNextListingPage}
              buttonStyle="bordered"
            />
          ) : undefined}

          {displayLoading && displayList.length > 0 ? (
            <LoadingState text="加载中…" />
          ) : undefined}
        </Section>
      ) : (
        <Section>
          {listings.length === 0 && !isSearchMode ? (
            <EmptyState
              systemImage="magnifyingglass"
              title="搜索漫画"
              subtitle="该源没有分类列表，请在顶部搜索框输入关键词"
            />
          ) : (
            <EmptyState
              systemImage={isSearchMode ? "magnifyingglass" : "books.vertical"}
              title={isSearchMode ? "未找到结果" : "暂无漫画"}
              subtitle={isSearchMode ? "换个关键词或调整筛选条件" : "下拉或切换其他分类"}
            />
          )}
        </Section>
      )}
    </List>
  )
}
