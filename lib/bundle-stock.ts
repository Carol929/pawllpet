/**
 * Database side of lib/bundles.ts: reading the component rows a set draws on,
 * taking a paid set off their stock, and putting a cancelled one back.
 */

import type { Prisma, PrismaClient } from '@prisma/client'
import { prisma } from '@/lib/db'
import type { Product } from '@/lib/product-types'
import {
  allComponentRefs,
  applyBundleStock,
  bundleSlugs,
  indexComponentRows,
  isBundleSlug,
  resolveComponents,
  variantNameFromOrderLine,
  type ComponentIndex,
  type ComponentRef,
  type ComponentRow,
} from '@/lib/bundles'

type Reader = Pick<PrismaClient, 'product' | 'productVariant'> | Prisma.TransactionClient

/** Current rows of every variant the given components could refer to. */
export async function loadComponentIndex(refs: ComponentRef[], db: Reader = prisma): Promise<ComponentIndex> {
  const slugs = [...new Set(refs.map((ref) => ref.slug))]
  if (slugs.length === 0) return new Map()
  const records = await db.productVariant.findMany({
    where: { product: { slug: { in: slugs } } },
    select: { id: true, name: true, stock: true, product: { select: { slug: true, name: true } } },
  })
  return indexComponentRows(records)
}

// A set that cannot be resolved is hidden from sale, which nobody would notice
// from the storefront alone, so say it in the logs — once per process per set
// variant rather than on every page view.
const reported = new Set<string>()
function reportUnresolved(products: Product[], index: ComponentIndex) {
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      const key = `${product.slug}::${variant.name}`
      if (reported.has(key) || resolveComponents(product.slug, variant.name, index)) continue
      reported.add(key)
      console.error(
        `[bundles] "${product.name} - ${variant.name}" cannot be matched to its component products ` +
          '(check lib/bundles.ts against the variant names in the admin). It is shown as out of stock until fixed.',
      )
    }
  }
}

/**
 * Storefront products with every mapped set's stock replaced by what its
 * components allow. Costs one extra query, and only when the list contains a set.
 */
export async function withBundleStock(products: Product[], db: Reader = prisma): Promise<Product[]> {
  const sets = products.filter((p) => isBundleSlug(p.slug))
  if (sets.length === 0) return products
  const index = await loadComponentIndex(allComponentRefs(sets.map((p) => p.slug)), db)
  reportUnresolved(sets, index)
  return products.map((p) => (isBundleSlug(p.slug) ? applyBundleStock(p, index) : p))
}

type OrderLine = { id: string; productId: string; variantId: string | null; name: string }

/**
 * Which lines of an order are mapped sets, and the rows each one uses up
 * (null when they cannot be resolved). Lines of ordinary products are absent
 * from the result.
 */
export async function resolveBundleOrderItems(items: OrderLine[], db: Reader = prisma): Promise<Map<string, ComponentRow[] | null>> {
  const result = new Map<string, ComponentRow[] | null>()
  const slugs = bundleSlugs()
  if (slugs.length === 0 || items.length === 0) return result

  const sets = await db.product.findMany({
    where: { slug: { in: slugs }, id: { in: [...new Set(items.map((item) => item.productId))] } },
    select: { id: true, slug: true, name: true, variants: { select: { id: true, name: true } } },
  })
  if (sets.length === 0) return result

  const index = await loadComponentIndex(allComponentRefs(sets.map((set) => set.slug)), db)
  for (const item of items) {
    const set = sets.find((candidate) => candidate.id === item.productId)
    if (!set) continue
    // The variant row can be gone by now (the admin form recreates variants on
    // save), so fall back to the variant name checkout wrote into the line.
    const variantName =
      set.variants.find((variant) => variant.id === item.variantId)?.name ?? variantNameFromOrderLine(item.name, set.name)
    result.set(item.id, variantName ? resolveComponents(set.slug, variantName, index) : null)
  }
  return result
}

class InsufficientComponentStock extends Error {}

/**
 * Take `quantity` off every component row, all or nothing. Each decrement is
 * conditional on the row still having enough, so concurrent paid orders cannot
 * drive stock negative; if any row falls short the whole set is rolled back and
 * false is returned.
 */
export async function destockComponents(
  components: ComponentRow[],
  quantity: number,
  db: Pick<PrismaClient, '$transaction'> = prisma,
): Promise<boolean> {
  try {
    await db.$transaction(async (tx) => {
      for (const component of components) {
        const updated = await tx.productVariant.updateMany({
          where: { id: component.id, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        })
        if (updated.count === 0) throw new InsufficientComponentStock(component.label)
      }
    })
    return true
  } catch (err) {
    if (err instanceof InsufficientComponentStock) return false
    throw err
  }
}

/**
 * The other direction, for a cancelled order: put `quantity` back on every
 * component row. Unlike taking a set off the shelf, this is not all or nothing —
 * the collar goes back whether or not the leash row still exists — so a row that
 * has disappeared is reported instead of stopping the rest.
 *
 * Runs on the caller's transaction client, so the increments commit or roll
 * back together with the order's status change.
 */
export async function restockComponents(
  components: ComponentRow[],
  quantity: number,
  db: Pick<Prisma.TransactionClient, 'productVariant'>,
): Promise<{ restored: ComponentRow[]; missing: ComponentRow[] }> {
  const restored: ComponentRow[] = []
  const missing: ComponentRow[] = []
  for (const component of components) {
    const updated = await db.productVariant.updateMany({
      where: { id: component.id },
      data: { stock: { increment: quantity } },
    })
    if (updated.count === 0) missing.push(component)
    else restored.push(component)
  }
  return { restored, missing }
}
