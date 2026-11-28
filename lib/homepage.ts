import { getProducts } from '@/lib/products'
import type { Product } from '@/lib/product-types'

export type HomepageData = {
  allProducts: Product[]
  newArrivals: Product[]
  bestSellers: Product[]
}

export const EMPTY_HOMEPAGE_DATA: HomepageData = { allProducts: [], newArrivals: [], bestSellers: [] }

// The home page is rendered on every request (Prisma reads are invisible to
// Next's data cache), so keep the three queries behind a short in-memory cache.
// Shared by the server-rendered page and GET /api/homepage.
let cache: { data: HomepageData; ts: number } | null = null
const CACHE_TTL = 120_000 // 120 seconds

/** Product lists shown on the home page. Throws if the database is unreachable. */
export async function getHomepageData(): Promise<HomepageData> {
  if (cache && Date.now() - cache.ts < CACHE_TTL) return cache.data

  const [all, newArr, best] = await Promise.all([
    getProducts({ limit: 20 }),
    getProducts({ isNew: true, limit: 4 }),
    getProducts({ isBestSeller: true, limit: 4 }),
  ])

  const data: HomepageData = {
    allProducts: all.products,
    newArrivals: newArr.products,
    bestSellers: best.products,
  }
  cache = { data, ts: Date.now() }
  return data
}
