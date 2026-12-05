/**
 * What a customer gets back about their own order (GET /api/orders and
 * GET /api/orders/[id]).
 *
 * An allow-list, not "everything but": a column added to Order later stays
 * private until it is listed here. Left out on purpose —
 *   adminNote            internal notes (oversell warnings, stock lines)
 *   labelUrl             the paid shipping label
 *   shippoTransactionId  \
 *   shippoRateId          > provider plumbing
 *   stripeSessionId      /
 *   userId               the caller already is that user
 *
 * The account page reads id, status, total, createdAt, updatedAt,
 * trackingNumber, deliveredAt and the items; the track-order page also reads
 * carrier. The rest is what a customer may reasonably see about their order.
 */

import type { Prisma } from '@prisma/client'

export const customerOrderSelect = {
  id: true,
  status: true,
  total: true,
  subtotal: true,
  shipping: true,
  tax: true,
  discountAmount: true,
  discountCode: true,
  firstOrderDiscount: true,
  shippingAddress: true,
  trackingNumber: true,
  carrier: true,
  shippedAt: true,
  deliveredAt: true,
  cancellationReason: true,
  cancellationRequestedAt: true,
  cancelledAt: true,
  resolution: true,
  refundAmount: true,
  createdAt: true,
  updatedAt: true,
  items: { select: { id: true, productId: true, variantId: true, name: true, image: true, price: true, quantity: true } },
} satisfies Prisma.OrderSelect
