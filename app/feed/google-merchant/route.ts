import { getProducts } from '@/lib/products'
import { googleProductCategory, searchTitle } from '@/lib/product-search'
import { DEFAULT_BRAND, plainDescription } from '@/lib/product-seo'
import { activeSale } from '@/lib/sale'

// Google Merchant Center product feed (RSS 2.0 + g: namespace). Free listings
// on the Google Shopping tab pull from this — register the feed URL in
// Merchant Center under Products → Feeds. Shipping/tax are configured
// account-level in Merchant Center, not per item.
//
// One item per product, priced at its lowest variant price: that is the price
// the product page shows before a variant is picked, so feed and landing page
// agree. (Variant-level items would need per-variant URLs first.)
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://pawllpet.com'
const absolute = (u: string) => (u.startsWith('http') ? u : `${siteUrl}${u}`)

const MAX_ADDITIONAL_IMAGES = 10
const MAX_DESCRIPTION = 5000

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')

// Merchant Center's date format: 2016-02-24T11:07+0100
const feedDate = (d: Date) => `${d.toISOString().slice(0, 16)}+0000`

export async function GET() {
  // Full include: the feed needs every image, not just the first.
  const { products } = await getProducts({ full: true })

  // The dates let Merchant Center drop the sale price on time even if it has not
  // fetched the feed again since.
  const sale = activeSale()
  const saleDates = sale
    ? `\n      <g:sale_price_effective_date>${feedDate(sale.startsAt)}/${feedDate(sale.endsAt)}</g:sale_price_effective_date>`
    : ''

  const items = products
    .filter(p => p.price > 0 && p.image)
    .map(p => {
      // The full description (bullets and stray headings cleaned), not the
      // one-line subtitle — Merchant Center matches searches against this text.
      const description = (plainDescription(p.description) || (p.subtitle || '').trim() || p.name).slice(0, MAX_DESCRIPTION)
      const inStock = (p.stock ?? 0) > 0 || (p.variants?.some(v => v.stock > 0) ?? false)
      const additionalImages = (p.images ?? [])
        .filter(url => url && url !== p.image)
        .slice(0, MAX_ADDITIONAL_IMAGES)
        .map(url => `\n      <g:additional_image_link>${escapeXml(absolute(url))}</g:additional_image_link>`)
        .join('')
      // shipping_weight lets Merchant Center apply the same weight-tier rates
      // the checkout uses (lib/shipping-rates.ts)
      const shippingWeight = p.weight && p.weight > 0 ? `\n      <g:shipping_weight>${p.weight} lb</g:shipping_weight>` : ''
      // <g:price> is the regular price; what the shopper pays goes in <g:sale_price>.
      const onSale = !!p.compareAtPrice && p.compareAtPrice > p.price
      const regularPrice = onSale ? (p.compareAtPrice as number) : p.price
      const salePriceTags = onSale ? `\n      <g:sale_price>${p.price.toFixed(2)} USD</g:sale_price>${saleDates}` : ''
      return `    <item>
      <g:id>${escapeXml(p.id)}</g:id>
      <g:title>${escapeXml(searchTitle(p))}</g:title>
      <g:description>${escapeXml(description)}</g:description>
      <g:link>${escapeXml(`${siteUrl}/products/${p.slug}`)}</g:link>
      <g:image_link>${escapeXml(absolute(p.image))}</g:image_link>${additionalImages}
      <g:price>${regularPrice.toFixed(2)} USD</g:price>${salePriceTags}
      <g:availability>${inStock ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:condition>new</g:condition>
      <g:brand>${escapeXml(p.brand?.trim() || DEFAULT_BRAND)}</g:brand>
      <g:google_product_category>${escapeXml(googleProductCategory(p))}</g:google_product_category>
      <g:product_type>${escapeXml(p.category)}</g:product_type>
      <g:identifier_exists>no</g:identifier_exists>${shippingWeight}
    </item>`
    })

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>PawLL Pet</title>
    <link>${siteUrl}</link>
    <description>Premium pet supplies for dogs and cats</description>
${items.join('\n')}
  </channel>
</rss>
`

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  })
}
