import { Button, Device, HStack, Image, List, Rectangle, RoundedRectangle, ScrollView, Spacer, Text, useState, VStack, ZStack } from "scripting"
import { authorName } from "../actions"
import { isChinese, localized, t } from "../i18n"
import type { Hub } from "../index"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, Filter } from "../types"
import { CatalogPage, compareEntries, matchesSearch, useCatalogSearch } from "./catalog"
import type { CatalogOptions } from "./catalog"
import { ActionPill, CatalogRow, CloseButton, EmptyView, entryName, ErrorView, flushInsets, IconTile, LoadingView, matchForEntry, RowButton, ShelfRow, StatsLine } from "./components"
import { DetailPage } from "./detail"
import { CARD_SHADOW, easeAnimation, formatRelativeDate, GLASS_SHADOW, glassOrMaterial, heroGradient, versionLabel } from "./theme"

type Destination = { entry: Entry } | { catalog: CatalogOptions }
type OpenEntry = (entry: Entry) => void
const categories: { title: string; icon: string; tint: string; filter: Filter }[] = [
  { title: t.allScripts, icon: "square.grid.2x2.fill", tint: "systemBlue", filter: "all" },
  { title: t.official, icon: "checkmark.seal.fill", tint: "systemIndigo", filter: "official" },
  { title: t.widgets, icon: "rectangle.3.group.fill", tint: "systemOrange", filter: "widgets" },
  { title: t.favorites, icon: "bookmark.fill", tint: "systemPink", filter: "favorites" },
]

function limitByRepo(entries: Entry[], perRepo: number, limit: number) {
  const counts = new Map<string, number>()
  const selected: Entry[] = []
  for (const entry of entries) {
    const repo = entry.repo?.toLowerCase() ?? entry.canonicalId
    const count = counts.get(repo) ?? 0
    if (count >= perRepo) continue
    counts.set(repo, count + 1)
    selected.push(entry)
    if (selected.length === limit) break
  }
  return selected
}

function heat(entry: Entry) {
  return Math.log1p(entry.downloadCount) * 2 + Math.log1p(entry.stars)
}

function widgetScore(entry: Entry, now: number) {
  const updated = Date.parse(entry.versionUpdatedAt ?? entry.updatedAt ?? "") || 0
  const days = (now - updated) / 86400000
  return heat(entry) + 3 * Math.max(0, 1 - Math.max(0, days) / 60)
}

