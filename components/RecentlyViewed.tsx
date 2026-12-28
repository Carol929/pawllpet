'use client'

import { useEffect, useState } from 'react'
import { Product } from '@/lib/product-types'
import { getRecentlyViewed } from '@/lib/recently-viewed'
import { ProductGrid } from '@/components/ProductGrid'
import { SectionHead } from '@/components/HomeSections'
import { useLocale } from '@/lib/i18n'

/**
 * "Recently viewed" rail. Reads product ids from localStorage, fetches the live
 * products, and renders them in recency order. Renders nothing when empty, so
 * it's invisible to first-time visitors. `inPage` drops the page gutter when the
 * parent already has one.
 */
export function RecentlyViewed({ excludeId, inPage = false }: { excludeId?: string; inPage?: boolean }) {
  const { locale } = useLocale()
  const [items, setItems] = useState<Product[]>([])

  useEffect(() => {
    const ids = getRecentlyViewed().filter((id) => id !== excludeId).slice(0, 4)
    if (ids.length === 0) return
    fetch(`/api/products?ids=${ids.join(',')}`)
      .then((r) => r.json())
      .then((data) => {
        const products: Product[] = data.products || []
        const order = new Map(ids.map((id, i) => [id, i]))
        products.sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99))
        setItems(products)
      })
      .catch(() => {})
  }, [excludeId])

  if (items.length === 0) return null

  return (
    <section className={inPage ? 'recent' : 'container recent'}>
      <SectionHead title={locale === 'zh' ? '最近浏览' : 'Recently viewed'} />
      <ProductGrid items={items} />
    </section>
  )
}
