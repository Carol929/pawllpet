/**
 * Sets that are assembled from other listed products.
 *
 * A set has no stock of its own: one "Sunrise — M Collar + Leash" is one
 * Sunrise Medium collar plus one Sunrise Medium leash taken off the shelf. So
 * what can be sold is what its components allow, and a paid set has to come
 * off the components' stock — otherwise the set and the single items oversell
 * each other. The stock column on a set's own variant rows is ignored.
 *
 * The table is keyed on product slug + variant name, not on variant ids: the
 * admin product form deletes and recreates every variant row on save, so ids
 * change whenever anyone edits a product. Names only change when someone
 * renames a variant on purpose. If a name here stops matching, the set variant
 * is treated as out of stock (see resolveComponents) — it never falls back to
 * the set's own stock column.
 *
 * A product flagged isBundle that is NOT listed here behaves like any other
 * product (its own stock). Add an entry for every set built from other
 * products.
 *
 * Pure data + functions (no Prisma, no React).
 */

import type { Product } from '@/lib/product-types'

export type ComponentRef = { slug: string; variant: string }

const COLLAR = 'fashion-dog-collar'
const LEASH = 'fashion-dog-leash'

/** set slug → set variant name → the product variants one unit of it uses up */
export const BUNDLE_COMPONENTS: Record<string, Record<string, ComponentRef[]>> = {
  'fashion-collar-leash-set': {
    'Totem — M Collar + XS Leash': [
      { slug: COLLAR, variant: 'Totem Medium' },
      { slug: LEASH, variant: 'Totem Extra Small' },
    ],
    'Sunrise — M Collar + Leash': [
      { slug: COLLAR, variant: 'Sunrise Medium' },
      { slug: LEASH, variant: 'Sunrise Medium' },
    ],
    'Sunrise — L Collar + Leash': [
      { slug: COLLAR, variant: 'Sunrise Large' },
      { slug: LEASH, variant: 'Sunrise Medium' },
    ],
    'Florida — M Collar + Leash': [
      { slug: COLLAR, variant: 'Florida Medium' },
      { slug: LEASH, variant: 'Florida Medium' },
    ],
    'Florida — L Collar + Leash': [
      { slug: COLLAR, variant: 'Florida Large' },
      { slug: LEASH, variant: 'Florida Medium' },
    ],
  },
}

/** Names are compared ignoring case and stray whitespace, nothing else. */
const normalize = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()

export const componentKey = (slug: string, variant: string) => `${slug}::${normalize(variant)}`

export function isBundleSlug(slug: string | null | undefined): boolean {
  return !!slug && Object.prototype.hasOwnProperty.call(BUNDLE_COMPONENTS, slug)
}

export function bundleSlugs(): string[] {
  return Object.keys(BUNDLE_COMPONENTS)
}

/** What one unit of a set variant uses up, or null when the variant is not in the table. */
export function componentRefsFor(slug: string, variantName: string): ComponentRef[] | null {
  if (!isBundleSlug(slug)) return null
  const wanted = normalize(variantName)
  const entry = Object.entries(BUNDLE_COMPONENTS[slug]).find(([name]) => normalize(name) === wanted)
  return entry && entry[1].length > 0 ? entry[1] : null
}

/** Every component the given sets can draw on, without duplicates. */
export function allComponentRefs(slugs: string[]): ComponentRef[] {
  const seen = new Map<string, ComponentRef>()
  for (const slug of slugs) {
    if (!isBundleSlug(slug)) continue
    for (const refs of Object.values(BUNDLE_COMPONENTS[slug])) {
      for (const ref of refs) seen.set(componentKey(ref.slug, ref.variant), ref)
    }
  }
  return [...seen.values()]
}

/** A component's variant row as it stands in the database. */
export type ComponentRow = { id: string; slug: string; variant: string; stock: number; label: string }

export type ComponentIndex = Map<string, ComponentRow>

type VariantRecord = { id: string; name: string; stock: number; product: { slug: string; name: string } }

/**
 * Index variant rows by product slug + variant name. A name that occurs twice
 * under one product is ambiguous, so it is left out — the set that needs it
 * then resolves to nothing and is treated as out of stock.
 */
