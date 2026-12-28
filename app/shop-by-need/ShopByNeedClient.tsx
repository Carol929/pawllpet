'use client'

import { useState } from 'react'
import { PageBanner } from '@/components/PageBanner'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { useLocale } from '@/lib/i18n'
import { useProducts, type InitialProducts } from '@/lib/use-products'

const categories = [
  { slug: 'toys', labelKey: 'toys' },
  { slug: 'accessories', labelKey: 'accessories' },
  { slug: 'beds', labelKey: 'beds' },
  { slug: 'bowls', labelKey: 'bowls' },
]

/**
 * `initial` is the unfiltered list the server rendered; picking a category
 * refetches in the browser. `availableCategories` are the category slugs that
 * currently have products — a category with nothing in it is not offered.
 */
export function ShopByNeedClient({ initial, availableCategories }: { initial?: InitialProducts; availableCategories?: string[] }) {
  const { t } = useLocale()
  const [selected, setSelected] = useState<string | null>(null)
  const { products, loading } = useProducts(selected ? { category: selected, limit: '20' } : { limit: '20' }, initial)
  const shown = availableCategories ? categories.filter(c => availableCategories.includes(c.slug)) : categories

  return (
    <main className="container listing">
      <PageBanner title={t('pages', 'shopByNeed')} intro={t('pages', 'shopByNeedDesc')} />

      <div className="chips listing-bar" role="group" aria-label={t('pages', 'shopByNeed')}>
        {shown.map(({ slug, labelKey }) => (
          <button
            key={slug}
            type="button"
            className="chip"
            onClick={() => setSelected(selected === slug ? null : slug)}
            aria-pressed={selected === slug}
          >
            <span>{t('nav', labelKey as 'toys')}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <ProductGridSkeleton count={8} />
      ) : products.length > 0 ? (
        <ProductGrid items={products} />
      ) : (
        <p className="page-empty">{t('pages', 'noProductsFound')}</p>
      )}
    </main>
  )
}
