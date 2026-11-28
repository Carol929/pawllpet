import type { Metadata } from 'next'
import { EMPTY_HOMEPAGE_DATA, getHomepageData, type HomepageData } from '@/lib/homepage'
import { HomePageClient } from './HomePageClient'

// Rendered per request: Prisma reads aren't fetch, so Next can't see that this
// page depends on live data and would otherwise freeze prices and stock at
// build time (same reasoning as app/products/[slug]/page.tsx). The queries sit
// behind a short in-memory cache in lib/homepage.ts.
export const dynamic = 'force-dynamic'

// Title and description come from the root layout; the home page only adds its
// canonical (it had none while this file was a client component).
export const metadata: Metadata = {
  alternates: { canonical: '/' },
}

export default async function HomePage() {
  let initial: HomepageData = EMPTY_HOMEPAGE_DATA
  try {
    initial = await getHomepageData()
  } catch (error) {
    // Still render the page; HomePageClient retries from the browser.
    console.error('Homepage data error:', error)
  }
  return <HomePageClient initial={initial} />
}
