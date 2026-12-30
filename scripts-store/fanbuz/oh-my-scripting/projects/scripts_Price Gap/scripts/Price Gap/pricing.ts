import { APP_PRODUCT_ID, Listing, ListingResult, Product, Rates } from "./api"
import { locale } from "./i18n"
import { Region } from "./regions"

// undefined while loading.
export type Result = ListingResult | undefined
export type Results = Record<string, Result>

export type Row = {
  region: Region
  price: string
  converted: number
  // Relative to the reference region, for example -0.2 is 20% cheaper.
  difference?: number
}

export type Comparison = {
  rows: Row[]
  home?: Row
  // The app itself is missing from these stores.
  unavailable: Region[]
  // The app is there, but Apple doesn't list a price for the item.
  notListed: Region[]
}

export const listingOf = (result: Result): Listing => (result && "listing" in result ? result.listing : null)

// Reusing a listing for a new comparison must preserve the age of its prices.
export function comparisonFetchedAt(regions: Region[], results: Results): number | undefined {
  let oldest: number | undefined
  for (const { code } of regions) {
    const result = results[code]
    if (result && "listing" in result && (oldest === undefined || result.fetchedAt < oldest)) oldest = result.fetchedAt
  }
  return oldest
}

// Something to compare. Name and price come from `region`, the reference region when it lists the item.
export type Item = Product & { ids: string[]; region: Region; byRegion: Map<string, Product> }

// Items from every region in Apple's order, the app itself first.
export function mergeProducts(regions: Region[], results: Results, home: string, includeSingleRegion = false): Item[] {
  const ordered = [...regions].sort((a, b) => Number(b.code === home) - Number(a.code === home))
  const merged = new Map<string, Item>()
  for (const region of ordered) {
    for (const product of listingOf(results[region.code])?.products ?? []) {
      const item = merged.get(product.id) ?? { ...product, ids: [product.id], region, byRegion: new Map() }
      item.byRegion.set(region.code, product)
      merged.set(product.id, item)
    }
  }

  const items: Item[] = []
  for (const item of merged.values()) {
    const twin = items.find((other) => isSameOffer(other, item))
    if (twin) {
      twin.ids.push(...item.ids)
      item.byRegion.forEach((product, code) => twin.byRegion.has(code) || twin.byRegion.set(code, product))
    } else {
      items.push(item)
    }
  }
  items.sort((a, b) => Number(b.id === APP_PRODUCT_ID) - Number(a.id === APP_PRODUCT_ID))
  if (includeSingleRegion) return items
  // An item listed in a single region has nothing to compare with.
  const comparable = items.filter((item) => item.byRegion.size > 1)
  return comparable.length ? comparable : items
}

// Developers often sell one thing under several IDs, for example with and without a trial.
function isSameOffer(a: Item, b: Item): boolean {
  const shared = [...a.byRegion.keys()].filter((code) => b.byRegion.has(code))
  return (
    shared.length > 1 &&
    shared.every((code) => {
      const [first, second] = [a.byRegion.get(code)!, b.byRegion.get(code)!]
      return first.name.toLowerCase() === second.name.toLowerCase() && first.amount === second.amount
    })
  )
}

// Items that can be compared in the most regions come first.
export function sortItems(items: Item[], rates: Rates): Item[] {
  const value = (item: Item) => item.amount / rates.perUSD[item.region.currency]
  return [...items].sort((a, b) => Number(b.id === APP_PRODUCT_ID) - Number(a.id === APP_PRODUCT_ID) || b.byRegion.size - a.byRegion.size || value(a) - value(b))
}

export function convert(amount: number, from: string, to: string, rates: Rates): number {
  return (amount / rates.perUSD[from]) * rates.perUSD[to]
}

export function compare(ids: string[], regions: Region[], results: Results, home: Region, rates: Rates): Comparison {
  const rows: Row[] = []
  const unavailable: Region[] = []
  const notListed: Region[] = []

  for (const region of regions) {
    const result = results[region.code]
    if (!result || "error" in result) continue
    const product = ids.map((id) => result.listing?.products.find((candidate) => candidate.id === id)).find(Boolean)
    if (product) {
      rows.push({ region, price: product.price, converted: convert(product.amount, region.currency, home.currency, rates) })
    } else {
      ;(result.listing ? notListed : unavailable).push(region)
    }
  }

  return { ...rankPrices(rows, home), unavailable, notListed }
}

export function rankPrices(rows: Row[], home: Region): Pick<Comparison, "rows" | "home"> {
  const homeRow = rows.find((row) => row.region.code === home.code)
  if (homeRow) rows.forEach((row) => (row.difference = row.converted / homeRow.converted - 1))
  rows.sort((a, b) => a.converted - b.converted)
  return { rows, home: homeRow }
}

export function formatMoney(amount: number, currency: string): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" }).format(amount)
}

// Several currencies share these symbols, so the price alone would be ambiguous.
const SHARED_SYMBOLS = ["$", "¥", "￥", "kr"]

export function currencyHint(price: string, currency: string): string | undefined {
  return SHARED_SYMBOLS.includes(price.replace(/[\d.,\s]/g, "")) ? currency : undefined
}

export function localPrice(price: string, region: Region): string {
  return [price, currencyHint(price, region.currency)].filter(Boolean).join(" ")
}

export function formatPercent(value: number): string {
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 }).format(Math.abs(value))
}

export function formatDifference(value: number): string {
  if (Math.abs(value) < 0.005) return "0%"
  return `${value < 0 ? "−" : "+"}${formatPercent(value)}`
}
