import { describe, it, expect } from 'vitest'
import { filtersFromParams, filtersFromRecord } from '@/lib/product-filters'
import {
  SHOP_PAGE_SIZE,
  isSectionedMode,
  readShopQuery,
  shopListParams,
  shopPetAllParams,
  shopSectionParams,
} from '@/lib/shop-params'
import { productsKey } from '@/lib/use-products'

const fromRecord = (record: Record<string, string>) => readShopQuery((key) => record[key])

// ═══════════════════════════════════════════════════════════
// /shop URL → query. The server page and the client component
// both go through these, so the list rendered into the HTML is
// the list the browser would have fetched.
// ═══════════════════════════════════════════════════════════
describe('readShopQuery()', () => {
  it('defaults to the first page, newest first, no filters', () => {
    expect(fromRecord({})).toEqual({ q: '', pet: '', cat: '', sort: 'newest', minP: '', maxP: '', page: 1 })
  })

  it('reads every supported param', () => {
    expect(fromRecord({ q: 'leash', pet: 'dog', category: 'toys', sort: 'price_asc', minPrice: '5', maxPrice: '20', page: '3' })).toEqual({
      q: 'leash', pet: 'dog', cat: 'toys', sort: 'price_asc', minP: '5', maxP: '20', page: 3,
    })
  })

  it('falls back to page 1 for junk page values', () => {
    expect(fromRecord({ page: 'abc' }).page).toBe(1)
    expect(fromRecord({ page: '0' }).page).toBe(1)
    expect(fromRecord({ page: '-4' }).page).toBe(1)
  })

  it('treats null and undefined lookups as absent', () => {
    expect(readShopQuery(() => null).sort).toBe('newest')
    expect(readShopQuery(() => undefined).page).toBe(1)
  })
})

describe('isSectionedMode()', () => {
  it('is on when browsing by pet only', () => {
    expect(isSectionedMode(fromRecord({ pet: 'dog' }))).toBe(true)
    expect(isSectionedMode(fromRecord({ pet: 'cat', sort: 'name' }))).toBe(true)
  })

  it('is off with a category, a search, or no pet', () => {
    expect(isSectionedMode(fromRecord({}))).toBe(false)
    expect(isSectionedMode(fromRecord({ pet: 'dog', category: 'toys' }))).toBe(false)
    expect(isSectionedMode(fromRecord({ pet: 'dog', q: 'ball' }))).toBe(false)
  })
})

describe('list / section params', () => {
  it('always paginates and only sends the filters that are set', () => {
    expect(shopListParams(fromRecord({}))).toEqual({ pageSize: String(SHOP_PAGE_SIZE), page: '1', sort: 'newest' })
    expect(shopListParams(fromRecord({ q: 'ball', category: 'toys', minPrice: '5', page: '2' }))).toEqual({
      pageSize: String(SHOP_PAGE_SIZE), page: '2', search: 'ball', category: 'toys', sort: 'newest', minPrice: '5',
    })
  })

  it('builds the per-category and whole-pet queries for sectioned mode', () => {
    const query = fromRecord({ pet: 'cat', sort: 'price_desc' })
    expect(shopSectionParams(query, 'toys')).toEqual({ petType: 'cat', category: 'toys', pageSize: '8', sort: 'price_desc' })
    expect(shopPetAllParams(query)).toEqual({ petType: 'cat', pageSize: '50', sort: 'price_desc' })
  })
})

// ═══════════════════════════════════════════════════════════
// Query params → getProducts() filters (shared by /api/products
// and the server-rendered pages)
// ═══════════════════════════════════════════════════════════
describe('filtersFromParams()', () => {
  it('returns no filters for no params', () => {
    expect(filtersFromRecord({})).toEqual({})
  })

  it('maps list params exactly as the API route did', () => {
    expect(filtersFromRecord({ pageSize: '12', page: '2', search: 'ball', category: 'toys', petType: 'dog', sort: 'price_asc', minPrice: '4.5', maxPrice: '20' })).toEqual({
      pageSize: 12, page: 2, search: 'ball', category: 'toys', petType: 'dog', sortBy: 'price_asc', minPrice: 4.5, maxPrice: 20,
    })
  })

  it('only turns flags on for the literal string "true"', () => {
    expect(filtersFromRecord({ isNew: 'true', isBestSeller: 'true', isDrop: 'true', isBundle: 'true' })).toEqual({
      isNew: true, isBestSeller: true, isDrop: true, isBundle: true,
    })
    expect(filtersFromRecord({ isNew: '1', isBundle: 'false' })).toEqual({})
  })

  it('splits ids and drops empties', () => {
    expect(filtersFromRecord({ ids: 'a,,b,' }).ids).toEqual(['a', 'b'])
  })

  it('accepts a URLSearchParams-style getter', () => {
    const sp = new URLSearchParams('limit=4&isNew=true')
    expect(filtersFromParams((key) => sp.get(key))).toEqual({ limit: 4, isNew: true })
  })

  it('a page rendered on the server asks for the same list the browser would', () => {
    const params = shopListParams(fromRecord({ pet: 'dog', category: 'toys', page: '2' }))
    const viaUrl = new URLSearchParams(params)
    expect(filtersFromRecord(params)).toEqual(filtersFromParams((key) => viaUrl.get(key)))
  })
})

describe('productsKey()', () => {
  it('ignores key order, so server- and client-built params compare equal', () => {
    expect(productsKey({ page: '1', pageSize: '12', sort: 'newest' })).toBe(productsKey({ sort: 'newest', pageSize: '12', page: '1' }))
  })

  it('distinguishes different values and missing params', () => {
    expect(productsKey({ page: '1' })).not.toBe(productsKey({ page: '2' }))
    expect(productsKey({ limit: '20' })).not.toBe(productsKey({ limit: '20', petType: 'Dog' }))
    expect(productsKey(undefined)).toBe(productsKey({}))
  })
})
