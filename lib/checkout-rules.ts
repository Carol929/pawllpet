/** Paid merchandise total required before a free ($0) gift line can be redeemed. */
export const FREE_GIFT_MIN_PAID_TOTAL = 10

/**
 * True when an order carries a free ($0) line without enough paid merchandise
 * to redeem it.
 *
 * This looks at what each line actually charges, not at the product's base
 * price. Variant products keep a base price of 0 by convention and are priced
 * per variant, so a base-price check treats every variant product as a gift —
 * and then refuses any such order under the minimum (a single $9.99 item).
 */
export function freeGiftBlocked(orderItems: { price: number; quantity: number }[]): boolean {
  if (!orderItems.some((item) => item.price === 0)) return false
  const paidTotal = orderItems
    .filter((item) => item.price > 0)
    .reduce((sum, item) => sum + item.price * item.quantity, 0)
  return paidTotal < FREE_GIFT_MIN_PAID_TOTAL
}
