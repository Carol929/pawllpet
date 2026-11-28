import type { Metadata } from 'next'

// Metadata for /shop. Every filtered view (?pet=, ?category=, ?q=…) points its
// canonical at /shop; the indexable category pages are /collections/<slug>.
export const metadata: Metadata = {
  title: 'Shop All Pet Supplies',
  description: 'Browse the full PawLL catalog: dog and cat toys, collars, leashes, beds, and walk essentials. Ships from Arlington, VA — free standard shipping over $80.',
  alternates: { canonical: '/shop' },
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children
}