export function indexComponentRows(records: VariantRecord[]): ComponentIndex {
  const index: ComponentIndex = new Map()
  const ambiguous = new Set<string>()
  for (const record of records) {
    const key = componentKey(record.product.slug, record.name)
    if (index.has(key) || ambiguous.has(key)) {
      index.delete(key)
      ambiguous.add(key)
      continue
    }
    index.set(key, {
      id: record.id,
      slug: record.product.slug,
      variant: record.name,
      stock: record.stock,
      label: `${record.product.name} - ${record.name}`,
    })
  }
  return index
}

/**
 * The rows one unit of a set variant uses up. Null when the variant is not in
 * the table or any of its components cannot be found: callers must treat that
 * as "cannot be sold", never as "use the set's own stock".
 */
export function resolveComponents(slug: string, variantName: string, index: ComponentIndex): ComponentRow[] | null {
  const refs = componentRefsFor(slug, variantName)
  if (!refs) return null
  const rows: ComponentRow[] = []
  for (const ref of refs) {
    const row = index.get(componentKey(ref.slug, ref.variant))
    if (!row) return null
    rows.push(row)
  }
  return rows
}

/** How many units the component rows allow: the scarcest one decides. */
export function sellableFrom(components: ComponentRow[] | null): number {
  if (!components || components.length === 0) return 0
  return Math.max(0, Math.min(...components.map((c) => c.stock)))
}

/** Units of one set variant that can be sold. 0 when it cannot be resolved. */
export function bundleVariantStock(slug: string, variantName: string, index: ComponentIndex): number {
  return sellableFrom(resolveComponents(slug, variantName, index))
}

/**
 * How many units of the whole set can be sold, for the product-level number.
 *
 * Adding up the variants overstates it when variants share a component (the
 * Sunrise M and L sets both need the one Sunrise leash). Every set takes one
 * variant from each component product, so the set as a whole is also capped by
 * how many units of each component product its variants can draw on in total.
 */
export function bundleTotalStock(slug: string, variantNames: string[], index: ComponentIndex): number {
  const resolved = variantNames
    .map((name) => resolveComponents(slug, name, index))
    .filter((rows): rows is ComponentRow[] => rows !== null)
  if (resolved.length === 0) return 0

  let total = resolved.reduce((sum, rows) => sum + sellableFrom(rows), 0)
  const inEverySet = [...new Set(resolved[0].map((row) => row.slug))].filter((componentSlug) =>
    resolved.every((rows) => rows.some((row) => row.slug === componentSlug)),
  )
  for (const componentSlug of inEverySet) {
    const rows = new Map<string, ComponentRow>()
    for (const row of resolved.flat()) if (row.slug === componentSlug) rows.set(row.id, row)
    const available = [...rows.values()].reduce((sum, row) => sum + Math.max(0, row.stock), 0)
    total = Math.min(total, available)
  }
  return total
}

/** A storefront product with its set stock replaced by what the components allow. */
export function applyBundleStock(product: Product, index: ComponentIndex): Product {
  if (!isBundleSlug(product.slug)) return product
  const variants = (product.variants ?? []).map((v) => ({ ...v, stock: bundleVariantStock(product.slug, v.name, index) }))
  return {
    ...product,
    variants,
    stock: bundleTotalStock(product.slug, variants.map((v) => v.name), index),
  }
}

/** One cart line as the stock check sees it. `components` is set for set lines only. */
export type StockLine = { quantity: number; variantId?: string; components?: ComponentRow[] | null }

/**
 * Several cart lines can draw on the same component row: two sets that share a
 * leash, or a set plus the leash bought on its own. Returns the first row the
 * whole cart needs more of than there is, or null when everything fits.
 */
export function findComponentShortage(lines: StockLine[]): { row: ComponentRow; needed: number } | null {
  const demand = new Map<string, { row: ComponentRow; needed: number }>()
  for (const line of lines) {
    for (const row of line.components ?? []) {
      const entry = demand.get(row.id) ?? { row, needed: 0 }
      entry.needed += line.quantity
      demand.set(row.id, entry)
    }
  }
  // A component bought on its own in the same cart counts against the same row.
  for (const line of lines) {
    if (line.components !== undefined || !line.variantId) continue
    const entry = demand.get(line.variantId)
    if (entry) entry.needed += line.quantity
  }
  for (const entry of demand.values()) {
    if (entry.needed > entry.row.stock) return entry
  }
  return null
}

/** The variant part of an order line name, which checkout writes as `${product.name} - ${variant.name}`. */
export function variantNameFromOrderLine(lineName: string, productName: string): string | null {
  const prefix = `${productName} - `
  return lineName.startsWith(prefix) ? lineName.slice(prefix.length) : null
}
