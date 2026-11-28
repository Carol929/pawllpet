import { describe, it, expect } from 'vitest'
import type { Product } from '@/lib/product-types'
import {
  DEFAULT_BRAND,
  SHIP_TO_STATES,
  buildMetaDescription,
  buildProductJsonLd,
  plainDescription,
  truncateAtWord,
} from '@/lib/product-seo'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

const SITE = 'https://pawllpet.com'

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_1',
    slug: 'dog-rope-ball-toy',
    name: 'Dog Rope Ball Toy',
    category: 'toys',
    petType: 'Dog',
    price: 9.99,
    rating: 0,
    isNew: false,
    isBestSeller: false,
    isDrop: false,
    isBundle: false,
    image: 'https://cdn.example/rope.jpg',
    description: 'A rope ball for dogs.',
    stock: 8,
    ...overrides,
  }
}

type Offer = Record<string, unknown> & { offers?: Record<string, unknown>[] }
const offersOf = (ld: Record<string, unknown>) => ld.offers as Offer

// Real shapes from the catalog (shortened).
const SUPPLIER_STYLE =
  'This rope ball dog toy is designed to satisfy your dog’s natural chewing and play instincts while helping support dental health and mental stimulation.\nSafe Materials:\n• Durable Rope\nStrong woven rope provides durability while remaining gentle on teeth and gums.\n• Safe Rubber Ball\nDurable rubber ball designed for chewing and gripping during play.'
const LEADING_WORD =
  'Description Elevate your dog’s everyday look with this premium velvet dog collar. Designed with a soft velvet exterior and sturdy metal hardware, it features an adjustable fit and a secure quick-release buckle.\nKey Features\n·Soft velvet outer layer with a refined, minimalist look'
const NUMBERED =
  '1) Pet Chew Bone Toy\nThis dog chew bone toy is designed to encourage healthy chewing habits while promoting physical activity and emotional well-being for pets.\nSafe Materials:\n• Pet-Safe Material'
const TITLE_FIRST =
  'Catnip Fish Toy – Natural Play for a Healthier, Happier Cat\nDesigned to awaken your cat’s natural hunting instinct, our Catnip Fish Toy combines playful design with safe, pet-friendly materials to keep cats active, engaged, and emotionally balanced.'
const LABEL_FIRST =
  'Semi-Enclosed Cat Bed:\nThe semi-enclosed design creates a cozy and secure space where cats can relax and sleep comfortably.\nCozy & Secure:\nThe semi-enclosed structure matches cats’ natural instinct to hide and provides a stronger sense of security.'

describe('truncateAtWord()', () => {
  it('returns short text untouched', () => {
    expect(truncateAtWord('Short and sweet.', 160)).toBe('Short and sweet.')
  })

  it('cuts at a word boundary, adds an ellipsis and never exceeds the limit', () => {
    const out = truncateAtWord('The quick brown fox jumps over the lazy dog near the quiet river bank', 30)
    expect(out.length).toBeLessThanOrEqual(30)
    expect(out.endsWith('…')).toBe(true)
    expect(out).toBe('The quick brown fox jumps…')
  })

  it('does not leave dangling punctuation before the ellipsis', () => {
    expect(truncateAtWord('Warmth, comfort, and a sense of security for cats', 16)).toBe('Warmth, comfort…')
  })
})

describe('plainDescription()', () => {
  it('joins lines, strips bullets and keeps section labels', () => {
    const out = plainDescription(SUPPLIER_STYLE)
    expect(out).not.toMatch(/[•\n]/)
    expect(out).toContain('Safe Materials: Durable Rope Strong woven rope')
  })

  it('drops a stray leading "Description" word', () => {
    expect(plainDescription(LEADING_WORD).startsWith('Elevate your dog’s everyday look')).toBe(true)
    expect(plainDescription('Description\nA soft bed.')).toBe('A soft bed.')
  })

  it('strips middle-dot and dash bullets', () => {
    expect(plainDescription('·Soft velvet\n- Gold buckle\n* Adjustable')).toBe('Soft velvet Gold buckle Adjustable')
  })

  it('handles empty input', () => {
    expect(plainDescription('')).toBe('')
    expect(plainDescription(null)).toBe('')
  })
})

