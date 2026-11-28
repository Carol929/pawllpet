import { ListingPage } from '@/components/ListingPage'
import { getProducts } from '@/lib/products'

// Live stock and prices on every request (Prisma reads are invisible to Next's cache).
export const dynamic = 'force-dynamic'

export default async function BundlesPage() {
  const { products } = await getProducts({ isBundle: true })

  return (
    <ListingPage
      title="Bundles & Gift Sets"
      intro="Matching sets that cost less than buying the pieces separately."
      products={products}
      emptyText="No bundles available right now."
    />
  )
}
