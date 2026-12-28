// @vitest-environment node
/**
 * Cancelling an order in the admin (PATCH /api/admin/orders/[id]) and what it
 * does to stock. The handler runs against an in-memory stand-in for the order
 * row and the stock columns, so the tests read the resulting stock rather than
 * the calls made; Stripe, the email sender and auth are mocked at the module
 * boundary.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

type Row = Record<string, unknown>
type ComponentRecord = { id: string; name: string; stock: number; product: { slug: string; name: string } }

const store = vi.hoisted(() => ({
  order: null as Record<string, unknown> | null,
  /** variant id → stock. A row that is not listed does not exist. */
  variants: {} as Record<string, number>,
  /** product id → stock */
  products: {} as Record<string, number>,
  /** what the component lookup for the collar + leash set returns */
  components: [] as Array<{ id: string; name: string; stock: number; product: { slug: string; name: string } }>,
}))

const db = vi.hoisted(() => {
  const setProduct = {
    id: 'prod_set',
    slug: 'fashion-collar-leash-set',
    name: 'Fashion Collar + Leash Set',
    variants: [{ id: 'set-sunrise-m', name: 'Sunrise — M Collar + Leash' }],
  }
  const statusMatches = (wanted: unknown, actual: unknown) =>
    wanted === undefined || (typeof wanted === 'string' ? wanted === actual : (wanted as { not: string }).not !== actual)
  const addStock = (rows: () => Record<string, number>) =>
    vi.fn(async ({ where, data }: { where: { id: string }; data: { stock: { increment: number } } }) => {
      const table = rows()
      if (!(where.id in table)) return { count: 0 }
      table[where.id] += data.stock.increment
      return { count: 1 }
    })

  const client = {
    order: {
      findUnique: vi.fn(async () => (store.order ? structuredClone(store.order) : null)),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(store.order as Record<string, unknown>, data)
        return structuredClone(store.order)
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { status?: unknown }; data: Record<string, unknown> }) => {
        if (!store.order || !statusMatches(where.status, store.order.status)) return { count: 0 }
        Object.assign(store.order, data)
        return { count: 1 }
      }),
    },
    product: {
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => (where.id.in.includes(setProduct.id) ? [setProduct] : [])),
      updateMany: addStock(() => store.products),
    },
    productVariant: {
      findMany: vi.fn(async () => store.components),
      updateMany: addStock(() => store.variants),
    },
    $transaction: vi.fn(),
  }
  // Like the real thing: everything the callback wrote is undone if it throws.
  client.$transaction.mockImplementation(async (fn: (tx: typeof client) => Promise<unknown>) => {
    const before = structuredClone({ order: store.order, variants: store.variants, products: store.products })
    try {
      return await fn(client)
    } catch (err) {
      Object.assign(store, before)
      throw err
    }
  })
  return client
})

const stripe = vi.hoisted(() => ({
  checkout: { sessions: { retrieve: vi.fn(), expire: vi.fn() } },
  refunds: { create: vi.fn() },
}))
const email = vi.hoisted(() => ({
  sendOrderShippedEmail: vi.fn(),
  sendOrderCancellationResultEmail: vi.fn(),
  sendAdminCancellationRequestEmail: vi.fn(),
}))

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripe }))
vi.mock('@/lib/email', () => email)
vi.mock('@/lib/admin-auth', () => ({ requireAdmin: async () => ({ userId: 'admin_1', role: 'admin' }) }))
vi.mock('@/lib/user-auth', () => ({ requireUser: async () => ({ userId: 'user_1' }) }))

// Import AFTER mocking
import { PATCH } from '@/app/api/admin/orders/[id]/route'
import { POST as customerCancel } from '@/app/api/orders/[id]/cancel/route'
import { paymentStockNote } from '@/lib/order-restock'

const collar = { slug: 'fashion-dog-collar', name: 'Fashion Dog Collar' }
const leash = { slug: 'fashion-dog-leash', name: 'Fashion Dog Leash' }
const componentRecords = (): ComponentRecord[] => [
  { id: 'col-sunrise-m', name: 'Sunrise Medium', stock: 7, product: collar },
  { id: 'leash-sunrise-m', name: 'Sunrise Medium', stock: 3, product: leash },
]

