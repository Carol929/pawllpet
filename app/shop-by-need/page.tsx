import { getCategoriesWithProducts, getProducts } from '@/lib/products'
import { filtersFromRecord } from '@/lib/product-filters'
import type { InitialProducts } from '@/lib/use-products'
import { ShopByNeedClient } from './ShopByNeedClient'

// Rendered per request so the first HTML already lists products.
export const dynamic = 'force-dynamic'

// Must equal what ShopByNeedClient asks for before a category is picked.
const INITIAL_PARAMS: Record<string, string> = { limit: '20' }

export default async function ShopByNeedPage() {
  let initial: InitialProducts | undefined
  let availableCategories: string[] | undefined
  try {
    const [{ products, total }, categories] = await Promise.all([
      getProducts(filtersFromRecord(INITIAL_PARAMS)),
      getCategoriesWithProducts(),
    ])
    initial = { params: INITIAL_PARAMS, products, total }
    availableCategories = categories.map((c) => c.slug)
  } catch (error) {
    console.error('Shop-by-need initial data error:', error) // the client fetches instead
  }
  return <ShopByNeedClient initial={initial} availableCategories={availableCategories} />
}
