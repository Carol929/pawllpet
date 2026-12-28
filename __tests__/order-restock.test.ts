// @vitest-environment node
/**
 * The rules for putting a cancelled order's items back in stock
 * (lib/order-restock.ts). Prisma is mocked at the module boundary; the writes
 * run against a small in-memory stand-in for the stock columns.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  product: { findMany: vi.fn() },
  productVariant: { findMany: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))

// Import AFTER mocking
import {
  applyRestock,
  cancellationNote,
  decideRestock,
  hadStockTroubleAtPayment,
  hasShipped,
  paymentStockNote,
  planRestock,
  restockNote,
  type OrderSnapshot,
  type RestockItem,
  type RestockStep,
} from '@/lib/order-restock'
import { restockComponents } from '@/lib/bundle-stock'
import type { ComponentRow } from '@/lib/bundles'

const paid = (overrides: Partial<OrderSnapshot> = {}): OrderSnapshot => ({
  status: 'paid',
  total: 30,
  shippedAt: null,
  deliveredAt: null,
  trackingNumber: null,
  cancelledAt: null,
  adminNote: null,
  ...overrides,
})

const someDay = new Date('2026-12-01T15:00:00Z')

describe('decideRestock', () => {
  it('puts a paid, unshipped order back when it is refunded in full', () => {
    expect(decideRestock(paid(), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'restock' })
  })

  it('puts it back when no money moves here — the goods are on the shelf either way', () => {
    // e.g. the refund was already made in the Stripe dashboard
    expect(decideRestock(paid(), { resolution: 'other', refundAmount: 0 })).toEqual({ action: 'restock' })
    expect(decideRestock(paid(), {})).toEqual({ action: 'restock' })
  })

  it('treats a cancellation request on an unshipped order like any other unshipped order', () => {
    expect(decideRestock(paid({ status: 'cancellation_requested' }), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'restock' })
    expect(decideRestock(paid({ status: 'processing' }), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'restock' })
  })

  it('does nothing for an order that was never paid: its stock never came off', () => {
    expect(decideRestock(paid({ status: 'pending' }), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'none' })
    expect(decideRestock(paid({ status: 'cancelled' }), {})).toEqual({ action: 'none' })
    // even with shipping data on it
    expect(decideRestock(paid({ status: 'pending', trackingNumber: '9400' }), {})).toEqual({ action: 'none' })
  })

  it.each<[string, Partial<OrderSnapshot>]>([
    ['marked shipped', { status: 'shipped' }],
    ['marked delivered', { status: 'delivered' }],
    ['a label was bought at payment (Shippo)', { status: 'processing', shippedAt: someDay }],
    ['a cancellation request on an order that has a tracking number', { status: 'cancellation_requested', trackingNumber: '9400 1000 0000' }],
    ['a cancellation request on a delivered order', { status: 'cancellation_requested', deliveredAt: someDay }],
    ['a cancellation request on an order shipped without a tracking number', { status: 'cancellation_requested', shippedAt: someDay }],
  ])('leaves stock alone once the goods may have left: %s', (_label, overrides) => {
    expect(decideRestock(paid(overrides), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'keep', reason: 'shipped' })
  })

  it('does not count a blank tracking number as shipped', () => {
    expect(hasShipped(paid({ trackingNumber: '   ' }))).toBe(false)
    expect(hasShipped(paid({ trackingNumber: '' }))).toBe(false)
    expect(hasShipped(paid())).toBe(false)
  })

  it('leaves stock alone on a partial refund', () => {
    expect(decideRestock(paid(), { resolution: 'partial_50', refundAmount: 15 })).toEqual({ action: 'keep', reason: 'partial_refund' })
    expect(decideRestock(paid(), { resolution: 'other', refundAmount: 29.98 })).toEqual({ action: 'keep', reason: 'partial_refund' })
  })

  it('counts a refund of the whole total as full, to the cent', () => {
    expect(decideRestock(paid({ total: 29.99 }), { resolution: 'other', refundAmount: 29.99 })).toEqual({ action: 'restock' })
    // 0.1 + 0.2 style float noise must not turn a full refund into a partial one
    expect(decideRestock(paid({ total: 0.1 + 0.2 }), { resolution: 'other', refundAmount: 0.3 })).toEqual({ action: 'restock' })
  })

  it('leaves stock alone when a replacement is being sent', () => {
    expect(decideRestock(paid(), { resolution: 'reship', refundAmount: 0 })).toEqual({ action: 'keep', reason: 'reship' })
  })

  it('leaves stock alone when payment recorded a stock problem', () => {
    const notes = [
      paymentStockNote.oversold('Wool Cat/Dog Balls - Single Ball', 2),
      paymentStockNote.componentOversold('Fashion Collar + Leash Set - Sunrise — M Collar + Leash', 1, 'Fashion Dog Collar - Sunrise Medium + Fashion Dog Leash - Sunrise Medium'),
      paymentStockNote.setUnmatched('Fashion Collar + Leash Set - Sunrise — M Collar + Leash', 1),
      paymentStockNote.setsUnchecked(),
      paymentStockNote.updateFailed('Wool Cat/Dog Balls - Single Ball', 2),
    ]
    for (const adminNote of notes) {
      expect(decideRestock(paid({ adminNote }), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'keep', reason: 'payment_stock_issue' })
    }
  })

  it('does not restock an order a second time after it was cancelled and reopened', () => {
    expect(decideRestock(paid({ cancelledAt: someDay }), { resolution: 'full_refund', refundAmount: 30 })).toEqual({ action: 'keep', reason: 'cancelled_before' })
  })
})

describe('decideRestock when the admin says where the goods are', () => {
  const putBack = { action: 'restock', byChoice: true }
  const leave = { action: 'keep', reason: 'admin_choice' }

  it('puts the items back on the admin’s word, whatever the order looks like', () => {
    // a label was bought at payment but the parcel never left the desk
    expect(decideRestock(paid({ status: 'processing', shippedAt: someDay, trackingNumber: '9400' }), { resolution: 'full_refund', refundAmount: 30, restock: true })).toEqual(putBack)
    // a return that is already back, cancelled with a partial refund
    expect(decideRestock(paid({ status: 'delivered', deliveredAt: someDay }), { resolution: 'partial_50', refundAmount: 15, restock: true })).toEqual(putBack)
    expect(decideRestock(paid(), { resolution: 'reship', refundAmount: 0, restock: true })).toEqual(putBack)
  })

  it('leaves stock alone on the admin’s word, even for an order that never shipped', () => {
    expect(decideRestock(paid(), { resolution: 'full_refund', refundAmount: 30, restock: false })).toEqual(leave)
  })

  it('cannot put back stock that never came off or already went back', () => {
    expect(decideRestock(paid({ status: 'pending' }), { restock: true })).toEqual({ action: 'none' })
    expect(decideRestock(paid({ cancelledAt: someDay }), { restock: true })).toEqual({ action: 'keep', reason: 'cancelled_before' })
    expect(decideRestock(paid({ adminNote: paymentStockNote.oversold('A', 1) }), { restock: true })).toEqual({ action: 'keep', reason: 'payment_stock_issue' })
  })
})

describe('hadStockTroubleAtPayment', () => {
  it('recognises every stock note the payment webhook writes, also inside a longer note', () => {
    const notes = [
      paymentStockNote.oversold('A', 1),
      paymentStockNote.componentOversold('A', 1, 'B + C'),
      paymentStockNote.setUnmatched('A', 1),
      paymentStockNote.setsUnchecked(),
      paymentStockNote.updateFailed('A', 1),
    ]
    for (const note of notes) {
      expect(hadStockTroubleAtPayment(note)).toBe(true)
      expect(hadStockTroubleAtPayment(`${note} | Shippo label purchase failed: timeout`)).toBe(true)
    }
  })

  it('ignores notes that are not about stock', () => {
    expect(hadStockTroubleAtPayment(null)).toBe(false)
    expect(hadStockTroubleAtPayment('')).toBe(false)
    expect(hadStockTroubleAtPayment('Shippo label purchase failed: timeout')).toBe(false)
    expect(hadStockTroubleAtPayment('Customer asked us to hold the parcel until Friday.')).toBe(false)
  })

  it('does not mistake the note a cancellation leaves for a payment problem', () => {
    const items: RestockItem[] = [{ id: 'i1', productId: 'p1', variantId: 'v1', name: 'Wool Cat/Dog Balls - Single Ball', quantity: 2 }]
    const reasons = ['shipped', 'partial_refund', 'reship', 'payment_stock_issue', 'cancelled_before', 'admin_choice', 'lookup_failed'] as const
    for (const reason of reasons) {
      expect(hadStockTroubleAtPayment(restockNote({ action: 'keep', reason }, items, null))).toBe(false)
    }
    expect(hadStockTroubleAtPayment(restockNote({ action: 'restock' }, items, { restored: ['2 × A'], skipped: ['1 × B (this variant no longer exists)'] }))).toBe(false)
  })
})

// ───────────────────────── planning ─────────────────────────

const SET = 'fashion-collar-leash-set'
const collar = { slug: 'fashion-dog-collar', name: 'Fashion Dog Collar' }
const leash = { slug: 'fashion-dog-leash', name: 'Fashion Dog Leash' }
const componentRecords = () => [
  { id: 'col-sunrise-m', name: 'Sunrise Medium', stock: 7, product: collar },
  { id: 'leash-sunrise-m', name: 'Sunrise Medium', stock: 3, product: leash },
]
const setProduct = {
  id: 'prod_set',
  slug: SET,
  name: 'Fashion Collar + Leash Set',
  variants: [{ id: 'set-sunrise-m', name: 'Sunrise — M Collar + Leash' }],
}

const woolLine: RestockItem = { id: 'item_wool', productId: 'prod_wool', variantId: 'wool-single', name: 'Wool Cat/Dog Balls - Single Ball', quantity: 2 }
const bedLine: RestockItem = { id: 'item_bed', productId: 'prod_bed', variantId: null, name: 'Calming Cat & Dog Bed', quantity: 1 }
const setLine: RestockItem = { id: 'item_set', productId: 'prod_set', variantId: 'set-sunrise-m', name: 'Fashion Collar + Leash Set - Sunrise — M Collar + Leash', quantity: 1 }

beforeEach(() => {
  db.product.findMany.mockReset()
  db.productVariant.findMany.mockReset()
  db.product.findMany.mockResolvedValue([setProduct])
  db.productVariant.findMany.mockResolvedValue(componentRecords())
})

describe('planRestock', () => {
  it('sends each line back to where payment took it from', async () => {
    const steps = await planRestock([woolLine, bedLine, setLine])
    expect(steps.map((step) => step.kind)).toEqual(['variant', 'product', 'components'])
    expect(steps[0]).toMatchObject({ kind: 'variant', variantId: 'wool-single' })
    const set = steps[2]
    expect(set.kind === 'components' && set.components.map((row) => row.id)).toEqual(['col-sunrise-m', 'leash-sunrise-m'])
  })

  it('marks a set it cannot match instead of guessing or falling back to the set’s own row', async () => {
    db.productVariant.findMany.mockResolvedValue(componentRecords().filter((row) => row.id !== 'leash-sunrise-m'))
    const steps = await planRestock([setLine, woolLine])
    expect(steps.map((step) => step.kind)).toEqual(['unresolved_set', 'variant'])
  })

  it('still finds a set’s components when the set’s variant rows were recreated since the order', async () => {
    db.product.findMany.mockResolvedValue([{ ...setProduct, variants: [{ id: 'new-id', name: 'Sunrise — M Collar + Leash' }] }])
    const [step] = await planRestock([setLine])
    expect(step.kind).toBe('components')
  })
})

// ───────────────────────── writing ─────────────────────────

/** In-memory stock columns. A row that is not listed does not exist. */
function memoryStock(variants: Record<string, number>, products: Record<string, number> = {}) {
  const table = (rows: Record<string, number>) => ({
    updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: { stock: { increment: number } } }) => {
      if (!(where.id in rows)) return { count: 0 }
      rows[where.id] += data.stock.increment
      return { count: 1 }
    }),
  })
  const tx = { productVariant: table(variants), product: table(products) }
  // Cast: applyRestock only uses the two updateMany calls.
  return { variants, products, tx: tx as unknown as Parameters<typeof applyRestock>[1] }
}

