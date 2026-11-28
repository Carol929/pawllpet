import { describe, it, expect } from 'vitest'
import type { Product } from '@/lib/product-types'
import { RETIRED_COLLECTION_SLUGS, collections, getCollection, productsInCollection } from '@/lib/collections'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

function p(name: string, category: string, petType: Product['petType'], price: number, categories: string[] = [category]): Product {
  return {
    id: name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    name,
    category,
    categories,
    petType,
    price,
    rating: 0,
    isNew: false,
    isBestSeller: false,
    isDrop: false,
    isBundle: false,
    image: '/product-placeholder.svg',
    description: '',
  }
}

// The live catalog as of 2026-11 (name, primary category, pet type, lowest price).
const catalog: Product[] = [
  p('Calming Cat & Dog Bed', 'beds', 'Both', 29.99),
  p('Dog Rope Ball Toy', 'toys', 'Dog', 9.99, ['toys', 'accessories']),
  p('Adjustable Dog Leash with Shock Absorption', 'accessories', 'Dog', 12.99),
  p('Fashion Dog Collar', 'accessories', 'Dog', 34.99),
  p('Biodegradable Waste Bags', 'accessories', 'Both', 4.99),
  p('CatMint Splash Fish Toy', 'toys', 'Cat', 13.99),
  p('Natural Wood Cat Wand Toy', 'accessories', 'Cat', 11.99),
  p('Luxury Velvet Dog Collar, Gold-Tone Metal Buckle, Adjustable Neck Strap', 'accessories', 'Dog', 24.97),
  p('Cat/Dog Cave -- Bamboo Charcoal Shell', 'beds', 'Both', 79.99),
  p('Slip Lead Dog Leash P', 'accessories', 'Dog', 11.99),
  p('Fashion Dog Leash', 'accessories', 'Dog', 23.99),
  p('Wool Cat/Dog Balls', 'toys', 'Both', 4.99),
  p('Dog Fisbee', 'toys', 'Dog', 6.99),
  p('Dog Poop Bag Holder', 'accessories', 'Dog', 4.99),
  p('Dog Balls -- Popcorn Foam', 'toys', 'Dog', 7.99),
  p('Dog Fetch Toys -- FIsbee, Bone, Pull Ring', 'toys', 'Dog', 9.99, ['toys', 'accessories']),
  p('Fashion Collar + Leash Set', 'accessories', 'Dog', 54.99, []),
]

const namesIn = (slug: string) => {
  const collection = getCollection(slug)
  if (!collection) throw new Error(`no collection ${slug}`)
  return productsInCollection(collection, catalog).map((x) => x.name)
}

describe('collection definitions', () => {
  it('has unique, URL-safe slugs', () => {
    const slugs = collections.map((c) => c.slug)
    expect(new Set(slugs).size).toBe(slugs.length)
    slugs.forEach((slug) => expect(slug).toMatch(/^[a-z0-9-]+$/))
  })

  it('every collection has complete, search-sized copy', () => {
    collections.forEach((c) => {
      expect(c.navLabel).toBeTruthy()
      expect(c.navLabelZh).toBeTruthy()
      expect(c.h1).toBeTruthy()
      expect(c.title.length).toBeLessThanOrEqual(55) // leaves room for " | PawLL Pet"
      expect(c.intro.length).toBeGreaterThan(80)
      expect(c.metaDescription.length).toBeGreaterThanOrEqual(110)
      expect(c.metaDescription.length).toBeLessThanOrEqual(160)
    })
  })

  it('copy never states a price other than the free-shipping threshold or the collection’s own cap', () => {
    collections.forEach((c) => {
      const amounts = [...`${c.intro} ${c.metaDescription}`.matchAll(/\$(\d+(?:\.\d+)?)/g)].map((m) => m[1])
      amounts.forEach((amount) => expect([String(FREE_STANDARD_THRESHOLD), '15']).toContain(amount))
    })
  })

  it('getCollection() finds by slug and rejects unknown or retired slugs', () => {
    expect(getCollection('dog-toys')?.h1).toBe('Dog Toys')
    expect(getCollection('nope')).toBeUndefined()
    RETIRED_COLLECTION_SLUGS.forEach((slug) => expect(getCollection(slug)).toBeUndefined())
  })

  it('every collection matches at least two products in the current catalog', () => {
    collections.forEach((c) => {
      expect(productsInCollection(c, catalog).length, c.slug).toBeGreaterThanOrEqual(2)
    })
  })
})

describe('collection membership', () => {
  it('dog-toys: toys for dogs, including dual cat/dog toys, but no cat-only toys', () => {
    expect(namesIn('dog-toys')).toEqual([
      'Dog Rope Ball Toy',
      'Wool Cat/Dog Balls',
      'Dog Fisbee',
      'Dog Balls -- Popcorn Foam',
      'Dog Fetch Toys -- FIsbee, Bone, Pull Ring',
    ])
  })

  it('cat-toys: includes the wand, which is filed under accessories', () => {
    expect(namesIn('cat-toys')).toEqual(['CatMint Splash Fish Toy', 'Natural Wood Cat Wand Toy', 'Wool Cat/Dog Balls'])
  })

  it('dog-collars-leashes: every collar, leash, slip lead and the set', () => {
    expect(namesIn('dog-collars-leashes')).toEqual([
      'Adjustable Dog Leash with Shock Absorption',
      'Fashion Dog Collar',
      'Luxury Velvet Dog Collar, Gold-Tone Metal Buckle, Adjustable Neck Strap',
      'Slip Lead Dog Leash P',
      'Fashion Dog Leash',
      'Fashion Collar + Leash Set',
    ])
  })

  it('pet-beds: the bed and the cave', () => {
    expect(namesIn('pet-beds')).toEqual(['Calming Cat & Dog Bed', 'Cat/Dog Cave -- Bamboo Charcoal Shell'])
  })

  it('walk-essentials: leashes, waste bags and the holder — no collars on their own', () => {
    const names = namesIn('walk-essentials')
    expect(names).toContain('Biodegradable Waste Bags')
    expect(names).toContain('Dog Poop Bag Holder')
    expect(names).toContain('Slip Lead Dog Leash P')
    expect(names).not.toContain('Fashion Dog Collar')
    expect(names).toHaveLength(6)
  })

  it('gifts-under-15: strictly under $15, and never a product without a price', () => {
    const collection = getCollection('gifts-under-15')!
    const items = productsInCollection(collection, [...catalog, p('Unpriced Draft', 'toys', 'Dog', 0), p('Exactly Fifteen', 'toys', 'Dog', 15)])
    expect(items.every((x) => x.price > 0 && x.price < 15)).toBe(true)
    expect(items.map((x) => x.name)).not.toContain('Unpriced Draft')
    expect(items.map((x) => x.name)).not.toContain('Exactly Fifteen')
    expect(items).toHaveLength(11)
  })

  it('matches on tagged categories as well as the primary one', () => {
    const tagged = p('Crinkle Tunnel', 'accessories', 'Cat', 19.99, ['accessories', 'toys'])
    expect(productsInCollection(getCollection('cat-toys')!, [tagged])).toHaveLength(1)
  })
})
