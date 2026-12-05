// @vitest-environment node
/**
 * The collar + leash set at the two places stock is enforced: POST /api/checkout
 * (can this cart be sold?) and the Stripe webhook (take a paid order off the
 * shelf). The handlers are exercised directly; the database, Stripe, the
 * shipping provider, the email sender and auth are mocked at the module boundary.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), update: vi.fn() },
  product: { findMany: vi.fn(), updateMany: vi.fn() },
  productVariant: { findMany: vi.fn(), updateMany: vi.fn() },
  order: { count: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn() },
  $transaction: vi.fn(),
}))
const txUpdateMany = vi.hoisted(() => vi.fn())
const stripe = vi.hoisted(() => ({
  customers: { update: vi.fn(), create: vi.fn() },
  checkout: { sessions: { create: vi.fn(), retrieve: vi.fn() } },
  webhooks: { constructEvent: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/stripe', () => ({ getStripe: () => stripe }))
vi.mock('@/lib/user-auth', () => ({ requireUser: async () => ({ userId: 'user_1' }) }))
vi.mock('@/lib/shipping', () => ({
  validateRateId: vi.fn(),
  purchaseLabel: vi.fn(),
  getCarrierTrackingUrl: () => 'https://tracking.test/1',
}))
vi.mock('@/lib/email', () => ({
  sendOrderConfirmationEmail: vi.fn(),
  sendAdminOrderNotificationEmail: vi.fn(),
  sendShippingNotificationEmail: vi.fn(),
}))

// Import AFTER mocking
import { POST as checkoutPOST } from '@/app/api/checkout/route'
import { POST as webhookPOST } from '@/app/api/webhook/stripe/route'
import { hadStockTroubleAtPayment } from '@/lib/order-restock'

const SET_SLUG = 'fashion-collar-leash-set'
const SET_NAME = 'Fashion Collar + Leash Set'

// Catalog rows as the checkout query returns them. The set's own stock column
// says 99 everywhere: if any check or decrement used it, these tests would pass
// carts they must reject.
const setProduct = {
  id: 'prod_set',
  slug: SET_SLUG,
  name: SET_NAME,
  price: 0,
  stock: 0,
  weight: 0.37,
  length: null,
  width: null,
  height: null,
  images: [],
  variants: [
    { id: 'set-totem', name: 'Totem — M Collar + XS Leash', price: 54.99, stock: 99 },
    { id: 'set-sunrise-m', name: 'Sunrise — M Collar + Leash', price: 54.99, stock: 99 },
    { id: 'set-sunrise-l', name: 'Sunrise — L Collar + Leash', price: 58.99, stock: 99 },
  ],
}
const leashProduct = {
  id: 'prod_leash',
  slug: 'fashion-dog-leash',
  name: 'Fashion Dog Leash',
  price: 0,
  stock: 0,
  weight: 0.24,
  length: null,
  width: null,
  height: null,
  images: [],
  variants: [
    { id: 'leash-totem-xs', name: 'Totem Extra Small', price: 23.99, stock: 4 },
    { id: 'leash-sunrise-m', name: 'Sunrise Medium', price: 26.99, stock: 4 },
  ],
}
const woolProduct = {
  id: 'prod_wool',
  slug: 'wool-cat-dog-balls',
  name: 'Wool Cat/Dog Balls',
  price: 4.99,
  stock: 0,
  weight: 0.03,
  length: null,
  width: null,
  height: null,
  images: [],
  variants: [{ id: 'wool-single', name: 'Single Ball', price: 4.99, stock: 3 }],
}
const catalog = [setProduct, leashProduct, woolProduct]

const collar = { slug: 'fashion-dog-collar', name: 'Fashion Dog Collar' }
const leash = { slug: 'fashion-dog-leash', name: 'Fashion Dog Leash' }
const componentRecords = () => [
  { id: 'col-sunrise-m', name: 'Sunrise Medium', stock: 8, product: collar },
  { id: 'col-sunrise-l', name: 'Sunrise Large', stock: 8, product: collar },
  { id: 'col-totem-m', name: 'Totem Medium', stock: 8, product: collar },
  { id: 'leash-totem-xs', name: 'Totem Extra Small', stock: 4, product: leash },
  { id: 'leash-sunrise-m', name: 'Sunrise Medium', stock: 4, product: leash },
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})

  db.user.findUnique.mockResolvedValue({ email: 'jane@example.com', fullName: 'Jane Doe', stripeCustomerId: 'cus_1' })
  // Serves both readers: checkout (by id, live) and the webhook (mapped sets in the order).
  db.product.findMany.mockImplementation(async ({ where }: { where: { id: { in: string[] }; slug?: { in: string[] } } }) =>
    catalog.filter((p) => where.id.in.includes(p.id) && (!where.slug || where.slug.in.includes(p.slug))),
  )
  db.productVariant.findMany.mockResolvedValue(componentRecords())
  db.productVariant.updateMany.mockResolvedValue({ count: 1 })
  db.product.updateMany.mockResolvedValue({ count: 1 })
  txUpdateMany.mockResolvedValue({ count: 1 })
  db.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => fn({ productVariant: { updateMany: txUpdateMany } }))
  db.order.count.mockResolvedValue(1)
  db.order.create.mockResolvedValue({ id: 'order_1' })
  db.order.updateMany.mockResolvedValue({ count: 1 })
  stripe.checkout.sessions.create.mockResolvedValue({ id: 'cs_1', url: 'https://stripe.test/pay' })
})

// ───────────────────────── checkout ─────────────────────────

const address = { fullName: 'Jane Doe', street: '742 Evergreen Ter', city: 'Arlington', state: 'VA', zip: '22202' }

function checkout(items: { productId: string; variantId?: string; quantity: number }[]) {
  return checkoutPOST(
    new NextRequest('http://localhost/api/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ items, shippingAddress: address, shippingRateId: 'legacy:standard' }),
    }),
  )
}

describe('POST /api/checkout with a set in the cart', () => {
  it('sells a set its components can cover', async () => {
    const res = await checkout([{ productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 4 }])
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ url: 'https://stripe.test/pay' })
    // the order line is still the set, not its parts
    expect(db.order.create.mock.calls[0][0].data.items.create).toEqual([
      expect.objectContaining({ productId: 'prod_set', variantId: 'set-sunrise-m', name: `${SET_NAME} - Sunrise — M Collar + Leash`, quantity: 4 }),
    ])
  })

  it('refuses more sets than the scarcer component allows, whatever the set’s own stock column says', async () => {
    const res = await checkout([{ productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 5 }])
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe(`${SET_NAME} - Sunrise — M Collar + Leash only has 4 in stock`)
    expect(db.order.create).not.toHaveBeenCalled()
  })

  it('refuses two sizes of a set that together need more of the shared leash than there is', async () => {
    const res = await checkout([
      { productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 3 },
      { productId: 'prod_set', variantId: 'set-sunrise-l', quantity: 2 },
    ])
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe(
      'Your cart needs 5 of Fashion Dog Leash - Sunrise Medium, but only 4 are in stock. Please reduce the quantity.',
    )
    expect(db.order.create).not.toHaveBeenCalled()
  })

  it('counts the leash bought on its own against the same row', async () => {
    const res = await checkout([
      { productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 2 },
      { productId: 'prod_set', variantId: 'set-sunrise-l', quantity: 2 },
      { productId: 'prod_leash', variantId: 'leash-sunrise-m', quantity: 1 },
    ])
    expect(res.status).toBe(400)
    expect((await res.json()).error).toContain('needs 5 of Fashion Dog Leash - Sunrise Medium')
  })

  it('allows a set and its leash together when the row covers both', async () => {
    const res = await checkout([
      { productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 2 },
      { productId: 'prod_leash', variantId: 'leash-sunrise-m', quantity: 2 },
    ])
    expect(res.status).toBe(200)
  })

  it('fails closed when a component cannot be matched', async () => {
    db.productVariant.findMany.mockResolvedValue(componentRecords().filter((r) => r.id !== 'leash-sunrise-m'))
    const res = await checkout([{ productId: 'prod_set', variantId: 'set-sunrise-m', quantity: 1 }])
    expect(res.status).toBe(400)
    expect((await res.json()).error).toBe(`${SET_NAME} - Sunrise — M Collar + Leash only has 0 in stock`)
  })
})

describe('POST /api/checkout without a set in the cart', () => {
  it('checks an ordinary variant against its own stock, with no extra query', async () => {
    const ok = await checkout([{ productId: 'prod_wool', variantId: 'wool-single', quantity: 3 }])
    expect(ok.status).toBe(200)

    const tooMany = await checkout([{ productId: 'prod_wool', variantId: 'wool-single', quantity: 4 }])
    expect(tooMany.status).toBe(400)
    expect((await tooMany.json()).error).toBe('Wool Cat/Dog Balls - Single Ball only has 3 in stock')

    expect(db.productVariant.findMany).not.toHaveBeenCalled()
  })

  it('still sells a leash on its own from its own row', async () => {
    const res = await checkout([{ productId: 'prod_leash', variantId: 'leash-sunrise-m', quantity: 4 }])
    expect(res.status).toBe(200)
    expect(db.productVariant.findMany).not.toHaveBeenCalled()
  })
})

// ───────────────────────── webhook ─────────────────────────

const setLine = { id: 'item_set', productId: 'prod_set', variantId: 'set-sunrise-m', name: `${SET_NAME} - Sunrise — M Collar + Leash`, price: 54.99, quantity: 2 }
const woolLine = { id: 'item_wool', productId: 'prod_wool', variantId: 'wool-single', name: 'Wool Cat/Dog Balls - Single Ball', price: 4.99, quantity: 1 }

function paidOrder(items: unknown[]) {
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test'
  stripe.webhooks.constructEvent.mockReturnValue({
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_1', payment_status: 'paid', metadata: { orderId: 'order_1' } } },
  })
  stripe.checkout.sessions.retrieve.mockResolvedValue({ amount_total: 11497, total_details: { amount_discount: 0, amount_tax: 0 } })
  db.order.update.mockResolvedValue({
    id: 'order_1',
    userId: 'user_1',
    items,
    subtotal: 114.97,
    shipping: 0,
    tax: 0,
    discountAmount: 0,
    discountCode: null,
    total: 114.97,
    shippingAddress: {},
    carrier: null,
  })
  return webhookPOST(
    new NextRequest('http://localhost/api/webhook/stripe', { method: 'POST', headers: { 'stripe-signature': 'sig' }, body: '{}' }),
  )
}

const decrementedIds = (mock: typeof txUpdateMany) => mock.mock.calls.map(([args]) => args.where.id)
const adminNote = () => db.order.update.mock.calls.map(([args]) => args.data.adminNote).find(Boolean) as string | undefined

describe('Stripe webhook: a paid order with a set', () => {
  it('takes the set off its collar and leash rows, never off the set’s own row', async () => {
    const res = await paidOrder([setLine, woolLine])
    expect(res.status).toBe(200)

    expect(decrementedIds(txUpdateMany)).toEqual(['col-sunrise-m', 'leash-sunrise-m'])
    for (const [args] of txUpdateMany.mock.calls) {
      expect(args.where.stock).toEqual({ gte: 2 })
      expect(args.data).toEqual({ stock: { decrement: 2 } })
    }
    // the ordinary line is handled exactly as before
    expect(db.productVariant.updateMany.mock.calls.map(([args]) => args.where.id)).toEqual(['wool-single'])
    expect([...decrementedIds(txUpdateMany), ...db.productVariant.updateMany.mock.calls.map(([args]) => args.where.id)]).not.toContain('set-sunrise-m')
    expect(adminNote()).toBeUndefined()
  })

  it('flags the order when a component ran out between checkout and payment', async () => {
    txUpdateMany.mockImplementation(async ({ where }: { where: { id: string } }) => ({ count: where.id === 'leash-sunrise-m' ? 0 : 1 }))
    await paidOrder([setLine])
    expect(adminNote()).toContain('Oversold')
    expect(adminNote()).toContain('Fashion Dog Leash - Sunrise Medium')
    // ...in words a later cancellation recognises, so it will not "put back" this set
    expect(hadStockTroubleAtPayment(adminNote())).toBe(true)
  })

  it('flags the order, and adjusts nothing, when the set cannot be matched to its components', async () => {
    db.productVariant.findMany.mockResolvedValue(componentRecords().filter((r) => r.id !== 'leash-sunrise-m'))
    await paidOrder([setLine])
    expect(txUpdateMany).not.toHaveBeenCalled()
    expect(db.productVariant.updateMany).not.toHaveBeenCalled()
    expect(adminNote()).toContain('could not be matched to its component products')
    expect(hadStockTroubleAtPayment(adminNote())).toBe(true)
  })

  it('still finds the components when the set’s variant rows were recreated after checkout', async () => {
    db.product.findMany.mockResolvedValue([{ ...setProduct, variants: setProduct.variants.map((v) => ({ ...v, id: `new-${v.id}` })) }])
    await paidOrder([setLine])
    expect(decrementedIds(txUpdateMany)).toEqual(['col-sunrise-m', 'leash-sunrise-m'])
  })

  it('does nothing on a duplicate delivery', async () => {
    db.order.updateMany.mockResolvedValue({ count: 0 })
    const res = await paidOrder([setLine])
    expect(res.status).toBe(200)
    expect(db.product.findMany).not.toHaveBeenCalled()
    expect(txUpdateMany).not.toHaveBeenCalled()
    expect(db.productVariant.updateMany).not.toHaveBeenCalled()
  })
})

describe('Stripe webhook: a paid order without a set', () => {
  it('decrements the variant row as before', async () => {
    await paidOrder([woolLine])
    expect(db.productVariant.updateMany).toHaveBeenCalledWith({
      where: { id: 'wool-single', stock: { gte: 1 } },
      data: { stock: { decrement: 1 } },
    })
    expect(db.$transaction).not.toHaveBeenCalled()
    expect(db.productVariant.findMany).not.toHaveBeenCalled()
    expect(adminNote()).toBeUndefined()
  })

  // The three ways a line can fail to come off the shelf. Each must leave a
  // note that cancelling the order later recognises (lib/order-restock.ts):
  // otherwise the cancellation would add back stock that was never taken.
  it('flags the order when the variant ran out between checkout and payment', async () => {
    db.productVariant.updateMany.mockResolvedValue({ count: 0 })
    await paidOrder([woolLine])
    expect(adminNote()).toContain('Oversold: "Wool Cat/Dog Balls - Single Ball" ×1')
    expect(hadStockTroubleAtPayment(adminNote())).toBe(true)
  })

  it('flags the order when the stock write itself fails, and still confirms the payment', async () => {
    db.productVariant.updateMany.mockRejectedValueOnce(new Error('connection lost'))
    const res = await paidOrder([woolLine])
    expect(res.status).toBe(200)
    expect(adminNote()).toContain('Stock for "Wool Cat/Dog Balls - Single Ball" ×1 could not be updated at payment')
    expect(hadStockTroubleAtPayment(adminNote())).toBe(true)
  })

  it('flags the order when it could not be checked for sets', async () => {
    db.product.findMany.mockRejectedValueOnce(new Error('connection lost'))
    await paidOrder([woolLine])
    expect(adminNote()).toContain('Could not check whether this order contains a set')
    expect(hadStockTroubleAtPayment(adminNote())).toBe(true)
  })
})
