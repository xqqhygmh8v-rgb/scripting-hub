import { Button, ContentUnavailableView, DisclosureGroup, HStack, Image, Link, List, Menu, Navigation, NavigationStack, ProgressView, Rectangle, Section, Spacer, Text, useEffect, useRef, useState, VStack, Widget } from "scripting"
import { APP_PRODUCT_ID, AppSummary, fetchListings, fetchRates, lookupApp, Rates } from "../api"
import { locale, regionName, t } from "../i18n"
import { compare, Comparison, convert, currencyHint, formatDifference, formatMoney, formatPercent, Item, listingOf, localPrice, mergeProducts, Results, Row, sortItems } from "../pricing"
import { findRegion, Region } from "../regions"
import { loadSettings, selectedRegions } from "../store"
import { addWatch, createWatch, isWatching, loadWatches, removeWatch, shortName, updateWatch, Watch } from "../watch"
import { AppRow, ReferenceTag, RegionBadge, SAVING_COLOR } from "./components"
import { SettingsPage } from "./settings"

// Show what has arrived if a few regions are slow.
const MAX_PLACEHOLDER_TIME = 4000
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
  onOpen?: () => void
  onWatchesChanged?: (watches: Watch[]) => void
}

export function ComparePage({ appId, summary, linkRegion, itemId, isRoot, onOpen, onWatchesChanged }: Props) {
  const dismiss = Navigation.useDismiss()
  const [settings, setSettings] = useState(loadSettings)
  const [app, setApp] = useState(summary)
  const [rates, setRates] = useState<Rates>()
  const [ratesFailed, setRatesFailed] = useState(false)
  const [results, setResults] = useState<Results>({})
  // Once results are on screen they stay there while more regions load.
  const [canShowPartial, setCanShowPartial] = useState(false)
  const [selected, setSelected] = useState(itemId)
  const [watches, setWatches] = useState(loadWatches)
  const [isChoosingItem, setIsChoosingItem] = useState(false)
  const [toast, setToast] = useState("")
  const latestRun = useRef(0)

  const home = findRegion(settings.home)!
  const regions = selectedRegions(settings)

  async function loadRates() {
    try {
      setRatesFailed(false)
      setRates(await fetchRates())
    } catch {
      setRatesFailed(true)
    }
  }

  async function loadPrices(targets: Region[], refresh = false) {
    const run = ++latestRun.current
    // A newer load can start at any time, for example after changing regions.
    const isActive = () => run === latestRun.current
    await fetchListings(appId, targets, (region, result) => setResults((current) => ({ ...current, [region.code]: result })), { refresh, isActive })
    if (isActive()) setCanShowPartial(true)
  }

  useEffect(() => {
    onOpen?.()
    loadRates()
    if (!summary) lookupApp(appId, [settings.home, linkRegion, "us"]).then(setApp, () => {})
    const timer = setTimeout(() => setCanShowPartial(true), MAX_PLACEHOLDER_TIME)
    return () => clearTimeout(timer)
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

  async function openSettings() {
    await Navigation.present(<SettingsPage />)
    setSettings(loadSettings())
  }

  async function copy(text: string, message: string) {
    await Pasteboard.setString(text)
    HapticFeedback.notificationSuccess()
    setToast(message)
  }

  const items = mergeProducts(regions, results, settings.home)
  const item = items.find((candidate) => candidate.ids.includes(selected ?? "")) ?? items[0]
  const info = app ?? regions.map((region) => listingOf(results[region.code])?.app).find(Boolean)
  const loaded = regions.filter((region) => results[region.code]).length
  const errorOf = (region: Region) => {
    const result = results[region.code]
    return result && "error" in result ? result.error : undefined
  }
  const failed = regions.filter((region) => errorOf(region) !== undefined)
  // With every region failing, the reason is more useful than the list of regions.
  const failureDetail = failed.length === regions.length ? errorOf(failed[0]) : failed.map(regionName).join(t.separator)
  const isLoading = loaded < regions.length || (!rates && !ratesFailed)
  const comparison = rates && (!isLoading || canShowPartial) ? compare(item?.ids ?? [], regions, results, home, rates) : undefined
  const ranking = comparison?.rows.length ? comparison : undefined
  const isEmpty = !isLoading && !failed.length && !items.length
  const isUnavailable = isEmpty && regions.every((region) => !listingOf(results[region.code]))

  const watch = item && watches.find((candidate) => isWatching(candidate, appId, item.ids))
  const canWatch = Boolean(info && ranking && !isLoading)

  function changeWatches(next: Watch[]) {
    setWatches(next)
    onWatchesChanged?.(next)
    Widget.reloadAll()
  }

  function toggleWatch() {
    HapticFeedback.selection()
    changeWatches(watch ? removeWatch(appId, item.ids) : addWatch(createWatch(info!, item, ranking!, home.code)))
    setToast(watch ? t.unwatched : t.watched(item.id === APP_PRODUCT_ID ? shortName(info!) : item.name))
  }

  // Prices just loaded are newer than the ones saved for the widget. Incomplete results don't replace them.
  const lowest = ranking?.rows[0]
  useEffect(() => {
    if (watch && canWatch && !failed.length) changeWatches(updateWatch(createWatch(info!, item, ranking!, home.code)))
  }, [canWatch, failed.length, item?.id, home.code, lowest?.region.code, lowest?.converted, ranking?.home?.converted])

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
        isPresented: isChoosingItem,
        onChanged: setIsChoosingItem,
        content: (
          <ItemSheet
            items={rates ? sortItems(items, rates) : items}
            selected={item?.id}
            priceOf={(candidate) => itemPrice(candidate, home, rates)}
            onSelect={(id) => {
              setSelected(id)
              setIsChoosingItem(false)
            }}
            onClose={() => setIsChoosingItem(false)}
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
          <Button buttonStyle="plain" listRowInsets={ROW_INSETS} action={() => setIsChoosingItem(true)}>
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
      <Spacer />
      <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit lineLimit={1} layoutPriority={1}>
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
      <Spacer />
      <Text font="title2" fontWeight="bold" monospacedDigit lineLimit={1} layoutPriority={1}>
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

function PriceRowContent({ row, home }: { row: Row; home: Region }) {
  const isHome = row.region.code === home.code
  const hint = currencyHint(row.price, row.region.currency)
  return (
    <>
      <RegionBadge region={row.region} isHome={isHome} />
      <VStack alignment="leading" spacing={2}>
        <Text lineLimit={2}>{regionName(row.region)}</Text>
        <HStack alignment="firstTextBaseline" spacing={4}>
          <Text font="subheadline" foregroundStyle="secondaryLabel" monospacedDigit>
            {row.price}
          </Text>
          {hint ? (
            <Text font="caption" foregroundStyle="secondaryLabel">
              {hint}
            </Text>
          ) : null}
        </HStack>
      </VStack>
      <Spacer />
      <VStack alignment="trailing" spacing={2} layoutPriority={1}>
        <Text fontWeight="semibold" monospacedDigit lineLimit={1}>
          {formatMoney(row.converted, home.currency)}
        </Text>
        {isHome ? (
          <ReferenceTag />
        ) : row.difference !== undefined ? (
          <Text font="subheadline" fontWeight="medium" foregroundStyle={row.difference <= -0.005 ? SAVING_COLOR : "secondaryLabel"} monospacedDigit>
            {formatDifference(row.difference)}
          </Text>
        ) : null}
      </VStack>
    </>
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
