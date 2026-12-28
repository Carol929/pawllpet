import { describe, it, expect } from 'vitest'
import type { Product } from '@/lib/product-types'
import {
  SEARCH_TITLES,
  buildProductBreadcrumbs,
  googleProductCategory,
  searchTitle,
} from '@/lib/product-search'

const SITE = 'https://pawllpet.com'
const PET = 'Animals & Pet Supplies > Pet Supplies'

function product(overrides: Partial<Product> = {}): Product {
  return {
    id: 'prod_1',
    slug: 'new-thing',
    name: 'New Thing',
    category: 'toys',
    petType: 'Dog',
    price: 9.99,
    rating: 0,
    isNew: false,
    isBestSeller: false,
    isDrop: false,
    isBundle: false,
    image: 'https://cdn.example/a.jpg',
    description: 'A thing.',
    ...overrides,
  }
}

describe('searchTitle', () => {
  it('fits a result line with the site name appended', () => {
    for (const title of Object.values(SEARCH_TITLES))
      expect(`${title} | PawLL Pet`.length, title).toBeLessThanOrEqual(65)
  })

  it('is unique per product', () => {
    const titles = Object.values(SEARCH_TITLES)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('makes no claim we removed from the store, and uses no trademark', () => {
    for (const title of Object.values(SEARCH_TITLES)) {
      expect(title).not.toMatch(
        /\b(biodegradable|eco|non-?toxic|indestructible|frisbee|best|vet)\b/i,
      )
    }
  })

  it('falls back to the product name, with a real dash', () => {
    expect(searchTitle(product({ name: 'Dog Balls -- Blue' }))).toBe('Dog Balls – Blue')
  })
})

describe('googleProductCategory', () => {
  const cases: [Partial<Product>, string][] = [
    [
      { name: 'Dog Poop Bag Holder', category: 'accessories' },
      `${PET} > Pet Waste Bag Dispensers & Holders`,
    ],
    [{ name: 'Dog Waste Bags', category: 'accessories' }, `${PET} > Pet Waste Bags`],
    [
      { name: 'Fashion Collar + Leash Set', category: 'accessories' },
      `${PET} > Pet Collars & Harnesses`,
    ],
    [{ name: 'Slip Lead Dog Leash', category: 'accessories' }, `${PET} > Pet Leashes`],
    [
      { name: 'Cat/Dog Cave -- Bamboo Charcoal Shell', category: 'beds', petType: 'Both' },
      `${PET} > Cat Supplies > Cat Beds`,
    ],
    [
      { name: 'Dog Balls -- Popcorn Foam', category: 'toys', petType: 'Both' },
      `${PET} > Dog Supplies > Dog Toys`,
    ],
    [
      { name: 'Natural Wood Cat Wand Toy', category: 'accessories', petType: 'Cat' },
      `${PET} > Cat Supplies > Cat Toys`,
    ],
    [{ name: 'Water Bottle', category: 'accessories' }, PET],
  ]
  it.each(cases)('%o', (overrides, expected) => {
    expect(googleProductCategory(product(overrides))).toBe(expected)
  })
})

describe('buildProductBreadcrumbs', () => {
  type Crumb = { position: number; name: string; item: string }
  const crumbs = (p: Product) => buildProductBreadcrumbs(p, SITE).itemListElement as Crumb[]

  it('goes home, category, product', () => {
    expect(crumbs(product({ name: 'Dog Rope Ball Toy', slug: 'dog-rope-ball-toy' }))).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: SITE },
      { '@type': 'ListItem', position: 2, name: 'Dog Toys', item: `${SITE}/collections/dog-toys` },
      {
        '@type': 'ListItem',
        position: 3,
        name: 'Dog Rope Ball Toy',
        item: `${SITE}/products/dog-rope-ball-toy`,
      },
    ])
  })

  it('never files a product under the gift-price collection', () => {
    expect(crumbs(product({ name: 'Water Bottle', category: 'accessories' }))[1].item).toBe(
      `${SITE}/shop`,
    )
  })
})
