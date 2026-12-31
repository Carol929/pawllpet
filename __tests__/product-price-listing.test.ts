// @vitest-environment node
/**
 * Sorting and filtering the shop by price (lib/products.ts).
 *
 * products.price is 0 for most products sold in options — their prices live on
 * the variant rows — and the storefront shows the lowest option's price. The
 * database used to sort and filter on the column, so "Price: Low to High" led
 * with the $79.99 cave, "max $15" kept it, and "min $50" came back empty.
 * Prisma is mocked at the module boundary.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  product: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
  productVariant: { findMany: vi.fn() },
  review: { findMany: vi.fn() },
  orderItem: { findMany: vi.fn(), findFirst: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))

// Import AFTER mocking
import { getProducts } from '@/lib/products'
import { filtersFromParams } from '@/lib/product-filters'
import { STOREWIDE_SALE } from '@/lib/sale'

// A products row as Prisma returns it: `price` is the column, `options` the
// prices on its variant rows.
const row = (id: string, price: number, options: number[] = []) => ({
  id,
  slug: id,
  name: `Product ${id}`,
  subtitle: null,
  description: 'A product.',
  petType: 'Both',
  price,
  rating: 0,
  isNew: false,
  isBestSeller: false,
  isDrop: false,
  isBundle: false,
  stock: 3,
  compareAtPrice: null,
  brand: null,
  material: null,
  weight: 0.1,
  category: { name: 'Toys', slug: 'toys' },
  images: [{ url: `https://img.test/${id}.jpg` }],
  variants: options.map((optionPrice, i) => ({ id: `${id}_v${i}`, name: `Option ${i + 1}`, price: optionPrice, stock: 2 })),
})

// Newest first, the default listing order. The column is 0 on the three
// products that are sold in options, as it is in the real catalog.
const catalog = [
  row('cave', 0, [79.99, 89.99]),
  row('wand', 11.99, [11.99, 11.99]),
  row('fetch', 0, [22.99, 9.99, 16.99]),
  row('bed', 29.99),
  row('set', 0, [54.99, 58.99]),
  row('holder', 4.99),
  row('wool', 4.99, [4.99, 9.99]),
]

beforeEach(() => {
  vi.clearAllMocks()
  // Regular prices: the sale has its own tests (storewide-sale.test.ts).
  vi.useFakeTimers({ toFake: ['Date'], now: STOREWIDE_SALE.endsAt })
  // The fake hands back every row whatever it is asked: a database that sorted
  // or filtered on the price column is exactly what must not be relied on.
  db.product.findMany.mockImplementation(async ({ take, skip }: { take?: number; skip?: number }) =>
    catalog.slice(skip ?? 0, take === undefined ? undefined : (skip ?? 0) + take),
  )
  db.product.count.mockResolvedValue(catalog.length)
  db.review.findMany.mockResolvedValue([])
  db.orderItem.findMany.mockResolvedValue([])
})

afterEach(() => { vi.useRealTimers() })

const ids = (products: { id: string }[]) => products.map((p) => p.id)
const priced = (products: { id: string; price: number }[]) => products.map((p) => `${p.id} ${p.price}`)
const lastQuery = () => db.product.findMany.mock.calls.at(-1)?.[0] as { where: Record<string, unknown>; orderBy: Record<string, string>; take?: number; skip?: number }

describe('shop sorted by price', () => {
  it('"Price: Low to High" goes by the price shoppers see, not the price column', async () => {
    const { products } = await getProducts({ sortBy: 'price_asc' })
    expect(priced(products)).toEqual(['holder 4.99', 'wool 4.99', 'fetch 9.99', 'wand 11.99', 'bed 29.99', 'set 54.99', 'cave 79.99'])
  })

  it('"Price: High to Low" is the same list the other way round', async () => {
    const { products } = await getProducts({ sortBy: 'price_desc' })
    expect(ids(products)).toEqual(['cave', 'set', 'bed', 'wand', 'fetch', 'holder', 'wool'])
  })

  it('equal prices stay in the default (newest first) order', async () => {
    const asc = ids((await getProducts({ sortBy: 'price_asc' })).products)
    expect(asc.indexOf('holder')).toBeLessThan(asc.indexOf('wool'))
    const desc = ids((await getProducts({ sortBy: 'price_desc' })).products)
    expect(desc.indexOf('holder')).toBeLessThan(desc.indexOf('wool'))
  })

  it('does not ask the database to sort by the price column', async () => {
    await getProducts({ sortBy: 'price_asc' })
    expect(lastQuery().orderBy).toEqual({ createdAt: 'desc' })
    await getProducts({ sortBy: 'price_desc' })
    expect(lastQuery().orderBy).toEqual({ createdAt: 'desc' })
  })

  it('pages after sorting, and counts every match', async () => {
    const first = await getProducts({ sortBy: 'price_asc', page: 1, pageSize: 3 })
    expect(ids(first.products)).toEqual(['holder', 'wool', 'fetch'])
    expect(first.total).toBe(7)
    const third = await getProducts({ sortBy: 'price_asc', page: 3, pageSize: 3 })
    expect(ids(third.products)).toEqual(['cave'])
    expect(third.total).toBe(7)
    // every row was read each time, so the sort saw the whole catalog
    expect(lastQuery().take).toBeUndefined()
    expect(lastQuery().skip).toBeUndefined()
  })

  it('a limit keeps the cheapest, not whichever rows came first', async () => {
    const { products } = await getProducts({ sortBy: 'price_asc', limit: 2 })
    expect(ids(products)).toEqual(['holder', 'wool'])
  })
})

describe('shop filtered by price', () => {
  it('"max $15" keeps products whose lowest option is within it, and drops the $79.99 cave and the $54.99 set', async () => {
    const { products } = await getProducts({ maxPrice: 15 })
    expect(ids(products)).toEqual(['wand', 'fetch', 'holder', 'wool'])
  })

  it('"min $50" finds the set and the cave, whose price column is 0', async () => {
    const { products } = await getProducts({ minPrice: 50 })
    expect(ids(products)).toEqual(['cave', 'set'])
  })

  it('the bounds are inclusive and combine', async () => {
    expect(ids((await getProducts({ minPrice: 9.99, maxPrice: 29.99 })).products)).toEqual(['wand', 'fetch', 'bed'])
    expect(ids((await getProducts({ minPrice: 0, maxPrice: 4.99 })).products)).toEqual(['holder', 'wool'])
  })

  it('does not ask the database to filter on the price column', async () => {
    await getProducts({ minPrice: 5, maxPrice: 60 })
    expect(lastQuery().where).not.toHaveProperty('price')
  })

  it('counts and pages the filtered list', async () => {
    const page = await getProducts({ maxPrice: 15, page: 2, pageSize: 3 })
    expect(ids(page.products)).toEqual(['wool'])
    expect(page.total).toBe(4)
  })

  it('keeps the order the database gave when the sort is not by price', async () => {
    await getProducts({ maxPrice: 15, sortBy: 'name' })
    expect(lastQuery().orderBy).toEqual({ name: 'asc' })
    const { products } = await getProducts({ maxPrice: 15, sortBy: 'name' })
    expect(ids(products)).toEqual(['wand', 'fetch', 'holder', 'wool']) // exactly as returned
  })

  it('ignores a bound that is not a number instead of returning nothing', async () => {
    const { products } = await getProducts({ minPrice: Number.NaN, maxPrice: 15 })
    expect(ids(products)).toEqual(['wand', 'fetch', 'holder', 'wool'])
    expect(ids((await getProducts({ maxPrice: Number.NaN })).products)).toHaveLength(7)
  })

  it('filters first, then sorts by price', async () => {
    const { products } = await getProducts({ minPrice: 9, sortBy: 'price_desc' })
    expect(ids(products)).toEqual(['cave', 'set', 'bed', 'wand', 'fetch'])
  })
})

describe('listing without a price sort or filter', () => {
  it('still lets the database page and order', async () => {
    const { products, total } = await getProducts({ page: 2, pageSize: 3 })
    expect(lastQuery()).toMatchObject({ orderBy: { createdAt: 'desc' }, take: 3, skip: 3 })
    expect(ids(products)).toEqual(['bed', 'set', 'holder'])
    expect(total).toBe(7)
  })
})

describe('the /shop query string reaches these filters', () => {
  it('sort, minPrice and maxPrice are read from the URL', () => {
    const params = new URLSearchParams('sort=price_asc&minPrice=5&maxPrice=40')
    expect(filtersFromParams((key) => params.get(key))).toMatchObject({ sortBy: 'price_asc', minPrice: 5, maxPrice: 40 })
  })
})