const component = (id: string, label: string): ComponentRow => ({ id, slug: 'x', variant: id, stock: 0, label })

describe('applyRestock', () => {
  it('adds the quantity back to the variant row, the product row, or both rows of a set', async () => {
    const { variants, products, tx } = memoryStock({ 'wool-single': 50, 'col-sunrise-m': 7, 'leash-sunrise-m': 3 }, { prod_bed: 9 })
    const steps: RestockStep[] = [
      { kind: 'variant', item: woolLine, variantId: 'wool-single' },
      { kind: 'product', item: bedLine },
      {
        kind: 'components',
        item: { ...setLine, quantity: 2 },
        components: [component('col-sunrise-m', 'Fashion Dog Collar - Sunrise Medium'), component('leash-sunrise-m', 'Fashion Dog Leash - Sunrise Medium')],
      },
    ]
    const outcome = await applyRestock(steps, tx)

    expect(variants).toEqual({ 'wool-single': 52, 'col-sunrise-m': 9, 'leash-sunrise-m': 5 })
    expect(products).toEqual({ prod_bed: 10 })
    expect(outcome).toEqual({
      restored: [
        '2 × Wool Cat/Dog Balls - Single Ball',
        '1 × Calming Cat & Dog Bed',
        '2 × Fashion Dog Collar - Sunrise Medium',
        '2 × Fashion Dog Leash - Sunrise Medium',
      ],
      skipped: [],
    })
  })

  it('skips a line whose variant row is gone, and says so, without touching anything else', async () => {
    // The admin form recreated the product's variants: the old id no longer exists.
    const { variants, products, tx } = memoryStock({ 'wool-single-NEW': 50 }, { prod_bed: 9 })
    const outcome = await applyRestock(
      [
        { kind: 'variant', item: woolLine, variantId: 'wool-single' },
        { kind: 'product', item: bedLine },
      ],
      tx,
    )
    expect(variants).toEqual({ 'wool-single-NEW': 50 })
    expect(products).toEqual({ prod_bed: 10 })
    expect(outcome.restored).toEqual(['1 × Calming Cat & Dog Bed'])
    expect(outcome.skipped).toEqual(['2 × Wool Cat/Dog Balls - Single Ball (this variant no longer exists)'])
  })

  it('skips a product that no longer exists', async () => {
    const { tx } = memoryStock({}, {})
    const outcome = await applyRestock([{ kind: 'product', item: bedLine }], tx)
    expect(outcome).toEqual({ restored: [], skipped: ['1 × Calming Cat & Dog Bed (this product no longer exists)'] })
  })

  it('writes nothing for a set that could not be matched', async () => {
    const { variants, tx } = memoryStock({ 'col-sunrise-m': 7, 'leash-sunrise-m': 3, 'set-sunrise-m': 99 })
    const outcome = await applyRestock([{ kind: 'unresolved_set', item: setLine }], tx)
    expect(variants).toEqual({ 'col-sunrise-m': 7, 'leash-sunrise-m': 3, 'set-sunrise-m': 99 })
    expect(outcome.restored).toEqual([])
    expect(outcome.skipped).toEqual(['1 × Fashion Collar + Leash Set - Sunrise — M Collar + Leash (the set could not be matched to its component products)'])
  })
})

