import type { Metadata } from 'next'

// The page itself is a client component (it reads the locale), so the SEO
// metadata lives on this thin layout (same pattern as app/giving/layout.tsx).
export const metadata: Metadata = {
  title: 'Where to Buy',
  description: 'PawLL is sold online at pawllpet.com and on TikTok Shop (@pawllpet). We ship from Arlington, VA to the contiguous United States.',
  alternates: { canonical: '/store-locator' },
}

export default function StoreLocatorLayout({ children }: { children: React.ReactNode }) {
  return children
}
