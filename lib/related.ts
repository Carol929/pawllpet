import type { Product } from '@/lib/product-types'
import { readVariantOptions } from '@/lib/variant-options'

/** Pattern names a product comes in ("Totem", "Sunrise"…), if any. */
function patterns(p: Product): Set<string> {
  const options = readVariantOptions((p.variants ?? []).map((v) => v.name))
  return new Set(options.labels[0] === 'pattern' ? options.parts.map((part) => part[0].toLowerCase()) : [])
}

/**
 * What to show under "goes well with": items in the same patterns first (a
 * collar's matching leash), then the same category. Never something for the
 * other animal, and never something sold out.
 */
export function relatedProducts(item: Product, all: Product[], limit: number = 4): Product[] {
  const mine = patterns(item)
  const score = (p: Product) =>
    ([...patterns(p)].some((name) => mine.has(name)) ? 4 : 0) + (p.category === item.category ? 1 : 0)
  return all
    .filter((p) => p.id !== item.id && p.stock !== 0)
    .filter((p) => p.petType === 'Both' || item.petType === 'Both' || p.petType === item.petType)
    .map((p, i) => ({ p, i, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map(({ p }) => p)
}
