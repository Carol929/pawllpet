import type { Metadata } from 'next'

// SEO metadata for this listing. (The page is a server component now; the
// metadata simply stayed on this thin layout.)
export const metadata: Metadata = {
  title: 'New Arrivals',
  description: 'The latest drops at PawLL: fresh toys, beds, and accessories for dogs and cats.',
  alternates: { canonical: '/new-arrivals' },
}

export default function NewArrivalsLayout({ children }: { children: React.ReactNode }) {
  return children
}
