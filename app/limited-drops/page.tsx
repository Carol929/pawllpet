import { ListingPage } from '@/components/ListingPage'
import { getProducts } from '@/lib/products'

// Live stock and prices on every request (Prisma reads are invisible to Next's cache).
export const dynamic = 'force-dynamic'

export default async function LimitedDropsPage() {
  const { products } = await getProducts({ isDrop: true })

  return (
    <ListingPage
      title="Limited Drops"
      intro="Limited-run releases, available while supplies last."
      products={products}
      emptyText="No limited drops right now — check back soon."
    />
  )
}
