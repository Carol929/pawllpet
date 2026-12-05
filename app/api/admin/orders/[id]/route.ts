export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireAdmin } from '@/lib/admin-auth'
import { sendOrderShippedEmail, sendOrderCancellationResultEmail } from '@/lib/email'
import { getStripe } from '@/lib/stripe'
import {
  applyRestock,
  cancellationNote,
  decideRestock,
  planRestock,
  restockNote,
  type RestockStep,
  type RestockVerdict,
} from '@/lib/order-restock'

const orderWithItemsAndUser = { items: true, user: { select: { fullName: true, email: true } } } as const

const refundIdempotencyKey = (orderId: string) => `order-refund-${orderId}`

/** Stripe refusing a reused idempotency key: other parameters, or the first request still in flight. */
function isIdempotencyConflict(err: unknown): boolean {
  const e = err as { type?: string; rawType?: string; code?: string } | null
  return e?.type === 'StripeIdempotencyError' || e?.rawType === 'idempotency_error' || e?.code === 'idempotency_key_in_use'
}

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const authResult = await requireAdmin(request)
  if (authResult instanceof NextResponse) return authResult

  const order = await prisma.order.findUnique({
    where: { id: params.id },
    include: { user: { select: { fullName: true, email: true, phone: true } }, items: true },
  })

  if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(order)
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const authResult = await requireAdmin(request)
  if (authResult instanceof NextResponse) return authResult

  const data = await request.json()
  const validStatuses = ['pending', 'paid', 'processing', 'shipped', 'delivered', 'cancelled', 'cancellation_requested']
  const validResolutions = ['full_refund', 'partial_50', 'reship', 'no_action', 'other']
  const allowed: Record<string, unknown> = {}

  if (data.status) {
    if (!validStatuses.includes(data.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    allowed.status = data.status
  }

  // Read existing order so we can detect transitions
  const existing = await prisma.order.findUnique({
    where: { id: params.id },
    select: {
      trackingNumber: true, status: true, total: true, deliveredAt: true, shippedAt: true,
      cancellationReason: true, cancelledAt: true, stripeSessionId: true, refundAmount: true, adminNote: true,
      user: { select: { fullName: true, email: true } },
      items: { select: { id: true, productId: true, variantId: true, name: true, quantity: true } },
    },
  })
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let shouldSendShippedEmail = false
  if (data.trackingNumber !== undefined) {
    const newTracking = (data.trackingNumber as string).trim()
    allowed.trackingNumber = newTracking
    if (newTracking !== '' && newTracking !== (existing.trackingNumber || '')) {
      shouldSendShippedEmail = true
      if (!data.status && existing.status !== 'shipped' && existing.status !== 'delivered') {
        allowed.status = 'shipped'
      }
    }
  }

  // Stamp the first move into shipped, however it happens (the status select or
  // a new tracking number). A customer's cancellation request later overwrites
  // the status, so this timestamp is what still says the goods have left — the
  // restock decision on cancellation depends on it (lib/order-restock.ts).
  if (allowed.status === 'shipped' && existing.status !== 'shipped' && !existing.shippedAt) {
    allowed.shippedAt = new Date()
  }

  // Auto-set deliveredAt when transitioning to delivered (for the 30-day cancel window)
  if (allowed.status === 'delivered' && existing.status !== 'delivered' && !existing.deliveredAt) {
    allowed.deliveredAt = new Date()
  }

  // Cancellation handling: when admin finalizes a cancellation, capture resolution + refund + send user email
  let shouldSendCancellationEmail = false
  // What the admin wrote for the customer's cancellation email, if anything. It
  // arrives under the field's historical name, adminNote, but it is NOT the
  // order's internal note: that one (payment-time warnings, the stock line) is
  // never sent, and nothing from it is used when this field is missing.
  let messageToCustomer: string | null = null
  if (allowed.status === 'cancelled') {
    if (data.adminNote !== undefined && data.adminNote !== null && typeof data.adminNote !== 'string') {
      return NextResponse.json({ error: 'Invalid note' }, { status: 400 })
    }
    messageToCustomer = typeof data.adminNote === 'string' ? data.adminNote.trim() || null : null

    if (data.resolution !== undefined) {
      if (!validResolutions.includes(data.resolution)) {
        return NextResponse.json({ error: 'Invalid resolution' }, { status: 400 })
      }
      allowed.resolution = data.resolution
    }

    // Optional: the admin's own call on whether the items go back in stock.
    if (data.restock !== undefined && typeof data.restock !== 'boolean') {
      return NextResponse.json({ error: 'Invalid restock value' }, { status: 400 })
    }

    // A reason is mandatory for any cancellation. Use existing user reason, or admin-provided one.
    const finalReason = (data.cancellationReason as string | undefined)?.trim() || existing.cancellationReason
    if (!finalReason) {
      return NextResponse.json({ error: 'A reason is required to cancel an order.' }, { status: 400 })
    }
    allowed.cancellationReason = finalReason

    // Refund amount: explicit value, else infer from resolution
    if (data.refundAmount !== undefined) {
      const amount = Number(data.refundAmount)
      if (!Number.isFinite(amount) || amount < 0) {
        return NextResponse.json({ error: 'Invalid refund amount' }, { status: 400 })
      }
      allowed.refundAmount = amount
    } else if (data.resolution === 'full_refund') {
      allowed.refundAmount = existing.total
    } else if (data.resolution === 'partial_50') {
      allowed.refundAmount = +(existing.total * 0.5).toFixed(2)
    } else if (data.resolution === 'reship' || data.resolution === 'no_action') {
      allowed.refundAmount = 0
    }

    if (existing.status !== 'cancelled') {
      allowed.cancelledAt = new Date()
      shouldSendCancellationEmail = true
    }
  }

  const refundAmt = typeof allowed.refundAmount === 'number' ? allowed.refundAmount : undefined
  const isNewCancellation = allowed.status === 'cancelled' && existing.status !== 'cancelled'
  const wasPaid = !['pending', 'cancelled'].includes(existing.status)

  // Stock came off when the order was paid; cancelling is where it can go back
  // (rules in lib/order-restock.ts). Decide that, and look up where each line
  // goes back to, before any money moves: once the refund below is out, the
  // order has to end up cancelled whatever the stock lookup does.
  let verdict: RestockVerdict = { action: 'none' }
  let restockSteps: RestockStep[] = []
  if (isNewCancellation) {
    verdict = decideRestock(existing, {
      resolution: typeof allowed.resolution === 'string' ? allowed.resolution : undefined,
      refundAmount: refundAmt,
      restock: typeof data.restock === 'boolean' ? data.restock : undefined,
    })
    if (verdict.action === 'restock') {
      try {
        restockSteps = await planRestock(existing.items)
      } catch (err) {
        console.error(`[Admin Orders] Could not look up the items of order ${params.id} to restock them:`, err)
        verdict = { action: 'keep', reason: 'lookup_failed' }
      }
    }
  }

  // Issue the actual Stripe refund BEFORE writing the DB / emailing the customer.
  // Previously the order was marked refunded and the customer was emailed "we've
  // issued a refund" while no money ever moved. Only refund on the transition
  // into cancelled, only if the order was actually paid, and only once.
  let refundIssued = false
  if (isNewCancellation && wasPaid && refundAmt && refundAmt > 0) {
    if (!existing.stripeSessionId) {
      return NextResponse.json({ error: 'Cannot refund: no Stripe session on this order. Refund manually in the Stripe dashboard.' }, { status: 422 })
    }
    if (existing.refundAmount && existing.refundAmount > 0) {
      return NextResponse.json({ error: 'This order already has a recorded refund. Refund again manually in Stripe if needed.' }, { status: 409 })
    }
    try {
      const session = await getStripe().checkout.sessions.retrieve(existing.stripeSessionId)
      const pi = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
      if (!pi) {
        return NextResponse.json({ error: 'Cannot refund: no payment found for this order. Refund manually in Stripe.' }, { status: 422 })
      }
      // The idempotency key is the order alone, not the amount: an order gets
      // one refund from here, ever (one with a recorded refund is refused
      // above). So a double click, a second tab or a retry after a failed save
      // is answered by Stripe with the refund it already made instead of a
      // second one. The other side of that, for the 24 hours Stripe keeps the
      // key: it also repeats a failure, and it rejects a different amount.
      await getStripe().refunds.create(
        { payment_intent: pi, amount: Math.round(refundAmt * 100) },
        { idempotencyKey: refundIdempotencyKey(params.id) },
      )
      refundIssued = true
      console.log(`[Admin Orders] Refunded $${refundAmt.toFixed(2)} for order ${params.id}`)
    } catch (err) {
      console.error(`[Admin Orders] Stripe refund FAILED for order ${params.id}:`, err)
      if (isIdempotencyConflict(err)) {
        return NextResponse.json({ error: 'Stripe was already asked to refund this order with a different amount, or that request is still running, so no second refund was made and the order was not modified. Check the payment in Stripe before trying again.' }, { status: 409 })
      }
      return NextResponse.json({ error: 'Stripe refund failed. The order was not modified. Trying again from here can return the same answer for up to 24 hours; if it does, refund in the Stripe dashboard and then cancel the order here with a refund amount of 0.' }, { status: 502 })
    }
  }

  let order
  if (isNewCancellation) {
    const refundWarning = refundIssued && refundAmt ? ` This request already sent a $${refundAmt.toFixed(2)} refund to Stripe — check the payment there before trying again.` : ''
    // Claim the move into "cancelled" with one conditional write, and put the
    // stock back in the same transaction: of two requests for the same order
    // only one gets past the claim, so the items go back exactly once.
    //
    // For a paid order the condition is "not cancelled yet" rather than "still
    // in the status we read": a harmless change in between (the payment webhook
    // finishing, a customer's cancellation request) must not strand an order
    // whose refund has already gone out. An unpaid order has to still be unpaid:
    // if it was paid in the meantime, cancelling it on the strength of the old
    // read would skip both the refund and the restock.
    const stillCancellable = wasPaid ? { not: 'cancelled' } : 'pending'
    try {
      order = await prisma.$transaction(async (tx) => {
        const claim = await tx.order.updateMany({
          where: { id: params.id, status: stillCancellable },
          data: allowed,
        })
        if (claim.count === 0) return null

        const outcome = verdict.action === 'restock' ? await applyRestock(restockSteps, tx) : null
        // The internal note keeps what was on it and gains a copy of what the
        // customer is told plus the stock line; it is never cleared here.
        return tx.order.update({
          where: { id: params.id },
          data: { adminNote: cancellationNote(existing.adminNote, messageToCustomer, restockNote(verdict, existing.items, outcome)) },
          include: orderWithItemsAndUser,
        })
      })
    } catch (err) {
      console.error(`[Admin Orders] Could not save the cancellation of order ${params.id}:`, err)
      return NextResponse.json({ error: `The order could not be updated and is not cancelled.${refundWarning}` }, { status: 500 })
    }
    if (!order) {
      return NextResponse.json({ error: `This order was changed by another request while this one was running and was left as that request set it. Reload it to see where it stands.${refundWarning}` }, { status: 409 })
    }
    if (verdict.action !== 'none') {
      console.log(`[Admin Orders] Order ${params.id} cancelled; stock: ${verdict.action === 'restock' ? 'put back' : `left as it is (${verdict.reason})`}`)
    }
  } else {
    order = await prisma.order.update({
      where: { id: params.id },
      data: allowed,
      include: orderWithItemsAndUser,
    })
  }

  if (shouldSendShippedEmail && order.user?.email && order.trackingNumber) {
    try {
      await sendOrderShippedEmail(order.user.email, order.user.fullName, {
        orderId: order.id,
        trackingNumber: order.trackingNumber,
        items: order.items.map(i => ({ name: i.name, quantity: i.quantity })),
      })
      console.log(`[Admin Orders] Shipped email sent for order ${order.id}`)
    } catch (err) {
      console.error(`[Admin Orders] FAILED to send shipped email for order ${order.id}:`, err)
    }
  }

  if (shouldSendCancellationEmail && order.user?.email && order.resolution) {
    try {
      await sendOrderCancellationResultEmail(order.user.email, order.user.fullName, {
        orderId: order.id,
        resolution: order.resolution,
        refundAmount: order.refundAmount ?? 0,
        // Only what was written for the customer in this request — never the stored internal note.
        adminNote: messageToCustomer,
        orderTotal: order.total,
      })
      console.log(`[Admin Orders] Cancellation result email sent for order ${order.id} (resolution: ${order.resolution})`)
    } catch (err) {
      console.error(`[Admin Orders] FAILED to send cancellation email for order ${order.id}:`, err)
    }
  }

  return NextResponse.json(order)
}
