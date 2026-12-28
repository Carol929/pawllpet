'use client'

import { useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import Link from 'next/link'
import { PageBanner } from '@/components/PageBanner'
import { ProductGridSkeleton } from '@/components/ProductGridSkeleton'
import { collections } from '@/lib/collections'
import { ProductGrid } from '@/components/ProductGrid'
import { useProducts } from '@/lib/use-products'
import { useLocale } from '@/lib/i18n'

function SearchContent() {
  const searchParams = useSearchParams()
  const query = searchParams.get('q')?.trim() ?? ''
  const { products, loading } = useProducts(query ? { search: query } : {})
  const { locale } = useLocale()
  const en = locale === 'en'

  const results = query ? products : []

  return (
    <main className="container listing">
      <PageBanner
        title={query ? (en ? `Results for “${query}”` : `“${query}”的搜索结果`) : (en ? 'Search' : '搜索')}
        intro={query && !loading && results.length === 0 ? (en ? 'Nothing matched. Try a shorter word, or start from one of these.' : '没有找到匹配的商品。可以换个更短的词，或从下面开始。') : undefined}
      />
      {query && loading ? (
        <div className="listing-results"><ProductGridSkeleton count={4} /></div>
      ) : results.length > 0 ? (
        <>
          <p className="listing-count listing-results">{results.length} {en ? (results.length === 1 ? 'product' : 'products') : '件商品'}</p>
          <ProductGrid items={results} />
        </>
      ) : (
        <nav className="chips listing-results" aria-label={en ? 'Collections' : '商品合集'}>
          {collections.map((c) => <Link key={c.slug} href={`/collections/${c.slug}`} className="chip">{en ? c.navLabel : c.navLabelZh}</Link>)}
        </nav>
      )}
    </main>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<main className="container listing"><PageBanner title="Search" /></main>}>
      <SearchContent />
    </Suspense>
  )
}
