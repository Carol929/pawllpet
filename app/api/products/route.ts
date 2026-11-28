export const runtime = 'nodejs'

import { NextRequest, NextResponse } from 'next/server'
import { getProducts } from '@/lib/products'
import { filtersFromParams } from '@/lib/product-filters'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const result = await getProducts(filtersFromParams((key) => searchParams.get(key)))

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' },
    })
  } catch (error) {
    console.error('Failed to fetch products:', error)
    return NextResponse.json({ products: [], total: 0 }, { status: 500 })
  }
}
