import { prisma } from '@/lib/db'
import { withBundleStock } from '@/lib/bundle-stock'
import { ratingsByProduct } from '@/lib/verified-reviews'
export type { Product } from '@/lib/product-types'
import type { Product } from '@/lib/product-types'

function toProductDTO(dbProduct: {
  id: string
  slug: string
  name: string
  subtitle: string | null
  description: string
  petType: string
  price: number
  isNew: boolean
  isBestSeller: boolean
  isDrop: boolean
  isBundle: boolean
  stock: number
  compareAtPrice: number | null
  brand: string | null
  material: string | null
  weight: number | null
  category: { name: string; slug: string }
  categories?: { name: string; slug: string }[]
  images: { url: string }[]
  variants: { id?: string; name?: string; price: number; stock?: number; imageIndex?: number | null }[]
}): Product {
  // Use minimum variant price when base price is 0
  const displayPrice = dbProduct.price > 0
    ? dbProduct.price
    : dbProduct.variants.length > 0
      ? Math.min(...dbProduct.variants.map(v => v.price))
      : dbProduct.price

  // Effective stock: if product has variants, sum variant stock (variant stock is the source of truth for variants).
  // Otherwise use base product stock.
  const variantStockTotal = dbProduct.variants.reduce(
    (sum, v) => sum + (typeof v.stock === 'number' ? v.stock : 0),
    0
  )
  const effectiveStock = dbProduct.variants.length > 0
    ? variantStockTotal
    : dbProduct.stock

  return {
    id: dbProduct.id,
    slug: dbProduct.slug,
    name: dbProduct.name,
    subtitle: dbProduct.subtitle || undefined,
    category: dbProduct.category.slug,
    categories: dbProduct.categories?.map(c => c.slug),
    petType: dbProduct.petType as 'Dog' | 'Cat' | 'Both',
    price: displayPrice,
    // Filled in by forStorefront() from buyers' reviews. The products.rating
    // column is deliberately not read here.
    rating: 0,
    isNew: dbProduct.isNew,
    isBestSeller: dbProduct.isBestSeller,
    isDrop: dbProduct.isDrop,
    isBundle: dbProduct.isBundle,
    image: dbProduct.images[0]?.url || '/product-placeholder.svg',
    description: dbProduct.description,
    images: dbProduct.images.map(img => img.url),
    variants: dbProduct.variants.filter(v => v.id && v.name) as Product['variants'],
    stock: effectiveStock,
    compareAtPrice: dbProduct.compareAtPrice,
    brand: dbProduct.brand,
    material: dbProduct.material,
    weight: dbProduct.weight,
  }
}

// Full include — for product detail pages
const fullInclude = {
  category: true,
  images: { orderBy: { sortOrder: 'asc' as const } },
  variants: { orderBy: { sortOrder: 'asc' as const } },
}

// Light include — for product lists (first image + variant price/stock).
// Variants MUST be ordered by sortOrder here too: cart items store a positional
// `variantIndex` chosen against the detail page (which orders by sortOrder), and
// the cart/checkout pages resolve that index against this list response. Ordering
// by price here instead would map the index to the wrong variant — charging and
// shipping a different option than the customer picked.
const listInclude = {
  category: { select: { name: true, slug: true } },
  images: { take: 1, orderBy: { sortOrder: 'asc' as const } },
  variants: { select: { id: true, name: true, price: true, stock: true }, orderBy: { sortOrder: 'asc' as const } },
}

/**
 * The two things a product row cannot say on its own, read side by side:
 * - a set assembled from other products (lib/bundles.ts) has no stock of its
 *   own, so its stock is what its components allow;
 * - the rating is the average of the reviews written by customers who bought
 *   the product (lib/reviews.ts), 0 when there are none.
 */
async function forStorefront(products: Product[]): Promise<Product[]> {
  const [stocked, ratings] = await Promise.all([
    withBundleStock(products),
    // A rating is decoration; failing to read one must not take the shop down.
    ratingsByProduct(products.map((product) => product.id)).catch((err) => {
      console.error('[reviews] could not read ratings, showing none:', err)
      return new Map<string, { average: number }>()
    }),
  ])
  return stocked.map((product) => ({ ...product, rating: ratings.get(product.id)?.average ?? 0 }))
}

