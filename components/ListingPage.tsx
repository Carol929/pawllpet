import Link from 'next/link'
import type { ReactNode } from 'react'
import { PageBanner } from '@/components/PageBanner'
import { ProductGrid } from '@/components/ProductGrid'
import { listingPhotos } from '@/lib/collection-photos'
import type { Product } from '@/lib/product-types'

/**
 * Shared shell for server-rendered product listings (new arrivals, best
 * sellers, bundles, limited drops, collections). A server component on
 * purpose: the products are in the HTML response, so crawlers and link
 * previews see them without running JavaScript.
 */
export function ListingPage({
  title,
  intro,
  photo,
  products,
  emptyText,
  meta,
  before,
  children,
}: {
  title: string
  intro?: string
  /** Key into listingPhotos; without one the heading is text only. */
  photo?: string
  products: Product[]
  emptyText: string
  /** Added after the product count. */
  meta?: ReactNode
  /** Rendered above the heading (e.g. a breadcrumb). */
  before?: ReactNode
  /** Rendered between the heading block and the grid (e.g. filter chips). */
  children?: ReactNode
}) {
  const picture = photo ? listingPhotos[photo] : undefined
  return (
    <main className="container listing">
      <PageBanner title={title} intro={intro} before={before} photo={picture?.src} alt={picture?.alt} position={picture?.position} />
      <div className="listing-bar">
        {children}
        {products.length > 0 && <p className="listing-count">{products.length} {products.length === 1 ? 'product' : 'products'}{meta}</p>}
      </div>
      {products.length > 0 ? (
        <ProductGrid items={products} />
      ) : (
        <div className="page-empty">
          <p>{emptyText}</p>
          <Link href="/shop" className="btn-primary">Shop all products</Link>
        </div>
      )}
    </main>
  )
}
