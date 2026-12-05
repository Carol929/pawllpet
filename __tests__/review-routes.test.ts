// @vitest-environment node
/**
 * The review endpoints: what a product page lists, who may write, what the
 * homepage wall shows. The handlers are exercised directly; the database and
 * auth are mocked at the module boundary, with the database answering from
 * fixture rows (see helpers/review-db.ts).
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, NextResponse } from 'next/server'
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
  product: { findFirst: vi.fn(), update: vi.fn() },
  review: { findMany: vi.fn(), upsert: vi.fn() },
  orderItem: { findMany: vi.fn(), findFirst: vi.fn() },
}))
const auth = vi.hoisted(() => ({ requireUser: vi.fn() }))

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/user-auth', () => auth)

// Import AFTER mocking
import { GET as listGET, POST as writePOST } from '@/app/api/products/[slug]/reviews/route'
import { GET as eligibilityGET } from '@/app/api/products/[slug]/reviews/eligibility/route'
import { GET as recentGET } from '@/app/api/reviews/recent/route'

const PRODUCTS: Record<string, string> = {
  'wool-ball': 'prod_wool',
  'rope-toy': 'prod_rope',
  'cat-wand': 'prod_wand',
}
const SEED = 'seed_account'

let orders: FakeOrder[]
let reviews: FakeReview[]

type UpsertArgs = {
  where: { productId_userId: { productId: string; userId: string } }
  create: {
    productId: string
    userId: string
    rating: number
    title: string | null
    body: string | null
  }
  update: { rating: number; title: string | null; body: string | null }
}

const signedInAs = (userId: string) => auth.requireUser.mockResolvedValue({ userId })
const signedOut = () =>
  auth.requireUser.mockResolvedValue(NextResponse.json({ error: 'Unauthorized' }, { status: 401 }))

beforeEach(() => {
  orders = []
  reviews = []
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})

  db.product.findFirst.mockImplementation(async ({ where }: { where: { slug: string } }) =>
    PRODUCTS[where.slug] ? { id: PRODUCTS[where.slug] } : null,
  )
  db.product.update.mockResolvedValue({})
  db.orderItem.findMany.mockImplementation(orderItemFindMany(() => orders))
  db.orderItem.findFirst.mockImplementation(orderItemFindFirst(() => orders))
  db.review.findMany.mockImplementation(reviewFindMany(() => reviews))
  db.review.upsert.mockImplementation(async ({ where, create, update }: UpsertArgs) => {
    const { productId, userId } = where.productId_userId
    const existing = reviews.find((r) => r.productId === productId && r.userId === userId)
    if (existing) return Object.assign(existing, update)
    const created = review(create)
    reviews.push(created)
    return created
  })
  signedOut()
})

const context = (slug: string) => ({ params: Promise.resolve({ slug }) })
const list = (slug: string) =>
  listGET(new NextRequest(`http://localhost/api/products/${slug}/reviews`), context(slug))
const eligibility = (slug: string) =>
  eligibilityGET(
    new NextRequest(`http://localhost/api/products/${slug}/reviews/eligibility`),
    context(slug),
  )
const write = (slug: string, body: unknown) =>
  writePOST(
    new NextRequest(`http://localhost/api/products/${slug}/reviews`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    context(slug),
  )

// ───────────────────────── GET /api/products/[slug]/reviews ─────────────────────────

describe('GET /api/products/[slug]/reviews', () => {
  it('lists the reviews of customers who bought the product, newest first, and nobody else’s', async () => {
    orders = [order('buyer_a', ['prod_wool']), order('buyer_b', ['prod_wool', 'prod_rope'])]
    reviews = [
      review({ productId: 'prod_wool', userId: SEED, rating: 5, title: 'Instant favorite!' }),
      review({
        productId: 'prod_wool',
        userId: 'buyer_a',
        rating: 4,
        title: 'Good',
        body: 'Rolls well.',
        user: { fullName: 'Ann Lee', avatarUrl: null },
      }),
      review({ productId: 'prod_rope', userId: 'buyer_b', rating: 1 }),
      review({
        productId: 'prod_wool',
        userId: 'buyer_b',
        rating: 2,
        title: null,
        body: 'Too small for my dog.',
        user: { fullName: 'Bo Park', avatarUrl: 'https://img.test/bo.png' },
      }),
    ]

    const res = await list('wool-ball')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([
      {
        id: reviews[3].id,
        rating: 2,
        title: null,
        body: 'Too small for my dog.',
        createdAt: reviews[3].createdAt.toISOString(),
        user: { name: 'Bo Park', avatar: 'https://img.test/bo.png' },
      },
      {
        id: reviews[1].id,
        rating: 4,
        title: 'Good',
        body: 'Rolls well.',
        createdAt: reviews[1].createdAt.toISOString(),
        user: { name: 'Ann Lee', avatar: null },
      },
    ])
  })

  it('lists nothing for a product whose only reviews were not written by buyers', async () => {
    reviews = [
      review({ productId: 'prod_wool', userId: SEED, rating: 5 }),
      review({
        productId: 'prod_wool',
        userId: 'pen_tester',
        rating: 5,
        title: 'SYSCHK-title',
        body: '<img src=x onerror=alert(1)>',
      }),
    ]
    const res = await list('wool-ball')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })

  it('does not count an order that was never paid, or one cancelled before delivery', async () => {
    orders = [
      order('user_pending', ['prod_wool'], { status: 'pending' }),
      order('user_cancelled', ['prod_wool'], { status: 'cancelled' }),
    ]
    reviews = [
      review({ productId: 'prod_wool', userId: 'user_pending', rating: 5 }),
      review({ productId: 'prod_wool', userId: 'user_cancelled', rating: 5 }),
    ]
    expect(await (await list('wool-ball')).json()).toEqual([])
  })

  it('keeps the review of a customer who received the product and was later refunded', async () => {
    orders = [
      order('buyer_a', ['prod_wool'], {
        status: 'cancelled',
        deliveredAt: new Date('2026-11-20T15:00:00Z'),
      }),
    ]
    reviews = [
      review({ productId: 'prod_wool', userId: 'buyer_a', rating: 1, body: 'Arrived torn.' }),
    ]
    const listed = await (await list('wool-ball')).json()
    expect(listed).toHaveLength(1)
    expect(listed[0].body).toBe('Arrived torn.')
  })

  it('answers 404 with an empty list for a product that does not exist', async () => {
    const res = await list('no-such-product')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual([])
    expect(db.review.findMany).not.toHaveBeenCalled()
  })
})

// ───────────────────────── POST /api/products/[slug]/reviews ─────────────────────────

describe('POST /api/products/[slug]/reviews', () => {
  const nothingWritten = () => {
    expect(db.review.upsert).not.toHaveBeenCalled()
    expect(db.product.update).not.toHaveBeenCalled()
  }

  it('turns away a visitor who is not signed in', async () => {
    const res = await write('wool-ball', { rating: 5 })
    expect(res.status).toBe(401)
    nothingWritten()
  })

  it('answers 404 for a product that does not exist', async () => {
    signedInAs('buyer_a')
    const res = await write('no-such-product', { rating: 5 })
    expect(res.status).toBe(404)
    nothingWritten()
  })

  it('refuses a signed-in customer who has not bought the product, and says why', async () => {
    signedInAs('window_shopper')
    orders = [order('window_shopper', ['prod_rope']), order('buyer_a', ['prod_wool'])]
    const res = await write('wool-ball', {
      rating: 5,
      title: 'Looks great',
      body: 'I have not ordered it.',
    })
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({
      error: 'Only customers who have bought this item can review it.',
    })
    nothingWritten()
  })

  it('refuses while the customer’s only order for the product is still unpaid', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'], { status: 'pending' })]
    expect((await write('wool-ball', { rating: 5 })).status).toBe(403)
    nothingWritten()
  })

  it.each([
    ['no rating', { title: 'Nice' }, 'Rating must be a whole number from 1 to 5.'],
    ['a rating of 0', { rating: 0 }, 'Rating must be a whole number from 1 to 5.'],
    ['a rating of 6', { rating: 6 }, 'Rating must be a whole number from 1 to 5.'],
    ['a rating of 4.5', { rating: 4.5 }, 'Rating must be a whole number from 1 to 5.'],
    ['a rating sent as text', { rating: '5' }, 'Rating must be a whole number from 1 to 5.'],
    [
      'a title over 120 characters',
      { rating: 5, title: 't'.repeat(121) },
      'Title must be 120 characters or fewer.',
    ],
    [
      'a body over 2,000 characters',
      { rating: 5, body: 'b'.repeat(2001) },
      'Review must be 2,000 characters or fewer.',
    ],
    ['a body that is not text', { rating: 5, body: ['a', 'b'] }, 'Review must be text.'],
  ])('rejects %s from a buyer', async (_label, body, message) => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    const res = await write('wool-ball', body)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: message })
    nothingWritten()
  })

  it('rejects a body that is not JSON', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    const res = await write('wool-ball', 'rating=5')
    expect(res.status).toBe(400)
    nothingWritten()
  })

  it('saves a buyer’s review under their own account, trimmed', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    const res = await write('wool-ball', {
      rating: 4,
      title: '  Good ball  ',
      body: '  Rolls well.  ',
      // none of these may be taken from the request
      userId: 'someone_else',
      productId: 'prod_rope',
    })
    expect(res.status).toBe(200)
    expect(db.review.upsert).toHaveBeenCalledTimes(1)
    expect(db.review.upsert).toHaveBeenCalledWith({
      where: { productId_userId: { productId: 'prod_wool', userId: 'buyer_a' } },
      create: {
        productId: 'prod_wool',
        userId: 'buyer_a',
        rating: 4,
        title: 'Good ball',
        body: 'Rolls well.',
      },
      update: { rating: 4, title: 'Good ball', body: 'Rolls well.' },
    })
    expect((await res.json()).rating).toBe(4)
  })

  it('stores empty text as null', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    await write('wool-ball', { rating: 5, title: '   ', body: '' })
    expect(db.review.upsert.mock.calls[0][0].create).toEqual({
      productId: 'prod_wool',
      userId: 'buyer_a',
      rating: 5,
      title: null,
      body: null,
    })
  })

  it('writes back the average of the buyers’ reviews only', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool']), order('buyer_b', ['prod_wool'])]
    reviews = [
      review({ productId: 'prod_wool', userId: SEED, rating: 5 }),
      review({ productId: 'prod_wool', userId: 'buyer_b', rating: 4 }),
      review({ productId: 'prod_rope', userId: 'buyer_b', rating: 1 }),
    ]
    await write('wool-ball', { rating: 2 })
    // (4 + 2) / 2 — not (5 + 4 + 2) / 3, and not touched by the other product's review
    expect(db.product.update).toHaveBeenCalledTimes(1)
    expect(db.product.update).toHaveBeenCalledWith({
      where: { id: 'prod_wool' },
      data: { rating: 3 },
    })
  })

  it('replaces the customer’s earlier review rather than adding a second one', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    reviews = [review({ productId: 'prod_wool', userId: 'buyer_a', rating: 5, body: 'Love it.' })]
    await write('wool-ball', { rating: 1, body: 'Fell apart in a week.' })
    expect(reviews).toHaveLength(1)
    expect(reviews[0]).toMatchObject({ rating: 1, body: 'Fell apart in a week.' })
    expect(db.product.update).toHaveBeenCalledWith({
      where: { id: 'prod_wool' },
      data: { rating: 1 },
    })
  })
})

// ───────────────────────── GET /api/products/[slug]/reviews/eligibility ─────────────────────────

describe('GET /api/products/[slug]/reviews/eligibility', () => {
  it('says no to a visitor who is not signed in, without looking anything up', async () => {
    const res = await eligibility('wool-ball')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ canReview: false })
    expect(db.product.findFirst).not.toHaveBeenCalled()
    expect(db.orderItem.findFirst).not.toHaveBeenCalled()
  })

  it('says yes to a customer who bought the product', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    expect(await (await eligibility('wool-ball')).json()).toEqual({ canReview: true })
  })

  it('says no to a customer who bought something else', async () => {
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_rope'])]
    expect(await (await eligibility('wool-ball')).json()).toEqual({ canReview: false })
  })

  it('says no, with a 404, for a product that does not exist', async () => {
    signedInAs('buyer_a')
    const res = await eligibility('no-such-product')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ canReview: false })
  })

  it('is never cacheable — the answer belongs to one customer', async () => {
    expect((await eligibility('wool-ball')).headers.get('cache-control')).toBe('private, no-store')
    signedInAs('buyer_a')
    orders = [order('buyer_a', ['prod_wool'])]
    expect((await eligibility('wool-ball')).headers.get('cache-control')).toBe('private, no-store')
    expect((await eligibility('no-such-product')).headers.get('cache-control')).toBe(
      'private, no-store',
    )
  })
})

// ───────────────────────── GET /api/reviews/recent ─────────────────────────

describe('GET /api/reviews/recent (homepage wall)', () => {
  it('shows nothing when the only reviews are seed and test rows', async () => {
    reviews = [
      ...Object.values(PRODUCTS).map((productId) =>
        review({
          productId,
          userId: SEED,
          rating: 5,
          title: 'Excellent quality, highly recommend',
        }),
      ),
      review({
        productId: 'prod_rope',
        userId: 'pen_tester',
        rating: 5,
        title: 'SYSCHK-title',
        body: '<img src=x onerror=alert(1)>',
      }),
    ]
    const res = await recentGET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })

  it('shows buyers’ positive written reviews, one per customer, newest first', async () => {
    orders = [
      order('buyer_a', ['prod_wool', 'prod_rope']),
      order('buyer_b', ['prod_wand']),
      order('buyer_c', ['prod_wool']),
    ]
    reviews = [
      review({
        productId: 'prod_wool',
        userId: 'buyer_a',
        rating: 5,
        title: 'Older',
        body: 'First one.',
        user: { fullName: 'Ann Marie Lee', avatarUrl: null },
      }),
      review({
        productId: 'prod_wand',
        userId: 'buyer_b',
        rating: 4,
        title: 'Wand',
        body: 'Cat approves.',
        user: { fullName: 'Bo', avatarUrl: null },
      }),
      review({ productId: 'prod_wool', userId: SEED, rating: 5, body: 'Seeded.' }),
      review({
        productId: 'prod_wool',
        userId: 'buyer_c',
        rating: 3,
        body: 'Fine, nothing special.',
      }),
      review({
        productId: 'prod_wand',
        userId: 'buyer_c',
        rating: 5,
        body: 'Never bought the wand.',
      }),
      review({
        productId: 'prod_rope',
        userId: 'buyer_a',
        rating: 5,
        title: 'Newer',
        body: 'Second one.',
        user: { fullName: 'Ann Marie Lee', avatarUrl: null },
      }),
    ]

    const wall = await (await recentGET()).json()
    expect(wall).toEqual([
      {
        id: reviews[5].id,
        rating: 5,
        title: 'Newer',
        body: 'Second one.',
        author: 'Ann L.',
        product: { name: 'Product prod_rope', slug: 'prod_rope' },
      },
      {
        id: reviews[1].id,
        rating: 4,
        title: 'Wand',
        body: 'Cat approves.',
        author: 'Bo',
        product: { name: 'Product prod_wand', slug: 'prod_wand' },
      },
    ])
  })

  it('returns an empty list rather than an error when the database is down', async () => {
    db.review.findMany.mockRejectedValue(new Error('connection refused'))
    const res = await recentGET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })
})
