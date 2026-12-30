import { Button, ContentUnavailableView, DisclosureGroup, HStack, Image, Link, List, NavigationLink, Picker, ProgressView, Section, Text, useEffect, useRef, useState, VStack } from "scripting"
import { fetchRates, Rates } from "../api"
import { locale, regionName, t } from "../i18n"
import { convert, rankPrices, Row } from "../pricing"
import { findRegion, Region } from "../regions"
import { loadSettings, selectedRegions, Settings, settingsKey } from "../store"
import { ARCADE_PRICES, FITNESS_PRICES, ICLOUD_BUNDLE_REGIONS, ICLOUD_BUNDLE_SOURCE, ICLOUD_PRICES, MUSIC_PRICES, NEWS_PRICES, ONE_PRICES, PRICES_CHECKED_ON, STUDIO_PRICES, TV_PRICES } from "../subscription-prices"
import { PriceRowContent } from "./components"
import { presentLegacySettings, SettingsPage, usesSettingsSheet } from "./settings"

type Plan = { title: string; annual?: boolean; bundled?: boolean }
type Service = { id: string; title: string; icon: string; plans: Plan[]; prices: typeof ICLOUD_PRICES }
type SettingsProps = { settings: Settings; onSettingsChanged: (settings: Settings) => void; isHome: boolean }

const monthly = { title: t.monthly }
const annual = { title: t.annual, annual: true }
const bundled = { title: t.withICloud, bundled: true }
const individual = { title: t.individual }
const family = { title: t.family }
const ICLOUD_PRICE_SOURCE = "https://support.apple.com/en-us/108047"

const SERVICES: Service[] = [
  { id: "icloud", title: "iCloud+", icon: "icloud", plans: ["50 GB", "200 GB", "2 TB", "6 TB", "12 TB"].map((title) => ({ title })), prices: ICLOUD_PRICES },
  { id: "apple-music", title: "Apple Music", icon: "music.note", plans: [individual, family, { title: t.student }], prices: MUSIC_PRICES },
  { id: "apple-tv", title: "Apple TV", icon: "tv", plans: [monthly, bundled], prices: TV_PRICES },
  { id: "apple-arcade", title: "Apple Arcade", icon: "gamecontroller", plans: [monthly, annual, bundled], prices: ARCADE_PRICES },
  { id: "apple-fitness-plus", title: "Apple Fitness+", icon: "figure.run", plans: [monthly, annual], prices: FITNESS_PRICES },
  { id: "apple-news", title: "Apple News+", icon: "newspaper", plans: [monthly], prices: NEWS_PRICES },
  { id: "apple-one", title: "Apple One", icon: "square.stack", plans: [individual, family, { title: t.premier(6) }, { title: t.premier(5) }], prices: ONE_PRICES },
  {
    id: "apple-creator-studio",
    title: t.creatorStudio,
    icon: "paintbrush.pointed",
    plans: [monthly, annual, { title: `${t.education} · ${t.monthly}` }, { title: `${t.education} · ${t.annual}`, annual: true }],
    prices: STUDIO_PRICES,
  },
]

function priceOf(service: Service, planIndex: number, region: Region) {
  const bundled = service.plans[planIndex].bundled
  if (bundled && !ICLOUD_BUNDLE_REGIONS.has(region.code)) return
  const published = (bundled ? ICLOUD_PRICES : service.prices)[region.code]
  const amount = published?.[bundled ? 1 : planIndex + 1]
  if (published && typeof amount === "number") return { currency: published[0], amount }
}

function sourceFor(service: Service, planIndex: number, region: Region) {
  const { code } = region
  if (service.id === "icloud" || service.plans[planIndex].bundled) return ICLOUD_PRICE_SOURCE
  if (code === "cn") return `https://www.apple.com.cn/${service.id}/`
  const localeCode = code === "gb" ? "uk" : code === "ch" ? (service.id === "apple-arcade" ? "chfr" : "chde") : code
  const base = code === "us" ? "https://www.apple.com/" : `https://www.apple.com/${localeCode}/`
  if (service.id === "apple-fitness-plus" && (code === "in" || service.plans[planIndex].annual)) {
    return `${base}newsroom/2026/12/the-redesigned-apple-health-app-is-now-available/`
  }
  return `${base}${service.id}/`
}

export function SubscriptionsPage(props: SettingsProps) {
  return (
    <List navigationTitle={t.subscriptions}>
      {SERVICES.map((service) => (
        <NavigationLink key={service.id} destination={<ServicePage service={service} {...props} />}>
          <HStack spacing={12} accessibilityElement="combine">
            <Image systemName={service.icon} foregroundStyle="accentColor" frame={{ width: 24 }} accessibilityHidden />
            <Text>{service.title}</Text>
          </HStack>
        </NavigationLink>
      ))}
    </List>
  )
}

