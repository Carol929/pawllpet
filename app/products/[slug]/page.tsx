import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getProductBySlug } from '@/lib/products'
import { buildProductBreadcrumbs, searchTitle } from '@/lib/product-search'
import { buildMetaDescription, buildProductJsonLd } from '@/lib/product-seo'
import { activeSale } from '@/lib/sale'
import { ProductDetailClient } from './ProductDetailClient'

// Prisma reads aren't fetch, so Next can't detect this route as dynamic and would
// cache it indefinitely (frozen price/stock/JSON-LD until redeploy). Force it
// dynamic so product data + structured data always reflect the live DB.
export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
const absolute = (u: string) => (u.startsWith('http') ? u : `${siteUrl}${u}`)

// Dedupe the DB lookup across generateMetadata + the page render (same request).
const getProduct = cache((slug: string) => getProductBySlug(slug))

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params
  const product = await getProduct(params.slug)
  if (!product) return { title: 'Product not found' }
  // Lead sentence(s) of the description rather than a raw 160-character slice,
  // which used to end mid-word and pull in "Safe Materials: • Pet-Saf…".
  const description = buildMetaDescription(product)
  return {
    // The words shoppers search for; the page itself keeps the shelf name.
    title: searchTitle(product),
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description,
      url: `${siteUrl}/products/${product.slug}`,
      type: 'website',
      images: product.image ? [{ url: absolute(product.image) }] : [],
    },
    twitter: { card: 'summary_large_image', title: product.name, description },
  }
}

export default async function ProductPage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const product = await getProduct(params.slug)
  if (!product) notFound()

  // Brand fallback, price range for variants, free-shipping details where the
  // rate is certain — see lib/product-seo.ts for what is deliberately left out.
  const jsonLd = buildProductJsonLd(product, siteUrl, activeSale())
  const breadcrumbs = buildProductBreadcrumbs(product, siteUrl)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      <ProductDetailClient product={product} />
    </>
  )
}
