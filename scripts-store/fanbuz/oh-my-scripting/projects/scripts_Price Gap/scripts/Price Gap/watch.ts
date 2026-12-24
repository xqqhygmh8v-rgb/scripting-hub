import { AppSummary, fetchListings, fetchRates } from "./api"
import { compare, Comparison, Item, Results, Row } from "./pricing"
import { findRegion } from "./regions"
import { loadSettings, selectedRegions } from "./store"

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
}

const KEY = "watches"
const NEXT_REGIONS = 4

export function loadWatches(): Watch[] {
  return Storage.get<Watch[]>(KEY) ?? []
}

// App Store names often carry a tagline, as in "Name: What It Does".
export const shortName = (app: AppSummary) => app.name.split(/\s*[：:|｜–—]\s*|\s+-\s+/)[0]

export const isWatching = (watch: Watch, appId: string, ids: string[]) => watch.app.id === appId && watch.ids.some((id) => ids.includes(id))

export function createWatch(app: AppSummary, item: Pick<Item, "ids" | "name">, comparison: Comparison, home: string): Watch {
  const priceOf = ({ region, converted }: Row): RegionPrice => ({ code: region.code, converted })
  const [lowest, ...others] = comparison.rows
  return {
    app,
    ids: item.ids,
    name: item.name,
    home,
    lowest: priceOf(lowest),
    next: others.slice(0, NEXT_REGIONS).map(priceOf),
    reference: comparison.home && priceOf(comparison.home),
    saving: lowest.difference === undefined ? undefined : -lowest.difference,
    updatedAt: Date.now(),
  }
}

export function addWatch(watch: Watch): Watch[] {
  return save([...loadWatches().filter((other) => !isWatching(other, watch.app.id, watch.ids)), watch])
}

export function removeWatch(appId: string, ids: string[]): Watch[] {
  return save(loadWatches().filter((watch) => !isWatching(watch, appId, ids)))
}

// Keeps the position in the list. Does nothing if the item is no longer watched.
export function updateWatch(watch: Watch): Watch[] {
  return save(loadWatches().map((other) => (isWatching(other, watch.app.id, watch.ids) ? watch : other)))
}

function save(watches: Watch[]) {
  Storage.set(KEY, watches)
  return watches
}

// Refreshes one by one and reports each change. Items that fail keep their saved price.
export async function refreshWatches(onChange: (watches: Watch[]) => void) {
  for (const watch of loadWatches()) {
    const fresh = await refreshWatch(watch).catch(() => undefined)
    if (fresh) onChange(updateWatch(fresh))
  }
}

// Compares prices again. Throws unless every region answered, so a partial result never replaces a complete one.
export async function refreshWatch(watch: Watch): Promise<Watch> {
  const settings = loadSettings()
  const regions = selectedRegions(settings)
  const results: Results = {}
  const [rates] = await Promise.all([fetchRates(), fetchListings(watch.app.id, regions, (region, result) => (results[region.code] = result))])
  if (regions.some((region) => "error" in results[region.code]!)) throw new Error("Some regions failed")
  const comparison = compare(watch.ids, regions, results, findRegion(settings.home)!, rates)
  if (!comparison.rows.length) throw new Error("No prices")
  return createWatch(watch.app, watch, comparison, settings.home)
}
