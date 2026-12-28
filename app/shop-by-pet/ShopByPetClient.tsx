'use client'

import { useState } from 'react'
import { PageBanner } from '@/components/PageBanner'
import { ProductGrid } from '@/components/ProductGrid'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { useLocale } from '@/lib/i18n'
import { useProducts, type InitialProducts } from '@/lib/use-products'

const petTypes = ['Dog', 'Cat', 'Both'] as const

/** `initial` is the unfiltered list the server rendered; picking a pet refetches in the browser. */
export function ShopByPetClient({ initial }: { initial?: InitialProducts }) {
  const { t } = useLocale()
  const [selected, setSelected] = useState<string | null>(null)
  const { products, loading } = useProducts(selected ? { petType: selected, limit: '20' } : { limit: '20' }, initial)

  return (
    <main className="container listing">
      <PageBanner title={t('pages', 'shopByPet')} intro={t('pages', 'shopByPetDesc')} />

      <div className="chips listing-bar" role="group" aria-label={t('pages', 'shopByPet')}>
        {petTypes.map((key) => (
          <button
            key={key}
            type="button"
            className="chip"
            onClick={() => setSelected(selected === key ? null : key)}
            aria-pressed={selected === key}
          >
            <span>{t('pages', key === 'Dog' ? 'dogs' : key === 'Cat' ? 'cats' : 'allPets')}</span>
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
