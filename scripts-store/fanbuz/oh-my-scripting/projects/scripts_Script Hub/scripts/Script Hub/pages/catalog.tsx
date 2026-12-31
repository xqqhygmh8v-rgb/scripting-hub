import { Button, List, Menu, Section, Text, useMemo, useRef, useState, VStack } from "scripting"
import { t } from "../i18n"
import { useChannel, useSelector } from "../hub"
import type { Hub } from "../hub"
import { OFFICIAL_ID, preferredEntry, sourceTitle } from "../registry"
import type { Entry, Filter, Sort, Source } from "../types"
import { CatalogRow, DestinationHost, EmptyView, entryName, ErrorView, LoadingView, useDestinationController, useHubToast } from "./components"
import type { ActiveTab } from "./components"
import { DetailPage } from "./detail"
import { usePagedRows } from "./pagination"

export type CatalogOptions = { title?: string; source?: Source; initialFilter?: Filter; initialSort?: Sort; initialTag?: string }
const filters: Filter[] = ["all", "official", "thirdParty", "widgets", "custom", "favorites"]
const sorts: Sort[] = ["updated", "downloads", "stars", "added"]
const EMPTY_FAVORITES: ReadonlySet<string> = new Set()

const updated = new WeakMap<Entry, number>()

export function updatedTime(entry: Entry) {
  const cached = updated.get(entry)
  if (cached !== undefined) return cached
  const value = Date.parse(entry.versionUpdatedAt ?? entry.updatedAt ?? "") || 0
  updated.set(entry, value)
  return value
}

function sortValue(entry: Entry, sort: Sort) {
  if (sort === "downloads") return entry.downloadCount
  if (sort === "stars") return entry.stars
  return sort === "updated" ? updatedTime(entry) : Date.parse(entry.addedAt ?? "") || 0
}

export function compareEntries(a: Entry, b: Entry, sort: Sort) {
  return sortValue(b, sort) - sortValue(a, sort) || entryName(a).localeCompare(entryName(b))
}

function inFilter(entry: Entry, filter: Filter, favorites: ReadonlySet<string>, official: Entry[]) {
  switch (filter) {
    case "official": return entry.trust === "official"
    case "thirdParty": return entry.trust === "community" || entry.trust === "unverified"
    case "widgets": return entry.capabilities.includes("widget")
    case "custom": return entry.trust === "custom"
    case "favorites": return favorites.has(entry.canonicalId) || favorites.has(preferredEntry(entry, official).canonicalId)
    default: return true
  }
}

export function matchesSearch(entry: Entry, term: string) {
  const needle = term.toLocaleLowerCase()
  return !needle || [
    entry.name, entry.localizedNames.en, entry.localizedNames.zh, entry.summary.en, entry.summary.zh,
    entry.author.name, entry.author.github, entry.repo, ...entry.tags,
  ].some((value) => value?.toLocaleLowerCase().includes(needle))
}

export function useCatalogSearch() {
  const [query, setQuery] = useState("")
  const [term, setTerm] = useState("")
  const latestQuery = useRef("")
  function clearSearch() {
    latestQuery.current = ""
    setQuery("")
    setTerm("")
  }
  return {
    clearSearch,
    term,
    searchable: {
      value: query, prompt: t.search, placement: "navigationBarDrawerAlwaysDisplay" as const,
      onChanged(value: string) {
        latestQuery.current = value
        setQuery(value)
        if (!value.trim()) setTerm("")
      },
    },
    onSubmit: { triggers: "search" as const, action: () => setTerm(latestQuery.current.trim()) },
  }
}

export function useCatalogRows(app: Hub, rows: Entry[], key: string, onOpen: (entry: Entry) => void, showSubscription = true) {
  return usePagedRows(rows, key,
    (entry, onAppear) => <CatalogRow key={entry.canonicalId} app={app} entry={entry} showSubscription={showSubscription}
      onOpen={() => onOpen(entry)} onAppear={onAppear} />,
    (loadMore) => <Button key="load-more" title={t.loadMore} action={loadMore} />,
  )
}

