/**
 * How the /shop URL maps to a product query. Shared by the server page (to
 * render the first result into the HTML) and the client component (to refetch
 * when a filter changes) so both ask for exactly the same thing.
 *
 * Pure module — no React, no Prisma.
 */

export const SHOP_PAGE_SIZE = 12

/** Category sections shown when browsing by pet (/shop?pet=dog). */
export const SHOP_CATEGORY_SECTIONS = [
  { slug: 'toys', en: 'Toys', zh: '玩具' },
  { slug: 'accessories', en: 'Accessories', zh: '配饰' },
  { slug: 'beds', en: 'Beds', zh: '宠物床' },
  { slug: 'bowls', en: 'Bowls', zh: '食盆' },
]

export const SHOP_SECTION_SIZE = 8
export const SHOP_PET_ALL_SIZE = 50

export type ShopQuery = {
  q: string
  pet: string
  cat: string
  sort: string
  minP: string
  maxP: string
  page: number
}

export function readShopQuery(get: (key: string) => string | null | undefined): ShopQuery {
  const page = parseInt(get('page') || '1')
  return {
    q: get('q') || '',
    pet: get('pet') || '',
    cat: get('category') || '',
    sort: get('sort') || 'newest',
    minP: get('minPrice') || '',
    maxP: get('maxPrice') || '',
    page: Number.isFinite(page) && page >= 1 ? page : 1,
  }
}

/** Browsing by pet with no category or search: products are grouped into category sections. */
export function isSectionedMode(query: ShopQuery): boolean {
  return !!query.pet && !query.cat && !query.q
}

/**
 * Splits the by-pet page into its sections with every product in exactly one
 * place. A product can be filed under two categories; it then shows in the
 * first section only. The section queries are capped, so items they left out
 * are added from `all`; whatever no section covers comes back as `rest`.
 */
export function groupIntoSections<T extends { id: string; category: string; categories?: string[] }>(
  data: Record<string, T[]>,
  all: T[],
): { sections: { slug: string; en: string; zh: string; products: T[] }[]; rest: T[] } {
  const shown = new Set<string>()
  const sections = SHOP_CATEGORY_SECTIONS.map((section) => {
    const listed = data[section.slug] || []
    const more = all.filter((p) => (p.category === section.slug || p.categories?.includes(section.slug)) && !listed.some((l) => l.id === p.id))
    const products = [...listed, ...more].filter((p) => !shown.has(p.id))
    products.forEach((p) => shown.add(p.id))
    return { ...section, products }
  }).filter((section) => section.products.length > 0)
  return { sections, rest: all.filter((p) => !shown.has(p.id)) }
}

/** Price ranges offered in the toolbar; the URL can still hold any other range. */
export const SHOP_PRICE_RANGES = [
  { min: '', max: '10', en: 'Under $10', zh: '$10 以下' },
  { min: '10', max: '25', en: '$10 to $25', zh: '$10 到 $25' },
  { min: '25', max: '50', en: '$25 to $50', zh: '$25 到 $50' },
  { min: '50', max: '', en: '$50 and up', zh: '$50 以上' },
]

/** Params for the paginated list (normal mode) — passed to /api/products as-is. */
export function shopListParams(query: ShopQuery): Record<string, string> {
  const params: Record<string, string> = { pageSize: String(SHOP_PAGE_SIZE), page: String(query.page) }
  if (query.q) params.search = query.q
  if (query.pet) params.petType = query.pet
  if (query.cat) params.category = query.cat
  if (query.sort) params.sort = query.sort
  if (query.minP) params.minPrice = query.minP
  if (query.maxP) params.maxPrice = query.maxP
  return params
}

/** Params for one category section in sectioned mode. */
export function shopSectionParams(query: ShopQuery, categorySlug: string): Record<string, string> {
  return { petType: query.pet, category: categorySlug, pageSize: String(SHOP_SECTION_SIZE), sort: query.sort }
}

/** Params for "everything for this pet" in sectioned mode. */
export function shopPetAllParams(query: ShopQuery): Record<string, string> {
  return { petType: query.pet, pageSize: String(SHOP_PET_ALL_SIZE), sort: query.sort }
}
