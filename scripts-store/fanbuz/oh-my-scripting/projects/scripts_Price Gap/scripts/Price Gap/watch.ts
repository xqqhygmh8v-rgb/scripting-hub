import { AppSummary, fetchListings, fetchRates } from "./api"
import { CLOCK_SKEW } from "./clock"
import { compare, Comparison, comparisonFetchedAt, Item, mergeProducts, Results, Row } from "./pricing"
import { findRegion } from "./regions"
import { loadSettings, newRevision, selectedRegions, Settings, settingsKey } from "./store"

export type RegionPrice = { code: string; converted: number }

// An item shown on the home page and in widgets, with the result of its last comparison.
export type Watch = {
  app: AppSummary
  ids: string[]
  name: string
  home: string
  lowest: RegionPrice
  // The regions after the lowest, and the reference region. Missing in watches saved by version 1.0.
  next?: RegionPrice[]
  reference?: RegionPrice
  // Share saved compared with the reference region. Missing when that region has no price.
  saving?: number
  updatedAt: number
  settingsKey?: string
  enrollment?: string
}

const KEY = "watches"
const NEXT_REGIONS = 4
const PRICE_CACHE_RETENTION = 24 * 60 * 60_000
type RefreshOptions = { refresh?: boolean; isActive?: () => boolean }

function loadEnrollments(): Watch[] {
  return Storage.get<Watch[]>(KEY) ?? []
}

const enrollmentOf = (watch: Watch) => watch.enrollment ?? String(watch.updatedAt)
const pricePrefix = (watch: Watch) => `watch-price:${watch.app.id}:${watch.ids[0]}:${enrollmentOf(watch)}:`
const priceKey = (watch: Watch, key: string) => pricePrefix(watch) + key
const latestKey = (watch: Watch) => pricePrefix(watch) + "latest"

export function loadWatches(settings = loadSettings()): Watch[] {
  const key = settingsKey(settings)
  return loadEnrollments().map((watch) => latestPrice(watch, key))
}

function latestPrice(watch: Watch, key: string): Watch {
  return settingsPrice(watch, key) ?? readPrice(watch, latestKey(watch)) ?? watch
}

function readPrice(watch: Watch, key: string): Watch | undefined {
  const price = Storage.get<Watch>(key)
  return price?.enrollment === enrollmentOf(watch) ? price : undefined
}

function settingsPrice(watch: Watch, key: string): Watch | undefined {
  const price = readPrice(watch, priceKey(watch, key))
  return price?.settingsKey === key ? price : undefined
}

export function watchNeedsRefresh(watch: Watch, settings: Settings, key: string, maxAge: number, now = Date.now()): boolean {
  return watch.home !== settings.home || !watch.next ||
    (watch.settingsKey === undefined ? settings.revision !== undefined : watch.settingsKey !== key) ||
    watch.updatedAt > now + CLOCK_SKEW || now - watch.updatedAt >= maxAge
}

// App Store names often carry a tagline, as in "Name: What It Does".
export const shortName = (app: AppSummary) => app.name.split(/\s*[：:|｜–—]\s*|\s+-\s+/)[0]

export const isWatching = (watch: Watch, appId: string, ids: string[]) => watch.app.id === appId && watch.ids.some((id) => ids.includes(id))

function matchesWatch(watch: Watch, appId: string, ids: string[], key: string): boolean {
  if (watch.app.id !== appId) return false
  return isWatching(watch, appId, ids) || [settingsPrice(watch, key), readPrice(watch, latestKey(watch))]
    .some((price) => price && isWatching(price, appId, ids))
}

export function createWatch(app: AppSummary, item: Pick<Item, "ids" | "name">, comparison: Comparison, settings: Settings, updatedAt = Date.now()): Watch {
  const priceOf = ({ region, converted }: Row): RegionPrice => ({ code: region.code, converted })
  const [lowest, ...others] = comparison.rows
  return {
    app,
    ids: item.ids,
    name: item.name,
    home: settings.home,
    lowest: priceOf(lowest),
    next: others.slice(0, NEXT_REGIONS).map(priceOf),
    reference: comparison.home && priceOf(comparison.home),
    saving: lowest.difference === undefined ? undefined : -lowest.difference,
    updatedAt,
    settingsKey: settingsKey(settings),
  }
}

