export const runtime = 'nodejs'

import { NextResponse } from 'next/server'
import { EMPTY_HOMEPAGE_DATA, getHomepageData } from '@/lib/homepage'

// The home page itself is server-rendered from getHomepageData(); this endpoint
// remains as its client-side fallback (used only if that render had no data).
export async function GET() {
  try {
    const data = await getHomepageData()
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' },
    })
  } catch (error) {
    console.error('Homepage data error:', error)
    return NextResponse.json(EMPTY_HOMEPAGE_DATA, { status: 500 })
  }
}
