/**
 * Putting a cancelled order's items back in stock.
 *
 * Stock comes off when an order is paid (the Stripe webhook). Nothing put it
 * back, so every cancelled order left the shelf short for good. This is the way
 * back, used when the admin cancels an order (app/api/admin/orders/[id]): decide
 * whether the items go back, add them, and say what happened in the order's
 * admin note.
 *
 * Items go back on their own only when they must still be on the shelf: the
 * order was paid, has no sign of having shipped (no label, no tracking number),
 * and is not being part-refunded or replaced. In every other case stock is left
 * alone and the note lists the items, so a person adds them back once the goods
 * are in hand.
 *
 * The admin can overrule that guess in the cancellation form ("the items are
 * still with me" / "leave stock as it is"), because only a person knows whether
 * a parcel with a label has actually left. What the admin cannot do is put back
 * stock that never came off or already went back.
 */

import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/db'
import { resolveBundleOrderItems, restockComponents } from '@/lib/bundle-stock'
import type { ComponentRow } from '@/lib/bundles'

// ───────────────────────── notes left at payment ─────────────────────────

/**
 * What the payment webhook writes on an order whose stock did not come off
 * cleanly. The wording lives here so hadStockTroubleAtPayment, which reads it
 * back when the order is cancelled, cannot drift away from it.
 */
export const paymentStockNote = {
  setsUnchecked: () => 'Could not check whether this order contains a set — verify the stock of its items by hand.',
  setUnmatched: (name: string, quantity: number) =>
    `Set "${name}" ×${quantity} could not be matched to its component products — stock NOT adjusted, fix by hand.`,
  componentOversold: (name: string, quantity: number, parts: string) =>
    `Oversold: "${name}" ×${quantity} — a component (${parts}) had insufficient stock at payment, needs manual restock/refund.`,
  oversold: (name: string, quantity: number) =>
    `Oversold: "${name}" ×${quantity} — insufficient stock at payment, needs manual restock/refund.`,
  updateFailed: (name: string, quantity: number) =>
    `Stock for "${name}" ×${quantity} could not be updated at payment — stock NOT adjusted, check it by hand.`,
}

const STOCK_TROUBLE_MARKERS = ['Oversold: "', 'stock NOT adjusted', 'Could not check whether this order contains a set']

/**
 * True when the payment webhook recorded that some of this order never came off
 * the shelf. Adding such an order "back" would create stock that does not exist,
 * and an oversold order is exactly the kind that gets cancelled.
 */
export function hadStockTroubleAtPayment(note: string | null | undefined): boolean {
  return !!note && STOCK_TROUBLE_MARKERS.some((marker) => note.includes(marker))
}

// ───────────────────────── the decision ─────────────────────────

/** The order as it stood just before the cancellation. */
export type OrderSnapshot = {
  status: string
  total: number
  shippedAt: Date | null
  deliveredAt: Date | null
  trackingNumber: string | null
  cancelledAt: Date | null
  adminNote: string | null
}

export type Cancellation = {
  resolution?: string
  refundAmount?: number
  /** The admin's own call in the cancellation form; undefined means "decide for me". */
  restock?: boolean
}

export type KeepReason =
  | 'cancelled_before'
  | 'payment_stock_issue'
  | 'admin_choice'
  | 'shipped'
  | 'reship'
  | 'partial_refund'
  | 'lookup_failed'

export type RestockVerdict =
  /** Nothing ever came off the shelf for this order: do nothing, say nothing. */
  | { action: 'none' }
  | { action: 'restock'; byChoice?: boolean }
  /** Leave stock as it is and tell the admin why. */
  | { action: 'keep'; reason: KeepReason }

const keep = (reason: KeepReason): RestockVerdict => ({ action: 'keep', reason })

/**
 * Has anything happened that means the goods may have left the building?
 *
 * The status alone is not enough: a customer's cancellation request overwrites
 * it with "cancellation_requested". The timestamps and the tracking number
 * survive that. Note that with Shippo the label is bought (and shippedAt set)
 * the moment the order is paid, so an order with a label counts as shipped here
 * even if the parcel is still on the desk — only a person knows that.
 */
