import Link from 'next/link'
import type { ReactNode } from 'react'
import { ProductGrid } from '@/components/ProductGrid'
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
  products,
  emptyText,
  before,
  children,
}: {
  title: string
  intro?: string
  products: Product[]
  emptyText: string
  /** Rendered above the heading (e.g. a breadcrumb). */
  before?: ReactNode
  /** Rendered between the heading block and the grid (e.g. filter chips). */
  children?: ReactNode
}) {
  return (
    <main className="container page-stack">
      <div>
        {before}
        <h1 className="page-title">{title}</h1>
        {intro && <p className="collection-intro">{intro}</p>}
      </div>
      {children}
      {products.length > 0 ? (
        <ProductGrid items={products} />
      ) : (
        <div className="shop-empty">
          <p>{emptyText}</p>
          <Link href="/shop" className="btn-secondary">Shop all products</Link>
        </div>
      )}
    </main>
  )
}
