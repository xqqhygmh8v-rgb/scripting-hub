import { Divider, HStack, Link, Script, Spacer, Text, VStack, Widget } from "scripting"
import { locale, regionName, t } from "./i18n"
import { SAVING_COLOR } from "./pages/components"
import { formatMoney, formatPercent } from "./pricing"
import { findRegion } from "./regions"
import { loadSettings, settingsKey } from "./store"
import { loadWatches, refreshWatch, RegionPrice, shortName, updateWatch, Watch, watchNeedsRefresh } from "./watch"

const HOUR = 60 * 60 * 1000
const MAX_AGE = 12 * HOUR
// iOS stops widgets that take too long, so show the saved prices instead.
const TIME_LIMIT = 12 * 1000

const ROWS: Record<string, number> = { systemMedium: 3, systemLarge: 6, systemExtraLarge: 6 }
const rowLimit = ROWS[Widget.family]
const isLarge = rowLimit > ROWS.systemMedium
const isLockScreen = Widget.family.startsWith("accessory")

// The dark green is meant for a white background, which these modes don't have.
const isClear = Widget.isTransparentMode || Widget.isBlurMode || Widget.isTransparentBackground
const savingColor = isClear ? "systemGreen" : SAVING_COLOR

const linkTo = (watch: Watch) => Script.createRunURLScheme(Script.name, { app: watch.app.id, item: watch.ids[0] })
const title = (watch: Watch) => watch.name || shortName(watch.app)
const subtitle = (watch: Watch) => (watch.name ? shortName(watch.app) : t.appPrice)
const money = (amount: number, watch: Watch) => formatMoney(amount, findRegion(watch.home)!.currency)
const price = (watch: Watch) => money(watch.lowest.converted, watch)
const lowestRegion = (watch: Watch) => regionName(findRegion(watch.lowest.code)!)
const saving = (watch: Watch) => ((watch.saving ?? 0) > 0 ? t.save(formatPercent(watch.saving!)) : undefined)

function Empty() {
  return (
    <VStack spacing={6} padding>
      <Text font="headline">{t.title}</Text>
      <Text font="caption" foregroundStyle="secondaryLabel" multilineTextAlignment="center">
        {t.widgetEmpty}
      </Text>
    </VStack>
  )
}

function LockScreen({ watch }: { watch?: Watch }) {
  if (!watch) return <Text font="caption">{t.title}</Text>
  if (Widget.family !== "accessoryRectangular") {
    return (
      <Text font="headline" lineLimit={1} minScaleFactor={0.5} widgetURL={linkTo(watch)}>
        {price(watch)}
      </Text>
    )
  }
  return (
    <VStack alignment="leading" spacing={0} frame={{ maxWidth: "infinity", alignment: "leading" }} widgetURL={linkTo(watch)}>
      <Text font="caption" lineLimit={1}>
        {title(watch)}
      </Text>
      <Text font="headline" monospacedDigit lineLimit={1} minScaleFactor={0.7} widgetAccentable>
        {price(watch)}
      </Text>
      <Text font="caption" lineLimit={1}>
        {[lowestRegion(watch), saving(watch)].filter(Boolean).join(" · ")}
      </Text>
    </VStack>
  )
}

function Single({ watch }: { watch: Watch }) {
  return (
    <VStack padding={14} widgetURL={linkTo(watch)}>
      <Summary watch={watch} />
    </VStack>
  )
}

// With one item there is room for the next cheapest regions and the reference region.
function Detail({ watch }: { watch: Watch }) {
  const others = (watch.next ?? []).slice(0, isLarge ? 4 : 3).filter((other) => other.code !== watch.home)
  const rows = watch.reference && watch.lowest.code !== watch.home ? [...others, watch.reference] : others
  const summary = <Summary watch={watch} />
  const list = (
    <VStack spacing={isLarge ? 11 : 8} frame={{ maxWidth: "infinity" }}>
      {rows.map((row) => (
        <RegionRow key={row.code} row={row} watch={watch} />
      ))}
    </VStack>
  )
  return isLarge ? (
    <VStack spacing={14} padding={18} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetURL={linkTo(watch)}>
      {summary}
      <Divider />
      {list}
    </VStack>
  ) : (
    <HStack spacing={14} padding={16} frame={{ maxWidth: "infinity", maxHeight: "infinity" }} widgetURL={linkTo(watch)}>
      {summary}
      <Divider />
      {list}
    </HStack>
  )
}

function RegionRow({ row, watch }: { row: RegionPrice; watch: Watch }) {
  const isHome = row.code === watch.home
  return (
    <HStack spacing={6} font={isLarge ? "subheadline" : "footnote"}>
      <Text foregroundStyle="secondaryLabel" lineLimit={1}>
        {regionName(findRegion(row.code)!)}
      </Text>
      <Spacer />
      <Text fontWeight={isHome ? "regular" : "semibold"} foregroundStyle={isHome ? "secondaryLabel" : "label"} monospacedDigit lineLimit={1} layoutPriority={1}>
        {money(row.converted, watch)}
      </Text>
    </HStack>
  )
}

