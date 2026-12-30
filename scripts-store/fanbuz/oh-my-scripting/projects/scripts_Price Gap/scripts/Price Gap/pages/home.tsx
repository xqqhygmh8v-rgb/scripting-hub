import * as Scripting from "scripting"
import { Button, ContentUnavailableView, HStack, Image, List, Menu, Navigation, NavigationLink, NavigationStack, ProgressView, Script, Section, Spacer, Text, useEffect, useRef, useState, VStack, Widget } from "scripting"
import type { VirtualNode } from "scripting"
import { AppSummary, lookupApp, parseAppLink, parseAppStoreUrl, searchApps } from "../api"
import { CLOCK_SKEW } from "../clock"
import { regionName, t } from "../i18n"
import { findRegion, Region } from "../regions"
import { addRecent, clearRecents, loadRecents, loadSettings, removeRecent, selectedRegions, settingsKey } from "../store"
import { loadWatches, refreshWatches, removeWatch, shortName, Watch, watchNeedsRefresh } from "../watch"
import { formatMoney, formatPercent } from "../pricing"
import { ComparePage } from "./compare"
import { AppIcon, AppRow, SAVING_COLOR } from "./components"
import { hasHomeTabEvents, presentLegacySettings, SettingsPage, usesSettingsSheet } from "./settings"
import { SubscriptionsPage } from "./subscriptions"

type Search = { status: "idle" | "loading" | "failed" } | { status: "done"; apps: AppSummary[] }
type Route = { type: "subscriptions" } | { type: "app"; app: AppSummary; itemId?: string; recordRecent: boolean }
type Destination = { route: Route; session: number }

const WATCH_MAX_AGE = 60 * 60_000
const WATCH_RETRY_COOLDOWN = 5 * 60_000
const SUBSCRIPTIONS_KEY = "apple-subscriptions"

function readStorage() {
  const settings = loadSettings()
  return { settings, watches: loadWatches(settings), recents: loadRecents() }
}

