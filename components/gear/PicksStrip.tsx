import { ArrowDown, ShoppingBasket } from 'lucide-react'
import { GEAR, amazonUrl, type GearItem, type GearKey } from '@/lib/gear'
import { AmazonLink } from './AmazonLink'

interface PicksStripProps {
  items: GearKey[]
  /** id of the full "What to bring" box further down the page. */
  boxId: string
}

/**
 * Phones only. On a phone the "What to bring" box sits below six stacked
 * cards, and 17 of the first 27 Amazon clicks (28 Oct to 2 Dec 2026) came from
 * phones, so this short reminder sits right under the hours, where a visitor
 * is planning the trip. Same picks as the box; clicks report placement
 * "market-strip" so the two can be compared. Hidden from md up, where the box
 * is already near the top of the page.
 */
export function PicksStrip({ items, boxId }: PicksStripProps) {
  if (items.length === 0) return null
  return (
    <div className="md:hidden rounded-xl border border-green-200 bg-green-50 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-gray-900">
        <ShoppingBasket className="w-4 h-4 text-green-600" />
        Pack for the trip home
      </p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((key) => {
          const g: GearItem = GEAR[key]
          return (
            <li key={key}>
              <AmazonLink
                href={amazonUrl(g.asin)}
                product={key}
                placement="market-strip"
                className="inline-block rounded-full border border-green-300 bg-white px-3 py-1.5 text-sm font-medium text-green-700"
              >
                {g.short ?? g.name}
              </AmazonLink>
            </li>
          )
        })}
      </ul>
      <a
        href={`#${boxId}`}
        className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-green-700"
      >
        Why these, and what else to bring
        <ArrowDown className="w-3.5 h-3.5" />
      </a>
      <p className="mt-2 text-xs text-gray-500">
        Amazon links: as an Amazon Associate, FarmersMarkets.io earns from qualifying purchases.
      </p>
    </div>
  )
}
