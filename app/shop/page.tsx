import { Suspense } from 'react'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { getCategoriesWithProducts, getProducts } from '@/lib/products'
import { filtersFromRecord } from '@/lib/product-filters'
import type { Product } from '@/lib/product-types'
import {
  SHOP_CATEGORY_SECTIONS,
  SHOP_PAGE_SIZE,
  isSectionedMode,
  readShopQuery,
  shopListParams,
  shopPetAllParams,
  shopSectionParams,
} from '@/lib/shop-params'
import { ShopContent, type ShopInitial } from './ShopClient'

// Rendered per request so the first HTML contains the products for the URL's
// filters (Prisma reads are invisible to Next's cache). Filter, sort and page
// changes after that are handled in the browser by ShopContent.
export const dynamic = 'force-dynamic'

type SearchParams = Record<string, string | string[] | undefined>

async function loadInitial(searchParams: SearchParams): Promise<ShopInitial | undefined> {
  const query = readShopQuery((key) => {
    const value = searchParams[key]
    return Array.isArray(value) ? value[0] : value
  })

  try {
    if (isSectionedMode(query)) {
      const [categories, all, sections] = await Promise.all([
        getCategoriesWithProducts(),
        getProducts(filtersFromRecord(shopPetAllParams(query))),
        Promise.all(SHOP_CATEGORY_SECTIONS.map((sec) => getProducts(filtersFromRecord(shopSectionParams(query, sec.slug))))),
      ])
      const data: Record<string, Product[]> = {}
      SHOP_CATEGORY_SECTIONS.forEach((sec, i) => { data[sec.slug] = sections[i].products })
      return { categories, sections: { pet: query.pet, sort: query.sort, data, all: all.products } }
    }

    const params = shopListParams(query)
    const [categories, list] = await Promise.all([getCategoriesWithProducts(), getProducts(filtersFromRecord(params))])
    return { categories, list: { params, products: list.products, total: list.total } }
  } catch (error) {
    // Render the shell anyway; ShopContent fetches from the API in the browser.
    console.error('Shop initial data error:', error)
    return undefined
  }
}

export default async function ShopPage(props: { searchParams: Promise<SearchParams> }) {
  const initial = await loadInitial(await props.searchParams)

  return (
    <Suspense fallback={<main className="container listing"><h1 className="page-title">Shop all</h1><ProductGridSkeleton count={SHOP_PAGE_SIZE} /></main>}>
      <ShopContent initial={initial} />
    </Suspense>
  )
}
