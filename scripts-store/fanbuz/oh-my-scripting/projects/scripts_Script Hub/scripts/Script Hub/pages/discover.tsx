import { Button, Device, HStack, Image, List, Rectangle, RoundedRectangle, ScrollView, ScrollViewReader, Spacer, Text, useEffect, useMemo, useRef, VStack, ZStack } from "scripting"
import type { Color, DynamicShapeStyle } from "scripting"
import { authorName } from "../actions"
import { dailyFeatured, heat } from "../featured"
import { isChinese, localized, t } from "../i18n"
import { useChannel, useSelector } from "../hub"
import type { Hub } from "../hub"
import type { Entry, Filter } from "../types"
import { CatalogPage, compareEntries, matchesSearch, updatedTime, useCatalogRows, useCatalogSearch } from "./catalog"
import type { CatalogOptions } from "./catalog"
import { ActionPill, CloseButton, DestinationHost, EmptyView, entryName, ErrorView, flushInsets, IconTile, LoadingView, RowButton, ShelfRow, StatsLine, useDestinationController, useHubToast } from "./components"
import type { ActiveTab } from "./components"
import { DetailPage } from "./detail"
import { InstalledPage } from "./installed"
import { SourcesPage } from "./sources"
import { animate, CARD_BORDER, formatRelativeDate, heroGradient, versionLabel, WARNING_FILL, WARNING_INK } from "./theme"

type Destination = { entry: Entry } | { catalog: CatalogOptions } | { page: "installed" | "sources" }
type HomeNavigation = { reselect: { current: (() => void) | undefined }; onOpenInstalled: () => void }
type OpenEntry = (entry: Entry) => void
const categories: { title: string; icon: string; tint: Color; filter: Filter }[] = [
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
  const updated = updatedTime(entry)
  const days = (now - updated) / 86400000
  return heat(entry) + 3 * Math.max(0, 1 - Math.max(0, days) / 60)
}

function discoverSections(entries: Entry[], now: number) {
  const byHeat = (a: Entry, b: Entry) => heat(b) - heat(a) || compareEntries(a, b, "updated")
  const featured = dailyFeatured(entries, new Date(now))
  const scores = new Map(entries.filter((entry) => entry.capabilities.includes("widget")).map((entry) => [entry, widgetScore(entry, now)]))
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
      entries: [...scores.keys()]
        .sort((a, b) => scores.get(b)! - scores.get(a)! || compareEntries(a, b, "updated")).slice(0, 9),
    },
    {
      title: t.officialPicks, options: { title: t.officialPicks, initialFilter: "official" } as const,
      entries: entries.filter((entry) => entry.trust === "official").sort(byHeat).slice(0, 9),
    },
  ]
  return { featured, shelves }
}

