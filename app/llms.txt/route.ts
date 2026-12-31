import { getProducts } from '@/lib/products'
import { blogPosts } from '@/lib/static-data'
import { buildLlmsTxt } from '@/lib/llms-txt'
import { activeSale } from '@/lib/sale'

// Product names and prices come from the database, so render per request (same
// reasoning as the merchant feed) and let the CDN hold it for an hour.
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

export async function GET() {
  const { products } = await getProducts({ sortBy: 'name' })
  const posts = [...blogPosts].sort((a, b) => b.date.localeCompare(a.date))
  const body = buildLlmsTxt({ siteUrl, products, posts, sale: activeSale() })
  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