export function HomePage({ initialQuery = "", isHome = false }: { initialQuery?: string; isHome?: boolean }) {
  const dismiss = Navigation.useDismiss()
  const [query, setQuery] = useState(initialQuery)
  const latestQuery = useRef(initialQuery)
  const [term, setTerm] = useState(initialQuery.trim())
  const [search, setSearch] = useState<Search>({ status: "idle" })
  const [data, setData] = useState(readStorage)
  const { settings, watches, recents } = data
  const [destination, setDestination] = useState<Destination>()
  const destinationSession = useRef(0)
  const [isPushed, setIsPushed] = useState(false)
  const pushed = useRef(false)
  const [settingsPresented, setSettingsPresented] = useState(false)
  const [settingsSession, setSettingsSession] = useState(0)
  const [resumed, setResumed] = useState(0)
  const [confirmingClear, setConfirmingClear] = useState(false)
  const scrollToTop = useRef<() => void>()
  const onReselect = useRef<() => void>()
  const lifecycle = useRef({
    mounted: false,
    selected: true,
    active: true,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    inFlight: undefined as { manual: boolean; promise: Promise<void> } | undefined,
    lastAttempt: undefined as { key: string; at: number } | undefined,
    syncAfterRefresh: false,
    manualAfterRefresh: false,
  }).current
  // Apps missing at home can be found in another store without changing the reference region.
  const [searchCode, setSearchCode] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const { ScrollViewReader } = Scripting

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

  function syncStorage() {
    const next = readStorage()
    if (lifecycle.mounted) setData((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next)
    return next
  }

  function stopSync() {
    if (lifecycle.timer !== undefined) clearTimeout(lifecycle.timer)
    lifecycle.timer = undefined
  }

  function scheduleSync() {
    if (!lifecycle.mounted || !lifecycle.selected || !lifecycle.active) return
    stopSync()
    lifecycle.timer = setTimeout(() => {
      lifecycle.timer = undefined
      void refreshWatched().then(() => {
        if (lifecycle.mounted && pushed.current) setResumed((count) => count + 1)
      })
    }, 0)
  }

  function refreshWatched(manual = false): Promise<void> {
    if (!lifecycle.mounted) return Promise.resolve()
    const next = syncStorage()
    const key = settingsKey(next.settings)
    if (lifecycle.inFlight) {
      if (lifecycle.lastAttempt?.key !== key) lifecycle.syncAfterRefresh = true
      if (manual && !lifecycle.inFlight.manual) lifecycle.manualAfterRefresh = true
      return lifecycle.inFlight.promise
    }
    const now = Date.now()
    const last = lifecycle.lastAttempt
    if (!manual && last?.key === key && last.at <= now + CLOCK_SKEW && now - last.at < WATCH_RETRY_COOLDOWN) return Promise.resolve()
    const targets = manual ? next.watches : next.watches.filter((watch) => watchNeedsRefresh(watch, next.settings, key, WATCH_MAX_AGE, now))
    if (!targets.length) return Promise.resolve()

    lifecycle.lastAttempt = { key, at: now }
    const promise = Promise.resolve().then(async () => {
      try {
        const changed = await refreshWatches(targets, next.settings, syncStorage, {
          refresh: manual,
          isActive: () => lifecycle.mounted,
        })
        if (changed) Widget.reloadAll()
      } catch {
        // Leave the saved prices visible when a refresh fails.
      } finally {
        lifecycle.inFlight = undefined
        const { manualAfterRefresh, syncAfterRefresh } = lifecycle
        lifecycle.manualAfterRefresh = false
        lifecycle.syncAfterRefresh = false
        if (!lifecycle.mounted) return
        lifecycle.lastAttempt = { key, at: Date.now() }
        syncStorage()
        if (manualAfterRefresh) await refreshWatched(true)
        else if (syncAfterRefresh) scheduleSync()
      }
    })
    lifecycle.inFlight = { manual, promise }
    return promise
  }

  useEffect(() => {
    lifecycle.mounted = true
    if (!isHome) return () => { lifecycle.mounted = false }

    const offTab = hasHomeTabEvents(Script) ? Script.onHomeTabEvent((event) => {
      if (event === "reselected") {
        onReselect.current?.()
      } else {
        lifecycle.selected = event === "selected"
        if (lifecycle.selected) scheduleSync()
        else stopSync()
      }
    }) : undefined
    const scenePhase = Scripting.AppEvents?.scenePhase
    const hasSceneEvents = typeof scenePhase?.addListener === "function" && typeof scenePhase.removeListener === "function"
    const onPhase = (phase: "active" | "inactive" | "background") => {
      lifecycle.active = phase === "active"
      if (lifecycle.active) scheduleSync()
      else stopSync()
    }
    if (hasSceneEvents) scenePhase.addListener(onPhase)
    scheduleSync()

    return () => {
      lifecycle.mounted = false
      stopSync()
      if (typeof offTab === "function") offTab()
      if (hasSceneEvents) scenePhase.removeListener(onPhase)
    }
  }, [isHome])

  function onSettingsChanged() {
    void refreshWatched()
  }

  function changeSettingsPresentation(isPresented: boolean) {
    setSettingsPresented(isPresented)
    if (!isPresented) onSettingsChanged()
  }

  const nativeSheet = usesSettingsSheet(isHome)
  function openSettings() {
    if (!nativeSheet) return presentLegacySettings(onSettingsChanged)
    setSettingsSession((session) => session + 1)
    setSettingsPresented(true)
  }

  function changeDestination(isPresented: boolean) {
    pushed.current = isPresented
    setIsPushed(isPresented)
    if (!isPresented) syncStorage()
  }

  onReselect.current = () => {
    if (pushed.current) changeDestination(false)
    else scrollToTop.current?.()
  }

  function destinationView(route: Route, session = 0) {
    if (route.type === "subscriptions") {
      return <SubscriptionsPage key={`subscriptions-${session}`} isHome={isHome} settings={settings} onSettingsChanged={onSettingsChanged} />
    }
    return (
      <ComparePage
        key={`${route.app.id}-${route.itemId ?? "app"}-${session}`}
        isHome={isHome}
        resumed={resumed}
        appId={route.app.id}
        summary={route.app}
        itemId={route.itemId}
        settings={settings}
        watches={watches}
        onOpen={route.recordRecent ? () => { addRecent(route.app); syncStorage() } : undefined}
        onWatchesChanged={syncStorage}
        onSettingsChanged={onSettingsChanged}
      />
    )
  }

  function clearHistory() {
    setConfirmingClear(false)
    clearRecents()
    syncStorage()
  }

  async function confirmClear() {
    if (isHome) setConfirmingClear(true)
    else if (await Dialog.confirm({ title: t.clearTitle, message: t.clearMessage, cancelLabel: t.cancel, confirmLabel: t.clear })) clearHistory()
  }

  function routeLink(key: string, route: Route, row: VirtualNode, swipeButton?: VirtualNode) {
    const swipe = swipeButton ? { actions: [swipeButton] } : undefined
    if (!isHome) {
      return <NavigationLink key={key} destination={destinationView(route)} trailingSwipeActions={swipe}>{row}</NavigationLink>
    }
    return (
      <Button key={key} buttonStyle="plain" trailingSwipeActions={swipe} action={() => {
        setDestination({ route, session: ++destinationSession.current })
        changeDestination(true)
      }}>
        <HStack spacing={8} contentShape="rect">
          <VStack spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }}>{row}</VStack>
          <Image systemName="chevron.forward" font="footnote" fontWeight="semibold" foregroundStyle="tertiaryLabel" accessibilityHidden />
        </HStack>
      </Button>
    )
  }

  const appLink = (app: AppSummary, onRemove?: () => void) => routeLink(
    `app-${app.id}`,
    { type: "app", app, recordRecent: true },
    <AppRow app={app} />,
    onRemove ? <Button title={t.remove} role="destructive" action={onRemove} /> : undefined,
  )

  function unwatch(watch: Watch) {
    removeWatch(watch.app.id, watch.ids)
    syncStorage()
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

  const list = (
    <List
      navigationTitle={t.title}
      searchable={{ value: query, onChanged: changeQuery, prompt: t.searchPrompt, placement: "navigationBarDrawerAlwaysDisplay" }}
      overlay={overlay()}
      refreshable={!term && watches.length ? () => refreshWatched(true) : undefined}
      navigationDestination={isHome ? {
        isPresented: isPushed,
        onChanged: changeDestination,
        content: destination ? destinationView(destination.route, destination.session) : <Spacer />,
      } : undefined}
      sheet={nativeSheet ? {
        isPresented: settingsPresented,
        onChanged: changeSettingsPresentation,
        content: <SettingsPage key={settingsSession} onClose={() => changeSettingsPresentation(false)} />,
      } : undefined}
      toolbar={{
        cancellationAction: isHome ? undefined : <Button title={t.close} systemImage="xmark" action={() => dismiss()} />,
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
          {routeLink(SUBSCRIPTIONS_KEY, { type: "subscriptions" }, (
            <HStack spacing={12} accessibilityElement="combine">
              <Image systemName="apple.logo" foregroundStyle="accentColor" frame={{ width: 24 }} accessibilityHidden />
              <Text>{t.subscriptions}</Text>
            </HStack>
          ))}
        </Section>
      ) : null}
      {!term && watches.length ? (
        <Section header={<Text>{t.watching}</Text>} footer={<Text>{t.widgetHint}</Text>}>
          {watches.map((watch) => routeLink(
            `watch-${watch.app.id}-${watch.ids[0]}`,
            { type: "app", app: watch.app, itemId: watch.ids[0], recordRecent: false },
            <WatchRow watch={watch} referenceCode={settings.home} />,
            <Button title={t.unwatch} role="destructive" action={() => unwatch(watch)} />,
          ))}
        </Section>
      ) : null}
      {!term && recents.length ? (
        <Section
          header={
            <HStack alignment="firstTextBaseline">
              <Text>{t.recents}</Text>
              <Spacer />
              <Button title={t.clear} font="subheadline" action={confirmClear} confirmationDialog={isHome ? {
                title: t.clearTitle,
                titleVisibility: "visible",
                message: <Text>{t.clearMessage}</Text>,
                isPresented: confirmingClear,
                onChanged: setConfirmingClear,
                actions: <Button title={t.clear} role="destructive" action={clearHistory} />,
              } : undefined} />
            </HStack>
          }
        >
          {recents.map((app) => appLink(app, () => { removeRecent(app.id); syncStorage() }))}
        </Section>
      ) : null}
    </List>
  )

  const firstApp = search.status === "done" ? search.apps[0] : undefined
  const topRow = !term ? SUBSCRIPTIONS_KEY : firstApp ? `app-${firstApp.id}` : undefined
  return (
    <NavigationStack onSubmit={{ triggers: "search", action: () => setTerm(latestQuery.current.trim()) }}>
      {isHome && typeof ScrollViewReader === "function" ? (
        <ScrollViewReader>
          {(proxy) => {
            scrollToTop.current = topRow && typeof proxy?.scrollTo === "function" ? () => {
              const scroll = () => proxy.scrollTo(topRow, "top")
              if (typeof withAnimation === "function") void withAnimation(scroll).catch(() => {})
              else scroll()
            } : undefined
            return list
          }}
        </ScrollViewReader>
      ) : list}
    </NavigationStack>
  )
}

function WatchRow({ watch, referenceCode }: { watch: Watch; referenceCode: string }) {
  const home = findRegion(watch.home)!
  const saving = watch.saving ?? 0
  const price = formatMoney(watch.lowest.converted, home.currency)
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
      <Spacer minLength={0} />
      <VStack alignment="trailing" spacing={2} layoutPriority={1}>
        <Text fontWeight="semibold" monospacedDigit lineLimit={1} minScaleFactor={0.8}>
          {referenceCode === watch.home ? price : `${price} ${home.currency}`}
        </Text>
        <Text font="footnote" fontWeight="medium" foregroundStyle={saving > 0 ? SAVING_COLOR : "secondaryLabel"} lineLimit={2} multilineTextAlignment="trailing">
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
