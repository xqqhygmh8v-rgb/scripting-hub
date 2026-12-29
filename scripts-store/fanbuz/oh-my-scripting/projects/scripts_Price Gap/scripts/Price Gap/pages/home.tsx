import { Button, ContentUnavailableView, HStack, Image, List, Menu, Navigation, NavigationLink, NavigationStack, ProgressView, Section, Spacer, Text, useEffect, useRef, useState, VStack, Widget } from "scripting"
import { AppSummary, lookupApp, parseAppLink, parseAppStoreUrl, searchApps } from "../api"
import { regionName, t } from "../i18n"
import { findRegion, Region } from "../regions"
import { addRecent, clearRecents, loadRecents, loadSettings, removeRecent, selectedRegions, Settings } from "../store"
import { loadWatches, refreshWatches, removeWatch, shortName, Watch } from "../watch"
import { formatMoney, formatPercent } from "../pricing"
import { ComparePage } from "./compare"
import { AppIcon, AppRow, SAVING_COLOR } from "./components"
import { SettingsPage } from "./settings"
import { SubscriptionsPage } from "./subscriptions"

type Search = { status: "idle" | "loading" | "failed" } | { status: "done"; apps: AppSummary[] }

export function HomePage({ initialQuery = "" }: { initialQuery?: string }) {
  const dismiss = Navigation.useDismiss()
  const [query, setQuery] = useState(initialQuery)
  const latestQuery = useRef(initialQuery)
  const [term, setTerm] = useState(initialQuery.trim())
  const [search, setSearch] = useState<Search>({ status: "idle" })
  const [recents, setRecents] = useState(loadRecents)
  const [watches, setWatches] = useState(loadWatches)
  const [settings, setSettings] = useState(loadSettings)
  // Apps missing at home can be found in another store without changing the reference region.
  const [searchCode, setSearchCode] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const searchRegion = findRegion(searchCode) ?? findRegion(settings.home)!
  const link = parseAppLink(term)

  function changeQuery(value: string) {
    latestQuery.current = value
    setQuery(value)
    const trimmed = value.trim()
    // The native search binding also reports text that an input method is still composing.
    if (!trimmed || parseAppStoreUrl(trimmed)) setTerm(trimmed)
  }

  useEffect(() => {
    if (!term) {
      setSearch({ status: "idle" })
      return
    }
    let active = true
    setSearch({ status: "loading" })
    async function runSearch() {
      try {
        const apps = link ? [await lookupApp(link.id, [searchRegion.code, link.region, "us"])].filter((app) => app !== undefined) : await searchApps(term, searchRegion.code)
        if (active) setSearch({ status: "done", apps })
      } catch {
        if (active) setSearch({ status: "failed" })
      }
    }
    runSearch()
    return () => {
      active = false
    }
  }, [term, searchRegion.code, attempt])

  async function openSettings() {
    await Navigation.present(<SettingsPage />)
    updateSettings(loadSettings())
  }

  function updateSettings(next: Settings) {
    setSettings(next)
    // Saved prices belong to the previous reference region and selection.
    if (JSON.stringify(next) !== JSON.stringify(settings)) refreshWatched()
  }

  async function refreshWatched() {
    await refreshWatches(setWatches)
    Widget.reloadAll()
  }

  async function confirmClear() {
    const confirmed = await Dialog.confirm({ title: t.clearTitle, message: t.clearMessage, cancelLabel: t.cancel, confirmLabel: t.clear })
    if (confirmed) setRecents(clearRecents())
  }

  const appLink = (app: AppSummary, onRemove?: () => void) => (
    <NavigationLink
      key={app.id}
      destination={<ComparePage appId={app.id} summary={app} onOpen={() => setRecents(addRecent(app))} onWatchesChanged={setWatches} />}
      trailingSwipeActions={onRemove && { actions: [<Button title={t.remove} role="destructive" action={onRemove} />] }}
    >
      <AppRow app={app} />
    </NavigationLink>
  )

  function unwatch(watch: Watch) {
    setWatches(removeWatch(watch.app.id, watch.ids))
    Widget.reloadAll()
  }

  const overlay = () => {
    if (search.status === "loading") return <ProgressView />
    if (search.status === "failed") {
      return (
        <ContentUnavailableView
          label={<Text>{t.searchFailed}</Text>}
          description={<Text>{t.networkMessage}</Text>}
          actions={[<Button title={t.retry} action={() => setAttempt(attempt + 1)} />]}
        />
      )
    }
    if (search.status === "done" && !search.apps.length) {
      return <ContentUnavailableView title={t.noResults} systemImage="magnifyingglass" description={t.noResultsMessage} />
    }
  }

  return (
    <NavigationStack onSubmit={{ triggers: "search", action: () => setTerm(latestQuery.current.trim()) }}>
      <List
        navigationTitle={t.title}
        searchable={{ value: query, onChanged: changeQuery, prompt: t.searchPrompt, placement: "navigationBarDrawerAlwaysDisplay" }}
        overlay={overlay()}
        refreshable={!term && watches.length ? refreshWatched : undefined}
        toolbar={{
          cancellationAction: <Button title={t.close} systemImage="xmark" action={() => dismiss()} />,
          topBarTrailing: (
            <Button action={openSettings} accessibilityLabel={`${t.regions}, ${regionName(findRegion(settings.home)!)}`}>
              <HStack spacing={4}>
                <Image systemName="globe" />
                <Text fontWeight="medium">{settings.home.toUpperCase()}</Text>
              </HStack>
            </Button>
          ),
        }}
      >
        {term ? (
          <Section header={link ? <Text>{t.results}</Text> : <SearchHeader region={searchRegion} regions={selectedRegions(settings)} onSelect={setSearchCode} />}>
            {search.status === "done" ? search.apps.map((app) => appLink(app)) : null}
          </Section>
        ) : null}
        {!term ? (
          <Section footer={!watches.length && !recents.length ? <Text>{t.searchHelp}</Text> : undefined}>
            <NavigationLink destination={<SubscriptionsPage onSettingsChanged={updateSettings} />}>
              <HStack spacing={12} accessibilityElement="combine">
                <Image systemName="apple.logo" foregroundStyle="accentColor" frame={{ width: 24 }} accessibilityHidden />
                <Text>{t.subscriptions}</Text>
              </HStack>
            </NavigationLink>
          </Section>
        ) : null}
        {!term && watches.length ? (
          <Section header={<Text>{t.watching}</Text>} footer={<Text>{t.widgetHint}</Text>}>
            {watches.map((watch) => (
              <NavigationLink
                key={`${watch.app.id}-${watch.ids[0]}`}
                destination={<ComparePage appId={watch.app.id} summary={watch.app} itemId={watch.ids[0]} onWatchesChanged={setWatches} />}
                trailingSwipeActions={{ actions: [<Button title={t.unwatch} role="destructive" action={() => unwatch(watch)} />] }}
              >
                <WatchRow watch={watch} />
              </NavigationLink>
            ))}
          </Section>
        ) : null}
        {!term && recents.length ? (
          <Section
            header={
              <HStack alignment="firstTextBaseline">
                <Text>{t.recents}</Text>
                <Spacer />
                <Button title={t.clear} font="subheadline" action={confirmClear} />
              </HStack>
            }
          >
            {recents.map((app) => appLink(app, () => setRecents(removeRecent(app.id))))}
          </Section>
        ) : null}
      </List>
    </NavigationStack>
  )
}

