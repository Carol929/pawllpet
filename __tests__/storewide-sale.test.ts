// @vitest-environment node
/**
 * The storewide sale (lib/sale.ts): the price on the page, the price charged at
 * checkout and the price in the shopping feed have to be the same one, and all
 * of them have to go back to normal when the sale ends.
 *
 * The handlers are exercised directly; the database, Stripe, the shipping
 * provider and auth are mocked at the module boundary.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  product: { findMany: vi.fn(), findFirst: vi.fn(), count: vi.fn() },
  productVariant: { findMany: vi.fn() },
  review: { findMany: vi.fn() },
  orderItem: { findMany: vi.fn() },
  order: { count: vi.fn(), create: vi.fn(), update: vi.fn() },
}))
const stripe = vi.hoisted(() => ({
  customers: { update: vi.fn(), create: vi.fn() },
  checkout: { sessions: { create: vi.fn() } },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripe }))
vi.mock('@/lib/user-auth', () => ({ requireUser: async () => ({ userId: 'user_1' }) }))
vi.mock('@/lib/shipping', () => ({ validateRateId: vi.fn() }))

// Import AFTER mocking
import { POST as checkoutPOST } from '@/app/api/checkout/route'
import { GET as feedGET } from '@/app/feed/google-merchant/route'
import { buildLlmsTxt } from '@/lib/llms-txt'
import { getProductBySlug, getProducts } from '@/lib/products'
import { buildProductJsonLd } from '@/lib/product-seo'
import { STOREWIDE_SALE, activeSale, saleNotice, salePrice } from '@/lib/sale'

const DURING = new Date('2027-01-10T18:00:00Z')
const LAST_MOMENT = new Date(STOREWIDE_SALE.endsAt.getTime() - 1)
const at = (now: Date) => vi.useFakeTimers({ toFake: ['Date'], now })

const row = (id: string, price: number, options: number[] = []) => ({
  id,
  slug: id,
  name: `Product ${id}`,
  subtitle: null,
  description: 'A product.',
  petType: 'Both',
  price,
  isNew: false,
  isBestSeller: false,
  isDrop: false,
  isBundle: false,
  stock: 20,
  compareAtPrice: null,
  brand: null,
  material: null,
  weight: 0.2,
  category: { name: 'Toys', slug: 'toys' },
  images: [{ url: `https://img.test/${id}.jpg` }],
  variants: options.map((optionPrice, i) => ({ id: `${id}_v${i}`, name: `Option ${i + 1}`, price: optionPrice, stock: 20 })),
})

const catalog = [row('holder', 4.99), row('fetch', 0, [22.99, 9.99, 16.99]), row('collar', 34.99), row('gift', 0)]

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  db.product.findMany.mockImplementation(async ({ where }: { where: { id?: { in: string[] } } }) =>
    catalog.filter((p) => !where.id || where.id.in.includes(p.id)),
  )
  db.product.findFirst.mockImplementation(async ({ where }: { where: { slug: string } }) => catalog.find((p) => p.slug === where.slug) ?? null)
  db.review.findMany.mockResolvedValue([])
  db.orderItem.findMany.mockResolvedValue([])
  db.user.findUnique.mockResolvedValue({ email: 'jane@example.com', fullName: 'Jane Doe', stripeCustomerId: 'cus_1' })
  db.order.count.mockResolvedValue(1) // a returning customer: no first-order discount
  db.order.create.mockResolvedValue({ id: 'order_1' })
  stripe.checkout.sessions.create.mockResolvedValue({ id: 'cs_1', url: 'https://stripe.test/pay' })
})

afterEach(() => { vi.useRealTimers() })

describe('when the sale runs', () => {
  it('starts and stops on its own', () => {
    expect(activeSale(new Date(STOREWIDE_SALE.startsAt.getTime() - 1))).toBeNull()
    expect(activeSale(STOREWIDE_SALE.startsAt)).toBe(STOREWIDE_SALE)
    expect(activeSale(LAST_MOMENT)).toBe(STOREWIDE_SALE)
    expect(activeSale(STOREWIDE_SALE.endsAt)).toBeNull()
  })

  it('ends when the advertised last day ends on the US west coast', () => {
    const pacificDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d)
    expect(pacificDay(LAST_MOMENT)).toBe(STOREWIDE_SALE.lastDay.iso)
    expect(pacificDay(STOREWIDE_SALE.endsAt)).not.toBe(STOREWIDE_SALE.lastDay.iso)
  })

  it('says how much and until when', () => {
    expect(saleNotice(STOREWIDE_SALE, false)).toBe('New Year sale: 10% off everything through Jan 31')
    expect(saleNotice(STOREWIDE_SALE, true)).toBe('新年优惠：全场减 10%，1 月 31 日截止')
  })
})

describe('salePrice', () => {
  it('takes the percentage off to the cent', () => {
    expect([4.99, 11.99, 12.99, 34.99, 79.99, 0].map((p) => salePrice(p, STOREWIDE_SALE))).toEqual([4.49, 10.79, 11.69, 31.49, 71.99, 0])
  })

  it('leaves the price alone without a sale', () => {
    expect(salePrice(11.99, null)).toBe(11.99)
  })
})

describe('storefront prices', () => {
  it('shows the sale price next to the regular one, option by option', async () => {
    at(DURING)
    const fetchToy = await getProductBySlug('fetch')
    expect(fetchToy).toMatchObject({ price: 8.99, compareAtPrice: 9.99 })
    expect(fetchToy?.variants?.map((v) => [v.price, v.compareAtPrice])).toEqual([[20.69, 22.99], [8.99, 9.99], [15.29, 16.99]])
  })

  it('goes back to the regular price, with nothing crossed out, once the sale is over', async () => {
    at(STOREWIDE_SALE.endsAt)
    const { products } = await getProducts()
    expect(products.map((p) => [p.id, p.price, p.compareAtPrice])).toEqual([['holder', 4.99, null], ['fetch', 9.99, null], ['collar', 34.99, null], ['gift', 0, null]])
    expect(products[1].variants?.map((v) => v.price)).toEqual([22.99, 9.99, 16.99])
    expect(products[1].variants?.[0]).not.toHaveProperty('compareAtPrice')
  })

  it('filters by the price on the page', async () => {
    at(DURING)
    const { products } = await getProducts({ minPrice: 30, maxPrice: 32 })
    expect(products.map((p) => p.id)).toEqual(['collar'])
  })
})

const address = { fullName: 'Jane Doe', street: '742 Evergreen Ter', city: 'Arlington', state: 'VA', zip: '22202' }
async function checkout(items: { productId: string; variantId?: string; quantity: number }[]) {
  const res = await checkoutPOST(
    new NextRequest('http://localhost/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items, shippingAddress: address, shippingRateId: 'legacy:standard' }),
    }),
  )
  expect(res.status).toBe(200)
  const session = stripe.checkout.sessions.create.mock.calls.at(-1)?.[0]
  return {
    order: db.order.create.mock.calls.at(-1)?.[0].data,
    charged: session.line_items.map((li: { price_data: { unit_amount: number }; quantity: number }) => [li.price_data.unit_amount, li.quantity]),
    shipping: session.shipping_options[0].shipping_rate_data.fixed_amount.amount,
  }
}

describe('checkout', () => {
  const cart = [{ productId: 'holder', quantity: 2 }, { productId: 'fetch', variantId: 'fetch_v2', quantity: 1 }]

  it('charges exactly what the storefront shows', async () => {
    at(DURING)
    const { products } = await getProducts()
    const shown = [products[0].price, products[1].variants![2].price]
    const { order, charged } = await checkout(cart)
    expect(charged).toEqual([[Math.round(shown[0] * 100), 2], [Math.round(shown[1] * 100), 1]])
    expect(order.subtotal).toBeCloseTo(24.27, 5)
    expect(order.items.create.map((i: { price: number }) => i.price)).toEqual(shown)
  })

  it('charges the regular price once the sale is over', async () => {
    at(STOREWIDE_SALE.endsAt)
    const { order, charged } = await checkout(cart)
    expect(charged).toEqual([[499, 2], [1699, 1]])
    expect(order.subtotal).toBeCloseTo(26.97, 5)
  })

  it('takes the first-order discount off the sale price', async () => {
    at(DURING)
    db.order.count.mockResolvedValue(0)
    const { order, charged } = await checkout([{ productId: 'collar', quantity: 2 }])
    expect(charged).toEqual([[2834, 2]]) // 34.99 → 31.49 → 28.34
    expect(order.subtotal).toBeCloseTo(62.98, 5)
    expect(order.firstOrderDiscount).toBeCloseTo(6.3, 5)
  })

  it('checks the free-shipping minimum against the sale prices in the bag', async () => {
    // 2 × 16.99 + 4.99 is $38.97 at regular prices, $35.07 in the sale; one
    // holder less is under $35 either way.
    at(DURING)
    const over = await checkout([{ productId: 'fetch', variantId: 'fetch_v2', quantity: 2 }, { productId: 'holder', quantity: 1 }])
    expect(over.shipping).toBe(0)
    const under = await checkout([{ productId: 'collar', quantity: 1 }])
    expect(under.order.subtotal).toBeCloseTo(31.49, 5)
    expect(under.shipping).toBeGreaterThan(0)
  })
})

describe('what search engines and shopping feeds read', () => {
  it('the feed gives the regular price, the sale price and its dates', async () => {
    at(DURING)
    const xml = await (await feedGET()).text()
    expect(xml).toContain('<g:price>34.99 USD</g:price>\n      <g:sale_price>31.49 USD</g:sale_price>')
    expect(xml).toContain('<g:sale_price_effective_date>2026-12-31T00:00+0000/2027-02-01T08:00+0000</g:sale_price_effective_date>')
  })

  it('the feed has only the regular price once the sale is over', async () => {
    at(STOREWIDE_SALE.endsAt)
    const xml = await (await feedGET()).text()
    expect(xml).toContain('<g:price>34.99 USD</g:price>')
    expect(xml).not.toContain('sale_price')
  })

  it('structured data has the sale price and the day it ends', async () => {
    at(DURING)
    const collar = await getProductBySlug('collar')
    const offers = buildProductJsonLd(collar!, 'https://pawllpet.com', activeSale()).offers
    expect(offers).toMatchObject({ price: '31.49', priceValidUntil: '2027-01-31' })
    expect(buildProductJsonLd(collar!, 'https://pawllpet.com').offers).not.toHaveProperty('priceValidUntil')
  })

  it('llms.txt says the listed prices include the sale, only while it runs', () => {
    const args = { siteUrl: 'https://pawllpet.com', products: [], posts: [] }
    expect(buildLlmsTxt({ ...args, sale: STOREWIDE_SALE })).toContain('New Year sale: 10% off everything through Jan 31, 2027. The prices below already include it.')
    expect(buildLlmsTxt(args)).not.toMatch(/New Year/)
  })
})
