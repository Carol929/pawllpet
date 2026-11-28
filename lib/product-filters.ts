import type { ProductFilters } from '@/lib/products'

/**
 * Turn product-list query params into getProducts() filters.
 *
 * One mapping for both callers — GET /api/products (params from the URL) and
 * the server-rendered listing pages (params from the page's searchParams) — so
 * the list a page renders on the server is exactly the list the browser would
 * get from the API for the same params.
 */
export function filtersFromParams(get: (key: string) => string | null | undefined): ProductFilters {
  const filters: ProductFilters = {}

  const ids = get('ids')
  const search = get('search')
  const category = get('category')
  const petType = get('petType')
  const limit = get('limit')
  const sort = get('sort')
  const minPrice = get('minPrice')
  const maxPrice = get('maxPrice')
  const page = get('page')
  const pageSize = get('pageSize')

  if (ids) filters.ids = ids.split(',').filter(Boolean)
  if (search) filters.search = search
  if (category) filters.category = category
  if (petType) filters.petType = petType
  if (get('isNew') === 'true') filters.isNew = true
  if (get('isBestSeller') === 'true') filters.isBestSeller = true
  if (get('isDrop') === 'true') filters.isDrop = true
  if (get('isBundle') === 'true') filters.isBundle = true
  if (limit) filters.limit = parseInt(limit)
  if (sort) filters.sortBy = sort
  if (minPrice) filters.minPrice = parseFloat(minPrice)
  if (maxPrice) filters.maxPrice = parseFloat(maxPrice)
  if (page) filters.page = parseInt(page)
  if (pageSize) filters.pageSize = parseInt(pageSize)

  return filters
}

/** Same mapping for a plain params object (what the client passes to useProducts). */
export function filtersFromRecord(params: Record<string, string>): ProductFilters {
  return filtersFromParams((key) => params[key])
}
