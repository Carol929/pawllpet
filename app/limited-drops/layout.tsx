import type { Metadata } from 'next'

// SEO metadata for this listing. (The page is a server component now; the
// metadata simply stayed on this thin layout.)
export const metadata: Metadata = {
  title: 'Limited Drops',
  description: 'Limited-run PawLL releases for dogs and cats, available while supplies last.',
  alternates: { canonical: '/limited-drops' },
}

export default function LimitedDropsLayout({ children }: { children: React.ReactNode }) {
  return children
}