export function addWatch(watch: Watch): Watch[] {
  const key = settingsKey(loadSettings())
  if (watch.settingsKey !== key) return loadWatches()
  const current = loadEnrollments()
  // A stale star button must not replace an item already added from another entry point.
  if (!current.some((other) => matchesWatch(other, watch.app.id, watch.ids, key))) {
    Storage.set(KEY, [...current, { ...watch, enrollment: newRevision() }])
  }
  return loadWatches()
}

export function removeWatch(appId: string, ids: string[]): Watch[] {
  const key = settingsKey(loadSettings())
  const current = loadEnrollments()
  const removed = current.filter((watch) => matchesWatch(watch, appId, ids, key))
  if (removed.length && Storage.set(KEY, current.filter((watch) => !removed.includes(watch))) && typeof Storage.keys === "function") {
    const prefixes = removed.map(pricePrefix)
    for (const key of Storage.keys()) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) Storage.remove(key)
    }
  }
  return loadWatches()
}

// A price write never rewrites watch membership. Keep the enrollment and settings
// on the cache entry so readers can reject a late write from another runtime.
export function updateWatch(watch: Watch, expected: Watch): boolean {
  const enrollment = enrollmentOf(expected)
  const matches = loadEnrollments().filter((other) => other.app.id === expected.app.id && enrollmentOf(other) === enrollment)
  // Legacy enrollments used a timestamp, which can be shared by two items.
  const current = matches.length === 1 ? matches[0] : matches.find((other) => isWatching(other, expected.app.id, expected.ids))
  if (!current) return false
  const key = settingsKey(loadSettings())
  const now = Date.now()
  const snapshots = [current, settingsPrice(current, key), readPrice(current, latestKey(current))]
  if (watch.updatedAt > now + CLOCK_SKEW || snapshots.some((price) =>
    price && price.updatedAt <= now + CLOCK_SKEW && price.updatedAt > watch.updatedAt) ||
      watch.settingsKey !== key || key !== settingsKey(loadSettings())) return false
  const cacheKey = priceKey(current, key)
  const latest = latestKey(current)
  const price = { ...watch, enrollment }
  if (!Storage.set(cacheKey, price)) return false
  Storage.set(latest, price)
  if (typeof Storage.keys === "function") {
    // Only prune old snapshots. A concurrent writer may already have saved a new revision.
    const prefix = pricePrefix(current)
    const cutoff = now - PRICE_CACHE_RETENTION
    for (const other of Storage.keys()) {
      if (other === cacheKey || other === latest || !other.startsWith(prefix)) continue
      const old = Storage.get<Watch>(other)
      if (old && old.updatedAt < cutoff) Storage.remove(other)
    }
  }
  return true
}

// Refreshes one by one and reports each change. Items that fail keep their saved price.
export async function refreshWatches(
  watches: Watch[], settings: Settings, onChange: () => void,
  options: RefreshOptions = {},
): Promise<boolean> {
  const key = settingsKey(settings)
  const isCurrent = () => (options.isActive?.() ?? true) && key === settingsKey(loadSettings())
  let changed = false
  for (const watch of watches) {
    if (!isCurrent()) break
    const fresh = await refreshWatch(watch, settings, options).catch(() => undefined)
    if (fresh && isCurrent() && updateWatch(fresh, watch)) {
      changed = true
      onChange()
    }
  }
  return changed
}

// A partial or obsolete comparison must never replace a complete saved price.
export async function refreshWatch(
  watch: Watch, settings = loadSettings(), { refresh = false, isActive = () => true }: RefreshOptions = {},
): Promise<Watch | undefined> {
  const key = settingsKey(settings)
  const isCurrent = () => isActive() && settingsKey(loadSettings()) === key
  if (!isCurrent()) return
  const regions = selectedRegions(settings)
  const results: Results = {}
  const [rates] = await Promise.all([
    fetchRates(),
    fetchListings(watch.app.id, regions, (region, result) => (results[region.code] = result), { refresh, isActive: isCurrent }),
  ])
  if (!isCurrent()) return
  if (regions.some(({ code }) => {
    const result = results[code]
    return !result || "error" in result
  })) throw new Error("Some regions failed")
  const aliases = new Set(mergeProducts(regions, results, settings.home, true)
    .filter((item) => isWatching(watch, watch.app.id, item.ids)).flatMap((item) => item.ids))
  const ids = [...new Set([...watch.ids.filter((id) => aliases.has(id)), ...aliases])]
  const comparison = compare(ids, regions, results, findRegion(settings.home)!, rates)
  if (!comparison.rows.length) throw new Error("No prices")
  return createWatch(watch.app, { ...watch, ids }, comparison, settings, comparisonFetchedAt(regions, results))
}
