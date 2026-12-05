// @vitest-environment node
/**
 * The rating on storefront products (lib/products.ts) and on the wishlist:
 * always worked out from buyers' reviews, never read from the products.rating
 * column. Prisma and auth are mocked at the module boundary.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import {
  order,
  orderItemFindFirst,
  orderItemFindMany,
  review,
  reviewFindMany,
  type FakeOrder,
  type FakeReview,
} from './helpers/review-db'

const db = vi.hoisted(() => ({
  product: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), count: vi.fn() },
  productVariant: { findMany: vi.fn() },
  review: { findMany: vi.fn() },
  orderItem: { findMany: vi.fn(), findFirst: vi.fn() },
  wishlist: { findMany: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/user-auth', () => ({ requireUser: async () => ({ userId: 'buyer_a' }) }))

// Import AFTER mocking
import { getProductById, getProductBySlug, getProducts } from '@/lib/products'
import { GET as wishlistGET } from '@/app/api/wishlist/route'

// A products row as Prisma returns it. Every row carries rating 5 in its
// column — what the seed script left behind — so a test that passes because
// the column was read would show 5s where it expects something else.
const row = (id: string) => ({
  id,
  slug: id,
  name: `Product ${id}`,
  subtitle: null,
  description: 'A product.',
  petType: 'Both',
  price: 9.99,
  rating: 5,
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
  variants: [],
})

// Newest first, as the default listing order returns them.
const catalog = ['prod_a', 'prod_b', 'prod_c', 'prod_d'].map(row)

let orders: FakeOrder[]
let reviews: FakeReview[]

beforeEach(() => {
  orders = []
  reviews = []
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})

  db.product.findMany.mockImplementation(async ({ take, skip }: { take?: number; skip?: number }) =>
    catalog.slice(skip ?? 0, take === undefined ? undefined : (skip ?? 0) + take),
  )
  db.product.findFirst.mockImplementation(
    async ({ where }: { where: { slug: string } }) =>
      catalog.find((p) => p.slug === where.slug) ?? null,
  )
  db.product.findUnique.mockImplementation(
    async ({ where }: { where: { id: string } }) => catalog.find((p) => p.id === where.id) ?? null,
  )
  db.product.count.mockResolvedValue(catalog.length)
  db.orderItem.findMany.mockImplementation(orderItemFindMany(() => orders))
  db.orderItem.findFirst.mockImplementation(orderItemFindFirst(() => orders))
  db.review.findMany.mockImplementation(reviewFindMany(() => reviews))
})

const ratings = (products: { id: string; rating: number }[]) =>
  Object.fromEntries(products.map((p) => [p.id, p.rating]))

describe('getProducts', () => {
  it('rates every product 0 when no buyer has reviewed anything, whatever the rating column says', async () => {
    reviews = catalog.map((p) => review({ productId: p.id, userId: 'seed_account', rating: 5 }))
    const { products, total } = await getProducts()
    expect(total).toBe(4)
    expect(ratings(products)).toEqual({ prod_a: 0, prod_b: 0, prod_c: 0, prod_d: 0 })
  })

  it('rates a product by its buyers’ reviews only', async () => {
    orders = [order('buyer_a', ['prod_a', 'prod_c']), order('buyer_b', ['prod_a'])]
    reviews = [
      review({ productId: 'prod_a', userId: 'buyer_a', rating: 4 }),
      review({ productId: 'prod_a', userId: 'buyer_b', rating: 3 }),
      review({ productId: 'prod_a', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_b', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_c', userId: 'buyer_a', rating: 2 }),
      review({ productId: 'prod_d', userId: 'buyer_b', rating: 5 }), // B never bought prod_d
    ]
    const { products } = await getProducts()
    expect(ratings(products)).toEqual({ prod_a: 3.5, prod_b: 0, prod_c: 2, prod_d: 0 })
  })

  it('adds one query to a listing when nothing has been reviewed, two when something has', async () => {
    await getProducts()
    expect(db.review.findMany).toHaveBeenCalledTimes(1)
    expect(db.review.findMany.mock.calls[0][0].where).toEqual({
      productId: { in: ['prod_a', 'prod_b', 'prod_c', 'prod_d'] },
    })
    expect(db.orderItem.findMany).not.toHaveBeenCalled()

    reviews = [review({ productId: 'prod_a', userId: 'seed_account', rating: 5 })]
    await getProducts()
    expect(db.review.findMany).toHaveBeenCalledTimes(2)
    expect(db.orderItem.findMany).toHaveBeenCalledTimes(1)
  })

  it('still lists the products, unrated, when the ratings cannot be read', async () => {
    db.review.findMany.mockRejectedValue(new Error('connection reset'))
    const { products } = await getProducts()
    expect(ratings(products)).toEqual({ prod_a: 0, prod_b: 0, prod_c: 0, prod_d: 0 })
  })

  // Price is not one of them: like the rating, the price shoppers see is not a
  // column the database can sort on (see product-price-listing.test.ts).
  it('leaves the sort orders it can to the database, with paging', async () => {
    await getProducts({ sortBy: 'name', page: 2, pageSize: 2 })
    expect(db.product.findMany.mock.calls[0][0]).toMatchObject({
      orderBy: { name: 'asc' },
      take: 2,
      skip: 2,
    })
  })
})

describe('getProducts sorted by rating ("Top Rated")', () => {
  beforeEach(() => {
    orders = [order('buyer_a', ['prod_b', 'prod_c', 'prod_d']), order('buyer_b', ['prod_d'])]
    reviews = [
      review({ productId: 'prod_a', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_b', userId: 'buyer_a', rating: 3 }),
      review({ productId: 'prod_c', userId: 'buyer_a', rating: 5 }),
      review({ productId: 'prod_d', userId: 'buyer_a', rating: 5 }),
      review({ productId: 'prod_d', userId: 'buyer_b', rating: 4 }),
    ]
  })

  it('orders by the buyers’ rating, not by the rating column', async () => {
    const { products, total } = await getProducts({ sortBy: 'rating' })
    expect(products.map((p) => [p.id, p.rating])).toEqual([
      ['prod_c', 5],
      ['prod_d', 4.5],
      ['prod_b', 3],
      ['prod_a', 0], // 5 in the column, from a review nobody who bought it wrote
    ])
    expect(total).toBe(4)
  })

  it('never asks the database to sort by the rating column', async () => {
    await getProducts({ sortBy: 'rating', page: 1, pageSize: 2 })
    const args = db.product.findMany.mock.calls[0][0]
    expect(args.orderBy).toEqual({ createdAt: 'desc' })
    expect(args.take).toBeUndefined()
    expect(args.skip).toBeUndefined()
  })

  it('keeps unrated products in their newest-first order', async () => {
    reviews = []
    const { products } = await getProducts({ sortBy: 'rating' })
    expect(products.map((p) => p.id)).toEqual(['prod_a', 'prod_b', 'prod_c', 'prod_d'])
  })

  it('pages after sorting and reports the full count', async () => {
    const first = await getProducts({ sortBy: 'rating', page: 1, pageSize: 3 })
    expect(first.products.map((p) => p.id)).toEqual(['prod_c', 'prod_d', 'prod_b'])
    expect(first.total).toBe(4)

    const second = await getProducts({ sortBy: 'rating', page: 2, pageSize: 3 })
    expect(second.products.map((p) => p.id)).toEqual(['prod_a'])
    expect(second.total).toBe(4)
  })

  it('applies a plain limit after sorting', async () => {
    const { products, total } = await getProducts({ sortBy: 'rating', limit: 2 })
    expect(products.map((p) => p.id)).toEqual(['prod_c', 'prod_d'])
    expect(total).toBe(2)
  })
})

describe('getProductBySlug / getProductById', () => {
  it('rate the product by its buyers’ reviews', async () => {
    orders = [order('buyer_a', ['prod_b'])]
    reviews = [
      review({ productId: 'prod_b', userId: 'buyer_a', rating: 4 }),
      review({ productId: 'prod_b', userId: 'seed_account', rating: 5 }),
    ]
    expect((await getProductBySlug('prod_b'))?.rating).toBe(4)
    expect((await getProductById('prod_b'))?.rating).toBe(4)
  })

  it('rate it 0 when only non-buyers reviewed it', async () => {
    reviews = [review({ productId: 'prod_b', userId: 'seed_account', rating: 5 })]
    expect((await getProductBySlug('prod_b'))?.rating).toBe(0)
    expect((await getProductById('prod_b'))?.rating).toBe(0)
  })

  it('return null for a product that does not exist, without looking for reviews', async () => {
    expect(await getProductBySlug('nope')).toBeNull()
    expect(await getProductById('nope')).toBeNull()
    expect(db.review.findMany).not.toHaveBeenCalled()
  })
})

describe('GET /api/wishlist', () => {
  it('shows the same buyers-only rating as the rest of the shop', async () => {
    db.wishlist.findMany.mockResolvedValue(
      [catalog[0], catalog[1]].map((product, i) => ({
        id: `wish_${i}`,
        product: { ...product, category: { slug: 'toys' } },
      })),
    )
    orders = [order('buyer_b', ['prod_a'])]
    reviews = [
      review({ productId: 'prod_a', userId: 'buyer_b', rating: 4 }),
      review({ productId: 'prod_a', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_b', userId: 'seed_account', rating: 5 }),
    ]

    const res = await wishlistGET(new NextRequest('http://localhost/api/wishlist'))
    expect(res.status).toBe(200)
    const items: { id: string; rating: number; wishlistId: string }[] = await res.json()
    expect(items.map((item) => [item.id, item.rating, item.wishlistId])).toEqual([
      ['prod_a', 4, 'wish_0'],
      ['prod_b', 0, 'wish_1'],
    ])
  })
})
