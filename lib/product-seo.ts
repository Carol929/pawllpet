/**
 * Search-facing text and structured data for products: the meta description,
 * the plain-text description used by the Merchant feed, and the Product JSON-LD.
 *
 * Pure functions (no Prisma, no React) so they are safe to import anywhere and
 * easy to unit-test.
 */

import type { Product } from '@/lib/product-types'
import type { Sale } from '@/lib/sale'
import { FREE_STANDARD_THRESHOLD, RESTRICTED_STATES, isFreeShippingSlug } from '@/lib/shipping-rates'

export const DEFAULT_BRAND = 'PawLL'

const META_MAX = 160
/** Below this a lead sentence looks thin in results, so we top it up. */
const META_MIN = 110

// Product descriptions are pasted from supplier sheets: a lead sentence, then
// "Section Label:" lines and "• Bullet Title" lines followed by a sentence.
const BULLET = /^[•·▪◦●○*]\s*|^[-–]\s+/
const LEADING_DESCRIPTION_WORD = /^description\b\s*[:：-]?\s*/i
const NUMBERED_HEADING = /^\d+\s*[).]\s/
const LABEL = /[:：]$/
const SENTENCE_END = /[.!?]["'”’)\]]*$/

function cleanLines(raw: string): string[] {
  const lines = raw
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim().replace(BULLET, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  if (lines.length > 0) {
    lines[0] = lines[0].replace(LEADING_DESCRIPTION_WORD, '')
    if (!lines[0]) lines.shift()
  }
  return lines
}

/**
 * The whole description as one plain-text paragraph: bullets and the stray
 * leading "Description" word removed, whitespace collapsed. Section labels are
 * kept — they read fine in a feed and carry keywords.
 */
export function plainDescription(raw: string | null | undefined): string {
  return cleanLines(raw || '').join(' ')
}

/** Cut at a word boundary and add an ellipsis; never returns more than `max`. */
export function truncateAtWord(text: string, max: number): string {
  if (text.length <= max) return text
  const slice = text.slice(0, max - 1)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = (lastSpace > max * 0.5 ? slice.slice(0, lastSpace) : slice).replace(/[\s,;:—–-]+$/, '')
  return `${cut}…`
}

/** Full sentences from the prose lines, in order, skipping headings and bullet titles. */
function proseSentences(raw: string): string[] {
  const sentences: string[] = []
  for (const line of cleanLines(raw)) {
    if (NUMBERED_HEADING.test(line) || LABEL.test(line) || !SENTENCE_END.test(line)) continue
    // A sentence ends at . ! ? followed by whitespace or the end of the line,
    // so "3.6 oz" and "$7.99" stay intact.
    const parts = line.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]+["'”’)\]]*/g) || [line]
    for (const part of parts) {
      const sentence = part.trim()
      if (sentence.split(' ').length >= 4) sentences.push(sentence)
    }
  }
  return sentences
}

/**
 * Meta description for a product page: the leading full sentence(s) of the
 * description, 110–160 characters where the copy allows it. Falls back to the
 * subtitle when the description has no prose.
 */
export function buildMetaDescription(
  product: Pick<Product, 'name' | 'subtitle' | 'description'>,
  max: number = META_MAX,
): string {
  let out = ''
  for (const sentence of proseSentences(product.description || '')) {
    const next = out ? `${out} ${sentence}` : sentence
    if (next.length <= max) {
      out = next
      continue
    }
    if (!out) out = truncateAtWord(sentence, max)
    else if (out.length < META_MIN) out = truncateAtWord(next, max)
    break
  }
  if (out) return out

  const subtitle = (product.subtitle || '').replace(/\s+/g, ' ').trim()
  if (subtitle) return truncateAtWord(`${product.name}: ${subtitle}`, max)
  return truncateAtWord(`Shop ${product.name} at PawLL.`, max)
}

/* ---------- JSON-LD ---------- */

const IN_STOCK = 'https://schema.org/InStock'
const OUT_OF_STOCK = 'https://schema.org/OutOfStock'
const NEW_CONDITION = 'https://schema.org/NewCondition'

const US_STATE_CODES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS',
  'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC',
  'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
]

/** States we deliver to, derived from the same restriction list checkout enforces. */
export const SHIP_TO_STATES = US_STATE_CODES.filter((code) => !RESTRICTED_STATES.has(code))

/**
 * Shipping markup, only when the rate is certain. Rates are live carrier quotes
 * that depend on address and weight, so the one thing we can state for a single
 * unit is "free": the product is in the free-standard-shipping promo, or its
 * price alone reaches the free-shipping threshold. Otherwise we say nothing
 * rather than invent a number.
 */
function freeShippingDetails(slug: string, price: number): Record<string, unknown> | undefined {
  if (!isFreeShippingSlug(slug) && price < FREE_STANDARD_THRESHOLD) return undefined
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'USD' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'US', addressRegion: SHIP_TO_STATES },
  }
}

