// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { buildLlmsTxt } from '@/lib/llms-txt'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'
import { INDEXNOW_KEY, sitemapUrls } from '../scripts/indexnow.mjs'

describe('IndexNow', () => {
  it('serves a key file whose name and content are the key', () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-f0-9]{32}$/)
    const file = path.join(process.cwd(), 'public', `${INDEXNOW_KEY}.txt`)
    expect(fs.existsSync(file)).toBe(true)
    expect(fs.readFileSync(file, 'utf8').trim()).toBe(INDEXNOW_KEY)
  })

  it('reads this site’s URLs from a sitemap, once each', () => {
    const xml = `<urlset>
      <url><loc>https://pawllpet.com</loc></url>
      <url><loc>https://pawllpet.com/shop</loc></url>
      <url><loc> https://pawllpet.com/shop </loc></url>
      <url><loc>https://example.com/elsewhere</loc></url>
      <url><loc>https://pawllpet.com.evil.example/x</loc></url>
    </urlset>`
    expect(sitemapUrls(xml)).toEqual(['https://pawllpet.com', 'https://pawllpet.com/shop'])
  })
})

describe('llms.txt', () => {
  const text = buildLlmsTxt({
    siteUrl: 'https://pawllpet.com',
    products: [
      { name: 'Dog Flying Disc', slug: 'dog-fisbee', price: 6.99, petType: 'Dog', variants: [{ price: 6.99 }, { price: 6.99 }] },
      { name: 'Fetch Toys', slug: 'fetch-toys', price: 9.99, petType: 'Dog', variants: [{ price: 22.99 }, { price: 9.99 }] },
      { name: 'Calming Bed', slug: 'calming-bed', price: 29.99, petType: 'Both' },
    ],
    posts: [{ slug: 'catnip-vs-silver-vine', title: 'Catnip vs. Silver Vine', excerpt: 'What each plant does.' }],
  })

  it('starts with the site name and a summary block', () => {
    const lines = text.split('\n')
    expect(lines[0]).toBe('# PawLL Pet')
    expect(lines[2].startsWith('> ')).toBe(true)
  })

  it('lists each product with its real price or price range', () => {
    expect(text).toContain('- [Dog Flying Disc](https://pawllpet.com/products/dog-fisbee): $6.99, for dogs')
    expect(text).toContain('- [Fetch Toys](https://pawllpet.com/products/fetch-toys): $9.99–$22.99, for dogs')
    expect(text).toContain('- [Calming Bed](https://pawllpet.com/products/calming-bed): $29.99, for dogs and cats')
  })

  it('quotes the free-shipping threshold the checkout uses', () => {
    expect(text).toContain(`free on orders of $${FREE_STANDARD_THRESHOLD} or more`)
  })

  it('links the guides and never claims international shipping', () => {
    expect(text).toContain('- [Catnip vs. Silver Vine](https://pawllpet.com/blog/catnip-vs-silver-vine): What each plant does.')
    expect(text).toContain('contiguous United States only')
    expect(text).not.toMatch(/international|worldwide/i)
  })
})
