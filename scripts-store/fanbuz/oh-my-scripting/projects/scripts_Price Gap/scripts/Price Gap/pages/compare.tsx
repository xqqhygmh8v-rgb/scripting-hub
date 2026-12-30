import { Button, ContentUnavailableView, DisclosureGroup, HStack, Image, Link, List, Menu, Navigation, NavigationStack, ProgressView, Rectangle, Section, Spacer, Text, useEffect, useRef, useState, VStack, Widget } from "scripting"
import { APP_PRODUCT_ID, AppSummary, fetchListings, fetchRates, lookupApp, Rates } from "../api"
import { CLOCK_SKEW } from "../clock"
import { locale, regionName, t } from "../i18n"
import { compare, Comparison, comparisonFetchedAt, convert, formatMoney, formatPercent, Item, listingOf, localPrice, mergeProducts, Results, Row, sortItems } from "../pricing"
import { findRegion, Region } from "../regions"
import { addRecent, loadSettings, selectedRegions, Settings, settingsKey } from "../store"
import { addWatch, createWatch, isWatching, loadWatches, removeWatch, shortName, updateWatch, Watch } from "../watch"
import { AppRow, PriceRowContent, SAVING_COLOR } from "./components"
import { presentLegacySettings, SettingsPage, usesSettingsSheet } from "./settings"

// Show what has arrived if a few regions are slow.
const MAX_PLACEHOLDER_TIME = 4000
const PRICE_MAX_AGE = 60 * 60_000
const PLACEHOLDER_ROWS = 6
const SEARCHABLE_ITEMS = 8

// Slightly tighter than the system default, to fit more regions on screen.
const ROW_INSETS = { top: 9, bottom: 9, leading: 20, trailing: 20 }

const HOME_ROW_FILL = { light: "#E9F3FF", dark: "#14263B" } as const

type Props = {
  appId: string
  summary?: AppSummary
  linkRegion?: string
  // Any ID of the item to show first.
  itemId?: string
  // Presented on its own from the share sheet, so it needs a close button.
  isRoot?: boolean
  isHome?: boolean
  resumed?: number
  settings?: Settings
  watches?: Watch[]
  onOpen?: () => void
  onWatchesChanged?: (watches: Watch[]) => void
  onSettingsChanged?: (settings: Settings) => void
}

