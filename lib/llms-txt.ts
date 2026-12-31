// Builds /llms.txt: a plain-Markdown summary of the store for AI assistants and
// answer engines (llmstxt.org). Everything in it has to stay true, so the
// numbers come from the same constants the storefront uses and the product and
// article lists are generated, not typed.

import type { Sale } from '@/lib/sale'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

interface LlmsProduct {
  name: string
  slug: string
  price: number
  petType: 'Dog' | 'Cat' | 'Both'
  variants?: { price: number }[]
}

interface LlmsPost {
  slug: string
  title: string
  excerpt: string
}

const forPet = (petType: LlmsProduct['petType']) => (petType === 'Both' ? 'dogs and cats' : petType === 'Dog' ? 'dogs' : 'cats')

function priceLabel(product: LlmsProduct): string {
  const prices = product.variants?.length ? product.variants.map((v) => v.price) : [product.price]
  const low = Math.min(...prices)
  const high = Math.max(...prices)
  return low === high ? `$${low.toFixed(2)}` : `$${low.toFixed(2)}–$${high.toFixed(2)}`
}

/** `sale` is the sale already taken off the products' prices, if one is running. */
export function buildLlmsTxt(args: { siteUrl: string; products: LlmsProduct[]; posts: LlmsPost[]; sale?: Sale | null }): string {
  const { siteUrl, products, posts, sale } = args
  const url = (path: string) => `${siteUrl}${path}`

  const lines = [
    '# PawLL Pet',
    '',
    '> PawLL (pawllpet.com) is a small US pet brand. It sells toys, collars, leashes, beds and walk essentials for dogs and cats, and pledges 1% of every order to animal shelters and rescues.',
    '',
    `Orders ship to the contiguous United States only (no Alaska, Hawaii, PO Box or APO/FPO addresses). Standard shipping is free on orders of $${FREE_STANDARD_THRESHOLD} or more, and pet beds and caves always ship free on standard; other shipping is quoted from live carrier rates at checkout. New customers get 10% off a first order of $50 or more, applied automatically at checkout. An account is required to check out.`,
    '',
    ...(sale ? [`${sale.name.en}: ${sale.percentOff}% off everything through ${sale.lastDay.en}, ${sale.lastDay.iso.slice(0, 4)}. The prices below already include it.`, ''] : []),
    '## Products',
    '',
    ...products.map((p) => `- [${p.name}](${url(`/products/${p.slug}`)}): ${priceLabel(p)}, for ${forPet(p.petType)}`),
    '',
    '## Guides',
    '',
    ...posts.map((p) => `- [${p.title}](${url(`/blog/${p.slug}`)}): ${p.excerpt}`),
    '',
    '## Shopping and policies',
    '',
    `- [Shop all products](${url('/shop')})`,
    `- [Shipping policy](${url('/shipping-policy')})`,
    `- [Returns policy](${url('/returns-policy')})`,
    `- [Exchange policy](${url('/exchange-policy')})`,
    `- [FAQ](${url('/faq')})`,
    `- [Giving: the 1% pledge and donation record](${url('/giving')})`,
    `- [Contact](${url('/contact')})`,
    '',
  ]
  return lines.join('\n')
}