describe('buildMetaDescription()', () => {
  it('uses the lead sentence, not bullet fragments', () => {
    const out = buildMetaDescription({ name: 'Dog Rope Ball Toy', description: SUPPLIER_STYLE })
    expect(out.startsWith('This rope ball dog toy is designed to satisfy')).toBe(true)
    expect(out).not.toContain('Safe Materials')
    expect(out).not.toContain('•')
    expect(out.length).toBeLessThanOrEqual(160)
  })

  it('strips the leading "Description" word and keeps whole sentences', () => {
    const out = buildMetaDescription({ name: 'Velvet Collar', description: LEADING_WORD })
    expect(out.startsWith('Elevate your dog’s everyday look with this premium velvet dog collar.')).toBe(true)
    expect(out.length).toBeLessThanOrEqual(160)
  })

  it('skips numbered headings', () => {
    const out = buildMetaDescription({ name: 'Dog Fetch Toys', description: NUMBERED })
    expect(out.startsWith('This dog chew bone toy is designed')).toBe(true)
    expect(out).not.toMatch(/^1\)/)
  })

  it('skips a title line with no sentence punctuation', () => {
    const out = buildMetaDescription({ name: 'CatMint Splash Fish Toy', description: TITLE_FIRST })
    expect(out.startsWith('Designed to awaken your cat’s natural hunting instinct')).toBe(true)
  })

  it('skips "Label:" lines and combines short sentences up to the limit', () => {
    const out = buildMetaDescription({ name: 'Cat Cave', description: LABEL_FIRST })
    expect(out.startsWith('The semi-enclosed design creates a cozy and secure space')).toBe(true)
    expect(out).not.toContain('Semi-Enclosed Cat Bed:')
    expect(out.length).toBeGreaterThanOrEqual(110)
    expect(out.length).toBeLessThanOrEqual(160)
  })

  it('does not split on decimals', () => {
    const out = buildMetaDescription({
      name: 'Dog Flying Disc',
      description: 'At 102 g / 3.6 oz this flying disc is light enough for long games of fetch at the park.',
    })
    expect(out).toBe('At 102 g / 3.6 oz this flying disc is light enough for long games of fetch at the park.')
  })

  it('falls back to the subtitle, then to a generic line', () => {
    expect(buildMetaDescription({ name: 'Bag Holder', subtitle: 'Includes 2 rolls', description: 'Key Features\n• Hook' })).toBe(
      'Bag Holder: Includes 2 rolls',
    )
    expect(buildMetaDescription({ name: 'Bag Holder', description: '' })).toBe('Shop Bag Holder at PawLL.')
  })

  it('never exceeds 160 characters for any real description shape', () => {
    for (const description of [SUPPLIER_STYLE, LEADING_WORD, NUMBERED, TITLE_FIRST, LABEL_FIRST]) {
      expect(buildMetaDescription({ name: 'X', description }).length).toBeLessThanOrEqual(160)
    }
  })
})

