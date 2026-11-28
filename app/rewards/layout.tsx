import type { Metadata } from 'next'

// The page itself is a client component, so the SEO metadata lives on this
// thin layout (same pattern as app/giving/layout.tsx).
export const metadata: Metadata = {
  title: 'PawLL Rewards',
  description: 'Paw Points, the PawLL rewards program, is coming soon. Here is a preview of how it will work.',
  alternates: { canonical: '/rewards' },
  // Preview of a program that has not launched — nothing here to rank yet.
  robots: { index: false, follow: true },
}

export default function RewardsLayout({ children }: { children: React.ReactNode }) {
  return children
}
