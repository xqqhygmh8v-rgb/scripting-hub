import { fetch } from "scripting"
import { CLOCK_SKEW } from "./clock"
import { findRegion, Region } from "./regions"

export type AppSummary = { id: string; name: string; developer: string; icon: string }

export type Product = {
  // Apple uses one ID per product in every region, so it is safe to match on.
  id: string
  name: string
  price: string
  amount: number
}

// null means the app is not offered in that region.
export type Listing = { app: AppSummary; products: Product[] } | null

export type Rates = { updatedAt: number; expiresAt: number; perUSD: Record<string, number> }

export const APP_PRODUCT_ID = "app"

// Requests that look like they come from an iPhone are redirected to the App Store app instead of getting data.
const DESKTOP_USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

const CONCURRENT_REQUESTS = 6
const TIMEOUT = 15
const LISTING_TTL = 10 * 60 * 1000
const RATES_KEY = "rates"

type ListingSnapshot = { fetchedAt: number; listing: Listing }
const listings = new Map<string, ListingSnapshot>()

export function parseAppStoreUrl(text: string): { id: string; region?: string } | undefined {
  const link = text.match(/apps\.apple\.com\/(?:([a-z]{2})\/)?\S*?\bid(\d{6,})/i)
  return link ? { id: link[2], region: link[1]?.toLowerCase() } : undefined
}

export function parseAppLink(text: string): { id: string; region?: string } | undefined {
  const link = parseAppStoreUrl(text)
  if (link) return link
  const id = text.trim().match(/^(?:id)?(\d{8,})$/i)
  return id ? { id: id[1] } : undefined
}

export async function searchApps(term: string, region: string): Promise<AppSummary[]> {
  return (await itunes(`search?entity=software&limit=25&country=${region}&term=${encodeURIComponent(term)}`)).map((item) => item.app)
}

// Tries each region in turn, since a pasted link may not be available at home.
export async function lookupApp(id: string, regions: (string | undefined)[]): Promise<AppSummary | undefined> {
  for (const region of new Set(regions)) {
    if (!findRegion(region)) continue
    const [item] = await itunes(`lookup?id=${id}&country=${region}`)
    if (item) return item.app
  }
}

async function itunes(path: string): Promise<{ app: AppSummary; products: Product[] }[]> {
  const response = await fetch(`https://itunes.apple.com/${path}`, { timeout: TIMEOUT })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const { results } = await response.json()
  return results
    .filter((item: any) => item.trackId && item.wrapperType === "software")
    .map((item: any) => ({
      app: { id: String(item.trackId), name: item.trackName, developer: item.sellerName ?? item.artistName ?? "", icon: item.artworkUrl100 },
      products: appProduct(item.price, item.formattedPrice),
    }))
}

export async function fetchListing(id: string, region: Region, refresh = false): Promise<Listing> {
  return (await fetchListingSnapshot(id, region, refresh)).listing
}

async function fetchListingSnapshot(id: string, region: Region, refresh: boolean): Promise<ListingSnapshot> {
  const key = `${id}-${region.code}`
  const cached = listings.get(key)
  const now = Date.now()
  if (cached && !refresh && cached.fetchedAt <= now + CLOCK_SKEW && now - cached.fetchedAt < LISTING_TTL) return cached

  // Without the storefront header Apple redirects to the store of the current IP address.
  const response = await fetch(`https://apps.apple.com/${region.code}/app/id${id}`, {
    headers: { "User-Agent": DESKTOP_USER_AGENT, "X-Apple-Store-Front": `${region.storefront},29` },
    timeout: TIMEOUT,
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  let listing = parseListing(await response.text(), id)
  if (listing === undefined) listing = (await itunes(`lookup?id=${id}&country=${region.code}`))[0] ?? null
  const snapshot = { fetchedAt: Date.now(), listing }
  listings.set(key, snapshot)
  return snapshot
}

export type ListingResult = ListingSnapshot | { error: string }

// Stops early once `isActive` turns false.
export async function fetchListings(id: string, regions: Region[], onResult: (region: Region, result: ListingResult) => void, { refresh = false, isActive = () => true }: { refresh?: boolean; isActive?: () => boolean } = {}) {
  const queue = [...regions]
  async function worker() {
    for (let region = queue.shift(); region; region = queue.shift()) {
      const result = await fetchListingSnapshot(id, region, refresh).catch((error) => ({ error: String(error?.message ?? error) }))
      if (!isActive()) return
      onResult(region, result)
    }
  }
  await Promise.all(Array.from({ length: CONCURRENT_REQUESTS }, worker))
}

// The app itself is only an item to compare when it is paid.
function appProduct(amount: number | undefined, price: string): Product[] {
  return amount ? [{ id: APP_PRODUCT_ID, name: "", price, amount }] : []
}

// undefined means the store page has no details for this app, which happens with some of Apple's own apps.
export function parseListing(body: string, id: string): Listing | undefined {
  // Unavailable apps come back as an XML message instead of JSON.
  if (body.includes("itemNotAvailable")) return null
  const data = JSON.parse(body)
  const item = data.storePlatformData?.["product-dv"]?.results?.[id]
  if (!item) return undefined

  const offer = item.offers?.[0]
  const products = appProduct(offer?.price, offer?.priceFormatted)
  for (const addOn of data.pageData?.addOns ?? []) {
    const params = String(addOn.buyParams)
    const productId = params.match(/salableAdamId=(\d+)/)?.[1]
    // Thousandths of a currency unit, for example 19990 is 19.99.
    const amount = Number(params.match(/(?:^|&)price=(\d+)/)?.[1] ?? 0) / 1000
    if (productId && amount > 0) products.push({ id: productId, name: addOn.name, price: addOn.price, amount })
  }

  const icon = String(item.artwork?.url ?? "").replace("{w}x{h}bb.{f}", "200x200bb.png")
  return { app: { id, name: item.name, developer: item.artistName, icon }, products }
}

export async function fetchRates(): Promise<Rates> {
  const cached = Storage.get<Rates>(RATES_KEY)
  const now = Date.now()
  const saved = cached && cached.updatedAt <= now + CLOCK_SKEW ? cached : undefined
  if (saved && now < saved.expiresAt) return saved
  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", { timeout: TIMEOUT })
    const data = await response.json()
    if (data.result !== "success") throw new Error("Exchange rates unavailable")
    const rates: Rates = {
      updatedAt: data.time_last_update_unix * 1000,
      expiresAt: data.time_next_update_unix * 1000,
      perUSD: data.rates,
    }
    Storage.set(RATES_KEY, rates)
    return rates
  } catch (error) {
    // Slightly old rates are more useful than none.
    if (saved) return saved
    throw error
  }
}
