import Link from 'next/link'
import { ListingPage } from '@/components/ListingPage'
import { getProducts } from '@/lib/products'

// Live stock and prices on every request (Prisma reads are invisible to Next's cache).
export const dynamic = 'force-dynamic'

const PET_FILTERS = [
  { value: '', label: 'All' },
  { value: 'dog', label: 'For Dogs' },
  { value: 'cat', label: 'For Cats' },
]

export default async function NewArrivalsPage(props: { searchParams: Promise<{ pet?: string | string[] }> }) {
  const { pet: rawPet } = await props.searchParams
  // The header links here with ?pet=dog / ?pet=cat; the old client page ignored it.
  const pet = typeof rawPet === 'string' && ['dog', 'cat'].includes(rawPet.toLowerCase()) ? rawPet.toLowerCase() : ''
  const { products } = await getProducts({ isNew: true, ...(pet ? { petType: pet } : {}) })

  return (
    <ListingPage
      title="New Arrivals"
      photo="dog-collars-leashes"
      intro="The latest additions to the PawLL range for dogs and cats."
      products={products}
      emptyText="Nothing new here right now — check back soon."
    >
      <nav className="chips" aria-label="Filter new arrivals by pet">
        {PET_FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value ? `/new-arrivals?pet=${f.value}` : '/new-arrivals'}
            className={`chip ${pet === f.value ? 'chip--active' : ''}`}
            aria-current={pet === f.value ? 'page' : undefined}
          >
            {f.label}
          </Link>
        ))}
      </nav>
    </ListingPage>
  )
}