export function CatalogPage({ app, title, source, initialFilter = "all", initialSort = "updated", initialTag = "", activeTab, isVisible }: CatalogOptions & { app: Hub; activeTab?: ActiveTab; isVisible?: () => boolean }) {
  const { term, searchable, onSubmit } = useCatalogSearch()
  const nav = useDestinationController<Entry>()
  const { toast } = useHubToast(app, () => (isVisible ? !isVisible() : false) || nav.isPresented() || (!!activeTab && activeTab.tab.value !== activeTab.value))
  const [filter, setFilter] = useState<Filter>(initialFilter)
  const [sort, setSort] = useState<Sort>(initialSort)
  const [tag, setTag] = useState(initialTag)
  const [filterChanged, setFilterChanged] = useState(false)

  const { entries, snapshots } = useChannel(app.channels.catalog)
  const favorites = useSelector(
    app.channels.favorites,
    (set) => filter === "favorites" ? set : EMPTY_FAVORITES,
    Object.is,
    [filter],
  )
  const sourceId = source?.id
  const { sources, error, busy } = useSelector(
    app.channels.sources,
    (slice) => ({
      sources: slice.sources,
      error: slice.errors[sourceId ?? OFFICIAL_ID] || "",
      busy: sourceId ? slice.refreshing.includes(sourceId) : slice.refreshing.length > 0,
    }),
    (a, b) => a.sources === b.sources && a.error === b.error && a.busy === b.busy,
    [sourceId],
  )

  const available = source ? snapshots[source.id]?.entries ?? [] : entries
  const { rows, popularTags } = useMemo(() => {
    const official = snapshots[OFFICIAL_ID]?.entries ?? []
    const fromSources = !source && (filter === "custom" || filter === "favorites")
      ? sources.flatMap((item) => snapshots[item.id]?.entries ?? []) : []
    const byId = new Map<string, Entry>()
    for (const entry of [...available, ...fromSources]) {
      const key = filter === "favorites" ? preferredEntry(entry, official).canonicalId : entry.canonicalId
      const resolved = filter === "favorites" ? preferredEntry(entry, official) : entry
      if (!byId.has(key)) byId.set(key, resolved)
    }
    const filtered = [...byId.values()].filter((entry) => inFilter(entry, filter, favorites, official))
    const tagCounts = new Map<string, number>()
    for (const entry of filtered) {
      for (const item of entry.tags) tagCounts.set(item, (tagCounts.get(item) ?? 0) + 1)
    }
    const popularTags = [...tagCounts].sort(([a, first], [b, second]) => second - first || a.localeCompare(b))
      .slice(0, 10).map(([item]) => item)
    if (tag && !popularTags.includes(tag)) popularTags.push(tag)
    const rows = filtered.filter((entry) => (!tag || entry.tags.includes(tag)) && matchesSearch(entry, term))
      .sort((a, b) => compareEntries(a, b, sort))
    return { rows, popularTags }
  }, [available, source, snapshots, sources, favorites, filter, sort, tag, term])

  const rowViews = useCatalogRows(app, rows, JSON.stringify([sourceId, filter, sort, tag, term]), nav.push, !source && filter !== "custom")
  const refresh = () => source ? app.refresh(source.id) : app.refreshAll()
  const pageTitle = source ? sourceTitle(source) ?? t.viewSource
    : filterChanged ? (filter === "all" ? t.allScripts : t[filter]) : title ?? t.allScripts

  const list = (
    <List listStyle="plain" navigationTitle={pageTitle} navigationBarTitleDisplayMode="inline"
      searchable={searchable} onSubmit={onSubmit} refreshable={refresh}
      toast={toast}
      toolbar={{ topBarTrailing: (
        <Menu title={t.filters} systemImage="line.3.horizontal.decrease.circle">
          <Section header={<Text>{t.filters}</Text>}>
            {filters.map((item) => (
              <Button key={item} title={t[item]} systemImage={filter === item ? "checkmark" : undefined}
                action={() => { HapticFeedback.selection(); setFilter(item); setTag(""); setFilterChanged(true) }} />
            ))}
          </Section>
          <Section header={<Text>{t.sort}</Text>}>
            {sorts.map((item) => <Button key={item} title={t[item]} systemImage={sort === item ? "checkmark" : undefined}
              action={() => { HapticFeedback.selection(); setSort(item) }} />)}
          </Section>
          {popularTags.length ? <Section header={<Text>{t.tags}</Text>}>
            {["", ...popularTags].map((item) => (
              <Button key={"tag:" + item} title={item || t.allTags} systemImage={tag === item ? "checkmark" : undefined}
                action={() => { HapticFeedback.selection(); setTag(item) }} />
            ))}
          </Section> : null}
        </Menu>
      ) }}
      overlay={!available.length && !rows.length ? busy ? <LoadingView /> : error ? <ErrorView message={error} retry={refresh} />
        : <EmptyView title={t.noIndex} description={t.noIndexHint} refresh={refresh} />
        : undefined}>
      {available.length && !rows.length ? (
        <VStack key="empty" listRowSeparator="hidden" frame={{ maxWidth: "infinity", minHeight: 280 }}>
          <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" />
        </VStack>
      ) : null}
      {error && available.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{error + " " + t.cached}</Text> : null}
      {rowViews}
    </List>
  )

  return (
    <DestinationHost controller={nav} render={(page, visible) => <DetailPage key={page.id} app={app} entry={page.target} activeTab={activeTab} isVisible={visible} />}>
      {list}
    </DestinationHost>
  )
}
