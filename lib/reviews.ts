/**
 * Whose reviews the storefront shows: only those written by a customer who
 * bought the product being reviewed.
 *
 * A review that is listed, averaged into a star rating or quoted on the
 * homepage tells shoppers that a buyer said it. A row in the reviews table
 * whose author never ordered the product (test data, or a review typed by
 * someone who only has an account) is not that, so it is never listed, counted
 * or averaged, and nobody without a purchase can write one.
 *
 * "Bought" is decided here and nowhere else:
 *   - lib/verified-reviews.ts — the database side (who bought what, ratings)
 *   - lib/validations/review.ts — what a submitted review may contain
 *   - app/api/products/[slug]/reviews — list, write, and who may write
 *   - app/api/reviews/recent — the homepage wall
 *   - lib/products.ts — the rating on every storefront product
 *
 * Pure data + functions (no Prisma, no zod, no React), so the product page can
 * import it without pulling server code into the browser.
 */

/**
 * Order states in which the customer has paid. 'pending' has not been paid
 * (the Stripe webhook is what moves an order out of it) and 'cancelled' was
 * either never paid or has been refunded.
 */
export const PAID_ORDER_STATUSES = [
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancellation_requested',
] as const

export type OrderFacts = { status: string; deliveredAt: Date | string | null }

/** Does this order make its customer a buyer of the products on it? */
export function orderCountsAsPurchase(order: OrderFacts): boolean {
  if ((PAID_ORDER_STATUSES as readonly string[]).includes(order.status)) return true
  // Cancelled after it arrived (a return or a refund): the customer still had
  // the product in hand, which is what a review is about.
  return order.deliveredAt != null
}

/** One customer + one product, as a map/set key. */
export const purchaseKey = (userId: string, productId: string) => `${userId}\u0000${productId}`

export const NOT_A_BUYER_MESSAGE = 'Only customers who have bought this item can review it.'

/** Longest title / body a review may have, after trimming. */
export const REVIEW_TITLE_MAX = 120
export const REVIEW_BODY_MAX = 2000

export type RatingSummary = { average: number; count: number }

export const NO_RATING: RatingSummary = { average: 0, count: 0 }

/** Average and count of a product's ratings; { 0, 0 } when there are none. */
export function summarizeRatings(ratings: number[]): RatingSummary {
  if (ratings.length === 0) return NO_RATING
  return {
    average: ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length,
    count: ratings.length,
  }
}

/**
 * The rating a product page may print, or null when it must print none.
 *
 * `serverRating` is the average the page was rendered with; `loadedRatings` is
 * the review list the browser fetched afterwards (null until it arrives). Once
 * the list is there it is the only source — so the stars always agree with the
 * reviews shown beneath them, and a product with no buyer reviews shows neither
 * stars nor "0.0", whatever the page was rendered with. Before that, only the
 * average is known, so the count is null.
 */
export function shownRating(
  serverRating: number,
  loadedRatings: number[] | null,
): { average: number; count: number | null } | null {
  if (loadedRatings === null)
    return serverRating > 0 ? { average: serverRating, count: null } : null
  const summary = summarizeRatings(loadedRatings)
  return summary.count > 0 && summary.average > 0 ? summary : null
}