export function DiscoverPage({ app }: { app: Hub }) {
  const { term, searchable, onSubmit } = useCatalogSearch()
  const [destination, setDestination] = useState<Destination>()
  const { entries, refreshing, errors } = app.data.value
  const error = errors[OFFICIAL_ID]
  const open: OpenEntry = (entry) => setDestination({ entry })
  const browse = (catalog: CatalogOptions) => setDestination({ catalog })
  const rows = term ? entries.filter((entry) => matchesSearch(entry, term)).sort((a, b) => compareEntries(a, b, "updated")) : []
  const columnWidth = Math.min(Math.max(276, Device.screen.width - 50), 348)
  const byHeat = (a: Entry, b: Entry) => heat(b) - heat(a) || compareEntries(a, b, "updated")
  const featureScore = (entry: Entry) => heat(entry) + (entry.trust === "official" ? 3 : 0)
  const now = Date.now()
  const featured = term ? [] : limitByRepo(entries.filter((entry) => localized(entry.summary) &&
    (entry.trust === "official" || entry.downloadCount >= 100 || entry.stars >= 30))
    .sort((a, b) => featureScore(b) - featureScore(a) || compareEntries(a, b, "updated")), 1, 3)
  const shelves = term ? [] : [
    {
      title: t.updated, options: { title: t.updated, initialSort: "updated" } as const,
      entries: entries.filter((entry) => entry.versionUpdatedAt && entry.changeType !== "rollback").sort((a, b) => compareEntries(a, b, "updated")).slice(0, 9),
      subtitle: (entry: Entry) => [formatRelativeDate(entry.versionUpdatedAt, isChinese), localized(entry.summary, authorName(entry))].filter(Boolean).join(" · "),
    },
    {
      title: t.popular, options: { title: t.popular, initialSort: "downloads" } as const,
      entries: limitByRepo(entries.filter((entry) => entry.downloadScope === "release" && entry.downloadCount > 0)
        .sort((a, b) => compareEntries(a, b, "downloads")), 3, 9),
    },
    {
      title: t.desktopWidgets, options: { title: t.desktopWidgets, initialFilter: "widgets" } as const,
      entries: entries.filter((entry) => entry.capabilities.includes("widget"))
        .sort((a, b) => widgetScore(b, now) - widgetScore(a, now) || compareEntries(a, b, "updated")).slice(0, 9),
    },
    {
      title: t.officialPicks, options: { title: t.officialPicks, initialFilter: "official" } as const,
      entries: entries.filter((entry) => entry.trust === "official").sort(byHeat).slice(0, 9),
    },
  ]

  return (
    <List listStyle="plain" navigationTitle={t.title} searchable={searchable} onSubmit={onSubmit} refreshable={app.refreshAll}
      toolbar={{ cancellationAction: <CloseButton action={app.close} /> }}
      navigationDestination={{
        isPresented: !!destination, onChanged: (presented) => { if (!presented) setDestination(undefined) },
        content: destination ? "entry" in destination ? <DetailPage app={app} entry={destination.entry} />
          : <CatalogPage app={app} {...destination.catalog} /> : <Text> </Text>,
      }}
      overlay={!entries.length ? refreshing.length ? <LoadingView /> : error ? <ErrorView message={error} retry={app.refreshAll} />
        : <EmptyView title={t.noIndex} description={t.noIndexHint} />
        : term && !rows.length ? <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" /> : undefined}>
      {error && entries.length ? <Text font="footnote" foregroundStyle="secondaryLabel">{error + " " + t.cached}</Text> : null}
      {term ? rows.map((entry) => <CatalogRow key={entry.canonicalId} app={app} entry={entry} onOpen={() => open(entry)} />) : null}
      {!term && entries.length ? (
        <ScrollView axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <HStack spacing={9} padding={{ horizontal: 20, vertical: 6 }}>
            {categories.map(({ title, icon, tint, filter }) => (
              <Button key={filter} buttonStyle="plain" action={() => { HapticFeedback.selection(); browse({ title, initialFilter: filter }) }}>
                <HStack spacing={6} frame={{ minHeight: 44 }} contentShape="rect">
                  <HStack spacing={6} padding={{ horizontal: 14, vertical: 8 }} {...glassOrMaterial("capsule")} shadow={GLASS_SHADOW}>
                    <Image systemName={icon} foregroundStyle={tint} font="subheadline" accessibilityHidden />
                    <Text font="subheadline" fontWeight="semibold" lineLimit={1} fixedSize>{title}</Text>
                  </HStack>
                </HStack>
              </Button>
            ))}
          </HStack>
        </ScrollView>
      ) : null}
      {featured.length ? (
        <ScrollView axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <HStack alignment="top" spacing={10} padding={{ horizontal: 20, top: 6, bottom: 18 }}>
            {featured.map((entry) => <HeroCard key={entry.canonicalId} app={app} entry={entry} width={columnWidth} onOpen={() => open(entry)} />)}
          </HStack>
        </ScrollView>
      ) : null}
      {shelves.filter((shelf) => shelf.entries.length >= 3).map((shelf) =>
        <Shelf key={shelf.title} app={app} title={shelf.title} entries={shelf.entries} width={columnWidth} subtitle={shelf.subtitle}
          open={open} seeAll={() => browse(shelf.options)} />)}
      {!term && entries.length ? (
        <VStack padding={{ horizontal: 20, top: 10, bottom: 24 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <RowButton onOpen={() => { HapticFeedback.selection(); browse({}) }}>
            <HStack padding={{ horizontal: 16, vertical: 14 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
              {...glassOrMaterial({ type: "rect", cornerRadius: 16, style: "continuous" })} shadow={GLASS_SHADOW}>
              <Text font="subheadline" fontWeight="semibold" foregroundStyle="accentColor" contentTransition="numericText">{t.browseAll(entries.length)}</Text>
              <Spacer />
              <Image systemName="chevron.right" font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" accessibilityHidden />
            </HStack>
          </RowButton>
        </VStack>
      ) : null}
    </List>
  )
}

const HERO_SHAPE = { type: "rect", cornerRadius: 20, style: "continuous" } as const
const HERO_SCRIM = {
  light: { gradient: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.46)", location: 1 }], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } },
  dark: { gradient: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.56)", location: 1 }], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } },
} as const

function HeroCard({ app, entry, width, onOpen }: { app: Hub; entry: Entry; width: number; onOpen: () => void }) {
  const badge = entry.trust === "official" ? t.officialPicks
    : entry.downloadCount >= 500 ? t.featured
      : entry.capabilities.includes("widget") ? t.desktopWidgets : t.featured
  const { snapshots, matches } = app.data.value
  const match = matchForEntry(preferredEntry(entry, snapshots[OFFICIAL_ID]?.entries ?? []), matches)
  const artHeight = Math.round(width * 0.56)
  return (
    <VStack alignment="leading" spacing={8} frame={{ width }} {...easeAnimation(entry.canonicalId)}>
      <RowButton onOpen={onOpen}>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="caption" fontWeight="semibold" foregroundStyle="accentColor" lineLimit={1}>{badge}</Text>
          <Text font="title2" fontWeight="semibold" foregroundStyle="label" lineLimit={1}>{entryName(entry)}</Text>
          <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={1}>{localized(entry.summary, authorName(entry))}</Text>
        </VStack>
      </RowButton>
      <ZStack alignment="bottom" frame={{ width, height: artHeight }}
        background={<RoundedRectangle cornerRadius={20} style="continuous" fill={heroGradient(entry.color, entry.canonicalId)} />}
        clipShape={HERO_SHAPE} shadow={CARD_SHADOW}>
        <ZStack frame={{ width, height: artHeight }} accessibilityHidden>
          <RoundedRectangle cornerRadius={64} style="continuous" fill="rgba(255,255,255,0.06)"
            frame={{ width: 156, height: 156 }} rotationEffect={14} padding={{ bottom: 26 }} />
          <Image systemName={entry.icon ?? "scroll"} resizable scaleToFit frame={{ width: 82, height: 82 }}
            foregroundStyle="white" opacity={0.22} rotationEffect={-8} padding={{ bottom: 28 }} />
        </ZStack>
        <VStack spacing={0} frame={{ width, height: artHeight }}>
          <Button buttonStyle="plain" action={onOpen} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
            <Rectangle fill="rgba(0,0,0,0.001)" frame={{ maxWidth: "infinity", maxHeight: "infinity" }} contentShape="rect" />
          </Button>
          <HStack spacing={10} padding={{ horizontal: 14, top: 14, bottom: 11 }} frame={{ width }}
            background={<Rectangle fill={HERO_SCRIM} />}>
            <RowButton onOpen={onOpen}>
              <HStack spacing={10} accessibilityElement="combine">
                <IconTile entry={entry} size={42} elevated />
                <VStack alignment="leading" spacing={2}>
                  <Text font="subheadline" fontWeight="bold" foregroundStyle="white" lineLimit={1}>{entryName(entry)}</Text>
                  <Text font="caption" foregroundStyle="rgba(255,255,255,0.82)" lineLimit={1}>{authorName(entry)}</Text>
                  <StatsLine entry={entry} onDark />
                </VStack>
              </HStack>
            </RowButton>
            <ActionPill app={app} entry={entry} match={match} variant="hero" caption={versionLabel(entry.version) || undefined} />
          </HStack>
        </VStack>
      </ZStack>
    </VStack>
  )
}

function Shelf({ app, title, entries, width, subtitle, open, seeAll }: {
  app: Hub; title: string; entries: Entry[]; width: number; subtitle?: (entry: Entry) => string; open: OpenEntry; seeAll: () => void
}) {
  const columns = Array.from({ length: Math.ceil(entries.length / 3) }, (_, index) => entries.slice(index * 3, index * 3 + 3))
  return (
    <VStack alignment="leading" spacing={4} padding={{ top: 4, bottom: 12 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
      <Rectangle fill="separator" frame={{ height: 0.5 }} padding={{ horizontal: 20, bottom: 8 }} accessibilityHidden />
      <Button buttonStyle="plain" accessibilityLabel={title + " · " + t.seeAll} action={() => { HapticFeedback.selection(); seeAll() }}>
        <HStack spacing={5} padding={{ horizontal: 20 }} frame={{ maxWidth: "infinity", minHeight: 36, alignment: "leading" }} contentShape="rect">
          <Text font="title2" fontWeight="bold" foregroundStyle="label" accessibilityAddTraits="isHeader">{title}</Text>
          <Image systemName="chevron.right" font="subheadline" fontWeight="bold" foregroundStyle="secondaryLabel" accessibilityHidden />
          <Spacer />
        </HStack>
      </Button>
      <ScrollView axes="horizontal" scrollIndicator="never">
        <HStack alignment="top" spacing={10} padding={{ horizontal: 20 }}>
          {columns.map((column) => (
            <VStack key={column[0].canonicalId} alignment="leading" spacing={6} frame={{ width }}>
              {column.map((entry, index) => (
                <VStack key={entry.canonicalId} alignment="leading" spacing={6}>
                  {index > 0 ? <Rectangle fill="separator" frame={{ height: 0.5 }} padding={{ leading: 70 }} accessibilityHidden /> : null}
                  <ShelfRow app={app} entry={entry} onOpen={() => open(entry)} subtitle={subtitle?.(entry)} />
                </VStack>
              ))}
            </VStack>
          ))}
        </HStack>
      </ScrollView>
    </VStack>
  )
}
