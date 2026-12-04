// @vitest-environment node
/**
 * Database side of the review rules (lib/verified-reviews.ts): who bought
 * what, which reviews come from buyers, and the rating they add up to. Prisma
 * is mocked at the module boundary; nothing here touches a database.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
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
  review: { findMany: vi.fn() },
  orderItem: { findMany: vi.fn(), findFirst: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))

// Import AFTER mocking
import { PAID_ORDER_STATUSES, orderCountsAsPurchase } from '@/lib/reviews'
import {
  hasPurchased,
  onlyFromBuyers,
  purchaseOrderWhere,
  purchasedPairs,
  ratingsByProduct,
  withBuyerRatings,
} from '@/lib/verified-reviews'

let orders: FakeOrder[]
let reviews: FakeReview[]

beforeEach(() => {
  orders = []
  reviews = []
  vi.clearAllMocks()
  db.orderItem.findMany.mockImplementation(orderItemFindMany(() => orders))
  db.orderItem.findFirst.mockImplementation(orderItemFindFirst(() => orders))
  db.review.findMany.mockImplementation(reviewFindMany(() => reviews))
})

describe('purchaseOrderWhere', () => {
  it('is the paid statuses, or delivered at some point', () => {
    expect(purchaseOrderWhere()).toEqual({
      OR: [{ status: { in: [...PAID_ORDER_STATUSES] } }, { deliveredAt: { not: null } }],
    })
  })

  it('agrees with orderCountsAsPurchase for every status, delivered or not', async () => {
    const statuses = [
      'pending',
      'paid',
      'processing',
      'shipped',
      'delivered',
      'cancellation_requested',
      'cancelled',
      'refunded',
    ]
    for (const status of statuses) {
      for (const deliveredAt of [null, new Date('2026-11-20T15:00:00Z')]) {
        orders = [order('user_1', ['prod_1'], { status, deliveredAt })]
        // hasPurchased sends purchaseOrderWhere() to the fake, which evaluates it like the database would.
        expect(
          await hasPurchased('user_1', 'prod_1'),
          `${status}, deliveredAt ${deliveredAt}`,
        ).toBe(orderCountsAsPurchase({ status, deliveredAt }))
      }
    }
  })
})

describe('hasPurchased', () => {
  it('is true for a customer with a paid order containing the product', async () => {
    orders = [order('user_1', ['prod_1', 'prod_2'])]
    expect(await hasPurchased('user_1', 'prod_2')).toBe(true)
  })

  it('is false for a different product, a different customer, or no orders at all', async () => {
    orders = [order('user_1', ['prod_1'])]
    expect(await hasPurchased('user_1', 'prod_2')).toBe(false)
    expect(await hasPurchased('user_2', 'prod_1')).toBe(false)
    orders = []
    expect(await hasPurchased('user_1', 'prod_1')).toBe(false)
  })

  it('is false while the only order is unpaid or was cancelled before it arrived', async () => {
    orders = [
      order('user_1', ['prod_1'], { status: 'pending' }),
      order('user_1', ['prod_1'], { status: 'cancelled' }),
    ]
    expect(await hasPurchased('user_1', 'prod_1')).toBe(false)
  })

  it('is true when an order was cancelled after delivery', async () => {
    orders = [
      order('user_1', ['prod_1'], {
        status: 'cancelled',
        deliveredAt: new Date('2026-11-20T15:00:00Z'),
      }),
    ]
    expect(await hasPurchased('user_1', 'prod_1')).toBe(true)
  })

  it('asks about exactly this customer and this product', async () => {
    await hasPurchased('user_1', 'prod_1')
    expect(db.orderItem.findFirst).toHaveBeenCalledWith({
      where: { productId: 'prod_1', order: { userId: 'user_1', ...purchaseOrderWhere() } },
      select: { id: true },
    })
  })
})

describe('onlyFromBuyers', () => {
  it('keeps reviews by customers who bought that product and drops the rest, in the order given', async () => {
    orders = [order('buyer_a', ['prod_1']), order('buyer_b', ['prod_1', 'prod_2'])]
    reviews = [
      review({ productId: 'prod_1', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_1', userId: 'buyer_b', rating: 3 }),
      review({ productId: 'prod_2', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_1', userId: 'buyer_a', rating: 4 }),
    ]
    const kept = await onlyFromBuyers(reviews)
    expect(kept.map((r) => [r.productId, r.userId])).toEqual([
      ['prod_1', 'buyer_b'],
      ['prod_1', 'buyer_a'],
    ])
  })

  it('does not let a purchase of one product vouch for a review of another', async () => {
    // A bought prod_1 and B bought prod_2. One query covers both customers and
    // both products, so only the exact pairs may pass.
    orders = [order('buyer_a', ['prod_1']), order('buyer_b', ['prod_2'])]
    reviews = [
      review({ productId: 'prod_2', userId: 'buyer_a', rating: 5 }),
      review({ productId: 'prod_1', userId: 'buyer_b', rating: 5 }),
      review({ productId: 'prod_1', userId: 'buyer_a', rating: 2 }),
    ]
    const kept = await onlyFromBuyers(reviews)
    expect(kept.map((r) => [r.productId, r.userId])).toEqual([['prod_1', 'buyer_a']])
    expect(db.orderItem.findMany).toHaveBeenCalledTimes(1)
  })

  it('drops every review when nobody has ordered anything — the state of the shop today', async () => {
    reviews = ['prod_1', 'prod_2', 'prod_3'].map((productId) =>
      review({ productId, userId: 'seed_account', rating: 5 }),
    )
    expect(await onlyFromBuyers(reviews)).toEqual([])
  })

  it('makes no query for an empty list', async () => {
    expect(await onlyFromBuyers([])).toEqual([])
    expect(await purchasedPairs([])).toEqual(new Set())
    expect(db.orderItem.findMany).not.toHaveBeenCalled()
  })
})

describe('ratingsByProduct', () => {
  it('averages the buyers’ reviews of each product and leaves out products without any', async () => {
    orders = [order('buyer_a', ['prod_1', 'prod_2']), order('buyer_b', ['prod_1'])]
    reviews = [
      review({ productId: 'prod_1', userId: 'buyer_a', rating: 5 }),
      review({ productId: 'prod_1', userId: 'buyer_b', rating: 2 }),
      review({ productId: 'prod_1', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_2', userId: 'buyer_a', rating: 4 }),
      review({ productId: 'prod_3', userId: 'seed_account', rating: 5 }),
    ]
    const ratings = await ratingsByProduct(['prod_1', 'prod_2', 'prod_3', 'prod_4'])
    expect(Object.fromEntries(ratings)).toEqual({
      prod_1: { average: 3.5, count: 2 },
      prod_2: { average: 4, count: 1 },
    })
  })

  it('only looks at the products asked about', async () => {
    orders = [order('buyer_a', ['prod_1', 'prod_2'])]
    reviews = [
      review({ productId: 'prod_1', userId: 'buyer_a', rating: 5 }),
      review({ productId: 'prod_2', userId: 'buyer_a', rating: 1 }),
    ]
    expect(Object.fromEntries(await ratingsByProduct(['prod_2']))).toEqual({
      prod_2: { average: 1, count: 1 },
    })
    expect(db.review.findMany.mock.calls[0][0].where).toEqual({ productId: { in: ['prod_2'] } })
  })

  it('costs one query when none of the products has a review, two otherwise, none for no products', async () => {
    expect((await ratingsByProduct([])).size).toBe(0)
    expect(db.review.findMany).not.toHaveBeenCalled()

    expect((await ratingsByProduct(['prod_1', 'prod_1', 'prod_2'])).size).toBe(0)
    expect(db.review.findMany).toHaveBeenCalledTimes(1)
    expect(db.review.findMany.mock.calls[0][0].where).toEqual({
      productId: { in: ['prod_1', 'prod_2'] },
    })
    expect(db.orderItem.findMany).not.toHaveBeenCalled()

    reviews = [review({ productId: 'prod_1', userId: 'seed_account', rating: 5 })]
    await ratingsByProduct(['prod_1'])
    expect(db.review.findMany).toHaveBeenCalledTimes(2)
    expect(db.orderItem.findMany).toHaveBeenCalledTimes(1)
  })
})

describe('withBuyerRatings', () => {
  it('replaces whatever rating the rows came with', async () => {
    orders = [order('buyer_a', ['prod_1'])]
    reviews = [
      review({ productId: 'prod_1', userId: 'buyer_a', rating: 4 }),
      review({ productId: 'prod_1', userId: 'seed_account', rating: 5 }),
      review({ productId: 'prod_2', userId: 'seed_account', rating: 5 }),
    ]
    const rated = await withBuyerRatings([
      { id: 'prod_1', rating: 5, name: 'Wool Ball' },
      { id: 'prod_2', rating: 5, name: 'Rope Toy' },
    ])
    expect(rated).toEqual([
      { id: 'prod_1', rating: 4, name: 'Wool Ball' },
      { id: 'prod_2', rating: 0, name: 'Rope Toy' },
    ])
  })
})
