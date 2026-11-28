import type { Metadata } from 'next'

// The page itself is a client component, so the SEO metadata lives on this
// thin layout (same pattern as app/giving/layout.tsx).
export const metadata: Metadata = {
  title: 'Shop by Need',
  description: 'Shop PawLL by what your pet needs: toys for play, beds for rest, and collars, leashes and bags for walks.',
  alternates: { canonical: '/shop-by-need' },
}

export default function ShopByNeedLayout({ children }: { children: React.ReactNode }) {
  return children
}