function WatchRow({ watch }: { watch: Watch }) {
  const home = findRegion(watch.home)!
  const saving = watch.saving ?? 0
  return (
    <HStack spacing={12} accessibilityElement="combine">
      <AppIcon url={watch.app.icon} size={44} />
      <VStack alignment="leading" spacing={2}>
        <Text font="headline" lineLimit={2}>
          {watch.name || shortName(watch.app)}
        </Text>
        <Text font="footnote" foregroundStyle="secondaryLabel" lineLimit={1}>
          {watch.name ? shortName(watch.app) : watch.app.developer}
        </Text>
      </VStack>
      <Spacer />
      <VStack alignment="trailing" spacing={2} layoutPriority={1}>
        <Text fontWeight="semibold" monospacedDigit lineLimit={1}>
          {formatMoney(watch.lowest.converted, home.currency)}
        </Text>
        <Text font="footnote" fontWeight="medium" foregroundStyle={saving > 0 ? SAVING_COLOR : "secondaryLabel"} lineLimit={1}>
          {[regionName(findRegion(watch.lowest.code)!), saving > 0 && t.save(formatPercent(saving))].filter(Boolean).join(" · ")}
        </Text>
      </VStack>
    </HStack>
  )
}

function SearchHeader({ region, regions, onSelect }: { region: Region; regions: Region[]; onSelect: (code: string) => void }) {
  return (
    <HStack alignment="firstTextBaseline">
      <Text>{t.results}</Text>
      <Spacer />
      <Menu
        label={
          <HStack spacing={4} font="subheadline" foregroundStyle="accentColor">
            <Text>{regionName(region)}</Text>
            <Image systemName="chevron.up.chevron.down" font="caption" />
          </HStack>
        }
      >
        {regions.map((item) => (
          <Button key={item.code} title={regionName(item)} systemImage={item.code === region.code ? "checkmark" : undefined} action={() => onSelect(item.code)} />
        ))}
      </Menu>
    </HStack>
  )
}
