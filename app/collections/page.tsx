import type { Metadata } from 'next'
import Link from 'next/link'
import { collections, productsInCollection } from '@/lib/collections'
import { getProducts } from '@/lib/products'

// Index of the category landing pages; counts and "from" prices are live.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Collections',
  description:
    'Browse PawLL by collection: dog toys, cat toys, collars and leashes, pet beds, walk essentials, and gifts under $15.',
  alternates: { canonical: '/collections' },
}

export default async function CollectionsIndexPage() {
  const { products } = await getProducts()

  const cards = collections
    .map((collection) => {
      const items = productsInCollection(collection, products)
      const prices = items.map((p) => p.price).filter((price) => price > 0)
      return { collection, count: items.length, lowest: prices.length > 0 ? Math.min(...prices) : null }
    })
    .filter((card) => card.count > 0)

  return (
    <main className="container page-stack">
      <div>
        <h1 className="page-title">Collections</h1>
        <p className="collection-intro">Shop PawLL by what you are looking for.</p>
      </div>

      <div className="help-grid">
        {cards.map(({ collection, count, lowest }) => (
          <Link key={collection.slug} href={`/collections/${collection.slug}`} className="help-card">
            <h3>{collection.h1}</h3>
            <p>{collection.intro}</p>
            <p>
              <strong>
                {count} {count === 1 ? 'product' : 'products'}
                {lowest !== null && <> · from ${lowest.toFixed(2)}</>}
              </strong>
            </p>
          </Link>
        ))}
      </div>

      <p className="collection-meta">
        Looking for everything? <Link href="/shop" className="about-link">Shop all products →</Link>
      </p>
    </main>
  )
}
