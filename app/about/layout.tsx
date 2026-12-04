import type { Metadata } from 'next'

// The page itself is a client component, so the SEO metadata lives on this
// thin layout (same pattern as app/giving/layout.tsx).
export const metadata: Metadata = {
  title: 'About PawLL',
  description: 'PawLL is a small pet brand in Arlington, Virginia selling toys, collars, leashes and beds for dogs and cats. 1% of every order is pledged to animal shelters.',
  alternates: { canonical: '/about' },
}

export default function AboutLayout({ children }: { children: React.ReactNode }) {
  return children
}