function HomeNotice({ text, onOpen }: { text: string; onOpen?: () => void }) {
  return (
    <VStack padding={{ horizontal: 20, vertical: 4 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
      {onOpen ? (
        <RowButton onOpen={() => { HapticFeedback.selection(); onOpen() }}>
          <HStack spacing={10} padding={{ horizontal: 16, vertical: 10 }} frame={{ minHeight: 44, maxWidth: "infinity", alignment: "leading" }}
            background={<RoundedRectangle cornerRadius={14} style="continuous" fill="secondarySystemBackground" />}
            overlay={<RoundedRectangle cornerRadius={14} style="continuous" stroke={CARD_BORDER} />}>
            <Image systemName="arrow.triangle.2.circlepath" font="subheadline" foregroundStyle="accentColor" accessibilityHidden />
            <Text font="subheadline" fontWeight="semibold" fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
            <Spacer minLength={0} />
            <Image systemName="chevron.right" font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" accessibilityHidden />
          </HStack>
        </RowButton>
      ) : (
        <HStack spacing={10} padding={{ horizontal: 16, vertical: 9 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={<RoundedRectangle cornerRadius={12} style="continuous" fill={WARNING_FILL} />}>
          <Image systemName="arrow.clockwise.circle.fill" font="subheadline" foregroundStyle={WARNING_INK} accessibilityHidden />
          <Text font="footnote" fontWeight="regular" foregroundStyle={WARNING_INK} fixedSize={{ horizontal: false, vertical: true }}>{text}</Text>
        </HStack>
      )}
    </VStack>
  )
}

export function DiscoverPage({ app, home, activeTab }: { app: Hub; home?: HomeNavigation; activeTab?: ActiveTab }) {
  const { term, searchable, onSubmit, clearSearch } = useCatalogSearch()
  const nav = useDestinationController<Destination>()
  const { toast } = useHubToast(app, () => nav.isPresented() || (!!activeTab && activeTab.tab.value !== activeTab.value))
  const scrollToTop = useRef<(() => void) | undefined>(undefined)
  const { entries, officialError: error, loadingInitial, day } = useChannel(app.channels.catalog)
  const { updatesCount, needsReload } = useSelector(
    app.channels.installed,
    (slice) => home ? { updatesCount: slice.updatesCount, needsReload: slice.needsReload } : { updatesCount: 0, needsReload: false },
    (a, b) => a.updatesCount === b.updatesCount && a.needsReload === b.needsReload,
    [!!home],
  )
  const open: OpenEntry = (entry) => nav.push({ entry })
  const openInstalled = () => {
    nav.push({ page: "installed" })
    home?.onOpenInstalled()
  }

  const counts = updatesCount ? t.homeUpdates(updatesCount) : ""
  const showNotices = !!home && !term
  const showReload = showNotices && needsReload
  const showCounts = showNotices && !!counts

  const rows = useMemo(() => term
    ? entries.filter((entry) => matchesSearch(entry, term)).sort((a, b) => compareEntries(a, b, "updated"))
    : [], [entries, term])

  const searchRows = useCatalogRows(app, rows, term, open)
  const topRow = showReload ? "reload" : showCounts ? "activity" : error && entries.length ? "cache-error"
    : term ? rows[0]?.canonicalId : entries.length ? "categories" : undefined

  const homeReselect = home?.reselect
  useEffect(() => {
    if (!homeReselect) return
    homeReselect.current = () => {
      if (nav.isPresented()) nav.dismiss()
      else if (term || searchable.value) clearSearch()
      else scrollToTop.current?.()
    }
    return () => { homeReselect.current = undefined }
  }, [homeReselect, nav, term, searchable.value])

  const screenWidth = Device.screen.width
  const columnWidth = Math.min(Math.max(276, screenWidth - 50), 348)
  const { featured, shelves } = useMemo(() => discoverSections(entries, Date.now()), [entries, day])

  const discoverBody = useMemo(() => {
    if (!entries.length) return null
    const openEntry: OpenEntry = (entry) => nav.push({ entry })
    const openCatalog = (catalog: CatalogOptions) => nav.push({ catalog })
    return (
      <>
        <ScrollView key="categories" axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <HStack spacing={9} padding={{ horizontal: 20, vertical: 6 }}>
            {categories.map(({ title, icon, tint, filter }) => (
              <Button key={filter} buttonStyle="plain" action={() => { HapticFeedback.selection(); openCatalog({ title, initialFilter: filter }) }}>
                <HStack spacing={6} frame={{ minHeight: 44 }} contentShape="rect">
                  <HStack spacing={6} padding={{ horizontal: 14, vertical: 8 }} background="tertiarySystemFill" clipShape="capsule">
                    <Image systemName={icon} foregroundStyle={tint} font="subheadline" accessibilityHidden />
                    <Text font="subheadline" fontWeight="semibold" lineLimit={1} fixedSize>{title}</Text>
                  </HStack>
                </HStack>
              </Button>
            ))}
          </HStack>
        </ScrollView>
        {featured.length ? (
          <ScrollView key="featured" axes="horizontal" scrollIndicator="never" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
            <HStack alignment="top" spacing={10} padding={{ horizontal: 20, top: 6, bottom: 16 }}>
              {featured.map((entry) => (
                <HeroCard key={entry.canonicalId} app={app} entry={entry} width={columnWidth} onOpen={() => openEntry(entry)} />
              ))}
            </HStack>
          </ScrollView>
        ) : null}
        {shelves.filter((shelf) => shelf.entries.length >= 3).map((shelf) => (
          <Shelf key={shelf.title} app={app} title={shelf.title} entries={shelf.entries} width={columnWidth} subtitle={shelf.subtitle}
            open={openEntry} seeAll={() => openCatalog(shelf.options)} />
        ))}
        <VStack key="all-scripts" padding={{ horizontal: 20, top: 10, bottom: 24 }} listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden">
          <RowButton onOpen={() => { HapticFeedback.selection(); openCatalog({}) }}>
            <HStack padding={{ horizontal: 16, vertical: 14 }} frame={{ maxWidth: "infinity", alignment: "leading" }}
              background={<RoundedRectangle cornerRadius={14} style="continuous" fill="secondarySystemBackground" />}
              overlay={<RoundedRectangle cornerRadius={14} style="continuous" stroke={CARD_BORDER} />}>
              <Text font="subheadline" fontWeight="semibold" foregroundStyle="accentColor" contentTransition="numericText">{t.browseAll(entries.length)}</Text>
              <Spacer />
              <Image systemName="chevron.right" font="footnote" fontWeight="semibold" foregroundStyle="secondaryLabel" accessibilityHidden />
            </HStack>
          </RowButton>
        </VStack>
      </>
    )
  }, [entries, featured, shelves, columnWidth, app, nav])

  const empty = !entries.length ? loadingInitial ? <LoadingView message={t.fetchingScripts} /> : error ? <ErrorView message={error} retry={app.refreshAll} />
    : <EmptyView title={t.noIndex} description={t.noIndexHint} refresh={app.refreshAll} />
    : term && !rows.length ? <EmptyView title={t.noResults} description={t.noResultsHint} icon="magnifyingglass" /> : undefined

  const list = (
    <List listStyle="plain" navigationTitle={t.title}
      searchable={searchable}
      onSubmit={onSubmit} refreshable={app.refreshAll}
      toast={toast}
      toolbar={home ? { topBarTrailing: [
        <Button key="installed" title={t.installed}
          systemImage={counts ? "tray.2.fill" : "tray.2"}
          accessibilityLabel={counts ? `${t.installed} · ${counts}` : t.installed} action={openInstalled} />,
        <Button key="settings" title={t.settings} systemImage="gearshape" action={() => nav.push({ page: "sources" })} />,
      ] } : app.close ? { cancellationAction: <CloseButton action={app.close} /> } : undefined}>
      {showReload ? <HomeNotice key="reload" text={t.homeReload} /> : null}
      {showCounts ? <HomeNotice key="activity" text={counts} onOpen={openInstalled} /> : null}
      {empty ? (
        <VStack key="empty" listRowInsets={flushInsets} listRowBackground={<VStack />} listRowSeparator="hidden"
          frame={{ maxWidth: "infinity", minHeight: 280 }}>{empty}</VStack>
      ) : null}
      {error && entries.length ? <Text key="cache-error" font="footnote" foregroundStyle="secondaryLabel">{error + " " + t.cached}</Text> : null}
      {term ? searchRows : discoverBody}
    </List>
  )

  const content = !home || typeof ScrollViewReader !== "function" ? list : (
    <ScrollViewReader>
      {(proxy) => {
        scrollToTop.current = topRow && typeof proxy?.scrollTo === "function"
          ? () => animate(() => proxy.scrollTo(topRow, "top"), false) : undefined
        return list
      }}
    </ScrollViewReader>
  )

  return (
    <DestinationHost controller={nav} render={(page, visible) => (
      "entry" in page.target ? <DetailPage key={page.id} app={app} entry={page.target.entry} activeTab={activeTab} isVisible={visible} />
        : "catalog" in page.target ? <CatalogPage key={page.id} app={app} {...page.target.catalog} activeTab={activeTab} isVisible={visible} />
        : page.target.page === "installed" ? <InstalledPage key={page.id} app={app} activeTab={activeTab} isVisible={visible} />
        : <SourcesPage key={page.id} app={app} activeTab={activeTab} isVisible={visible} />
    )}>
      {content}
    </DestinationHost>
  )
}

const HERO_SHAPE = { type: "rect", cornerRadius: 18, style: "continuous" } as const
const HERO_SCRIM: DynamicShapeStyle = {
  light: { gradient: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.46)", location: 1 }], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } },
  dark: { gradient: [{ color: "rgba(0,0,0,0)", location: 0 }, { color: "rgba(0,0,0,0.56)", location: 1 }], startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } },
}

function HeroCard({ app, entry, width, onOpen }: { app: Hub; entry: Entry; width: number; onOpen: () => void }) {
  const badge = entry.trust === "official" ? t.officialPicks
    : entry.downloadCount >= 500 ? t.featured
      : entry.capabilities.includes("widget") ? t.desktopWidgets : t.featured
  const artHeight = Math.round(width * 0.56)
  const gradient = useMemo(() => heroGradient(entry.color, entry.canonicalId), [entry.color, entry.canonicalId])
  return (
    <VStack alignment="leading" spacing={8} frame={{ width }}>
      <RowButton onOpen={onOpen}>
        <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text font="caption" fontWeight="semibold" foregroundStyle="accentColor" lineLimit={1}>{badge}</Text>
          <Text font="title2" fontWeight="semibold" foregroundStyle="label" lineLimit={1}>{entryName(entry)}</Text>
          <Text font="subheadline" foregroundStyle="secondaryLabel" lineLimit={1}>{localized(entry.summary, authorName(entry))}</Text>
        </VStack>
      </RowButton>
      <ZStack alignment="bottom" frame={{ width, height: artHeight }}
        background={<RoundedRectangle cornerRadius={18} style="continuous" fill={gradient} />}
        overlay={<RoundedRectangle cornerRadius={18} style="continuous" stroke={CARD_BORDER} />}
        clipShape={HERO_SHAPE}>
        <ZStack frame={{ width, height: artHeight }} accessibilityHidden>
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
            <ActionPill app={app} entry={entry} variant="hero" caption={versionLabel(entry.version) || undefined} />
          </HStack>
        </VStack>
      </ZStack>
    </VStack>
  )
}

function Shelf({ app, title, entries, width, subtitle, open, seeAll }: {
  app: Hub; title: string; entries: Entry[]; width: number; subtitle?: (entry: Entry) => string; open: OpenEntry; seeAll: () => void
}) {
  const columns = useMemo(
    () => Array.from({ length: Math.ceil(entries.length / 3) }, (_, index) => entries.slice(index * 3, index * 3 + 3)),
    [entries],
  )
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
              {column.flatMap((entry, index) => {
                const row = <ShelfRow key={entry.canonicalId} app={app} entry={entry} onOpen={() => open(entry)} subtitle={subtitle?.(entry)} />
                return index === 0 ? [row] : [
                  <Rectangle key={"line-" + entry.canonicalId} fill="separator" frame={{ height: 0.5 }} padding={{ leading: 70 }} accessibilityHidden />,
                  row,
                ]
              })}
            </VStack>
          ))}
        </HStack>
      </ScrollView>
    </VStack>
  )
}
