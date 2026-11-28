import type { Metadata } from 'next'

// SEO metadata for this listing. (The page is a server component now; the
// metadata simply stayed on this thin layout.)
export const metadata: Metadata = {
  title: 'Best Sellers',
  description: 'PawLL best sellers: our most popular dog and cat toys, collars, leashes, and walk essentials.',
  alternates: { canonical: '/best-sellers' },
}

export default function BestSellersLayout({ children }: { children: React.ReactNode }) {
  return children
}