export function ComparePage({
  appId, summary, linkRegion, itemId, isRoot, isHome = false, resumed = 0, settings: sharedSettings, watches: sharedWatches,
  onOpen, onWatchesChanged, onSettingsChanged,
}: Props) {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(() => sharedSettings ?? loadSettings())
  const key = settingsKey(settings)
  const [app, setApp] = useState(summary)
  const [rates, setRates] = useState<Rates>()
  const [ratesFailed, setRatesFailed] = useState(false)
  const [results, setResults] = useState<Results>({})
  const [loadingPrices, setLoadingPrices] = useState(false)
  // Once results are on screen they stay there while more regions load.
  const [canShowPartial, setCanShowPartial] = useState(false)
  const [selected, setSelected] = useState(itemId)
  const [watches, setWatches] = useState(() => sharedWatches ?? loadWatches())
  const [activeSheet, setActiveSheet] = useState<"item" | "settings">("item")
  const [sheetPresented, setSheetPresented] = useState(false)
  const [settingsSession, setSettingsSession] = useState(0)
  const [toast, setToast] = useState("")
  const latestRun = useRef(0)
  const mounted = useRef(false)
  const savedRecent = useRef(false)

  const home = findRegion(settings.home)!
  const regions = selectedRegions(settings)

  useEffect(() => {
    if (sharedSettings) setSettings(sharedSettings)
  }, [sharedSettings && settingsKey(sharedSettings)])
  useEffect(() => {
    if (sharedWatches) setWatches(sharedWatches)
  }, [sharedWatches])

  async function loadRates() {
    try {
      setRatesFailed(false)
      const next = await fetchRates()
      if (mounted.current) setRates(next)
    } catch {
      if (mounted.current) setRatesFailed(true)
    }
  }

  async function loadPrices(targets: Region[], refresh = false, keepOnError = false) {
    const run = ++latestRun.current
    // A newer load can start at any time, for example after changing regions.
    const isActive = () => mounted.current && run === latestRun.current
    setLoadingPrices(true)
    await fetchListings(appId, targets, (region, result) => setResults((current) => {
      if (keepOnError && "error" in result && listingOf(current[region.code])) return current
      return { ...current, [region.code]: result }
    }), { refresh, isActive })
    if (isActive()) {
      setCanShowPartial(true)
      setLoadingPrices(false)
    }
  }

  useEffect(() => {
    mounted.current = true
    onOpen?.()
    loadRates()
    if (!summary) lookupApp(appId, [settings.home, linkRegion, "us"]).then((next) => {
      if (mounted.current) setApp(next)
    }, () => {})
    const timer = setTimeout(() => setCanShowPartial(true), MAX_PLACEHOLDER_TIME)
    return () => {
      mounted.current = false
      latestRun.current += 1
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    loadPrices(regions.filter((region) => !listingOf(results[region.code])))
  }, [settings.regions.join()])

  async function refresh() {
    await Promise.all([loadRates(), loadPrices(regions, true)])
  }

  function retry(targets: Region[]) {
    setResults((current) => ({ ...current, ...Object.fromEntries(targets.map((region) => [region.code, undefined])) }))
    loadPrices(targets, true)
  }

  function applySettings() {
    const next = loadSettings()
    setSettings(next)
    onSettingsChanged?.(next)
  }

  function changeSheet(isPresented: boolean) {
    setSheetPresented(isPresented)
    if (!isPresented && activeSheet === "settings") applySettings()
  }

  function openSheet(sheet: "item" | "settings") {
    if (sheet === "settings") setSettingsSession((session) => session + 1)
    setActiveSheet(sheet)
    setSheetPresented(true)
  }

  function openSettings() {
    if (usesSettingsSheet(isHome)) openSheet("settings")
    else return presentLegacySettings(applySettings)
  }

  async function copy(text: string, message: string) {
    try {
      await Pasteboard.setString(text)
      HapticFeedback.notificationSuccess()
      if (mounted.current) setToast(message)
    } catch {
      // Copy is optional in embedded and extension hosts.
    }
  }

  const items = mergeProducts(regions, results, settings.home)
  const selectedWatch = selected ? watches.find((candidate) => isWatching(candidate, appId, [selected])) : undefined
  const replacement = selectedWatch && items.find((candidate) => isWatching(selectedWatch, appId, candidate.ids))
  const item = items.find((candidate) => candidate.ids.includes(selected ?? "")) ?? replacement ?? items[0]
  const info = app ?? regions.map((region) => listingOf(results[region.code])?.app).find(Boolean)
  useEffect(() => {
    if (isRoot && (linkRegion || !itemId) && info && !savedRecent.current) {
      savedRecent.current = true
      addRecent(info)
    }
  }, [info?.id])
  const loaded = regions.filter((region) => results[region.code]).length
  const errorOf = (region: Region) => {
    const result = results[region.code]
    return result && "error" in result ? result.error : undefined
  }
  const failed = regions.filter((region) => errorOf(region) !== undefined)
  const fetchedAt = comparisonFetchedAt(regions, results)
  useEffect(() => {
    const now = Date.now()
    if (!resumed || loadingPrices || fetchedAt === undefined ||
        (fetchedAt <= now + CLOCK_SKEW && now - fetchedAt < PRICE_MAX_AGE)) return
    loadRates()
    loadPrices(regions, false, true)
  }, [resumed])
  // With every region failing, the reason is more useful than the list of regions.
  const failureDetail = failed.length === regions.length ? errorOf(failed[0]) : failed.map(regionName).join(t.separator)
  const isLoading = loaded < regions.length || (!rates && !ratesFailed)
  const comparison = rates && (!isLoading || canShowPartial) ? compare(item?.ids ?? [], regions, results, home, rates) : undefined
  const ranking = comparison?.rows.length ? comparison : undefined
  const isEmpty = !isLoading && !failed.length && !items.length
  const isUnavailable = isEmpty && regions.every((region) => !listingOf(results[region.code]))

  const watch = item && watches.find((candidate) => isWatching(candidate, appId, item.ids))
  const canWatch = Boolean(info && ranking && !isLoading && !loadingPrices && fetchedAt !== undefined)
  useEffect(() => {
    if (replacement && replacement.id === item?.id && !isLoading && !loadingPrices && !failed.length && !replacement.ids.includes(selected ?? "")) {
      setSelected(replacement.id)
    }
  }, [isLoading, loadingPrices, failed.length, replacement?.id, item?.id, selected])

  function changeWatches(next: Watch[]) {
    setWatches(next)
    onWatchesChanged?.(next)
    Widget.reloadAll()
  }

  function toggleWatch() {
    if (!item || (!watch && !canWatch)) return
    if (!watch && key !== settingsKey(loadSettings())) {
      applySettings()
      return
    }
    HapticFeedback.selection()
    const next = watch ? removeWatch(appId, item.ids) : addWatch(createWatch(info!, item, ranking!, settings, fetchedAt))
    changeWatches(next)
    if (next.some((candidate) => isWatching(candidate, appId, item.ids)) === !watch) {
      setToast(watch ? t.unwatched : t.watched(item.id === APP_PRODUCT_ID ? shortName(info!) : item.name))
    }
  }

  // Prices just loaded are newer than the ones saved for the widget. Incomplete results don't replace them.
  const lowest = ranking?.rows[0]
  useEffect(() => {
    if (watch && item && info && ranking && canWatch && !failed.length &&
        updateWatch(createWatch(info, item, ranking, settings, fetchedAt), watch)) changeWatches(loadWatches())
  }, [canWatch, failed.length, fetchedAt, item?.ids.join(), key, lowest?.region.code, lowest?.converted, ranking?.home?.converted])

  const copyAll = () => {
    const lines = ranking!.rows.map((row) => `${regionName(row.region)}  ${localPrice(row.price, row.region)}  ≈ ${formatMoney(row.converted, home.currency)}`)
    copy([`${info?.name ?? ""} · ${itemName(item)}`, ...lines].join("\n"), t.copiedAll)
  }

  return (
    <List
      navigationTitle={info?.name ?? t.title}
      navigationBarTitleDisplayMode="inline"
      listSectionSpacing="compact"
      contentMargins={{ edges: "top", insets: 12, placement: "scrollContent" }}
      refreshable={refresh}
      toast={{ isPresented: Boolean(toast), onChanged: (isPresented: boolean) => !isPresented && setToast(""), message: toast }}
      sheet={{
        isPresented: sheetPresented,
        onChanged: changeSheet,
        content: activeSheet === "settings" ? <SettingsPage key={settingsSession} onClose={() => changeSheet(false)} /> : (
          <ItemSheet
            items={rates ? sortItems(items, rates) : items}
            selected={item?.id}
            priceOf={(candidate) => itemPrice(candidate, home, rates)}
            onSelect={(id) => {
              setSelected(id)
              changeSheet(false)
            }}
            onClose={() => changeSheet(false)}
          />
        ),
      }}
      toolbar={{
        cancellationAction: isRoot ? <Button title={t.close} systemImage="xmark" action={() => dismiss()} /> : undefined,
        topBarTrailing: [
          <Button title={watch ? t.unwatch : t.watch} systemImage={watch ? "star.fill" : "star"} tint={watch ? "systemOrange" : undefined} action={toggleWatch} disabled={!watch && !canWatch} />,
          <Menu title={t.more} systemImage="ellipsis">
            <Button title={t.regions} systemImage="globe" action={openSettings} />
            <Button title={t.copyAll} systemImage="doc.on.doc" action={copyAll} disabled={!ranking} />
            <Button title={t.openStore} systemImage="arrow.up.forward.app" action={() => openStore(appId, home)} />
          </Menu>,
        ],
      }}
    >
      <Section>
        {info ? (
          <HStack listRowInsets={ROW_INSETS}>
            <AppRow app={info} />
          </HStack>
        ) : (
          <HStack listRowInsets={ROW_INSETS} redacted="placeholder" accessibilityHidden>
            <AppRow app={{ id: appId, name: t.title, developer: t.title, icon: "" }} />
          </HStack>
        )}
        {item && (items.length > 1 || item.id !== APP_PRODUCT_ID) ? (
          <Button buttonStyle="plain" listRowInsets={ROW_INSETS} action={() => openSheet("item")}>
            <ItemRow item={item} count={items.length} price={itemPrice(item, home, rates)} />
          </Button>
        ) : null}
        {ranking ? <Conclusion comparison={ranking} home={home} /> : null}
        {isLoading ? <LoadingRow loaded={loaded} total={regions.length} /> : null}
        {ratesFailed ? <RetryRow title={t.ratesFailed} detail={t.networkMessage} action={loadRates} /> : null}
      </Section>

      {ranking ? (
        <Section header={<Text>{t.ranking(home.currency)}</Text>} footer={<RatesNote rates={rates!} />}>
          {ranking.rows.map((row) => {
            const text = `${regionName(row.region)} ${localPrice(row.price, row.region)}`
            return <PriceRow key={row.region.code} row={row} home={home} onCopy={() => copy(text, t.copied(text))} onOpen={() => openStore(appId, row.region)} />
          })}
        </Section>
      ) : isLoading ? (
        <Section header={<Text>{t.ranking(home.currency)}</Text>}>
          {Array.from({ length: PLACEHOLDER_ROWS }, (_, index) => (
            <HStack key={index} spacing={10} listRowInsets={ROW_INSETS} redacted="placeholder" accessibilityHidden>
              <PriceRowContent row={{ region: home, price: "$00.00", converted: 100, difference: -0.1 }} home={home} />
            </HStack>
          ))}
        </Section>
      ) : null}

      {!isLoading && failed.length ? (
        <Section>
          <RetryRow title={t.failed(failed.length)} detail={failureDetail!} action={() => retry(failed)} />
        </Section>
      ) : null}
      {!isLoading && ranking && ranking.unavailable.length + ranking.notListed.length ? <NoPriceSection {...ranking} /> : null}
      {isEmpty ? (
        <ContentUnavailableView
          title={isUnavailable ? t.unavailableTitle : t.noPricesTitle}
          systemImage={isUnavailable ? "globe" : "tag.slash"}
          description={isUnavailable ? t.unavailableMessage : t.noPricesMessage}
        />
      ) : null}
    </List>
  )
}

function ItemRow({ item, count, price }: { item: Item; count: number; price: string }) {
  return (
    <HStack spacing={8} contentShape="rect" accessibilityElement="combine">
      <VStack alignment="leading" spacing={2}>
        <Text font="footnote" foregroundStyle="secondaryLabel">
          {count > 1 ? t.itemCount(count) : t.item}
        </Text>
        <Text fontWeight="medium" lineLimit={2}>
          {itemName(item)}
        </Text>
      </VStack>
      <Spacer minLength={0} />
      <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit lineLimit={1} minScaleFactor={0.8} layoutPriority={1}>
        {price}
      </Text>
      <Image systemName="chevron.up.chevron.down" font="footnote" foregroundStyle="tertiaryLabel" accessibilityHidden />
    </HStack>
  )
}

function Conclusion({ comparison, home }: { comparison: Comparison; home: Region }) {
  const lowest = comparison.rows[0]
  const homeRow = comparison.home
  const saving = homeRow ? homeRow.converted - lowest.converted : 0
  const homeName = regionName(home)
  const summary = !homeRow
    ? comparison.unavailable.includes(home)
      ? t.homeUnavailable(homeName)
      : t.homeNotListed(homeName)
    : saving > 0
      ? t.cheaper(homeName, formatMoney(saving, home.currency), formatPercent(saving / homeRow.converted))
      : t.alreadyLowest(homeName)
  return (
    <HStack spacing={8} listRowInsets={ROW_INSETS} accessibilityElement="combine">
      <VStack alignment="leading" spacing={2}>
        <Text fontWeight="medium" lineLimit={2}>
          {t.lowest(regionName(lowest.region))}
        </Text>
        <Text font="subheadline" fontWeight="medium" foregroundStyle={saving > 0 ? SAVING_COLOR : "secondaryLabel"}>
          {summary}
        </Text>
      </VStack>
      <Spacer minLength={0} />
      <Text font="title2" fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.8} layoutPriority={1}>
        {formatMoney(lowest.converted, home.currency)}
      </Text>
    </HStack>
  )
}

