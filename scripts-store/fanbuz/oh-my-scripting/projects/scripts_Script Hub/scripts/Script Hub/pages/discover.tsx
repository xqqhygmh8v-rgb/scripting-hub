import { Button, Group, List, Menu, NavigationLink, Section, Text, useRef, useState } from "scripting"
import type { Hub } from "../index"
import { t } from "../i18n"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, Filter, Sort, Source } from "../types"
import { CloseButton, EmptyView, entryName, ErrorView, LoadingView, matchForEntry, ScriptRow } from "./components"
import { DetailPage } from "./detail"

const filters: Filter[] = ["all", "official", "thirdParty", "custom", "favorites"]
const sorts: Sort[] = ["updated", "downloads", "stars", "added"]

function sortValue(entry: Entry, sort: Sort) {
  if (sort === "downloads") return entry.downloadCount
  if (sort === "stars") return entry.stars
  const date = sort === "updated" ? entry.updatedAt : entry.addedAt
  return date ? Date.parse(date) : 0
}

function inFilter(entry: Entry, filter: Filter, favorites: Set<string>) {
  if (filter === "official") return entry.trust === "official"
  if (filter === "thirdParty") return entry.trust === "community" || entry.trust === "unverified"
  if (filter === "custom") return entry.trust === "custom"
  if (filter === "favorites") return favorites.has(entry.canonicalId)
  return true
}

export function DiscoverPage({ app, source }: { app: Hub; source?: Source }) {
  const [query, setQuery] = useState("")
  const latestQuery = useRef("")
  const [term, setTerm] = useState("")
  const [sourceTag, setSourceTag] = useState("")
  const { entries, settings, snapshots, matches, refreshing, errors } = app.data.value
  const favorites = new Set(settings.favorites)
  const input = source ? snapshots[source.id]?.entries ?? [] : entries
  const filtered = source ? input : input.filter((entry) => inFilter(entry, settings.filter, favorites))
  const selectedTag = source ? sourceTag : settings.tag
  const tagCounts = new Map<string, number>()
  for (const entry of filtered) {
    for (const tag of entry.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  }
  const tags = [...tagCounts.keys()].sort((a, b) => tagCounts.get(b)! - tagCounts.get(a)! || a.localeCompare(b)).slice(0, 10)
  const searchTerm = term.toLocaleLowerCase()
  const rows = filtered.filter((entry) => {
    if (selectedTag && !entry.tags.includes(selectedTag)) return false
    if (!searchTerm) return true
    return [
      entry.name, entry.localizedNames.en, entry.localizedNames.zh, entry.summary.en, entry.summary.zh,
      entry.author.name, entry.author.github, entry.repo, ...entry.tags,
    ].some((value) => value?.toLocaleLowerCase().includes(searchTerm))
  }).sort((a, b) => sortValue(b, settings.sort) - sortValue(a, settings.sort) || entryName(a).localeCompare(entryName(b)))
  const refresh = () => source ? app.refresh(source.id) : app.refreshAll()
  const error = errors[source?.id ?? OFFICIAL_ID]
  const busy = source ? refreshing.includes(source.id) : refreshing.length > 0

  function changeQuery(value: string) {
    latestQuery.current = value
    setQuery(value)
    // Only submit completed text. The native binding also reports IME composition.
    if (!value.trim()) setTerm("")
  }

  return (
    <List
      navigationTitle={source ? t.viewSource : t.title}
      searchable={{ value: query, onChanged: changeQuery, prompt: t.search, placement: "navigationBarDrawerAlwaysDisplay" }}
      onSubmit={{ triggers: "search", action: () => setTerm(latestQuery.current.trim()) }}
      refreshable={refresh}
      toolbar={{
        cancellationAction: source ? undefined : <CloseButton action={app.close} />,
        topBarTrailing: (
          <Menu title={t.filters} systemImage="line.3.horizontal.decrease.circle">
            {!source ? (
              <Section header={<Text>{t.filters}</Text>}>
                {filters.map((filter) => (
                  <Button key={filter} title={t[filter]} systemImage={settings.filter === filter ? "checkmark" : undefined}
                    action={() => app.settings({ filter, tag: "" })} />
                ))}
              </Section>
            ) : null}
            <Section header={<Text>{t.sort}</Text>}>
              {sorts.map((sort) => (
                <Button key={sort} title={t[sort]} systemImage={settings.sort === sort ? "checkmark" : undefined}
                  action={() => app.settings({ sort })} />
              ))}
            </Section>
            {tags.length || selectedTag ? (
              <Section header={<Text>{t.tags}</Text>}>
                {["", ...tags].map((tag) => (
                  <Button key={`tag:${tag}`} title={tag || t.allTags} systemImage={selectedTag === tag ? "checkmark" : undefined}
                    action={() => source ? setSourceTag(tag) : app.settings({ tag })} />
                ))}
              </Section>
            ) : null}
          </Menu>
        ),
      }}
      overlay={!input.length ? busy ? <LoadingView /> : error ? <ErrorView message={error} retry={refresh} />
        : <EmptyView title={t.noIndex} description={t.noIndexHint} />
        : !rows.length ? <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" /> : undefined}
    >
      {error && input.length ? <Section><Text font="footnote" foregroundStyle="secondaryLabel">{`${error} ${t.cached}`}</Text></Section> : null}
      {rows.map((entry) => {
        const match = matchForEntry(preferredEntry(entry, snapshots[OFFICIAL_ID]?.entries ?? []), matches)
        const favorite = favorites.has(entry.canonicalId)
        const update = match && "status" in match && match.status === "updateAvailable"
        return (
          <NavigationLink
            key={entry.canonicalId}
            destination={<DetailPage app={app} entry={entry} />}
            trailingSwipeActions={{
              allowsFullSwipe: false,
              actions: [<Button title={favorite ? t.unfavorite : t.favorite} systemImage={favorite ? "star.slash" : "star"} action={() => app.favorite(entry)} />],
            }}
            contextMenu={{
              menuItems: (
                <Group>
                  <Button title={favorite ? t.unfavorite : t.favorite} systemImage={favorite ? "star.slash" : "star"} action={() => app.favorite(entry)} />
                  {!match || match.confidence === "weak" || update
                    ? <Button title={update ? t.update : t.install} systemImage="square.and.arrow.down" action={() => app.install(entry, match)} /> : null}
                </Group>
              ),
            }}
          >
            <ScriptRow entry={entry} match={match} favorite={favorite} />
          </NavigationLink>
        )
      })}
    </List>
  )
}
