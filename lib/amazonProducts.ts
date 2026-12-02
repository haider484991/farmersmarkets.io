import { unstable_cache } from 'next/cache'
import { AMAZON_TAG, GEAR } from './gear'

/**
 * Product photos and prices for the Amazon picks in lib/gear.ts, from Amazon's
 * Creators API (GetItems).
 *
 * Amazon serves this data only to Associates accounts with at least 10
 * qualifying sales in the past 30 days. Until the account qualifies, GetItems
 * answers 403 "AssociateNotEligible" and every pick renders as text, exactly as
 * before. Nothing has to change when the account qualifies: the photos and
 * prices appear on the next hourly refresh.
 *
 * Credentials (server-only env vars, credential version 3.1, so the North
 * America token endpoint): AMAZON_CREATORS_CLIENT_ID, AMAZON_CREATORS_CLIENT_SECRET.
 * Created 2026-12-02 in Associates Central > Tools > Creators API, app
 * "farmersmarkets-io-picks"; the user's copy is in ~/.amazon/creators-api.json.
 *
 * Amazon's display rules this follows: images are hot-linked from Amazon's own
 * image URLs and never stored; prices are shown with the time they were
 * fetched; the data is refreshed at most every hour.
 */

export interface AmazonItem {
  image?: { url: string; width: number; height: number }
  /** Amazon's display string, e.g. "$15.99". */
  price?: string
}

export interface AmazonData {
  items: Record<string, AmazonItem>
  /** When the data was fetched (ISO); null when Amazon returned nothing. */
  fetchedAt: string | null
}

const TOKEN_URL = 'https://api.amazon.com/auth/o2/token'
const GET_ITEMS_URL = 'https://creatorsapi.amazon/catalog/v1/getItems'
const MARKETPLACE = 'www.amazon.com'
/** GetItems takes at most 10 item IDs per request. */
const BATCH = 10
const TIMEOUT_MS = 5000
const IMAGE_URL = /^https:\/\/(m\.media-amazon\.com|images-na\.ssl-images-amazon\.com)\//

const EMPTY: AmazonData = { items: {}, fetchedAt: null }

/** Every ASIN the site links, so one cached lookup serves every page. */
const ALL_ASINS = [...new Set(Object.values(GEAR).map((g) => g.asin))].sort()

async function accessToken(clientId: string, clientSecret: string): Promise<string | null> {
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
      scope: 'creatorsapi::default',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) {
    console.warn(`[amazon] token request failed: HTTP ${res.status}`)
    return null
  }
  const json = (await res.json()) as { access_token?: unknown }
  return typeof json.access_token === 'string' ? json.access_token : null
}

interface RawItem {
  asin?: unknown
  images?: { primary?: { medium?: { url?: unknown; width?: unknown; height?: unknown } } }
  offersV2?: {
    listings?: Array<{
      isBuyBoxWinner?: unknown
      price?: { money?: { displayAmount?: unknown }; displayAmount?: unknown }
    }>
  }
}

/**
 * Keep only what the picks show, and only in the shapes they expect. Field
 * names follow PA-API 5 in lowerCamelCase (Amazon's migration guide), so a
 * price is offersV2.listings[].price.money.displayAmount.
 */
export function parseItem(raw: RawItem): AmazonItem {
  const item: AmazonItem = {}

  const medium = raw.images?.primary?.medium
  if (
    medium &&
    typeof medium.url === 'string' &&
    IMAGE_URL.test(medium.url) &&
    typeof medium.width === 'number' &&
    typeof medium.height === 'number'
  ) {
    item.image = { url: medium.url, width: medium.width, height: medium.height }
  }

  const listings = Array.isArray(raw.offersV2?.listings) ? raw.offersV2!.listings! : []
  const listing = listings.find((l) => l?.isBuyBoxWinner === true) ?? listings[0]
  const display = listing?.price?.money?.displayAmount ?? listing?.price?.displayAmount
  if (typeof display === 'string' && /^\$\d/.test(display)) item.price = display

  return item
}

async function fetchItems(asins: string[]): Promise<AmazonData> {
  const clientId = process.env.AMAZON_CREATORS_CLIENT_ID
  const clientSecret = process.env.AMAZON_CREATORS_CLIENT_SECRET
  if (!clientId || !clientSecret || asins.length === 0) return EMPTY

  try {
    const token = await accessToken(clientId, clientSecret)
    if (!token) return EMPTY

    const items: Record<string, AmazonItem> = {}
    for (let i = 0; i < asins.length; i += BATCH) {
      const res = await fetch(GET_ITEMS_URL, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          'x-marketplace': MARKETPLACE,
        },
        body: JSON.stringify({
          itemIds: asins.slice(i, i + BATCH),
          itemIdType: 'ASIN',
          marketplace: MARKETPLACE,
          partnerTag: AMAZON_TAG,
          resources: ['images.primary.medium', 'offersV2.listings.price'],
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) {
        // 403 AssociateNotEligible is expected until the account has 10
        // qualifying sales in 30 days; anything else is worth a log line.
        if (res.status !== 403) console.warn(`[amazon] GetItems failed: HTTP ${res.status}`)
        return EMPTY
      }
      const json = (await res.json()) as { itemsResult?: { items?: RawItem[] } }
      for (const raw of json.itemsResult?.items ?? []) {
        if (typeof raw?.asin === 'string') items[raw.asin] = parseItem(raw)
      }
    }
    return { items, fetchedAt: new Date().toISOString() }
  } catch (err) {
    console.warn(`[amazon] lookup failed: ${err instanceof Error ? err.name : 'error'}`)
    return EMPTY
  }
}

/** One shared lookup for all pages, refreshed at most once an hour. */
const cachedLookup = unstable_cache(() => fetchItems(ALL_ASINS), ['amazon-creators-getitems', 'v1'], {
  revalidate: 3600,
})

/** Photos and prices for the site's Amazon picks; empty when unavailable. */
export async function getAmazonData(): Promise<AmazonData> {
  if (!process.env.AMAZON_CREATORS_CLIENT_ID) return EMPTY
  try {
    return await cachedLookup()
  } catch {
    return EMPTY
  }
}

/** "Dec 3, 4:05 PM UTC": the time shown next to Amazon prices. */
export function priceTimeLabel(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
    timeZoneName: 'short',
  })
}