function LoadingRow({ loaded, total }: { loaded: number; total: number }) {
  return (
    <VStack alignment="leading" spacing={8} accessibilityElement="combine">
      <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit>
        {t.loading(loaded, total)}
      </Text>
      <ProgressView value={loaded} total={total} progressViewStyle="linear" />
    </VStack>
  )
}

function PriceRow({ row, home, onCopy, onOpen }: { row: Row; home: Region; onCopy: () => void; onOpen: () => void }) {
  return (
    <Button
      buttonStyle="plain"
      listRowInsets={ROW_INSETS}
      action={onCopy}
      accessibilityHint={t.copyPrice}
      accessibilityActions={[{ name: t.openStore, action: onOpen }]}
      listRowBackground={row.region.code === home.code ? <Rectangle fill={HOME_ROW_FILL} /> : undefined}
      contextMenu={{
        menuItems: (
          <>
            <Button title={t.copyPrice} systemImage="doc.on.doc" action={onCopy} />
            <Button title={t.openStore} systemImage="arrow.up.forward.app" action={onOpen} />
          </>
        ),
      }}
    >
      <HStack spacing={10} contentShape="rect" accessibilityElement="combine">
        <PriceRowContent row={row} home={home} />
      </HStack>
    </Button>
  )
}

function RetryRow({ title, detail, action }: { title: string; detail: string; action: () => void }) {
  return (
    <HStack spacing={12}>
      <VStack alignment="leading" spacing={2}>
        <Text>{title}</Text>
        <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={3}>
          {detail}
        </Text>
      </VStack>
      <Spacer />
      <Button title={t.retry} buttonStyle="borderless" action={action} />
    </HStack>
  )
}