const availability = (stock: number | undefined | null) => ((stock ?? 0) > 0 ? IN_STOCK : OUT_OF_STOCK)

function buildOffers(product: Product, url: string, sale: Sale | null): Record<string, unknown> | undefined {
  // A sale price is only good until the sale ends; say so next to it.
  const validity = sale ? { priceValidUntil: sale.lastDay.iso } : {}
  const variants = (product.variants ?? []).filter((v) => v.price > 0)
  const prices = variants.map((v) => v.price)

  // Variants at different prices: a price range, with each option listed.
  if (new Set(prices).size > 1) {
    return {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: variants.length,
      availability: availability(product.stock),
      url,
      offers: variants.map((v) => {
        const shippingDetails = freeShippingDetails(product.slug, v.price)
        return {
          '@type': 'Offer',
          name: `${product.name} — ${v.name.trim()}`,
          sku: v.id,
          priceCurrency: 'USD',
          price: v.price.toFixed(2),
          ...validity,
          availability: availability(v.stock),
          itemCondition: NEW_CONDITION,
          url,
          ...(shippingDetails ? { shippingDetails } : {}),
        }
      }),
    }
  }

  // One price (no variants, or every variant costs the same).
  const price = prices.length > 0 ? prices[0] : product.price
  if (!(price > 0)) return undefined
  const shippingDetails = freeShippingDetails(product.slug, price)
  return {
    '@type': 'Offer',
    priceCurrency: 'USD',
    price: price.toFixed(2),
    ...validity,
    availability: availability(product.stock),
    itemCondition: NEW_CONDITION,
    url,
    ...(shippingDetails ? { shippingDetails } : {}),
  }
}

/**
 * schema.org Product for a product page.
 *
 * Deliberately absent:
 * - aggregateRating / review — not marked up. The reviews table holds rows
 *   that are not from buyers; if ratings are ever added here they must come
 *   from lib/verified-reviews.ts (buyers only), never from the table as-is.
 * - hasMerchantReturnPolicy — refunds are only for damaged, defective or wrong
 *   items (app/returns-policy); schema.org cannot say that without reading as a
 *   general "30-day returns" promise in search results.
 *
 * `sale` is the sale already taken off the product's prices, if one is running.
 */
export function buildProductJsonLd(product: Product, siteUrl: string, sale: Sale | null = null): Record<string, unknown> {
  const absolute = (u: string) => (u.startsWith('http') ? u : `${siteUrl}${u}`)
  const url = `${siteUrl}/products/${product.slug}`
  const images = (product.images?.length ? product.images : [product.image]).filter(Boolean).map(absolute)
  const description = truncateAtWord(plainDescription(product.description) || (product.subtitle || '').trim(), 500)
  const material = product.material?.trim()
  const offers = buildOffers(product, url, sale)

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    ...(description ? { description } : {}),
    image: images,
    sku: product.id,
    brand: { '@type': 'Brand', name: product.brand?.trim() || DEFAULT_BRAND },
    ...(material ? { material } : {}),
    ...(offers ? { offers } : {}),
  }
}