// One line of each kind: a variant, a product without variants, and a set.
const items = [
  { id: 'item_wool', productId: 'prod_wool', variantId: 'wool-single', name: 'Wool Cat/Dog Balls - Single Ball', image: '', price: 4.99, quantity: 2 },
  { id: 'item_bed', productId: 'prod_bed', variantId: null, name: 'Calming Cat & Dog Bed', image: '', price: 29.99, quantity: 1 },
  { id: 'item_set', productId: 'prod_set', variantId: 'set-sunrise-m', name: 'Fashion Collar + Leash Set - Sunrise — M Collar + Leash', image: '', price: 54.99, quantity: 1 },
]

/** A paid order nothing has happened to yet. Its stock came off at payment: see STOCK_AFTER_PAYMENT. */
const paidOrder = (overrides: Row = {}): Row => ({
  id: 'order_1',
  userId: 'user_1',
  status: 'paid',
  total: 94.96,
  subtotal: 94.96,
  trackingNumber: null,
  shippedAt: null,
  deliveredAt: null,
  cancelledAt: null,
  cancellationReason: null,
  stripeSessionId: 'cs_1',
  refundAmount: null,
  resolution: null,
  adminNote: null,
  updatedAt: new Date('2026-12-01T15:00:00Z'),
  user: { fullName: 'Jane Doe', email: 'jane@example.com' },
  items,
  ...overrides,
})

// The set's own variant row is listed so a test would notice it being touched.
const STOCK_AFTER_PAYMENT = { 'wool-single': 50, 'col-sunrise-m': 7, 'leash-sunrise-m': 3, 'set-sunrise-m': 99 }
const BEDS_AFTER_PAYMENT = { prod_bed: 9 }
const EVERYTHING_BACK = { 'wool-single': 52, 'col-sunrise-m': 8, 'leash-sunrise-m': 4, 'set-sunrise-m': 99 }

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  store.order = paidOrder()
  store.variants = { ...STOCK_AFTER_PAYMENT }
  store.products = { ...BEDS_AFTER_PAYMENT }
  store.components = componentRecords()

  stripe.checkout.sessions.retrieve.mockResolvedValue({ payment_intent: 'pi_1' })
  stripe.refunds.create.mockResolvedValue({ id: 're_1' })
})

function patch(body: Row) {
  return PATCH(
    new NextRequest('http://localhost/api/admin/orders/order_1', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: 'order_1' }) },
  )
}

/** What the admin's cancellation form sends. */
const cancel = (overrides: Row = {}) =>
  patch({
    status: 'cancelled',
    resolution: 'full_refund',
    refundAmount: 94.96,
    adminNote: 'Sorry about that!',
    cancellationReason: 'Customer changed their mind',
    ...overrides,
  })

const storedNote = () => store.order?.adminNote as string | null
const emailedNote = () => email.sendOrderCancellationResultEmail.mock.calls[0]?.[2]?.adminNote as string | null | undefined

// ───────────────────────── stock goes back ─────────────────────────