function NoPriceSection({ unavailable, notListed }: Pick<Comparison, "unavailable" | "notListed">) {
  const names = (regions: Region[]) => regions.map(regionName).join(t.separator)
  return (
    <Section>
      <DisclosureGroup title={t.noPrice(unavailable.length + notListed.length)}>
        <VStack alignment="leading" spacing={6} font="subheadline" foregroundStyle="secondaryLabel">
          {unavailable.length ? <Text>{t.unavailableIn(names(unavailable))}</Text> : null}
          {notListed.length ? <Text>{t.notListedIn(names(notListed))}</Text> : null}
          {notListed.length ? <Text font="footnote">{t.notListedNote}</Text> : null}
        </VStack>
      </DisclosureGroup>
    </Section>
  )
}

function RatesNote({ rates }: { rates: Rates }) {
  const date = new Date(rates.updatedAt).toLocaleDateString(locale, { month: "long", day: "numeric" })
  return (
    <VStack alignment="leading" spacing={4}>
      <Text>{t.ratesNote(date)}</Text>
      <Link url="https://www.exchangerate-api.com">{t.ratesSource}</Link>
    </VStack>
  )
}

type ItemSheetProps = {
  items: Item[]
  selected?: string
  priceOf: (item: Item) => string
  onSelect: (id: string) => void
  onClose: () => void
}

