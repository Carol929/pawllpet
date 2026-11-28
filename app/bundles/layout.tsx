import type { Metadata } from 'next'

// SEO metadata for this listing. (The page is a server component now; the
// metadata simply stayed on this thin layout.)
export const metadata: Metadata = {
  title: 'Bundles & Sets',
  description: 'PawLL bundles: matching sets, like our dog collar and leash set, that cost less than buying the pieces separately.',
  alternates: { canonical: '/bundles' },
}

export default function BundlesLayout({ children }: { children: React.ReactNode }) {
  return children
}
