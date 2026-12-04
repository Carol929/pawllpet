import { describe, expect, it } from 'vitest'
import type { Product } from '@/lib/product-types'
import {
  BUNDLE_COMPONENTS,
  allComponentRefs,
  applyBundleStock,
  bundleTotalStock,
  bundleVariantStock,
  componentRefsFor,
  findComponentShortage,
  indexComponentRows,
  isBundleSlug,
  resolveComponents,
  sellableFrom,
  variantNameFromOrderLine,
} from '@/lib/bundles'

// ═══════════════════════════════════════════════════════════
// Sets assembled from other products. The collar + leash set
// used to have its own stock numbers, and a paid set came off
// those instead of the collar and the leash — so the set and the
// single items could oversell each other.
// ═══════════════════════════════════════════════════════════

const SET = 'fashion-collar-leash-set'
const collar = { slug: 'fashion-dog-collar', name: 'Fashion Dog Collar' }
const leash = { slug: 'fashion-dog-leash', name: 'Fashion Dog Leash' }

/** The component rows as they stood in production on 2026-12-03: 8 of each collar, 4 of each leash. */
function rows(overrides: Record<string, number> = {}) {
  const row = (id: string, product: typeof collar, name: string, stock: number) => ({
    id,
    name,
    stock: overrides[id] ?? stock,
    product,
  })
  return [
    row('col-florida-m', collar, 'Florida Medium', 8),
    row('col-florida-l', collar, 'Florida Large', 8),
    row('col-sunrise-m', collar, 'Sunrise Medium', 8),
    row('col-sunrise-l', collar, 'Sunrise Large', 8),
    row('col-totem-m', collar, 'Totem Medium', 8),
    row('leash-totem-xs', leash, 'Totem Extra Small', 4),
    row('leash-sunrise-m', leash, 'Sunrise Medium', 4),
    row('leash-florida-m', leash, 'Florida Medium', 4),
  ]
}

const SET_VARIANTS = [
  'Totem — M Collar + XS Leash',
  'Sunrise — M Collar + Leash',
  'Sunrise — L Collar + Leash',
  'Florida — M Collar + Leash',
  'Florida — L Collar + Leash',
]

describe('the set → component table', () => {
  it('covers the five variants of the collar + leash set', () => {
    expect(Object.keys(BUNDLE_COMPONENTS[SET])).toEqual(SET_VARIANTS)
  })

  it('gives every set variant one collar and one leash, never another set', () => {
    for (const [slug, variants] of Object.entries(BUNDLE_COMPONENTS)) {
      for (const [name, refs] of Object.entries(variants)) {
        expect(refs.length, `${slug} / ${name}`).toBeGreaterThan(0)
        refs.forEach((ref) => expect(isBundleSlug(ref.slug), `${name} → ${ref.slug}`).toBe(false))
      }
    }
    for (const refs of Object.values(BUNDLE_COMPONENTS[SET])) {
      expect(refs.map((ref) => ref.slug)).toEqual(['fashion-dog-collar', 'fashion-dog-leash'])
    }
  })

  it('pairs each pattern and size with the matching rows', () => {
    expect(componentRefsFor(SET, 'Totem — M Collar + XS Leash')).toEqual([
      { slug: 'fashion-dog-collar', variant: 'Totem Medium' },
      { slug: 'fashion-dog-leash', variant: 'Totem Extra Small' },
    ])
    expect(componentRefsFor(SET, 'Sunrise — L Collar + Leash')).toEqual([
      { slug: 'fashion-dog-collar', variant: 'Sunrise Large' },
      { slug: 'fashion-dog-leash', variant: 'Sunrise Medium' },
    ])
  })

  it('matches names ignoring case and stray whitespace, and nothing looser', () => {
    expect(componentRefsFor(SET, '  sunrise —  M collar + leash ')).not.toBeNull()
    expect(componentRefsFor(SET, 'Sunrise - M Collar + Leash')).toBeNull() // hyphen is not the em dash
    expect(componentRefsFor(SET, 'Sunrise — XL Collar + Leash')).toBeNull()
  })

  it('only knows mapped sets', () => {
    expect(isBundleSlug(SET)).toBe(true)
    expect(isBundleSlug('fashion-dog-collar')).toBe(false)
    expect(isBundleSlug(undefined)).toBe(false)
    expect(isBundleSlug('constructor')).toBe(false)
    expect(componentRefsFor('fashion-dog-collar', 'Totem Medium')).toBeNull()
  })

  it('lists each component once', () => {
    expect(allComponentRefs([SET])).toHaveLength(8) // 5 collars + 3 leashes
    expect(allComponentRefs(['fashion-dog-collar'])).toEqual([])
  })
})