describe('cancelling a paid order that has not shipped', () => {
  it('puts every line back where payment took it from, and refunds the customer', async () => {
    const res = await cancel()
    expect(res.status).toBe(200)

    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(store.order?.status).toBe('cancelled')
    expect(store.order?.cancelledAt).toBeInstanceOf(Date)
    expect(stripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1', amount: 9496 }, { idempotencyKey: 'order-refund-order_1' })

    const body = await res.json()
    expect(body.status).toBe('cancelled')
    expect(body.adminNote).toBe(
      'Message to the customer: Sorry about that!\n' +
        'Stock put back: 2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed; ' +
        '1 × Fashion Dog Collar - Sunrise Medium; 1 × Fashion Dog Leash - Sunrise Medium.',
    )
  })

  it('changes the order and the stock in one transaction', async () => {
    await cancel()
    expect(db.$transaction).toHaveBeenCalledTimes(1)
    // the claim is conditional on the order not being cancelled yet
    expect(db.order.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'order_1', status: { not: 'cancelled' } } }),
    )
  })

  it('tells the customer what the admin wrote, not the stock line', async () => {
    await cancel()
    expect(email.sendOrderCancellationResultEmail).toHaveBeenCalledTimes(1)
    expect(emailedNote()).toBe('Sorry about that!')
    expect(storedNote()).toContain('Stock put back')
  })

  it('sends no note to the customer when the admin wrote none', async () => {
    await cancel({ adminNote: '' })
    expect(emailedNote()).toBeNull()
    expect(storedNote()).toMatch(/^Stock put back: /)
  })

  it('puts stock back when the money was dealt with elsewhere and no refund is made here', async () => {
    const res = await cancel({ resolution: 'other', refundAmount: 0 })
    expect(res.status).toBe(200)
    expect(stripe.refunds.create).not.toHaveBeenCalled()
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
  })

  it('puts stock back for an unshipped order the customer asked to cancel', async () => {
    store.order = paidOrder({ status: 'cancellation_requested', cancellationReason: 'Ordered the wrong size' })
    const res = await patch({ status: 'cancelled', resolution: 'full_refund', refundAmount: 94.96, adminNote: '' })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
  })
})

// ───────────────────────── exactly once ─────────────────────────

describe('the same cancellation arriving twice', () => {
  it('puts stock back once when two requests race on the same paid order', async () => {
    const beforeEither = structuredClone(store.order)
    const first = await cancel()
    expect(first.status).toBe(200)

    // The second request read the order before the first one finished.
    db.order.findUnique.mockResolvedValueOnce(beforeEither)
    const second = await cancel()

    expect(second.status).toBe(409)
    expect((await second.json()).error).toContain('changed by another request')
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(email.sendOrderCancellationResultEmail).toHaveBeenCalledTimes(1)
  })

  it('says so when the losing request had already sent its refund', async () => {
    const beforeEither = structuredClone(store.order)
    await cancel()
    db.order.findUnique.mockResolvedValueOnce(beforeEither)
    const second = await cancel()
    expect((await second.json()).error).toContain('already sent a $94.96 refund to Stripe')
  })

  it('changes no stock when an already cancelled order is saved as cancelled again', async () => {
    await cancel()
    const again = await cancel()
    expect(again.status).toBe(200)
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1)
    expect(email.sendOrderCancellationResultEmail).toHaveBeenCalledTimes(1)
  })

  it('refuses to cancel an unpaid order that was paid in the meantime, rather than skip its refund and restock', async () => {
    const unpaid = paidOrder({ status: 'pending' })
    // The admin's request read the order while it was still unpaid; payment landed before the write.
    db.order.findUnique.mockResolvedValueOnce(unpaid)

    const res = await cancel()
    expect(res.status).toBe(409)
    expect(store.order?.status).toBe('paid')
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(stripe.refunds.create).not.toHaveBeenCalled()
    expect(email.sendOrderCancellationResultEmail).not.toHaveBeenCalled()
  })

  it('does not restock again when an order was cancelled, reopened and cancelled a second time', async () => {
    await cancel({ resolution: 'other', refundAmount: 0 })
    expect(store.variants).toEqual(EVERYTHING_BACK)

    // Reopened through the API (the admin screen does not offer this).
    await patch({ status: 'paid' })
    const res = await cancel({ resolution: 'other', refundAmount: 0 })

    expect(res.status).toBe(200)
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(storedNote()).toContain('already been cancelled once before')
  })
})

// ───────────────────────── stock stays ─────────────────────────