function Summary({ watch }: { watch: Watch }) {
  const saved = saving(watch)
  return (
    <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "topLeading" }}>
      <Text font="subheadline" fontWeight="semibold" lineLimit={2}>
        {title(watch)}
      </Text>
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {subtitle(watch)}
      </Text>
      <Spacer />
      <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
        {t.lowest(lowestRegion(watch))}
      </Text>
      <Text font="title2" fontWeight="bold" monospacedDigit lineLimit={1} minScaleFactor={0.6} widgetAccentable>
        {price(watch)}
      </Text>
      {saved ? (
        <Text font="caption" fontWeight="semibold" foregroundStyle={savingColor} lineLimit={1}>
          {saved}
        </Text>
      ) : null}
    </VStack>
  )
}

function Row({ watch, spacing }: { watch: Watch; spacing: number }) {
  return (
    <Link url={linkTo(watch)}>
      <HStack spacing={8} padding={{ vertical: spacing }} contentShape="rect">
        <VStack alignment="leading" spacing={1}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="label" lineLimit={1}>
            {title(watch)}
          </Text>
          <Text font="caption" foregroundStyle="secondaryLabel" lineLimit={1}>
            {subtitle(watch)}
          </Text>
        </VStack>
        <Spacer />
        <VStack alignment="trailing" spacing={1} layoutPriority={1}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="label" monospacedDigit lineLimit={1} widgetAccentable>
            {price(watch)}
          </Text>
          <Text font="caption" fontWeight="medium" foregroundStyle={saving(watch) ? savingColor : "secondaryLabel"} lineLimit={1}>
            {[lowestRegion(watch), saving(watch)].filter(Boolean).join(" · ")}
          </Text>
        </VStack>
      </HStack>
    </Link>
  )
}

function Several({ watches, total }: { watches: Watch[]; total: number }) {
  // Spacing sits inside the rows so that the height is known: three rows have to fit a medium widget.
  const spacing = !isLarge ? 3 : watches.length > 4 ? 5 : 9
  const rows = watches.flatMap((watch, index) => [index ? <Divider key={`divider-${index}`} /> : null, <Row key={index} watch={watch} spacing={spacing} />])
  return (
    <VStack spacing={0} padding={{ horizontal: 16, vertical: isLarge ? 14 : 9 }} frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: isLarge ? "top" : "center" }}>
      {isLarge ? <Header watches={watches} remaining={total - watches.length} /> : null}
      {rows}
    </VStack>
  )
}

function Header({ watches, remaining }: { watches: Watch[]; remaining: number }) {
  const oldest = new Date(Math.min(...watches.map((watch) => watch.updatedAt)))
  const updated = t.updated(oldest.toLocaleDateString(locale, { month: "long", day: "numeric" }))
  return (
    <HStack font="caption" foregroundStyle="secondaryLabel" padding={{ bottom: 6 }}>
      <Text fontWeight="semibold">{`${t.title} · ${findRegion(watches[0].home)!.currency}`}</Text>
      <Spacer />
      <Text>{remaining > 0 ? t.moreItems(remaining) : updated}</Text>
    </HStack>
  )
}

// Widgets for one item show the first, unless their parameter picks another, counting from 1.
function visibleWatches(watches: Watch[]): Watch[] {
  if (rowLimit) return watches.slice(0, rowLimit)
  return [watches[Number(Widget.parameter) - 1] ?? watches[0]].filter(Boolean)
}

// Checking every region takes a while, so each update refreshes only the item that is most out of date.
async function refreshOldest(watches: Watch[]) {
  const settings = loadSettings()
  const key = settingsKey(settings)
  const age = (watch: Watch) => watchNeedsRefresh(watch, settings, key, Infinity) ? Infinity : Date.now() - watch.updatedAt
  const [oldest] = watches.filter((watch) => age(watch) >= MAX_AGE).sort((a, b) => age(b) - age(a) || a.updatedAt - b.updatedAt)
  if (!oldest) return
  const fresh = await Promise.race([refreshWatch(oldest, settings), new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), TIME_LIMIT))])
  if (fresh) updateWatch(fresh, oldest)
}

async function run() {
  // Saved prices are still worth showing when an update fails.
  await refreshOldest(visibleWatches(loadWatches())).catch(console.error)
  const all = loadWatches()
  const watches = visibleWatches(all)
  const view = isLockScreen ? <LockScreen watch={watches[0]} /> : !watches.length ? <Empty /> : !rowLimit ? <Single watch={watches[0]} /> : watches.length > 1 ? <Several watches={watches} total={all.length} /> : <Detail watch={watches[0]} />
  Widget.present(view, { policy: "after", date: new Date(Date.now() + 2 * HOUR) })
}

run()
