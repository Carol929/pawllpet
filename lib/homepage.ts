import { getProducts } from '@/lib/products'
import type { Product } from '@/lib/product-types'

export type HomepageData = {
  newArrivals: Product[]
  bestSellers: Product[]
}

export const EMPTY_HOMEPAGE_DATA: HomepageData = { newArrivals: [], bestSellers: [] }

// The home page is rendered on every request (Prisma reads are invisible to
// Next's data cache), so keep the queries behind a short in-memory cache.
// Shared by the server-rendered page and GET /api/homepage.
let cache: { data: HomepageData; ts: number } | null = null
const CACHE_TTL = 120_000 // 120 seconds

/** Product lists shown on the home page. Throws if the database is unreachable. */
export async function getHomepageData(): Promise<HomepageData> {
  if (cache && Date.now() - cache.ts < CACHE_TTL) return cache.data

  const [newArr, best] = await Promise.all([
    getProducts({ isNew: true, limit: 8 }),
    getProducts({ isBestSeller: true, limit: 4 }),
  ])

  // A product can be both new and a best seller; show it once.
  const shown = new Set(best.products.map((p) => p.id))
  const data: HomepageData = {
    newArrivals: newArr.products.filter((p) => !shown.has(p.id)).slice(0, 4),
    bestSellers: best.products,
  }
  cache = { data, ts: Date.now() }
  return data
}