describe('restockComponents', () => {
  it('puts the quantity back on every component row', async () => {
    const { variants, tx } = memoryStock({ collar: 5, leash: 1 })
    const result = await restockComponents([component('collar', 'Collar'), component('leash', 'Leash')], 3, tx)
    expect(variants).toEqual({ collar: 8, leash: 4 })
    expect(result.restored.map((row) => row.id)).toEqual(['collar', 'leash'])
    expect(result.missing).toEqual([])
  })

  it('still returns the collar when the leash row has disappeared, and reports the leash', async () => {
    const { variants, tx } = memoryStock({ collar: 5 })
    const result = await restockComponents([component('collar', 'Collar'), component('leash', 'Leash')], 1, tx)
    expect(variants).toEqual({ collar: 6 })
    expect(result.restored.map((row) => row.id)).toEqual(['collar'])
    expect(result.missing.map((row) => row.id)).toEqual(['leash'])
  })
})

// ───────────────────────── the admin note ─────────────────────────

describe('restockNote', () => {
  const items = [woolLine, bedLine]

  it('says nothing when nothing came off the shelf in the first place', () => {
    expect(restockNote({ action: 'none' }, items, null)).toBeNull()
  })

  it('lists what went back', () => {
    expect(restockNote({ action: 'restock' }, items, { restored: ['2 × Wool Cat/Dog Balls - Single Ball', '1 × Calming Cat & Dog Bed'], skipped: [] })).toBe(
      'Stock put back: 2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed.',
    )
  })

  it('lists what did not go back, so it can be added by hand', () => {
    expect(
      restockNote({ action: 'restock' }, items, {
        restored: ['1 × Calming Cat & Dog Bed'],
        skipped: ['2 × Wool Cat/Dog Balls - Single Ball (this variant no longer exists)'],
      }),
    ).toBe(
      'Stock put back: 1 × Calming Cat & Dog Bed. Stock NOT put back, add it by hand: 2 × Wool Cat/Dog Balls - Single Ball (this variant no longer exists).',
    )
  })

  it('says when either outcome was the admin’s choice', () => {
    expect(restockNote({ action: 'restock', byChoice: true }, items, { restored: ['1 × Calming Cat & Dog Bed'], skipped: [] })).toBe(
      'Stock put back (chosen when cancelling): 1 × Calming Cat & Dog Bed.',
    )
    expect(restockNote({ action: 'keep', reason: 'admin_choice' }, items, null)).toBe(
      'Stock left as it is, as chosen when cancelling (2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed).',
    )
  })

  it('names every item when stock is left alone, with the reason', () => {
    const note = restockNote({ action: 'keep', reason: 'shipped' }, items, null)
    expect(note).toContain('Stock NOT put back automatically: the order had shipped or already had a shipping label')
    expect(note).toContain('add them back by hand: 2 × Wool Cat/Dog Balls - Single Ball; 1 × Calming Cat & Dog Bed.')
    expect(restockNote({ action: 'keep', reason: 'partial_refund' }, items, null)).toContain('partial refund')
    expect(restockNote({ action: 'keep', reason: 'reship' }, items, null)).toContain('a replacement is being sent')
    expect(restockNote({ action: 'keep', reason: 'payment_stock_issue' }, items, null)).toContain('Check each item by hand')
    expect(restockNote({ action: 'keep', reason: 'cancelled_before' }, items, null)).toContain('already been cancelled once before')
    expect(restockNote({ action: 'keep', reason: 'lookup_failed' }, items, null)).toContain('could not be looked up')
  })

  it('stays a note, not an essay, on a very large order', () => {
    const many: RestockItem[] = Array.from({ length: 80 }, (_, i) => ({ ...woolLine, id: `i${i}`, name: `Wool Cat/Dog Balls - Colour number ${i}` }))
    const note = restockNote({ action: 'keep', reason: 'shipped' }, many, null) ?? ''
    expect(note.length).toBeLessThanOrEqual(700)
    expect(note.endsWith('…')).toBe(true)
  })
})

