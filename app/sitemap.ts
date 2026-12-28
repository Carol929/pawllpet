import { MetadataRoute } from 'next'
import { collections, productsInCollection } from '@/lib/collections'
import { prisma } from '@/lib/db'
import { getProducts } from '@/lib/products'
import { blogPosts } from '@/lib/static-data'

// Generated per request so a new or edited product shows up without a redeploy
// (as a static route this file was frozen at build time).
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'

  // lastModified is only set where we know a real date. Stamping every URL
  // with "now" on each request teaches crawlers to ignore the field.
  const entry = (
    path: string,
    priority: number,
    changeFrequency: 'daily' | 'weekly' | 'monthly',
    lastModified?: Date,
    images: string[] = [],
  ) => ({
    url: `${siteUrl}${path}`,
    ...(lastModified ? { lastModified } : {}),
    changeFrequency,
    priority,
    // Listed so product photos can turn up in Google Images.
    ...(images.length > 0 ? { images } : {}),
  })

  const commercePages = [
    '/shop', '/new-arrivals', '/best-sellers', '/shop-by-pet', '/shop-by-need',
    '/bundles', '/limited-drops',
  ].map(p => entry(p, 0.8, 'weekly'))

  const contentPages = [
    '/about', '/giving', '/blog', '/faq', '/contact', '/help-center',
    '/pet-quiz', '/store-locator',
  ].map(p => entry(p, 0.6, 'weekly'))

  const blogPostPages = blogPosts.map(post => entry(`/blog/${post.slug}`, 0.6, 'monthly', new Date(post.date)))

  const policyPages = [
    '/privacy-policy', '/terms-conditions', '/returns-policy', '/shipping-policy',
    '/exchange-policy', '/cookie-policy', '/product-safety', '/accessibility',
  ].map(p => entry(p, 0.4, 'monthly'))

  let productPages: MetadataRoute.Sitemap = []
  let collectionPages: MetadataRoute.Sitemap = []
  try {
    const [{ products }, stamps] = await Promise.all([
      getProducts({ full: true }),
      prisma.product.findMany({ where: { status: 'live' }, select: { slug: true, updatedAt: true } }),
    ])
    const updatedAt = new Map(stamps.map(row => [row.slug, row.updatedAt]))

    productPages = products.map(p => entry(`/products/${p.slug}`, 0.9, 'daily', updatedAt.get(p.slug), (p.images ?? []).filter(src => src.startsWith('http'))))

    // Category landing pages: only those with products, dated by their newest change.
    const newest = (slugs: string[]) =>
      slugs.reduce<Date | undefined>((latest, slug) => {
        const stamp = updatedAt.get(slug)
        return stamp && (!latest || stamp > latest) ? stamp : latest
      }, undefined)
    const filled = collections
      .map(collection => ({ collection, slugs: productsInCollection(collection, products).map(p => p.slug) }))
      .filter(c => c.slugs.length > 0)
    collectionPages = [
      entry('/collections', 0.7, 'weekly', newest(filled.flatMap(c => c.slugs))),
      ...filled.map(c => entry(`/collections/${c.collection.slug}`, 0.8, 'weekly', newest(c.slugs))),
    ]
  } catch {
    // Database unreachable: still serve the static part of the sitemap
  }

  return [
    entry('', 1, 'daily'),
    ...commercePages,
    ...collectionPages,
    ...productPages,
    ...contentPages,
    ...blogPostPages,
    ...policyPages,
  ]
}
