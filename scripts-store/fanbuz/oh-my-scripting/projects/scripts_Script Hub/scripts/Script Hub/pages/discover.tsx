import { Button, Device, HStack, Image, List, Rectangle, RoundedRectangle, ScrollView, ScrollViewReader, Spacer, Text, useEffect, useMemo, useRef, VStack, ZStack } from "scripting"
import { authorName } from "../actions"
import { dailyFeatured, heat } from "../featured"
import { isChinese, localized, t } from "../i18n"
import type { Hub } from "../hub"
import { OFFICIAL_ID, preferredEntry } from "../registry"
import type { Entry, Filter } from "../types"
import { CatalogPage, compareEntries, matchesSearch, useCatalogSearch } from "./catalog"
import type { CatalogOptions } from "./catalog"
import { ActionPill, CatalogRow, CloseButton, EmptyView, entryName, ErrorView, flushInsets, IconTile, LoadingView, matchForEntry, RowButton, ShelfRow, useDestination, StatsLine } from "./components"
import { DetailPage } from "./detail"
import { InstalledPage } from "./installed"
import { SourcesPage } from "./sources"
import { animate, CARD_SHADOW, easeAnimation, formatRelativeDate, GLASS_SHADOW, glassOrMaterial, heroGradient, versionLabel, WARNING_FILL, WARNING_INK } from "./theme"

type Destination = { entry: Entry } | { catalog: CatalogOptions } | { page: "installed" | "sources" }
type HomeNavigation = { reselect: { current: (() => void) | undefined }; onOpenInstalled: () => void }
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

function widgetScore(entry: Entry, now: number) {
  const updated = Date.parse(entry.versionUpdatedAt ?? entry.updatedAt ?? "") || 0
  const days = (now - updated) / 86400000
  return heat(entry) + 3 * Math.max(0, 1 - Math.max(0, days) / 60)
}