describe('cancellationNote', () => {
  const oversold = paymentStockNote.oversold('Wool Cat/Dog Balls - Single Ball', 2)

  it('keeps what was on the order, then what the customer was told, then the stock line', () => {
    expect(cancellationNote(oversold, ' Sorry about that! ', 'Stock put back: 1 × A.')).toBe(
      `${oversold}\nMessage to the customer: Sorry about that!\nStock put back: 1 × A.`,
    )
  })

  it('does not lose the existing note when nothing is written for the customer', () => {
    expect(cancellationNote(oversold, null, 'Stock put back: 1 × A.')).toBe(`${oversold}\nStock put back: 1 × A.`)
    expect(cancellationNote(oversold, '   ', null)).toBe(oversold)
  })

  it('marks the customer’s message so the lines around it are not mistaken for something they saw', () => {
    expect(cancellationNote(null, 'Refunded in full.', null)).toBe('Message to the customer: Refunded in full.')
  })

  it('copes with every part missing', () => {
    expect(cancellationNote(null, null, 'Stock put back: 1 × A.')).toBe('Stock put back: 1 × A.')
    expect(cancellationNote(null, null, null)).toBeNull()
    expect(cancellationNote('  ', undefined, null)).toBeNull()
  })

  it('shortens an overlong message in the stored copy instead of growing without limit', () => {
    const note = cancellationNote('Shippo label purchase failed: timeout', 'x'.repeat(5000), 'Stock put back: 1 × A.') ?? ''
    const [kept, sent, stock] = note.split('\n')
    expect(kept).toBe('Shippo label purchase failed: timeout')
    expect(sent.length).toBe(700)
    expect(sent.startsWith('Message to the customer: xxx')).toBe(true)
    expect(sent.endsWith('…')).toBe(true)
    expect(stock).toBe('Stock put back: 1 × A.')
  })

  it('keeps a payment note of the length the webhook writes (900 characters) whole', () => {
    const long = 'n'.repeat(900)
    expect(cancellationNote(long, null, null)).toBe(long)
    expect((cancellationNote('n'.repeat(1200), null, null) ?? '').length).toBe(900)
  })
})
