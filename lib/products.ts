import { prisma } from '@/lib/db'
import { withBundleStock } from '@/lib/bundle-stock'
import { activeSale, salePrice, type Sale } from '@/lib/sale'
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
}, sale: Sale | null): Product {
  // Use minimum variant price when base price is 0
  const regularPrice = dbProduct.price > 0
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
    price: salePrice(regularPrice, sale),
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
    // During a sale each option carries its own regular price: options of one
    // product can cost different amounts, so one crossed-out price will not do.
    variants: dbProduct.variants
      .filter(v => v.id && v.name)
      .map(v => (sale ? { ...v, price: salePrice(v.price, sale), compareAtPrice: v.price } : v)) as Product['variants'],
    stock: effectiveStock,
    // The price the sale is taken off, so the crossed-out price is one we really charge.
    compareAtPrice: sale ? regularPrice : dbProduct.compareAtPrice,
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

// Light include — for product lists (first two images — the second is the hover
// photo on product cards — plus variant price/stock).
// Variants MUST be ordered by sortOrder here too: cart items store a positional
// `variantIndex` chosen against the detail page (which orders by sortOrder), and
// the cart/checkout pages resolve that index against this list response. Ordering
// by price here instead would map the index to the wrong variant — charging and
// shipping a different option than the customer picked.
const listInclude = {
  category: { select: { name: true, slug: true } },
  images: { take: 2, orderBy: { sortOrder: 'asc' as const } },
  variants: { select: { id: true, name: true, price: true, stock: true, imageIndex: true }, orderBy: { sortOrder: 'asc' as const } },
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
  const sale = activeSale()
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

  // The orders the database can produce on its own. Price and rating are not
  // among them — see below.
  let orderBy: Record<string, string> = { createdAt: 'desc' }
  switch (filters?.sortBy) {
    case 'newest': orderBy = { createdAt: 'desc' }; break
    case 'name': orderBy = { name: 'asc' }; break
  }

  const pageSize = filters?.limit || filters?.pageSize || undefined
  const skip = filters?.page && pageSize ? (filters.page - 1) * pageSize : undefined
  const needsCount = filters?.page || filters?.pageSize // Only count when paginating

  const include = filters?.full ? fullInclude : listInclude

  // Neither the price nor the rating a shopper sees is a column the database
  // can sort or filter on:
  // - products.price is 0 for most products sold in options (their prices are
  //   on the variant rows), and the storefront shows the lowest option's price
  //   instead (toProductDTO). Sorting and filtering on the column put an $80
  //   cave first under "Price: Low to High" and inside "max $15", and left
  //   "min $50" empty.
  // - the rating is worked out from buyers' reviews (lib/reviews.ts).
  // So for those, read every match in the order the database can give (which
  // is how ties stay ordered), work out the shown price and rating, then
  // filter, sort and page here. The catalog is a few dozen products.
  // A bound that is not a number ("?minPrice=abc") is no bound at all.
  const bound = (value: number | undefined) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined)
  const minPrice = bound(filters?.minPrice)
  const maxPrice = bound(filters?.maxPrice)
  const sortBy = filters?.sortBy
  const sortsByShownValue = sortBy === 'price_asc' || sortBy === 'price_desc' || sortBy === 'rating'
  if (sortsByShownValue || minPrice !== undefined || maxPrice !== undefined) {
    const matches = await prisma.product.findMany({ where, include, orderBy })
    const inRange = matches
      .map((product) => toProductDTO(product, sale))
      .filter((product) => (minPrice === undefined || product.price >= minPrice) && (maxPrice === undefined || product.price <= maxPrice))
    const listed = await forStorefront(inRange)
    if (sortBy === 'price_asc') listed.sort((a, b) => a.price - b.price)
    else if (sortBy === 'price_desc') listed.sort((a, b) => b.price - a.price)
    else if (sortBy === 'rating') listed.sort((a, b) => b.rating - a.rating)
    const start = skip ?? 0
    const page = pageSize ? listed.slice(start, start + pageSize) : listed
    return { products: page, total: needsCount ? listed.length : page.length }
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
    return { products: await forStorefront(products.map((product) => toProductDTO(product, sale))), total }
  }

  const products = await findPromise
  return { products: await forStorefront(products.map((product) => toProductDTO(product, sale))), total: products.length }
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const product = await prisma.product.findFirst({
    where: { slug, status: 'live' },
    include: fullInclude,
  })

  return product ? (await forStorefront([toProductDTO(product, activeSale())]))[0] : null
}

export async function getProductById(id: string): Promise<Product | null> {
  const product = await prisma.product.findUnique({
    where: { id },
    include: fullInclude,
  })

  return product ? (await forStorefront([toProductDTO(product, activeSale())]))[0] : null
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