export function hasShipped(order: Pick<OrderSnapshot, 'status' | 'shippedAt' | 'deliveredAt' | 'trackingNumber'>): boolean {
  return (
    order.status === 'shipped' ||
    order.status === 'delivered' ||
    !!order.shippedAt ||
    !!order.deliveredAt ||
    !!order.trackingNumber?.trim()
  )
}

/** Some money back, but not all of it (to the cent). */
const isPartialRefund = (refund: number | undefined, total: number) => refund !== undefined && refund > 0 && refund < total - 0.005

export function decideRestock(order: OrderSnapshot, cancellation: Cancellation): RestockVerdict {
  // Unpaid orders never came off the shelf (stock is taken at payment).
  if (order.status === 'pending' || order.status === 'cancelled') return { action: 'none' }
  // Cancelled once already and reopened since: whatever was due went back then.
  if (order.cancelledAt) return keep('cancelled_before')
  if (hadStockTroubleAtPayment(order.adminNote)) return keep('payment_stock_issue')
  // From here on it is a question of where the goods are, and the admin's
  // answer, when there is one, beats the guesses below.
  if (cancellation.restock === false) return keep('admin_choice')
  if (cancellation.restock === true) return { action: 'restock', byChoice: true }
  if (hasShipped(order)) return keep('shipped')
  // A replacement uses up the unit this order would have.
  if (cancellation.resolution === 'reship') return keep('reship')
  if (isPartialRefund(cancellation.refundAmount, order.total)) return keep('partial_refund')
  return { action: 'restock' }
}

// ───────────────────────── doing it ─────────────────────────

export type RestockItem = { id: string; productId: string; variantId: string | null; name: string; quantity: number }

/** Where one order line goes back to. */
export type RestockStep =
  | { kind: 'components'; item: RestockItem; components: ComponentRow[] }
  /** A set whose collar and leash rows cannot be worked out: skipped, never guessed. */
  | { kind: 'unresolved_set'; item: RestockItem }
  | { kind: 'variant'; item: RestockItem; variantId: string }
  | { kind: 'product'; item: RestockItem }

type Reader = NonNullable<Parameters<typeof resolveBundleOrderItems>[1]>
type Writer = Pick<Prisma.TransactionClient, 'product' | 'productVariant'>

/**
 * Work out where each line goes back to — the mirror image of what the payment
 * webhook takes it from: a set's components, else the variant row, else the
 * product row. Only reads; call it before any money moves.
 */
export async function planRestock(items: RestockItem[], db: Reader = prisma): Promise<RestockStep[]> {
  const setLines = await resolveBundleOrderItems(items, db)
  return items.map((item): RestockStep => {
    if (setLines.has(item.id)) {
      const components = setLines.get(item.id) ?? null
      return components ? { kind: 'components', item, components } : { kind: 'unresolved_set', item }
    }
    return item.variantId ? { kind: 'variant', item, variantId: item.variantId } : { kind: 'product', item }
  })
}

export type RestockOutcome = { restored: string[]; skipped: string[] }

const lineLabel = (item: RestockItem) => `${item.quantity} × ${item.name}`

/**
 * Add the planned quantities back. Runs on the caller's transaction client so
 * it commits or rolls back with the order's move to "cancelled".
 *
 * Rows are matched by id only. The admin product form deletes and recreates a
 * product's variant rows on save, so an old order can point at a variant id
 * that is gone; that line is skipped and reported rather than matched by name.
 */
