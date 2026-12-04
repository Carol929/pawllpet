// @vitest-environment node
/**
 * Database side of the set → component stock rules (lib/bundle-stock.ts).
 * Prisma is mocked at the module boundary; nothing here touches a database.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '@/lib/product-types'

const db = vi.hoisted(() => ({
  product: { findMany: vi.fn() },
  productVariant: { findMany: vi.fn() },
}))

vi.mock('@/lib/db', () => ({ prisma: db }))

// Import AFTER mocking
import { destockComponents, loadComponentIndex, resolveBundleOrderItems, withBundleStock } from '@/lib/bundle-stock'
import { allComponentRefs, type ComponentRow } from '@/lib/bundles'

const SET = 'fashion-collar-leash-set'
const collar = { slug: 'fashion-dog-collar', name: 'Fashion Dog Collar' }
const leash = { slug: 'fashion-dog-leash', name: 'Fashion Dog Leash' }

const componentRecords = () => [
  { id: 'col-florida-m', name: 'Florida Medium', stock: 8, product: collar },
  { id: 'col-florida-l', name: 'Florida Large', stock: 8, product: collar },
  { id: 'col-sunrise-m', name: 'Sunrise Medium', stock: 8, product: collar },
  { id: 'col-sunrise-l', name: 'Sunrise Large', stock: 8, product: collar },
  { id: 'col-totem-m', name: 'Totem Medium', stock: 8, product: collar },
  { id: 'leash-totem-xs', name: 'Totem Extra Small', stock: 4, product: leash },
  { id: 'leash-sunrise-m', name: 'Sunrise Medium', stock: 3, product: leash },
  { id: 'leash-florida-m', name: 'Florida Medium', stock: 4, product: leash },
]

const setVariants = [
  { id: 'set-totem', name: 'Totem — M Collar + XS Leash' },
  { id: 'set-sunrise-m', name: 'Sunrise — M Collar + Leash' },
  { id: 'set-sunrise-l', name: 'Sunrise — L Collar + Leash' },
  { id: 'set-florida-m', name: 'Florida — M Collar + Leash' },
  { id: 'set-florida-l', name: 'Florida — L Collar + Leash' },
]

const storefrontProduct = (overrides: Partial<Product>): Product => ({
  id: 'prod_x',
  slug: 'wool-cat-dog-balls',
  name: 'Wool Cat/Dog Balls',
  category: 'toys',
  petType: 'Both',
  price: 4.99,
  rating: 0,
  isNew: false,
  isBestSeller: false,
  isDrop: false,
  isBundle: false,
  image: '/product-placeholder.svg',
  description: '',
  variants: [{ id: 'wool-single', name: 'Single Ball', price: 4.99, stock: 52 }],
  stock: 52,
  ...overrides,
})

beforeEach(() => {
  db.product.findMany.mockReset()
  db.productVariant.findMany.mockReset()
  db.productVariant.findMany.mockResolvedValue(componentRecords())
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('withBundleStock', () => {
  it('does not query anything for a list without a set', async () => {
    const products = [storefrontProduct({})]
    expect(await withBundleStock(products)).toBe(products)
    expect(db.productVariant.findMany).not.toHaveBeenCalled()
  })

  it('replaces a set’s stock with what its components allow, in one query', async () => {
    const set = storefrontProduct({
      id: 'prod_set',
      slug: SET,
      name: 'Fashion Collar + Leash Set',
      isBundle: true,
      // the set's own stock column: must be ignored
      variants: setVariants.map((v) => ({ ...v, price: 54.99, stock: 2 })),
      stock: 10,
    })
    const plain = storefrontProduct({})
    const [resultSet, resultPlain] = await withBundleStock([set, plain])

    expect(db.productVariant.findMany).toHaveBeenCalledTimes(1)
    expect(db.productVariant.findMany.mock.calls[0][0].where).toEqual({
      product: { slug: { in: ['fashion-dog-collar', 'fashion-dog-leash'] } },
    })
    // Totem 4, Sunrise limited by the 3 leashes, Florida 4
    expect(resultSet.variants?.map((v) => v.stock)).toEqual([4, 3, 3, 4, 4])
    expect(resultSet.stock).toBe(11) // 4 + 3 + 4 leashes
    expect(resultPlain).toBe(plain)
  })

  it('shows a set as out of stock, and says so in the logs, when a component is gone', async () => {
    db.productVariant.findMany.mockResolvedValue(componentRecords().filter((r) => r.id !== 'leash-totem-xs'))
    const set = storefrontProduct({
      slug: SET,
      name: 'Fashion Collar + Leash Set',
      isBundle: true,
      variants: [{ id: 'set-totem', name: 'Totem — M Collar + XS Leash', price: 54.99, stock: 4 }],
      stock: 4,
    })
    const [result] = await withBundleStock([set])
    expect(result.variants?.[0].stock).toBe(0)
    expect(result.stock).toBe(0)
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('Totem — M Collar + XS Leash'))
  })
})

describe('resolveBundleOrderItems', () => {
  const setProduct = { id: 'prod_set', slug: SET, name: 'Fashion Collar + Leash Set', variants: setVariants }
  const setLine = { id: 'item_1', productId: 'prod_set', variantId: 'set-sunrise-m', name: 'Fashion Collar + Leash Set - Sunrise — M Collar + Leash' }
  const plainLine = { id: 'item_2', productId: 'prod_toy', variantId: 'wool-single', name: 'Wool Cat/Dog Balls - Single Ball' }

  it('returns the component rows for a set line and leaves ordinary lines out', async () => {
    db.product.findMany.mockResolvedValue([setProduct])
    const lines = await resolveBundleOrderItems([setLine, plainLine])

    expect([...lines.keys()]).toEqual(['item_1'])
    expect(lines.get('item_1')?.map((row) => row.id)).toEqual(['col-sunrise-m', 'leash-sunrise-m'])
    // only mapped sets that are actually in the order are looked up
    expect(db.product.findMany.mock.calls[0][0].where).toEqual({ slug: { in: [SET] }, id: { in: ['prod_set', 'prod_toy'] } })
  })

  it('makes no component query for an order without a set', async () => {
    db.product.findMany.mockResolvedValue([])
    expect((await resolveBundleOrderItems([plainLine])).size).toBe(0)
    expect(db.productVariant.findMany).not.toHaveBeenCalled()
  })

  it('falls back to the name on the order line when the variant row was recreated', async () => {
    db.product.findMany.mockResolvedValue([{ ...setProduct, variants: setVariants.map((v) => ({ ...v, id: `new-${v.id}` })) }])
    const lines = await resolveBundleOrderItems([setLine])
    expect(lines.get('item_1')?.map((row) => row.id)).toEqual(['col-sunrise-m', 'leash-sunrise-m'])
  })

  it('reports a set line it cannot resolve as null rather than dropping it', async () => {
    db.product.findMany.mockResolvedValue([setProduct])
    db.productVariant.findMany.mockResolvedValue(componentRecords().filter((r) => r.id !== 'leash-sunrise-m'))
    const lines = await resolveBundleOrderItems([setLine])
    expect(lines.has('item_1')).toBe(true)
    expect(lines.get('item_1')).toBeNull()
  })
})

describe('loadComponentIndex', () => {
  it('asks for nothing when there is nothing to resolve', async () => {
    expect((await loadComponentIndex([])).size).toBe(0)
    expect(db.productVariant.findMany).not.toHaveBeenCalled()
  })

  it('indexes every row of the component products', async () => {
    expect((await loadComponentIndex(allComponentRefs([SET]))).size).toBe(8)
  })
})

describe('destockComponents', () => {
  /** An in-memory stand-in for the variants table whose $transaction rolls back when the callback throws. */
  function memoryDb(initial: Record<string, number>) {
    const stock = { ...initial }
    const clientFor = (target: Record<string, number>) => ({
      productVariant: {
        updateMany: async ({ where, data }: { where: { id: string; stock: { gte: number } }; data: { stock: { decrement: number } } }) => {
          if ((target[where.id] ?? -1) < where.stock.gte) return { count: 0 }
          target[where.id] -= data.stock.decrement
          return { count: 1 }
        },
      },
    })
    const $transaction = async (fn: (tx: ReturnType<typeof clientFor>) => Promise<void>) => {
      const draft = { ...stock }
      await fn(clientFor(draft))
      Object.assign(stock, draft)
    }
    // Cast: the helper only uses $transaction and tx.productVariant.updateMany.
    return { stock, client: { $transaction } as unknown as Parameters<typeof destockComponents>[2] }
  }

  const component = (id: string, stock: number): ComponentRow => ({ id, slug: 'x', variant: id, stock, label: id })
  const pair = [component('collar', 8), component('leash', 4)]

  it('takes the quantity off every component', async () => {
    const { stock, client } = memoryDb({ collar: 8, leash: 4 })
    expect(await destockComponents(pair, 3, client)).toBe(true)
    expect(stock).toEqual({ collar: 5, leash: 1 })
  })

  it('takes nothing off any component when one of them falls short', async () => {
    // The rows passed in are a snapshot; the table has moved on since.
    const { stock, client } = memoryDb({ collar: 8, leash: 1 })
    expect(await destockComponents(pair, 2, client)).toBe(false)
    expect(stock).toEqual({ collar: 8, leash: 1 })
  })

  it('never drives stock negative', async () => {
    const { stock, client } = memoryDb({ collar: 1, leash: 1 })
    expect(await destockComponents(pair, 1, client)).toBe(true)
    expect(await destockComponents(pair, 1, client)).toBe(false)
    expect(stock).toEqual({ collar: 0, leash: 0 })
  })

  it('lets a database error through instead of calling it an oversell', async () => {
    const client = { $transaction: async () => { throw new Error('connection lost') } } as unknown as Parameters<typeof destockComponents>[2]
    await expect(destockComponents(pair, 1, client)).rejects.toThrow('connection lost')
  })
})
