// @vitest-environment node
/**
 * What a customer's own order looks like through GET /api/orders and
 * GET /api/orders/[id]: the fields the account and track-order pages read are
 * there, the internal ones are not. The handlers run against a stand-in for
 * the orders table that honours `select` the way Prisma does — and, like
 * Prisma, hands back every column when there is no `select`.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

type Row = Record<string, unknown>
type Select = Record<string, boolean | { select: Record<string, boolean> }>

const table = vi.hoisted(() => ({ orders: [] as Record<string, unknown>[] }))

const db = vi.hoisted(() => {
  const pick = (row: Record<string, unknown>, select: Record<string, unknown>): Record<string, unknown> => {
    const out: Record<string, unknown> = {}
    for (const [key, want] of Object.entries(select)) {
      if (!want) continue
      const value = row[key]
      if (want === true) out[key] = value
      else if (Array.isArray(value)) out[key] = value.map((child) => pick(child as Record<string, unknown>, (want as { select: Record<string, unknown> }).select))
    }
    return out
  }
  const shape = (row: Record<string, unknown>, args: { select?: Record<string, unknown> }) =>
    args.select ? pick(row, args.select) : structuredClone(row)
  return {
    order: {
      findMany: vi.fn(async (args: { where: { userId: string }; select?: Record<string, unknown> }) =>
        table.orders.filter((row) => row.userId === args.where.userId).map((row) => shape(row, args)),
      ),
      findFirst: vi.fn(async (args: { where: { id: string; userId: string }; select?: Record<string, unknown> }) => {
        const row = table.orders.find((candidate) => candidate.id === args.where.id && candidate.userId === args.where.userId)
        return row ? shape(row, args) : null
      }),
    },
  }
})

vi.mock('@/lib/db', () => ({ prisma: db }))
vi.mock('@/lib/user-auth', () => ({ requireUser: async () => ({ userId: 'user_1' }) }))

// Import AFTER mocking
import { GET as listOrders } from '@/app/api/orders/route'
import { GET as getOrder } from '@/app/api/orders/[id]/route'
import { customerOrderSelect } from '@/lib/customer-order'

const INTERNAL = ['adminNote', 'labelUrl', 'shippoTransactionId', 'shippoRateId', 'stripeSessionId', 'userId']

/** A full row, every column filled in, as the database holds it. */
const fullOrder = (overrides: Row = {}): Row => ({
  id: 'order_1',
  userId: 'user_1',
  status: 'processing',
  total: 20.47,
  subtotal: 9.98,
  shipping: 9.89,
  tax: 0.6,
  discountAmount: 0,
  discountCode: null,
  firstOrderDiscount: 0,
  shippingAddress: { fullName: 'Jane Doe', street: '742 Evergreen Ter', city: 'Arlington', state: 'VA', zip: '22202' },
  stripeSessionId: 'cs_live_a1b2c3',
  trackingNumber: '9400 1000 0000 0000 0000 00',
  carrier: 'usps',
  labelUrl: 'https://deliver.goshippo.com/label-a1b2c3.pdf',
  shippoTransactionId: 'tx_a1b2c3',
  shippoRateId: 'rate_a1b2c3',
  shippedAt: new Date('2026-12-01T15:00:05Z'),
  cancellationReason: null,
  cancellationRequestedAt: null,
  cancelledAt: null,
  deliveredAt: null,
  resolution: null,
  refundAmount: null,
  adminNote: 'Oversold: "Wool Cat/Dog Balls - Single Ball" ×2 — insufficient stock at payment, needs manual restock/refund.',
  createdAt: new Date('2026-12-01T15:00:00Z'),
  updatedAt: new Date('2026-12-01T15:00:05Z'),
  items: [
    { id: 'item_1', orderId: 'order_1', productId: 'prod_wool', variantId: 'wool-single', name: 'Wool Cat/Dog Balls - Single Ball', image: '/wool.jpg', price: 4.99, quantity: 2 },
  ],
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  table.orders = [fullOrder(), fullOrder({ id: 'order_other', userId: 'user_2' })]
})

const list = async () => (await listOrders(new NextRequest('http://localhost/api/orders'))).json() as Promise<Row[]>
const one = (id: string) => getOrder(new NextRequest(`http://localhost/api/orders/${id}`), { params: Promise.resolve({ id }) })

describe('GET /api/orders', () => {
  it('returns the caller’s orders only', async () => {
    const orders = await list()
    expect(orders.map((order) => order.id)).toEqual(['order_1'])
  })

  it('leaves the internal columns out', async () => {
    const [order] = await list()
    for (const field of INTERNAL) expect(order).not.toHaveProperty(field)
    expect(JSON.stringify(order)).not.toContain('Oversold')
    expect(JSON.stringify(order)).not.toContain('goshippo')
  })

  it('still carries everything the account page reads', async () => {
    const [order] = await list()
    expect(order).toMatchObject({
      id: 'order_1',
      status: 'processing',
      total: 20.47,
      createdAt: '2026-12-01T15:00:00.000Z',
      updatedAt: '2026-12-01T15:00:05.000Z',
      trackingNumber: '9400 1000 0000 0000 0000 00',
      deliveredAt: null,
      cancellationReason: null,
      items: [{ id: 'item_1', name: 'Wool Cat/Dog Balls - Single Ball', image: '/wool.jpg', price: 4.99, quantity: 2 }],
    })
  })
})

describe('GET /api/orders/[id]', () => {
  it('leaves the internal columns out', async () => {
    const order = (await (await one('order_1')).json()) as Row
    for (const field of INTERNAL) expect(order).not.toHaveProperty(field)
    expect(JSON.stringify(order)).not.toContain('Oversold')
    expect(JSON.stringify(order)).not.toContain('goshippo')
  })

  it('still carries everything the track-order page reads', async () => {
    const order = (await (await one('order_1')).json()) as Row
    expect(order).toMatchObject({
      id: 'order_1',
      status: 'processing',
      total: 20.47,
      createdAt: '2026-12-01T15:00:00.000Z',
      trackingNumber: '9400 1000 0000 0000 0000 00',
      carrier: 'usps',
      items: [{ id: 'item_1', name: 'Wool Cat/Dog Balls - Single Ball', quantity: 2, price: 4.99 }],
    })
  })

  it('does not find another customer’s order', async () => {
    const res = await one('order_other')
    expect(res.status).toBe(404)
  })
})

describe('customerOrderSelect', () => {
  it('is an allow-list that names no internal column', () => {
    const selected = Object.keys(customerOrderSelect as Select)
    for (const field of INTERNAL) expect(selected).not.toContain(field)
  })

  it('names the order-line columns one by one as well', () => {
    expect(Object.keys(customerOrderSelect.items.select).sort()).toEqual(['id', 'image', 'name', 'price', 'productId', 'quantity', 'variantId'])
  })
})