describe('cancelling an order whose stock must not come back by itself', () => {
  const expectStockUntouched = () => {
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
  }

  it('does nothing to stock, and adds no stock line, for an order that was never paid', async () => {
    store.order = paidOrder({ status: 'pending' })
    const res = await cancel()
    expect(res.status).toBe(200)
    expectStockUntouched()
    expect(stripe.refunds.create).not.toHaveBeenCalled()
    expect(storedNote()).toBe('Message to the customer: Sorry about that!')
  })

  it.each<[string, Row]>([
    ['marked shipped', { status: 'shipped' }],
    ['marked delivered', { status: 'delivered', deliveredAt: new Date('2026-12-02T15:00:00Z') }],
    ['with a label bought at payment', { status: 'processing', shippedAt: new Date('2026-12-01T15:00:05Z'), trackingNumber: '9400 1000 0000' }],
    ['shipped, then a cancellation was requested', { status: 'cancellation_requested', cancellationReason: 'Too slow', trackingNumber: '9400 1000 0000' }],
  ])('leaves stock alone for an order %s, and tells the admin which items to add back', async (_label, overrides) => {
    store.order = paidOrder(overrides)
    const res = await cancel()
    expect(res.status).toBe(200)
    expectStockUntouched()
    expect(store.order?.status).toBe('cancelled')
    expect(storedNote()).toContain('Sorry about that!\nStock NOT put back automatically: the order had shipped or already had a shipping label.')
    expect(storedNote()).toContain(
      'add them back by hand: 2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed; 1 × Fashion Collar + Leash Set - Sunrise — M Collar + Leash.',
    )
    expect(emailedNote()).toBe('Sorry about that!')
  })

  it('leaves stock alone on a partial refund', async () => {
    const res = await cancel({ resolution: 'partial_50', refundAmount: 47.48 })
    expect(res.status).toBe(200)
    expectStockUntouched()
    expect(stripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1', amount: 4748 }, { idempotencyKey: 'order-refund-order_1' })
    expect(storedNote()).toContain('Stock NOT put back automatically: partial refund.')
  })

  it('leaves stock alone when a replacement is being sent', async () => {
    const res = await cancel({ resolution: 'reship', refundAmount: 0 })
    expect(res.status).toBe(200)
    expectStockUntouched()
    expect(storedNote()).toContain('a replacement is being sent')
  })

  it('leaves stock alone when the order was oversold at payment, whatever the admin types over that note', async () => {
    store.order = paidOrder({ adminNote: paymentStockNote.oversold('Wool Cat/Dog Balls - Single Ball', 2) })
    const res = await cancel({ adminNote: 'We ran out, sorry — refunded in full.' })
    expect(res.status).toBe(200)
    expectStockUntouched()
    expect(storedNote()).toContain('We ran out, sorry — refunded in full.\nStock NOT put back automatically: a stock problem was recorded when this order was paid')
    expect(emailedNote()).toBe('We ran out, sorry — refunded in full.')
  })
})

// ───────────────────────── the admin's own call ─────────────────────────

describe('when the admin says where the goods are', () => {
  it('puts the items back for an order that has a label but never left the desk', async () => {
    store.order = paidOrder({ status: 'processing', shippedAt: new Date('2026-12-01T15:00:05Z'), trackingNumber: '9400 1000 0000' })
    const res = await cancel({ restock: true })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(storedNote()).toContain('Stock put back (chosen when cancelling): 2 × Wool Cat/Dog Balls - Single Ball;')
    expect(emailedNote()).toBe('Sorry about that!')
  })

  it('leaves stock alone for an unshipped order when told to', async () => {
    const res = await cancel({ restock: false })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
    expect(storedNote()).toContain('Stock left as it is, as chosen when cancelling')
  })

  it('still puts stock back exactly once', async () => {
    store.order = paidOrder({ status: 'shipped' })
    const beforeEither = structuredClone(store.order)
    await cancel({ restock: true })
    db.order.findUnique.mockResolvedValueOnce(beforeEither)
    const second = await cancel({ restock: true })
    expect(second.status).toBe(409)
    expect(store.variants).toEqual(EVERYTHING_BACK)
    expect(store.products).toEqual({ prod_bed: 10 })
  })

  it('cannot put back stock that never came off at payment', async () => {
    store.order = paidOrder({ adminNote: paymentStockNote.oversold('Wool Cat/Dog Balls - Single Ball', 2) })
    const res = await cancel({ restock: true })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(storedNote()).toContain('a stock problem was recorded when this order was paid')
  })

  it('has nothing to put back for an order that was never paid', async () => {
    store.order = paidOrder({ status: 'pending' })
    const res = await cancel({ restock: true })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(storedNote()).toBe('Message to the customer: Sorry about that!')
  })

  it('rejects anything but true or false before doing anything', async () => {
    const res = await cancel({ restock: 'yes' })
    expect(res.status).toBe(400)
    expect(store.order?.status).toBe('paid')
    expect(stripe.refunds.create).not.toHaveBeenCalled()
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
  })
})

// ───────────────────────── lines that cannot go back ─────────────────────────

describe('a line that cannot be matched to a stock row', () => {
  it('skips a line whose variant row no longer exists and says which, without guessing by name', async () => {
    // The admin form recreated the product's variants since the order was placed.
    delete store.variants['wool-single']
    store.variants['wool-single-recreated'] = 50

    const res = await cancel()
    expect(res.status).toBe(200)
    expect(store.variants).toEqual({ 'wool-single-recreated': 50, 'col-sunrise-m': 8, 'leash-sunrise-m': 4, 'set-sunrise-m': 99 })
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(storedNote()).toContain('Stock put back: 1 × Calming Cat & Dog Bed; 1 × Fashion Dog Collar - Sunrise Medium; 1 × Fashion Dog Leash - Sunrise Medium.')
    expect(storedNote()).toContain('Stock NOT put back, add it by hand: 2 × Wool Cat/Dog Balls - Single Ball (this variant no longer exists).')
  })

  it('skips a set it cannot match to its collar and leash, and still returns the other lines', async () => {
    store.components = componentRecords().filter((row) => row.id !== 'leash-sunrise-m')

    const res = await cancel()
    expect(res.status).toBe(200)
    expect(store.variants).toEqual({ ...STOCK_AFTER_PAYMENT, 'wool-single': 52 })
    expect(store.products).toEqual({ prod_bed: 10 })
    expect(storedNote()).toContain(
      'Stock NOT put back, add it by hand: 1 × Fashion Collar + Leash Set - Sunrise — M Collar + Leash (the set could not be matched to its component products).',
    )
  })

  it('still cancels and refunds when the items cannot be looked up, and leaves stock for the admin', async () => {
    db.product.findMany.mockRejectedValueOnce(new Error('connection lost'))

    const res = await cancel()
    expect(res.status).toBe(200)
    expect(store.order?.status).toBe('cancelled')
    expect(stripe.refunds.create).toHaveBeenCalledTimes(1)
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
    expect(storedNote()).toContain('Stock NOT put back automatically: the items could not be looked up.')
  })
})

// ───────────────────────── what the customer is told, what stays internal ─────────────────────────

describe('the message to the customer and the internal note', () => {
  const oversold = paymentStockNote.oversold('Wool Cat/Dog Balls - Single Ball', 2)
  const labelFailed = 'Shippo label purchase failed: timeout'

  it('emails only what was written in this request, never the note already on the order', async () => {
    store.order = paidOrder({ adminNote: labelFailed })
    await cancel({ adminNote: 'Refunded in full — sorry for the wait.' })
    expect(emailedNote()).toBe('Refunded in full — sorry for the wait.')
  })

  it('emails no note at all when the request carries none, instead of falling back to the internal one', async () => {
    store.order = paidOrder({ adminNote: oversold })
    // No adminNote field in the request at all.
    const res = await patch({ status: 'cancelled', resolution: 'full_refund', refundAmount: 94.96, cancellationReason: 'Out of stock' })
    expect(res.status).toBe(200)
    expect(email.sendOrderCancellationResultEmail).toHaveBeenCalledTimes(1)
    expect(emailedNote()).toBeNull()
  })

  it('emails no note when the box was left empty', async () => {
    store.order = paidOrder({ adminNote: labelFailed })
    await cancel({ adminNote: '   ' })
    expect(emailedNote()).toBeNull()
  })

  it('keeps the internal note on the order, adding what the customer was told and the stock line', async () => {
    store.order = paidOrder({ adminNote: labelFailed })
    await cancel({ adminNote: 'Refunded in full — sorry for the wait.' })
    expect(storedNote()).toBe(
      `${labelFailed}\n` +
        'Message to the customer: Refunded in full — sorry for the wait.\n' +
        'Stock put back: 2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed; ' +
        '1 × Fashion Dog Collar - Sunrise Medium; 1 × Fashion Dog Leash - Sunrise Medium.',
    )
  })

  it('does not clear the internal note because nothing was written for the customer', async () => {
    store.order = paidOrder({ adminNote: oversold })
    await cancel({ adminNote: '' })
    expect(storedNote()?.startsWith(`${oversold}\nStock NOT put back automatically`)).toBe(true)
    expect(storedNote()).not.toContain('Message to the customer')
  })

  it('does not overwrite the internal note when an already cancelled order is saved again', async () => {
    await cancel({ adminNote: 'First message.' })
    const afterCancel = storedNote()
    const again = await cancel({ adminNote: 'Something else entirely.' })
    expect(again.status).toBe(200)
    expect(storedNote()).toBe(afterCancel)
    expect(email.sendOrderCancellationResultEmail).toHaveBeenCalledTimes(1)
  })

  it('rejects a note that is not text, before any money moves', async () => {
    const res = await cancel({ adminNote: { html: '<b>hi</b>' } })
    expect(res.status).toBe(400)
    expect(stripe.refunds.create).not.toHaveBeenCalled()
    expect(store.order?.status).toBe('paid')
  })
})

// ───────────────────────── refunding through Stripe ─────────────────────────

describe('the Stripe refund', () => {
  it('is keyed on the order, so a second request for the same order cannot refund twice', async () => {
    const beforeEither = structuredClone(store.order)
    await cancel({ resolution: 'partial_50', refundAmount: 47.48 })
    db.order.findUnique.mockResolvedValueOnce(beforeEither)
    await cancel({ resolution: 'other', refundAmount: 20 })

    const keys = stripe.refunds.create.mock.calls.map(([, options]) => options?.idempotencyKey)
    expect(keys).toEqual(['order-refund-order_1', 'order-refund-order_1'])
  })

  it('does not put the amount in the key: one refund per order, whatever the amount', async () => {
    await cancel({ resolution: 'other', refundAmount: 12.34 })
    expect(stripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1', amount: 1234 }, { idempotencyKey: 'order-refund-order_1' })
  })

  it('makes no refund call when the amount is 0', async () => {
    const res = await cancel({ resolution: 'other', refundAmount: 0 })
    expect(res.status).toBe(200)
    expect(stripe.refunds.create).not.toHaveBeenCalled()
  })

  it('says so, and changes nothing, when Stripe refuses the key because the amount differs', async () => {
    stripe.refunds.create.mockRejectedValueOnce(Object.assign(new Error('Keys for idempotent requests can only be used with the same parameters'), { type: 'StripeIdempotencyError' }))

    const res = await cancel({ resolution: 'other', refundAmount: 20 })
    expect(res.status).toBe(409)
    expect((await res.json()).error).toContain('already asked to refund this order with a different amount')
    expect(store.order?.status).toBe('paid')
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(email.sendOrderCancellationResultEmail).not.toHaveBeenCalled()
  })

  it('warns that a retry can return the same failure, and gives the way out', async () => {
    stripe.refunds.create.mockRejectedValueOnce(new Error('api_connection_error'))

    const res = await cancel()
    expect(res.status).toBe(502)
    const { error } = await res.json()
    expect(error).toContain('The order was not modified')
    expect(error).toContain('up to 24 hours')
    expect(error).toContain('refund amount of 0')
  })
})

// ───────────────────────── failures ─────────────────────────

describe('when the cancellation cannot be saved', () => {
  it('rolls the stock back with the order and warns that the refund already went out', async () => {
    db.order.update.mockRejectedValueOnce(new Error('connection lost'))

    const res = await cancel()
    expect(res.status).toBe(500)
    expect((await res.json()).error).toBe(
      'The order could not be updated and is not cancelled. This request already sent a $94.96 refund to Stripe — check the payment there before trying again.',
    )
    expect(store.order?.status).toBe('paid')
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
    expect(email.sendOrderCancellationResultEmail).not.toHaveBeenCalled()
  })

  it('touches neither the order nor the stock when the Stripe refund fails', async () => {
    stripe.refunds.create.mockRejectedValueOnce(new Error('card_declined'))

    const res = await cancel()
    expect(res.status).toBe(502)
    expect(store.order?.status).toBe('paid')
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
  })
})

// ───────────────────────── knowing an order has shipped ─────────────────────────

describe('marking an order shipped', () => {
  it('stamps shippedAt when the status is set to shipped', async () => {
    const res = await patch({ status: 'shipped' })
    expect(res.status).toBe(200)
    expect(store.order?.status).toBe('shipped')
    expect(store.order?.shippedAt).toBeInstanceOf(Date)
  })

  it('stamps shippedAt when a tracking number moves the order to shipped', async () => {
    await patch({ trackingNumber: '9400 1000 0000' })
    expect(store.order?.status).toBe('shipped')
    expect(store.order?.shippedAt).toBeInstanceOf(Date)
  })

  it('keeps the time the label was bought when there is one', async () => {
    const labelBought = new Date('2026-12-01T15:00:05Z')
    store.order = paidOrder({ status: 'processing', shippedAt: labelBought, trackingNumber: '9400 1000 0000' })
    await patch({ status: 'shipped' })
    expect(store.order?.shippedAt).toEqual(labelBought)
  })

  it('so a later cancellation request on it does not restock', async () => {
    // shipped by hand without a tracking number, then the customer asks to cancel
    await patch({ status: 'shipped' })
    await patch({ status: 'cancellation_requested' })
    const res = await cancel({ cancellationReason: 'Arrived too late' })
    expect(res.status).toBe(200)
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(storedNote()).toContain('Stock NOT put back automatically')
  })
})

// ───────────────────────── the customer's own cancel button ─────────────────────────

describe('POST /api/orders/[id]/cancel (customer)', () => {
  const customerCancels = () =>
    customerCancel(
      new NextRequest('http://localhost/api/orders/order_1/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: 'Changed my mind' }),
      }),
      { params: Promise.resolve({ id: 'order_1' }) },
    )

  it('cancels an unpaid order without touching stock: nothing came off for it', async () => {
    store.order = paidOrder({ status: 'pending' })
    const res = await customerCancels()
    expect(await res.json()).toEqual({ status: 'cancelled' })
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
    expect(db.productVariant.updateMany).not.toHaveBeenCalled()
    expect(db.product.updateMany).not.toHaveBeenCalled()
  })

  it('only files a request for a paid order: stock moves when the admin decides', async () => {
    const res = await customerCancels()
    expect(await res.json()).toEqual({ status: 'cancellation_requested' })
    expect(store.variants).toEqual(STOCK_AFTER_PAYMENT)
    expect(store.products).toEqual(BEDS_AFTER_PAYMENT)
  })
})

// ───────────────────────── the checkout "cancel" page ─────────────────────────

describe('POST /api/orders/[id]/cancel with onlyIfPending (the checkout cancel page)', () => {
  // What app/checkout/cancel/page.tsx sends as it loads.
  const abandonCheckout = () =>
    customerCancel(
      new NextRequest('http://localhost/api/orders/order_1/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: 'Checkout cancelled by customer', onlyIfPending: true }),
      }),
      { params: Promise.resolve({ id: 'order_1' }) },
    )

  it('cancels the unpaid order and expires its Stripe session', async () => {
    store.order = paidOrder({ status: 'pending' })
    const res = await abandonCheckout()
    expect(await res.json()).toEqual({ status: 'cancelled' })
    expect(store.order?.status).toBe('cancelled')
    expect(store.order?.cancellationReason).toBe('Checkout cancelled by customer')
    expect(stripe.checkout.sessions.expire).toHaveBeenCalledWith('cs_1')
  })

  it.each(['paid', 'processing', 'shipped', 'delivered'])(
    'leaves a %s order alone: reloading that page must not ask to cancel an order that went through',
    async (status) => {
      store.order = paidOrder({ status })
      const res = await abandonCheckout()
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ status })
      expect(store.order?.status).toBe(status)
      expect(store.order?.cancellationReason).toBeNull()
      expect(email.sendAdminCancellationRequestEmail).not.toHaveBeenCalled()
    },
  )

  it('reports an order that is already cancelled as cancelled', async () => {
    store.order = paidOrder({ status: 'cancelled' })
    const res = await abandonCheckout()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'cancelled' })
  })
})