export async function getProducts(filters?: {
  search?: string
  category?: string
  petType?: string
  isNew?: boolean
  isBestSeller?: boolean
  isDrop?: boolean
  isBundle?: boolean
  limit?: number
  sortBy?: string
  minPrice?: number
  maxPrice?: number
  page?: number
  pageSize?: number
  ids?: string[] // Fetch specific products by ID
  full?: boolean // Use full include (for detail pages)
}): Promise<{ products: Product[]; total: number }> {
  const where: Record<string, unknown> = { status: 'live' }
  const andConditions: Record<string, unknown>[] = []

  if (filters?.ids?.length) {
    where.id = { in: filters.ids }
  }
  if (filters?.search) {
    where.name = { contains: filters.search, mode: 'insensitive' }
  }
  if (filters?.category) {
    andConditions.push({
      OR: [
        { category: { slug: filters.category } },
        { categories: { some: { slug: filters.category } } },
      ],
    })
  }
  if (filters?.petType) {
    const pt = filters.petType.charAt(0).toUpperCase() + filters.petType.slice(1).toLowerCase()
    andConditions.push({ OR: [{ petType: pt }, { petType: 'Both' }] })
  }
  if (andConditions.length > 0) {
    where.AND = andConditions
  }
  if (filters?.isNew) where.isNew = true
  if (filters?.isBestSeller) where.isBestSeller = true
  if (filters?.isDrop) where.isDrop = true
  if (filters?.isBundle) where.isBundle = true
  if (filters?.minPrice !== undefined || filters?.maxPrice !== undefined) {
    where.price = {
      ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
    }
  }

  let orderBy: Record<string, string> = { createdAt: 'desc' }
  switch (filters?.sortBy) {
    case 'price_asc': orderBy = { price: 'asc' }; break
    case 'price_desc': orderBy = { price: 'desc' }; break
    case 'newest': orderBy = { createdAt: 'desc' }; break
    case 'name': orderBy = { name: 'asc' }; break
  }

  const pageSize = filters?.limit || filters?.pageSize || undefined
  const skip = filters?.page && pageSize ? (filters.page - 1) * pageSize : undefined
  const needsCount = filters?.page || filters?.pageSize // Only count when paginating

  const include = filters?.full ? fullInclude : listInclude

  // "Top rated" cannot be sorted by the database: the rating shoppers see is
  // worked out from buyers' reviews, not read from a column. So read every
  // match (newest first, which is how ties stay ordered), rate them, then sort
  // and page here. The catalog is a few dozen products.
  if (filters?.sortBy === 'rating') {
    const matches = await prisma.product.findMany({ where, include, orderBy: { createdAt: 'desc' } })
    const rated = (await forStorefront(matches.map(toProductDTO))).sort((a, b) => b.rating - a.rating)
    const start = skip ?? 0
    const page = pageSize ? rated.slice(start, start + pageSize) : rated
    return { products: page, total: needsCount ? rated.length : page.length }
  }

  const findPromise = prisma.product.findMany({
    where,
    include,
    orderBy,
    take: pageSize,
    skip,
  })

  if (needsCount) {
    const [products, total] = await Promise.all([findPromise, prisma.product.count({ where })])
    return { products: await forStorefront(products.map(toProductDTO)), total }
  }

  const products = await findPromise
  return { products: await forStorefront(products.map(toProductDTO)), total: products.length }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const product = await prisma.product.findFirst({
    where: { slug, status: 'live' },
    include: fullInclude,
  })

  return product ? (await forStorefront([toProductDTO(product)]))[0] : null
}

export async function getProductById(id: string): Promise<Product | null> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: fullInclude,
  })

  return product ? (await forStorefront([toProductDTO(product)]))[0] : null
}

export async function getCategories() {
  return prisma.category.findMany({ orderBy: { name: 'asc' } })
}

/** Categories that currently have at least one live product (primary or tagged). */
export async function getCategoriesWithProducts() {
  return prisma.category.findMany({
    where: {
      OR: [
        { products: { some: { status: 'live' } } },
        { taggedProducts: { some: { status: 'live' } } },
      ],
    },
    orderBy: { name: 'asc' },
  })
}

export type ProductFilters = NonNullable<Parameters<typeof getProducts>[0]>

// Static data (blogPosts) lives in lib/static-data.ts; collections in lib/collections.ts
// to avoid pulling Prisma into client bundles