export async function applyRestock(steps: RestockStep[], tx: Writer): Promise<RestockOutcome> {
  const restored: string[] = []
  const skipped: string[] = []
  for (const step of steps) {
    const { item } = step
    if (step.kind === 'unresolved_set') {
      skipped.push(`${lineLabel(item)} (the set could not be matched to its component products)`)
      continue
    }
    if (step.kind === 'components') {
      const parts = await restockComponents(step.components, item.quantity, tx)
      restored.push(...parts.restored.map((part) => `${item.quantity} × ${part.label}`))
      skipped.push(...parts.missing.map((part) => `${item.quantity} × ${part.label} (this variant no longer exists)`))
      continue
    }
    const updated =
      step.kind === 'variant'
        ? await tx.productVariant.updateMany({ where: { id: step.variantId }, data: { stock: { increment: item.quantity } } })
        : await tx.product.updateMany({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } })
    if (updated.count === 0) {
      skipped.push(`${lineLabel(item)} (${step.kind === 'variant' ? 'this variant' : 'this product'} no longer exists)`)
    } else {
      restored.push(lineLabel(item))
    }
  }
  return { restored, skipped }
}

// ───────────────────────── telling the admin ─────────────────────────

const KEEP_NOTES: Record<KeepReason, (lines: string) => string> = {
  shipped: (lines) =>
    `Stock NOT put back automatically: the order had shipped or already had a shipping label. If the items are still with you, or when they come back, add them back by hand: ${lines}.`,
  partial_refund: (lines) => `Stock NOT put back automatically: partial refund. If any items are with you, add them back by hand: ${lines}.`,
  reship: (lines) => `Stock NOT put back: a replacement is being sent for this order (${lines}).`,
  payment_stock_issue: (lines) =>
    `Stock NOT put back automatically: a stock problem was recorded when this order was paid, so some of it may never have come off. Check each item by hand: ${lines}.`,
  cancelled_before: (lines) => `Stock NOT put back: this order had already been cancelled once before (${lines}).`,
  admin_choice: (lines) => `Stock left as it is, as chosen when cancelling (${lines}).`,
  lookup_failed: (lines) => `Stock NOT put back automatically: the items could not be looked up. Add them back by hand: ${lines}.`,
}

const NOTE_LIMIT = 700
const clip = (text: string, limit = NOTE_LIMIT) => (text.length > limit ? `${text.slice(0, limit - 1)}…` : text)

/** The line for the admin note, or null when there is nothing to say. */
export function restockNote(verdict: RestockVerdict, items: RestockItem[], outcome: RestockOutcome | null): string | null {
  if (verdict.action === 'none' || items.length === 0) return null
  if (verdict.action === 'keep') return clip(KEEP_NOTES[verdict.reason](items.map(lineLabel).join('; ')))

  const restored = outcome?.restored ?? []
  const skipped = outcome?.skipped ?? []
  const parts: string[] = []
  if (restored.length > 0) parts.push(`Stock put back${verdict.byChoice ? ' (chosen when cancelling)' : ''}: ${restored.join('; ')}.`)
  if (skipped.length > 0) parts.push(`Stock NOT put back, add it by hand: ${skipped.join('; ')}.`)
  return parts.length > 0 ? clip(parts.join(' ')) : null
}

/**
 * How the message written for the customer is marked inside the internal note.
 * "Message to", not "sent to": the note is saved before the email goes out.
 */
export const TO_CUSTOMER = 'Message to the customer: '

// The payment webhook caps what it writes at 900 characters; keep all of that.
const EXISTING_NOTE_LIMIT = 900

/**
 * The internal note of an order once it is cancelled, one part per line:
 * what was already on it (payment-time warnings stay on record), what the
 * customer was told in the cancellation email, and the stock line.
 *
 * This note is never sent to anyone. The customer's email takes its message
 * straight from the request; the copy kept here is marked so nobody mistakes
 * the lines around it for something the customer saw.
 */
export function cancellationNote(
  existing: string | null | undefined,
  toCustomer: string | null | undefined,
  stock: string | null,
): string | null {
  const kept = existing?.trim() ? clip(existing.trim(), EXISTING_NOTE_LIMIT) : null
  const message = toCustomer?.trim() ? clip(`${TO_CUSTOMER}${toCustomer.trim()}`) : null
  return [kept, message, stock].filter(Boolean).join('\n') || null
}
