import { ListingPage } from '@/components/ListingPage'
import { getProducts } from '@/lib/products'

// Live stock and prices on every request (Prisma reads are invisible to Next's cache).
export const dynamic = 'force-dynamic'

export default async function BestSellersPage() {
  const { products } = await getProducts({ isBestSeller: true })

  return (
    <ListingPage
      title="Best Sellers"
      photo="dog-toys"
      intro="Our most popular picks for dogs and cats."
      products={products}
      emptyText="No best sellers to show right now."
    />
  )
}
