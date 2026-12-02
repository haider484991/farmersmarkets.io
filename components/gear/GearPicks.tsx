import Link from 'next/link'
import { ArrowRight, Check, ShoppingBasket } from 'lucide-react'
import { GEAR, amazonUrl, type GearKey } from '@/lib/gear'
import { getAmazonData, priceTimeLabel } from '@/lib/amazonProducts'
import { AmazonLink } from './AmazonLink'

interface MoreLink {
  href: string
  label: string
}

interface GearPicksProps {
  heading: string
  intro?: string
  /** Plain reminders shown before the picks (cash, EBT card), not links. */
  notes?: string[]
  items: GearKey[]
  /** Reported with each click, e.g. "market" or "guide:storing-produce". */
  placement: string
  /** 'h3' when the block sits inside a guide section that already has an h2. */
  level?: 'h2' | 'h3'
  /** Optional internal links under the picks, e.g. to a buying guide. */
  more?: MoreLink | MoreLink[]
  /** Anchor for in-page links, e.g. "what-to-bring" from the phone strip. */
  id?: string
  className?: string
}

/**
 * Amazon picks matched to the page. The affiliate disclosure sits inside the
 * block, next to the links, as Amazon's operating agreement asks.
 *
 * Photos and prices appear only when Amazon's API supplies them
 * (lib/amazonProducts.ts); otherwise each pick is its name, the reason, and the
 * link, as before.
 */
export async function GearPicks({
  heading,
  intro,
  notes = [],
  items,
  placement,
  level = 'h2',
  more,
  id,
  className = '',
}: GearPicksProps) {
  const Heading = level
  const amazon = await getAmazonData()
  const links = more ? (Array.isArray(more) ? more : [more]) : []
  const showsPrice = Boolean(amazon.fetchedAt) && items.some((key) => amazon.items[GEAR[key].asin]?.price)

  return (
    <div id={id} className={`bg-white rounded-xl border border-gray-200 p-6 scroll-mt-24 ${className}`}>
      <Heading className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-2">
        <ShoppingBasket className="w-5 h-5 text-green-600" />
        {heading}
      </Heading>
      {intro && <p className="text-sm text-gray-600 mb-4">{intro}</p>}

      {notes.length > 0 && (
        <ul className="mb-4 space-y-1.5">
          {notes.map((note) => (
            <li key={note} className="flex items-start gap-2 text-sm text-gray-700">
              <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
              {note}
            </li>
          ))}
        </ul>
      )}

      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((key) => {
          const g = GEAR[key]
          const a = amazon.items[g.asin]
          return (
            <li key={key} className="flex flex-col rounded-lg border border-green-100 bg-green-50/50 p-4">
              {a?.image && (
                <AmazonLink
                  href={amazonUrl(g.asin)}
                  product={key}
                  placement={placement}
                  className="mb-3 flex h-32 items-center justify-center rounded-md bg-white p-2"
                >
                  {/* Amazon's own image URL, as its API terms require: never stored or resized here. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={a.image.url}
                    width={a.image.width}
                    height={a.image.height}
                    alt={g.name}
                    loading="lazy"
                    className="max-h-full w-auto object-contain"
                  />
                </AmazonLink>
              )}
              <p className="font-semibold text-gray-900 leading-snug">{g.name}</p>
              <p className="mt-1 flex-1 text-sm text-gray-600">{g.why}</p>
              {showsPrice && a?.price && (
                <p className="mt-2 text-sm text-gray-900">
                  <span className="font-semibold">{a.price}</span>{' '}
                  <span className="text-gray-500">on Amazon</span>
                </p>
              )}
              <AmazonLink
                href={amazonUrl(g.asin)}
                product={key}
                placement={placement}
                className="mt-3 self-start rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
              >
                See it on Amazon
              </AmazonLink>
            </li>
          )
        })}
      </ul>

      {links.length > 0 && (
        <div className="mt-4 flex flex-col items-start gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-1 text-sm font-medium text-green-600 hover:text-green-700"
            >
              {link.label}
              <ArrowRight className="w-4 h-4" />
            </Link>
          ))}
        </div>
      )}

      {showsPrice && amazon.fetchedAt && (
        <p className="mt-3 text-xs text-gray-500">
          Prices as of {priceTimeLabel(amazon.fetchedAt)} and subject to change. The price and
          availability shown on Amazon at the time of purchase apply.
        </p>
      )}

      <p className="mt-3 text-xs text-gray-500">
        As an Amazon Associate, FarmersMarkets.io earns from qualifying purchases. Picks are ours;
        markets and vendors have no say in them.
      </p>
    </div>
  )
}
