import { Button, List, Menu, Section, Text, useMemo, useRef, useState, VStack } from "scripting"
import { t } from "../i18n"
import type { Hub } from "../hub"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, Filter, Sort, Source } from "../types"
import { CatalogRow, EmptyView, entryName, ErrorView, LoadingView, useDestination } from "./components"
import { DetailPage } from "./detail"
import { animate } from "./theme"

export type CatalogOptions = { title?: string; source?: Source; initialFilter?: Filter; initialSort?: Sort; initialTag?: string }
const filters: Filter[] = ["all", "official", "thirdParty", "widgets", "custom", "favorites"]
const sorts: Sort[] = ["updated", "downloads", "stars", "added"]

function sortValue(entry: Entry, sort: Sort) {
  if (sort === "downloads") return entry.downloadCount
  if (sort === "stars") return entry.stars
  return Date.parse((sort === "updated" ? entry.versionUpdatedAt ?? entry.updatedAt : entry.addedAt) ?? "") || 0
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

export function CatalogPage({ app, title, source, initialFilter = "all", initialSort = "updated", initialTag = "" }: CatalogOptions & { app: Hub }) {
  const { term, searchable, onSubmit } = useCatalogSearch()
  const { page, presented, push, onChanged } = useDestination<Entry>()
  const [filter, setFilter] = useState<Filter>(initialFilter)
  const [sort, setSort] = useState<Sort>(initialSort)
  const [tag, setTag] = useState(initialTag)
  const [filterChanged, setFilterChanged] = useState(false)
  const { entries, settings, snapshots, refreshing, errors } = app.data.value
  const available = source ? snapshots[source.id]?.entries ?? [] : entries
  const { rows, popularTags } = useMemo(() => {
    const official = snapshots[OFFICIAL_ID]?.entries ?? []
    const favorites = new Set(settings.favorites)
    const fromSources = !source && (filter === "custom" || filter === "favorites")
      ? settings.sources.flatMap((item) => snapshots[item.id]?.entries ?? []) : []
    const byId = new Map<string, Entry>()
    for (const entry of [...available, ...fromSources]) {
      if (!byId.has(entry.canonicalId)) byId.set(entry.canonicalId, entry)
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
  }, [available, source, snapshots, settings, filter, sort, tag, term])

  const refresh = () => source ? app.refresh(source.id) : app.refreshAll()
  const error = errors[source?.id ?? OFFICIAL_ID]
  const busy = source ? refreshing.includes(source.id) : refreshing.length > 0

  const pageTitle = filterChanged ? (filter === "all" ? (source ? t.viewSource : t.allScripts) : t[filter])
    : (title ?? (source ? t.viewSource : t.allScripts))

  return (
    <List listStyle="plain" navigationTitle={pageTitle} navigationBarTitleDisplayMode="inline"
      searchable={searchable} onSubmit={onSubmit} refreshable={refresh}
      navigationDestination={{
        isPresented: presented, onChanged,
        content: page ? <DetailPage key={page.id} app={app} entry={page.target} /> : <VStack />,
      }}
      toolbar={{ topBarTrailing: (
        <Menu title={t.filters} systemImage="line.3.horizontal.decrease.circle">
          <Section header={<Text>{t.filters}</Text>}>
            {filters.map((item) => (
              <Button key={item} title={t[item]} systemImage={filter === item ? "checkmark" : undefined}
                action={() => { HapticFeedback.selection(); animate(() => { setFilter(item); setTag(""); setFilterChanged(true) }, false) }} />
            ))}
          </Section>
          <Section header={<Text>{t.sort}</Text>}>
            {sorts.map((item) => <Button key={item} title={t[item]} systemImage={sort === item ? "checkmark" : undefined}
              action={() => { HapticFeedback.selection(); animate(() => setSort(item), false) }} />)}
          </Section>
          {popularTags.length ? <Section header={<Text>{t.tags}</Text>}>
            {["", ...popularTags].map((item) => (
              <Button key={"tag:" + item} title={item || t.allTags} systemImage={tag === item ? "checkmark" : undefined}
                action={() => { HapticFeedback.selection(); animate(() => setTag(item), false) }} />
            ))}
          </Section> : null}
        </Menu>
      ) }}
      overlay={!available.length && !rows.length ? busy ? <LoadingView /> : error ? <ErrorView message={error} retry={refresh} />
        : <EmptyView title={t.noIndex} description={t.noIndexHint} />
        : undefined}>
      {available.length && !rows.length ? (
        <VStack key="empty" listRowSeparator="hidden" frame={{ maxWidth: "infinity", minHeight: 280 }}>
          <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" />
        </VStack>
      ) : null}
      {error && available.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{error + " " + t.cached}</Text> : null}
      {rows.map((entry) => <CatalogRow key={entry.canonicalId} app={app} entry={entry} onOpen={() => push(entry)} />)}
    </List>
  )
}
