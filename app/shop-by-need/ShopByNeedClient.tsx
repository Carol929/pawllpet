'use client'

import { useState } from 'react'
import { ProductGrid } from '@/components/ProductGrid'
import { useLocale } from '@/lib/i18n'
import { useProducts, type InitialProducts } from '@/lib/use-products'
import { Gamepad2, Bed, Utensils, Gem } from 'lucide-react'

const categories = [
  { slug: 'toys', labelKey: 'toys', icon: Gamepad2 },
  { slug: 'accessories', labelKey: 'accessories', icon: Gem },
  { slug: 'beds', labelKey: 'beds', icon: Bed },
  { slug: 'bowls', labelKey: 'bowls', icon: Utensils },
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
    <main className="container page-stack">
      <h1 className="page-title">{t('pages', 'shopByNeed')}</h1>
      <p className="page-subtitle">{t('pages', 'shopByNeedDesc')}</p>

      <div className="filter-cards filter-cards--wrap">
        {shown.map(({ slug, labelKey, icon: Icon }) => (
          <button
            key={slug}
            className={`filter-card filter-card--sm ${selected === slug ? 'filter-card--active' : ''}`}
            onClick={() => setSelected(selected === slug ? null : slug)}
            aria-pressed={selected === slug}
          >
            <Icon size={24} />
            <span>{t('nav', labelKey as 'toys')}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="page-loading">{t('account', 'loading')}</p>
      ) : products.length > 0 ? (
        <ProductGrid items={products} />
      ) : (
        <p className="page-empty">{t('pages', 'noProductsFound')}</p>
      )}
    </main>
  )
}
