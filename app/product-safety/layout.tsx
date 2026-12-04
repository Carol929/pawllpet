import type { Metadata } from 'next'

// The page itself is a client component, so the SEO metadata lives on this
// thin layout (same pattern as app/giving/layout.tsx).
export const metadata: Metadata = {
  title: 'Product Safety',
  description: 'Safety guidance and disclaimer for PawLL pet products: supervised use, choosing the right size, choking hazards, and material sensitivities.',
  alternates: { canonical: '/product-safety' },
}

export default function ProductSafetyLayout({ children }: { children: React.ReactNode }) {
  return children
}
