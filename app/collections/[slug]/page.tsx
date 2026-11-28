import { cache } from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { ListingPage } from '@/components/ListingPage'
import { RETIRED_COLLECTION_SLUGS, collections, getCollection, productsInCollection } from '@/lib/collections'
import { getProducts } from '@/lib/products'
import { FREE_STANDARD_THRESHOLD, isFreeShippingSlug } from '@/lib/shipping-rates'

// Category landing pages. Rendered per request: the product list, prices and
// stock come straight from the database (Prisma reads are invisible to Next's
// cache), and the products are in the HTML so crawlers see them.
export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
const absolute = (u: string) => (u.startsWith('http') ? u : `${siteUrl}${u}`)

// One product query per request, shared by generateMetadata and the page.
const getLiveProducts = cache(async () => (await getProducts()).products)

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params
  const collection = getCollection(slug)
  if (!collection) return { title: 'Collection not found', robots: { index: false } }
  // Share image: the first product in the collection (a page-level openGraph
  // object replaces the root one, so the site-wide image has to be re-stated).
  const [first] = productsInCollection(collection, await getLiveProducts().catch(() => []))
  const image = first?.image ? absolute(first.image) : `${siteUrl}/opengraph-image`
  return {
    title: collection.title,
    description: collection.metaDescription,
    alternates: { canonical: `/collections/${collection.slug}` },
    openGraph: {
      title: collection.title,
      description: collection.metaDescription,
      url: `${siteUrl}/collections/${collection.slug}`,
      type: 'website',
      images: [{ url: image }],
    },
    twitter: { card: 'summary_large_image', title: collection.title, description: collection.metaDescription },
  }
}

export default async function CollectionPage(props: Props) {
  const { slug } = await props.params
  // The three placeholder collections this route shipped with are gone.
  if (RETIRED_COLLECTION_SLUGS.includes(slug)) permanentRedirect('/collections')
  const collection = getCollection(slug)
  if (!collection) notFound()

  const products = productsInCollection(collection, await getLiveProducts())
  const prices = products.map((p) => p.price).filter((price) => price > 0)
  const lowest = prices.length > 0 ? Math.min(...prices) : null
  const allShipFree = products.length > 0 && products.every((p) => isFreeShippingSlug(p.slug))
  const url = `${siteUrl}/collections/${collection.slug}`

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: collection.h1,
      description: collection.metaDescription,
      url,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: products.length,
        itemListElement: products.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: p.name,
          url: `${siteUrl}/products/${p.slug}`,
        })),
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Collections', item: `${siteUrl}/collections` },
        { '@type': 'ListItem', position: 3, name: collection.h1, item: url },
      ],
    },
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ListingPage
        title={collection.h1}
        intro={collection.intro}
        products={products}
        emptyText="Nothing in this collection right now — check back soon."
        before={
          <nav className="collection-breadcrumb" aria-label="Breadcrumb">
            <Link href="/">Home</Link> / <Link href="/collections">Collections</Link> / <span aria-current="page">{collection.h1}</span>
          </nav>
        }
      >
        <div>
          <nav className="collection-chips" aria-label="Collections">
            {collections.map((c) => (
              <Link
                key={c.slug}
                href={`/collections/${c.slug}`}
                className={`collection-chip ${c.slug === collection.slug ? 'collection-chip--active' : ''}`}
                aria-current={c.slug === collection.slug ? 'page' : undefined}
              >
                {c.navLabel}
              </Link>
            ))}
          </nav>
          {products.length > 0 && (
            <p className="collection-meta">
              {products.length} {products.length === 1 ? 'product' : 'products'}
              {lowest !== null && <> · from ${lowest.toFixed(2)}</>}
              {allShipFree
                ? <> · Free standard shipping on everything here</>
                : <> · Free standard shipping on orders over {'$'}{FREE_STANDARD_THRESHOLD}</>}
            </p>
          )}
        </div>
      </ListingPage>
    </>
  )
}
