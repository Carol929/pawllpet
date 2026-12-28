import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { PageBanner } from '@/components/PageBanner'
import { listingPhotos } from '@/lib/collection-photos'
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
    <main className="container listing">
      <PageBanner title="Collections" intro="Shop PawLL by what you are looking for." />

      <div className="tiles">
        {cards.map(({ collection, count, lowest }) => {
          const photo = listingPhotos[collection.slug]
          return (
            <Link key={collection.slug} href={`/collections/${collection.slug}`} className="tile">
              <span className="tile-img">
                {photo && <Image src={photo.src} alt="" fill sizes="(max-width: 700px) 100vw, 33vw" style={{ objectPosition: photo.position }} />}
              </span>
              <h2 className="tile-title">{collection.h1}</h2>
              <p className="tile-note">
                {count} {count === 1 ? 'product' : 'products'}
                {lowest !== null && <> from ${lowest.toFixed(2)}</>}
              </p>
            </Link>
          )
        })}
      </div>

      <p className="tiles-more"><Link href="/shop" className="text-link">Shop all products</Link></p>
    </main>
  )
}