function discoverSections(entries: Entry[], now: number) {
  const byHeat = (a: Entry, b: Entry) => heat(b) - heat(a) || compareEntries(a, b, "updated")
  const featured = dailyFeatured(entries, new Date(now))
  const shelves = [
    {
      title: t.updated, options: { title: t.updated, initialSort: "updated" } as const,
      entries: entries.filter((entry) => entry.versionUpdatedAt && entry.changeType !== "rollback").sort((a, b) => compareEntries(a, b, "updated")).slice(0, 9),
      subtitle: (entry: Entry) => [formatRelativeDate(entry.versionUpdatedAt, isChinese), localized(entry.summary, authorName(entry))].filter(Boolean).join(" · "),
    },
    {
      title: t.popular, options: { title: t.popular, initialSort: "downloads" } as const,
      entries: limitByRepo(entries.filter((entry) => entry.downloadCount > 0)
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
  return { featured, shelves }
}

export function DiscoverPage({ app, home }: { app: Hub; home?: HomeNavigation }) {
  const { term, searchable, onSubmit, clearSearch } = useCatalogSearch()
  const { page, presented, push, dismiss, onChanged } = useDestination<Destination>()
  const scrollToTop = useRef<(() => void) | undefined>(undefined)
  const { entries, refreshing, errors, matches, settings, needsReload } = app.data.value
  const error = errors[OFFICIAL_ID]
  const open: OpenEntry = (entry) => push({ entry })
  const browse = (catalog: CatalogOptions) => push({ catalog })
  function openInstalled() {
    push({ page: "installed" })
    home?.onOpenInstalled()
  }
  const updatesCount = home ? matches.filter((match) => "status" in match && match.status === "updateAvailable").length : 0
  const pendingCount = settings.fileAccessEnabled ? settings.pending.length : 0
  const counts = home ? [
    updatesCount ? t.homeUpdates(updatesCount) : "",
    pendingCount ? t.homePending(pendingCount) : "",
  ].filter(Boolean).join(" · ") : ""
  const showNotices = !!home && !term
  const showReload = showNotices && needsReload
  const showCounts = showNotices && !!counts
  const rows = useMemo(() => term
    ? entries.filter((entry) => matchesSearch(entry, term)).sort((a, b) => compareEntries(a, b, "updated"))
    : [], [entries, term])
  const topRow = showReload ? "reload" : showCounts ? "activity" : error && entries.length ? "cache-error"
    : term ? rows[0]?.canonicalId : entries.length ? "categories" : undefined
  const homeReselect = home?.reselect
  useEffect(() => {
    if (!homeReselect) return
    homeReselect.current = () => {
      if (presented) dismiss()
      else if (term || searchable.value) clearSearch()
      else scrollToTop.current?.()
    }
    return () => { homeReselect.current = undefined }
  }, [homeReselect, presented, term, searchable.value])
  const columnWidth = Math.min(Math.max(276, Device.screen.width - 50), 348)
  const day = new Date().toDateString()
  const { featured, shelves } = useMemo(() => discoverSections(entries, Date.now()), [entries, day])

  const destinationContent = page && (
    "entry" in page.target ? <DetailPage key={page.id} app={app} entry={page.target.entry} />
      : "catalog" in page.target ? <CatalogPage key={page.id} app={app} {...page.target.catalog} />
      : page.target.page === "installed" ? <InstalledPage key={page.id} app={app} /> : <SourcesPage key={page.id} app={app} />
  )
  const empty = !entries.length ? refreshing.length ? <LoadingView /> : error ? <ErrorView message={error} retry={app.refreshAll} />
    : <EmptyView title={t.noIndex} description={t.noIndexHint} />
    : term && !rows.length ? <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" /> : undefined
  const list = (
    <List listStyle="plain" navigationTitle={t.title}
      searchable={searchable}
      onSubmit={onSubmit} refreshable={app.refreshAll}
      toolbar={home ? { topBarTrailing: [
        <Button key="installed" title={t.installed}
          systemImage={counts ? "tray.2.fill" : "tray.2"}
          accessibilityLabel={counts ? `${t.installed} · ${counts}` : t.installed} action={openInstalled} />,
        <Button key="settings" title={t.settings} systemImage="gearshape" action={() => push({ page: "sources" })} />,
      ] } : app.close ? { cancellationAction: <CloseButton action={app.close} /> } : undefined}
      navigationDestination={{
        isPresented: presented, onChanged,
        content: destinationContent ?? <VStack />,
      }}>
      {showReload ? <HomeNotice key="reload" text={t.homeReload} /> : null}
      {showCounts ? <HomeNotice key="activity" text={counts} onOpen={openInstalled} /> : null}
      {empty ? (
        <VStack key="empty" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden"
          frame={{ maxWidth: "infinity", minHeight: 280 }}>{empty}</VStack>
      ) : null}
      {error && entries.length ? <Text key="cache-error" font="footnote" foregroundStyle="secondaryLabel">{error + " " + t.cached}</Text> : null}
      {term ? rows.map((entry) => <CatalogRow key={entry.canonicalId} app={app} entry={entry} onOpen={() => open(entry)} />) : null}
      {!term && entries.length ? (
        <ScrollView key="categories" axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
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
      {!term && featured.length ? (
        <ScrollView key="featured" axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <HStack alignment="top" spacing={10} padding={{ horizontal: 20, top: 6, bottom: 18 }}>
            {featured.map((entry) => <HeroCard key={entry.canonicalId} app={app} entry={entry} width={columnWidth} onOpen={() => open(entry)} />)}
          </HStack>
        </ScrollView>
      ) : null}
      {!term ? shelves.filter((shelf) => shelf.entries.length >= 3).map((shelf) =>
        <Shelf key={shelf.title} app={app} title={shelf.title} entries={shelf.entries} width={columnWidth} subtitle={shelf.subtitle}
          open={open} seeAll={() => browse(shelf.options)} />) : null}
      {!term && entries.length ? (
        <VStack key="all-scripts" padding={{ horizontal: 20, top: 10, bottom: 24 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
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
  if (!home || typeof ScrollViewReader !== "function") return list
  return <ScrollViewReader>
    {(proxy) => {
      scrollToTop.current = topRow && typeof proxy?.scrollTo === "function"
        ? () => animate(() => proxy.scrollTo(topRow, "top"), false) : undefined
      return list
    }}
  </ScrollViewReader>
}

function HomeNotice({ text, onOpen }: { text: string; onOpen?: () => void }) {
  return (
    <VStack padding={{ horizontal: 20, vertical: 4 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden"
      {...easeAnimation(text)}>
      {onOpen ? (
        <RowButton onOpen={() => { HapticFeedback.selection(); onOpen() }}>
          <HStack spacing={10} padding={{ horizontal: 16, vertical: 10 }} frame={{ minHeight: 44, maxWidth: "infinity", alignment: "leading" }}
            {...glassOrMaterial({ type: "rect", cornerRadius: 16, style: "continuous" })} shadow={GLASS_SHADOW}>
            <Image systemName="arrow.triangle.2.circlepath" font="subheadline" foregroundStyle="accentColor" accessibilityHidden />
            <Text font="subheadline" fontWeight="semibold" fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
            <Spacer minLength={0} />
            <Image systemName="chevron.right" font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" accessibilityHidden />
          </HStack>
        </RowButton>
      ) : (
        <HStack spacing={10} padding={{ horizontal: 16, vertical: 8 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={<RoundedRectangle cornerRadius={12} style="continuous" fill={WARNING_FILL} />}>
          <Image systemName="arrow.clockwise.circle.fill" font="subheadline" foregroundStyle={WARNING_INK} accessibilityHidden />
          <Text font="footnote" fontWeight="regular" foregroundStyle={WARNING_INK} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
        </HStack>
      )}
    </VStack>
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
