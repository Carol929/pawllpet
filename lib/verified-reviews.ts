/**
 * Database side of lib/reviews.ts: who bought what, which reviews come from
 * buyers, and the rating those reviews add up to.
 */

import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/db'
import type { Product } from '@/lib/product-types'
import {
  PAID_ORDER_STATUSES,
  purchaseKey,
  summarizeRatings,
  type RatingSummary,
} from '@/lib/reviews'

type Reader = Pick<PrismaClient, 'review' | 'orderItem'>

/** orderCountsAsPurchase (lib/reviews.ts) as a filter on orders. Keep the two in step. */
export const purchaseOrderWhere = (): Prisma.OrderWhereInput => ({
  OR: [{ status: { in: [...PAID_ORDER_STATUSES] } }, { deliveredAt: { not: null } }],
})

/** Has this customer bought this product? */
export async function hasPurchased(
  userId: string,
  productId: string,
  db: Reader = prisma,
): Promise<boolean> {
  const line = await db.orderItem.findFirst({
    where: { productId, order: { userId, ...purchaseOrderWhere() } },
    select: { id: true },
  })
  return line !== null
}

/**
 * Of the given customer + product pairs, the ones backed by a purchase, as
 * purchaseKey()s. One query however many pairs there are.
 */
export async function purchasedPairs(
  pairs: { userId: string; productId: string }[],
  db: Reader = prisma,
): Promise<Set<string>> {
  if (pairs.length === 0) return new Set()
  const lines = await db.orderItem.findMany({
    where: {
      productId: { in: [...new Set(pairs.map((pair) => pair.productId))] },
      order: {
        userId: { in: [...new Set(pairs.map((pair) => pair.userId))] },
        ...purchaseOrderWhere(),
      },
    },
    select: { productId: true, order: { select: { userId: true } } },
  })
  // The query matches any listed customer against any listed product; keying
  // on the exact pair is what ties a review to its own author's purchase.
  return new Set(lines.map((line) => purchaseKey(line.order.userId, line.productId)))
}

/** The reviews whose author bought the product reviewed, in the order given. */
export async function onlyFromBuyers<T extends { userId: string; productId: string }>(
  reviews: T[],
  db: Reader = prisma,
): Promise<T[]> {
  const bought = await purchasedPairs(reviews, db)
  return reviews.filter((review) => bought.has(purchaseKey(review.userId, review.productId)))
}

/**
 * Each product's rating from its buyers' reviews. A product no buyer has
 * reviewed is absent from the map. Two queries at most, one when none of the
 * products has a review at all.
 */
export async function ratingsByProduct(
  productIds: string[],
  db: Reader = prisma,
): Promise<Map<string, RatingSummary>> {
  const ids = [...new Set(productIds)]
  if (ids.length === 0) return new Map()

  const reviews = await onlyFromBuyers(
    await db.review.findMany({
      where: { productId: { in: ids } },
      select: { productId: true, userId: true, rating: true },
    }),
    db,
  )

  const ratings = new Map<string, number[]>()
  for (const review of reviews) {
    ratings.set(review.productId, [...(ratings.get(review.productId) ?? []), review.rating])
  }
  return new Map([...ratings].map(([productId, values]) => [productId, summarizeRatings(values)]))
}

/**
 * Storefront products with `rating` set from buyers' reviews (0 when there are
 * none). The products.rating column is not read: it is only as good as the
 * rows that were in the reviews table when it was last written.
 */
export async function withBuyerRatings<T extends Pick<Product, 'id' | 'rating'>>(
  products: T[],
  db: Reader = prisma,
): Promise<T[]> {
  const ratings = await ratingsByProduct(
    products.map((product) => product.id),
    db,
  )
  return products.map((product) => ({ ...product, rating: ratings.get(product.id)?.average ?? 0 }))
}