function ServicePage({ service, settings: sharedSettings, onSettingsChanged, isHome }: { service: Service } & SettingsProps) {
  const [settings, setSettings] = useState(sharedSettings)
  useEffect(() => setSettings(sharedSettings), [settingsKey(sharedSettings)])
  const home = findRegion(settings.home)!
  const regions = selectedRegions(settings)
  const [planIndex, setPlanIndex] = useState(() => {
    const firstAvailable = service.plans.findIndex((_, index) => regions.some((region) => priceOf(service, index, region)))
    return Math.max(0, firstAvailable)
  })
  const [rates, setRates] = useState<Rates>()
  const [ratesFailed, setRatesFailed] = useState(false)
  const [settingsPresented, setSettingsPresented] = useState(false)
  const [settingsSession, setSettingsSession] = useState(0)
  const latestRatesRun = useRef(0)
  const plan = service.plans[planIndex]

  async function refreshRates() {
    const run = ++latestRatesRun.current
    setRatesFailed(false)
    try {
      const next = await fetchRates()
      if (run === latestRatesRun.current) setRates(next)
    } catch {
      if (run === latestRatesRun.current) setRatesFailed(true)
    }
  }

  useEffect(() => {
    refreshRates()
    return () => { latestRatesRun.current += 1 }
  }, [])

  const nativeSheet = usesSettingsSheet(isHome)
  function applySettings() {
    const next = loadSettings()
    setSettings(next)
    onSettingsChanged(next)
  }

  function changeSettingsPresentation(isPresented: boolean) {
    setSettingsPresented(isPresented)
    if (!isPresented) applySettings()
  }

  function openSettings() {
    if (!nativeSheet) return presentLegacySettings(applySettings)
    setSettingsSession((session) => session + 1)
    setSettingsPresented(true)
  }

  const convertedRows: Row[] = []
  const localRows: Pick<Row, "region" | "price">[] = []
  const missing: Region[] = []
  for (const region of regions) {
    const published = priceOf(service, planIndex, region)
    if (!published) {
      missing.push(region)
      continue
    }
    const { currency, amount } = published
    const price = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "code" }).format(amount)
    const converted = rates ? convert(amount, currency, home.currency, rates) : undefined
    if (converted !== undefined && Number.isFinite(converted)) {
      convertedRows.push({ region, price, converted })
    } else {
      localRows.push({ region, price })
    }
  }
  const ranking = rankPrices(convertedRows, home)
  const rows = [...ranking.rows, ...localRows]
  const period = plan.annual ? t.annual : t.monthly
  const rateDate = rates ? new Date(rates.updatedAt).toLocaleDateString(locale, { month: "long", day: "numeric" }) : undefined
  const showBundle = plan.bundled || (service.id === "icloud" && regions.some((region) => ICLOUD_BUNDLE_REGIONS.has(region.code)))

  return (
    <List
      navigationTitle={service.title}
      navigationBarTitleDisplayMode="inline"
      listSectionSpacing="compact"
      refreshable={refreshRates}
      sheet={nativeSheet ? {
        isPresented: settingsPresented,
        onChanged: changeSettingsPresentation,
        content: <SettingsPage key={settingsSession} onClose={() => changeSettingsPresentation(false)} />,
      } : undefined}
      toolbar={{ topBarTrailing: <Button title={t.regions} systemImage="globe" action={openSettings} /> }}
    >
      {service.plans.length > 1 ? (
        <Section>
          <Picker title={t.subscriptionPlan} value={planIndex} onChanged={setPlanIndex} pickerStyle="menu">
            {service.plans.map((item, index) => <Text key={item.title} tag={index}>{item.title}</Text>)}
          </Picker>
        </Section>
      ) : null}
      <Section
        header={<Text>{ranking.rows.length ? `${period} · ${t.ranking(home.currency)}` : period}</Text>}
        footer={(
          <VStack alignment="leading" spacing={4}>
            <Text>{t.subscriptionPriceDate(PRICES_CHECKED_ON)}</Text>
            {rateDate ? <Text>{t.subscriptionRatesDate(rateDate)}</Text> : null}
            {showBundle ? <Link url={ICLOUD_BUNDLE_SOURCE}>{t.iCloudEntertainment}</Link> : null}
          </VStack>
        )}
      >
        {rows.length && !rates && !ratesFailed ? <ProgressView /> : null}
        {rows.length && ratesFailed ? <Button title={`${t.ratesFailed} · ${t.retry}`} action={refreshRates} /> : null}
        {rows.map((row) => (
          <Link key={row.region.code} url={sourceFor(service, planIndex, row.region)} buttonStyle="plain" accessibilityHint={t.subscriptionSource}>
            <HStack spacing={10} accessibilityElement="combine">
              <PriceRowContent row={row} home={home} note={service.id === "icloud" && ICLOUD_BUNDLE_REGIONS.has(row.region.code) ? t.iCloudEntertainment : undefined} />
            </HStack>
          </Link>
        ))}
        {!rows.length ? <ContentUnavailableView title={t.subscriptionNoPrices} systemImage="tag.slash" /> : null}
      </Section>
      {missing.length ? (
        <Section>
          <DisclosureGroup title={t.subscriptionUnverified(missing.length)}>
            <Text font="subheadline" foregroundStyle="secondaryLabel">{missing.map(regionName).join(t.separator)}</Text>
          </DisclosureGroup>
        </Section>
      ) : null}
    </List>
  )
}
