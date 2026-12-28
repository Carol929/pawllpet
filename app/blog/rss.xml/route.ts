import { buildJournalRss } from '@/lib/journal-feed'
import { blogPosts } from '@/lib/static-data'

export const dynamic = 'force-static'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

export function GET() {
  return new Response(buildJournalRss({ siteUrl, posts: blogPosts }), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  })
}