describe('buildProductJsonLd()', () => {
  it('emits a single Offer when there are no variants', () => {
    const ld = buildProductJsonLd(product(), SITE)
    expect(ld['@type']).toBe('Product')
    expect(ld.sku).toBe('prod_1')
    expect(offersOf(ld)).toMatchObject({
      '@type': 'Offer',
      price: '9.99',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: `${SITE}/products/dog-rope-ball-toy`,
    })
  })

  it('emits a single Offer when every variant costs the same', () => {
    const ld = buildProductJsonLd(
      product({
        price: 9.99,
        variants: [
          { id: 'v1', name: 'Orange', price: 9.99, stock: 4 },
          { id: 'v2', name: 'Blue', price: 9.99, stock: 4 },
        ],
      }),
      SITE,
    )
    expect(offersOf(ld)['@type']).toBe('Offer')
    expect(offersOf(ld).price).toBe('9.99')
  })

  it('emits an AggregateOffer with the range when variant prices differ', () => {
    const ld = buildProductJsonLd(
      product({
        slug: 'dog-fetch-toys',
        price: 9.99,
        stock: 52,
        variants: [
          { id: 'v1', name: 'Pull-Ring', price: 22.99, stock: 14 },
          { id: 'v2', name: 'Bone', price: 9.99, stock: 24 },
          { id: 'v3', name: ' Fisbee', price: 16.99, stock: 0 },
        ],
      }),
      SITE,
    )
    const offers = offersOf(ld)
    expect(offers).toMatchObject({ '@type': 'AggregateOffer', lowPrice: '9.99', highPrice: '22.99', offerCount: 3, priceCurrency: 'USD' })
    expect(offers.offers).toHaveLength(3)
    expect(offers.offers?.[2]).toMatchObject({
      '@type': 'Offer',
      name: 'Dog Rope Ball Toy — Fisbee',
      sku: 'v3',
      price: '16.99',
      availability: 'https://schema.org/OutOfStock',
    })
  })

  it('marks out-of-stock products', () => {
    expect(offersOf(buildProductJsonLd(product({ stock: 0 }), SITE)).availability).toBe('https://schema.org/OutOfStock')
  })

  it('omits offers when there is no price to state', () => {
    expect(buildProductJsonLd(product({ price: 0 }), SITE).offers).toBeUndefined()
  })

  it('falls back to the PawLL brand and keeps an explicit one', () => {
    expect(buildProductJsonLd(product({ brand: null }), SITE).brand).toEqual({ '@type': 'Brand', name: DEFAULT_BRAND })
    expect(buildProductJsonLd(product({ brand: '  ' }), SITE).brand).toEqual({ '@type': 'Brand', name: DEFAULT_BRAND })
    expect(buildProductJsonLd(product({ brand: 'PawLL Pet' }), SITE).brand).toEqual({ '@type': 'Brand', name: 'PawLL Pet' })
  })

  it('makes image URLs absolute', () => {
    const ld = buildProductJsonLd(product({ image: '/product-placeholder.svg', images: [] }), SITE)
    expect(ld.image).toEqual([`${SITE}/product-placeholder.svg`])
  })

  it('uses the cleaned description', () => {
    const ld = buildProductJsonLd(product({ description: LEADING_WORD }), SITE)
    expect(String(ld.description).startsWith('Elevate your dog’s everyday look')).toBe(true)
    expect(String(ld.description)).not.toContain('·')
  })

  it('never marks up ratings, reviews or a return policy', () => {
    const ld = buildProductJsonLd(product({ rating: 5 }), SITE)
    expect(ld.aggregateRating).toBeUndefined()
    expect(ld.review).toBeUndefined()
    expect(JSON.stringify(ld)).not.toContain('MerchantReturnPolicy')
  })

  describe('shipping details', () => {
    it('says nothing when the rate depends on the cart', () => {
      expect(offersOf(buildProductJsonLd(product({ price: 9.99 }), SITE)).shippingDetails).toBeUndefined()
    })

    it('states free shipping for the free-shipping promo products', () => {
      const offers = offersOf(buildProductJsonLd(product({ slug: 'calming-cat-dog-bed', price: 29.99 }), SITE))
      expect(offers.shippingDetails).toMatchObject({
        '@type': 'OfferShippingDetails',
        shippingRate: { '@type': 'MonetaryAmount', value: 0, currency: 'USD' },
        shippingDestination: { addressCountry: 'US' },
      })
    })

    it('states free shipping when one unit already reaches the order threshold', () => {
      expect(offersOf(buildProductJsonLd(product({ price: FREE_STANDARD_THRESHOLD }), SITE)).shippingDetails).toBeDefined()
      expect(offersOf(buildProductJsonLd(product({ price: FREE_STANDARD_THRESHOLD - 0.01 }), SITE)).shippingDetails).toBeUndefined()
    })

    it('decides per variant inside an AggregateOffer', () => {
      const ld = buildProductJsonLd(
        product({
          price: 24.99,
          variants: [
            { id: 'v1', name: 'Set M', price: 24.99, stock: 2 },
            { id: 'v2', name: 'Set XL', price: 44.99, stock: 2 },
          ],
        }),
        SITE,
      )
      const [cheap, pricey] = offersOf(ld).offers as Record<string, unknown>[]
      expect(cheap.shippingDetails).toBeUndefined()
      expect(pricey.shippingDetails).toBeDefined()
    })

    it('lists the 48 contiguous states plus DC and never Alaska or Hawaii', () => {
      expect(SHIP_TO_STATES).toHaveLength(49)
      expect(SHIP_TO_STATES).toContain('VA')
      expect(SHIP_TO_STATES).toContain('DC')
      expect(SHIP_TO_STATES).not.toContain('AK')
      expect(SHIP_TO_STATES).not.toContain('HI')
    })
  })
})