function ItemSheet({ items, selected, priceOf, onSelect, onClose }: ItemSheetProps) {
  const [query, setQuery] = useState("")
  const term = query.trim().toLowerCase()
  const visible = items.filter((item) => itemName(item).toLowerCase().includes(term))
  return (
    <NavigationStack presentationDetents={["medium", "large"]} presentationDragIndicator="visible">
      <List
        navigationTitle={t.item}
        navigationBarTitleDisplayMode="inline"
        searchable={items.length > SEARCHABLE_ITEMS ? { value: query, onChanged: setQuery, prompt: t.itemPrompt } : undefined}
        toolbar={{ confirmationAction: <Button title={t.done} action={onClose} /> }}
        overlay={visible.length ? undefined : <ContentUnavailableView title={t.noItems} systemImage="magnifyingglass" />}
      >
        {visible.map((item) => (
          <Button key={item.id} buttonStyle="plain" action={() => onSelect(item.id)} accessibilityAddTraits={item.id === selected ? "isSelected" : undefined}>
            <HStack spacing={12} contentShape="rect" accessibilityElement="combine">
              <VStack alignment="leading" spacing={2}>
                <Text lineLimit={2}>{itemName(item)}</Text>
                <Text font="footnote" foregroundStyle="secondaryLabel">
                  {t.regionCount(item.byRegion.size)}
                </Text>
              </VStack>
              <Spacer />
              <Text foregroundStyle="secondaryLabel" monospacedDigit layoutPriority={1}>
                {priceOf(item)}
              </Text>
              <Image systemName="checkmark" fontWeight="semibold" foregroundStyle="accentColor" opacity={item.id === selected ? 1 : 0} accessibilityHidden />
            </HStack>
          </Button>
        ))}
      </List>
    </NavigationStack>
  )
}

const itemName = (item: Item) => (item.id === APP_PRODUCT_ID ? t.appPrice : item.name)

// Falls back to a converted price when the reference region doesn't sell the item.
function itemPrice(item: Item, home: Region, rates?: Rates): string {
  if (item.region.code === home.code) return item.price
  if (!rates) return localPrice(item.price, item.region)
  return `≈ ${formatMoney(convert(item.amount, item.region.currency, home.currency, rates), home.currency)}`
}

const openStore = (appId: string, region: Region) => Safari.openURL(`https://apps.apple.com/${region.code}/app/id${appId}`)
