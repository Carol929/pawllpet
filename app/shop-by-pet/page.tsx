import { getProducts } from '@/lib/products'
import { filtersFromRecord } from '@/lib/product-filters'
import type { InitialProducts } from '@/lib/use-products'
import { ShopByPetClient } from './ShopByPetClient'

// Rendered per request so the first HTML already lists products.
export const dynamic = 'force-dynamic'

// Must equal what ShopByPetClient asks for before a pet is picked.
const INITIAL_PARAMS: Record<string, string> = { limit: '20' }

export default async function ShopByPetPage() {
  let initial: InitialProducts | undefined
  try {
    const { products, total } = await getProducts(filtersFromRecord(INITIAL_PARAMS))
    initial = { params: INITIAL_PARAMS, products, total }
  } catch (error) {
    console.error('Shop-by-pet initial data error:', error) // the client fetches instead
  }
  return <ShopByPetClient initial={initial} />
}