describe('what a set variant can sell', () => {
  it('is the scarcer of its two components', () => {
    const index = indexComponentRows(rows())
    SET_VARIANTS.forEach((name) => expect(bundleVariantStock(SET, name, index)).toBe(4))
    expect(bundleVariantStock(SET, 'Sunrise — M Collar + Leash', indexComponentRows(rows({ 'col-sunrise-m': 1 })))).toBe(1)
  })

  it('drops for both sizes when the leash they share sells', () => {
    const index = indexComponentRows(rows({ 'leash-sunrise-m': 1 }))
    expect(bundleVariantStock(SET, 'Sunrise — M Collar + Leash', index)).toBe(1)
    expect(bundleVariantStock(SET, 'Sunrise — L Collar + Leash', index)).toBe(1)
    expect(bundleVariantStock(SET, 'Florida — M Collar + Leash', index)).toBe(4)
  })

  it('is zero when a component is sold out', () => {
    const index = indexComponentRows(rows({ 'leash-totem-xs': 0 }))
    expect(bundleVariantStock(SET, 'Totem — M Collar + XS Leash', index)).toBe(0)
  })

  it('fails closed when a component cannot be found', () => {
    const renamed = rows().map((r) => (r.id === 'leash-florida-m' ? { ...r, name: 'Florida M' } : r))
    const index = indexComponentRows(renamed)
    expect(resolveComponents(SET, 'Florida — M Collar + Leash', index)).toBeNull()
    expect(bundleVariantStock(SET, 'Florida — M Collar + Leash', index)).toBe(0)
    expect(bundleVariantStock(SET, 'Florida — L Collar + Leash', index)).toBe(0)
    expect(bundleVariantStock(SET, 'Sunrise — M Collar + Leash', index)).toBe(4)
    expect(sellableFrom(null)).toBe(0)
  })

  it('fails closed when a component name is ambiguous', () => {
    const duplicated = [...rows(), { id: 'col-totem-m-2', name: 'Totem Medium', stock: 50, product: collar }]
    expect(bundleVariantStock(SET, 'Totem — M Collar + XS Leash', indexComponentRows(duplicated))).toBe(0)
  })

  it('fails closed for a set variant that is not in the table', () => {
    expect(bundleVariantStock(SET, 'Totem — L Collar + XS Leash', indexComponentRows(rows()))).toBe(0)
  })
})

describe('the product-level number for a set', () => {
  it('is 12, not the 20 the variants add up to: M and L share a leash', () => {
    expect(bundleTotalStock(SET, SET_VARIANTS, indexComponentRows(rows()))).toBe(12)
  })

  it('follows the leashes down', () => {
    expect(bundleTotalStock(SET, SET_VARIANTS, indexComponentRows(rows({ 'leash-sunrise-m': 0 })))).toBe(8)
  })

  it('is zero when nothing resolves', () => {
    expect(bundleTotalStock(SET, SET_VARIANTS, new Map())).toBe(0)
  })
})

describe('applyBundleStock', () => {
  const product = (overrides: Partial<Product>): Product => ({
    id: 'p1',
    slug: SET,
    name: 'Fashion Collar + Leash Set',
    category: 'accessories',
    petType: 'Dog',
    price: 54.99,
    rating: 0,
    isNew: false,
    isBestSeller: false,
    isDrop: false,
    isBundle: true,
    image: '/product-placeholder.svg',
    description: '',
    // The set's own stock column says 99: it must not survive.
    variants: SET_VARIANTS.map((name, i) => ({ id: `set-${i}`, name, price: 54.99, stock: 99 })),
    stock: 495,
    ...overrides,
  })

  it('replaces the set’s own numbers with what the components allow', () => {
    const result = applyBundleStock(product({}), indexComponentRows(rows({ 'leash-totem-xs': 2 })))
    expect(result.variants?.map((v) => v.stock)).toEqual([2, 4, 4, 4, 4])
    expect(result.stock).toBe(10)
  })

  it('leaves every other product exactly as it was', () => {
    const plain = product({ slug: 'fashion-dog-collar', isBundle: false })
    expect(applyBundleStock(plain, indexComponentRows(rows()))).toBe(plain)
  })
})

describe('combined demand across a cart', () => {
  const index = indexComponentRows(rows())
  const set = (name: string, quantity: number) => ({ quantity, variantId: `set:${name}`, components: resolveComponents(SET, name, index) })

  it('passes when the lines fit together', () => {
    expect(findComponentShortage([set('Sunrise — M Collar + Leash', 2), set('Sunrise — L Collar + Leash', 2)])).toBeNull()
  })

  it('catches two sets that share one leash', () => {
    const shortage = findComponentShortage([set('Sunrise — M Collar + Leash', 3), set('Sunrise — L Collar + Leash', 2)])
    expect(shortage?.row.id).toBe('leash-sunrise-m')
    expect(shortage?.needed).toBe(5)
  })

  it('counts the same leash bought on its own', () => {
    const lines = [
      set('Sunrise — M Collar + Leash', 2),
      set('Sunrise — L Collar + Leash', 2),
      { quantity: 1, variantId: 'leash-sunrise-m' },
    ]
    const shortage = findComponentShortage(lines)
    expect(shortage?.row.label).toBe('Fashion Dog Leash - Sunrise Medium')
    expect(shortage?.needed).toBe(5)
  })

  it('ignores lines that no set in the cart draws on', () => {
    expect(findComponentShortage([{ quantity: 99, variantId: 'some-other-variant' }])).toBeNull()
    expect(findComponentShortage([set('Totem — M Collar + XS Leash', 1), { quantity: 50, variantId: 'col-florida-l' }])).toBeNull()
  })
})

describe('variantNameFromOrderLine', () => {
  it('recovers the variant from the name checkout stores on the order line', () => {
    expect(variantNameFromOrderLine('Fashion Collar + Leash Set - Sunrise — M Collar + Leash', 'Fashion Collar + Leash Set')).toBe(
      'Sunrise — M Collar + Leash',
    )
    expect(variantNameFromOrderLine('Something else', 'Fashion Collar + Leash Set')).toBeNull()
  })
})
