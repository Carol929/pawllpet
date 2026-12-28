/**
 * How products are presented to search engines and shopping feeds.
 *
 * Shelf names ("Wool Cat/Dog Balls", "Dog Balls -- Popcorn Foam") are fine on
 * our own pages but are not what people type into Google. The titles here use
 * the words shoppers search for (checked against Google autocomplete,
 * 2026-12-27) and say only what the product data supports: sizes, materials and
 * counts come from the product descriptions. The on-page name is unchanged.
 *
 * Pure functions (no Prisma, no React).
 */

import { collections } from '@/lib/collections'
import type { Product } from '@/lib/product-types'

/** By slug. A product without an entry uses its own name. */
export const SEARCH_TITLES: Record<string, string> = {
  'fashion-collar-leash-set': 'Dog Collar and Leash Set, Matching Patterns',
  'dog-fetch-toys-fisbee-bone-pull-ring': 'Dog Fetch Toys: Flying Disc, Bone & Tug Ring',
  'dog-balls-popcorn-foam': 'Foam Ball for Dogs, Lightweight 2.8 in Fetch Ball',
  'dog-poop-bag-holder': 'Poop Bag Holder for Leash with 120 Bags',
  'dog-fisbee': 'Dog Flying Disc, Flexible 7.2 in TPR Fetch Toy',
  'wool-cat-dog-balls': 'Wool Balls for Cats & Small Dogs, 2 in',
  'fashion-dog-leash': 'Adjustable Dog Leash in Patterned Webbing',
  'slip-lead-dog-leash-p': 'Slip Lead Dog Leash, 71 in Braided Rope',
  'cat-dog-cave-bamboo-charcoal-shell': 'Cat Cave Bed for Cats & Small Dogs up to 22 lb',
  'luxury-velvet-dog-collar-gold-tone-metal-buckle-adjustable-neck-strap':
    'Velvet Dog Collar with Gold-Tone Metal Buckle',
  'natural-wood-cat-wand-toy': 'Cat Wand Toy with Feathers & Silver Vine Stick',
  'catmint-splash-fish-toy': 'Catnip Fish Toy for Cats with Bell',
  'dog-waste-bags': 'Dog Poop Bags, 240 Count (4 Rolls of 60)',
  'fashion-dog-collar': 'Patterned Dog Collar with Metal D-Ring',
  'adjustable-dog-leash-with-shock-absorption': 'Hands-Free Dog Leash with Shock Absorption, 67 in',
  'dog-rope-ball-toy': 'Rope Ball Dog Toy for Tug & Fetch, 14 in',
  'calming-cat-dog-bed': 'Calming Bed for Cats & Small Dogs, Round Plush',
}

export function searchTitle(product: Pick<Product, 'slug' | 'name'>): string {
  return SEARCH_TITLES[product.slug] ?? product.name.trim().replace(/\s+--\s+/g, ' – ')
}

const PET_SUPPLIES = 'Animals & Pet Supplies > Pet Supplies'

/**
 * The most specific node of Google's product taxonomy that fits. Shopping uses
 * it to decide which searches a product can appear for, so "Pet Supplies" alone
 * leaves reach on the table. Names are from taxonomy-with-ids.en-US.txt.
 */
export function googleProductCategory(
  product: Pick<Product, 'name' | 'category' | 'categories' | 'petType'>,
): string {
  const { name } = product
  const inCategory = (slug: string) =>
    product.category === slug || (product.categories?.includes(slug) ?? false)
  const forDogs = product.petType === 'Dog' || /^dog\b/i.test(name)

  if (/\bbag (holder|dispenser)/i.test(name))
    return `${PET_SUPPLIES} > Pet Waste Bag Dispensers & Holders`
  if (/\b(waste|poop) bag/i.test(name)) return `${PET_SUPPLIES} > Pet Waste Bags`
  if (/\bcollar/i.test(name)) return `${PET_SUPPLIES} > Pet Collars & Harnesses`
  if (/\bleash|\bslip lead/i.test(name)) return `${PET_SUPPLIES} > Pet Leashes`
  if (inCategory('beds'))
    return `${PET_SUPPLIES} > ${forDogs ? 'Dog Supplies > Dog Beds' : 'Cat Supplies > Cat Beds'}`
  if (inCategory('toys') || /\btoys?\b/i.test(name)) {
    return `${PET_SUPPLIES} > ${forDogs ? 'Dog Supplies > Dog Toys' : 'Cat Supplies > Cat Toys'}`
  }
  return PET_SUPPLIES
}

/** Home > category > product, shown in place of the bare URL in results. */
export function buildProductBreadcrumbs(
  product: Product,
  siteUrl: string,
): Record<string, unknown> {
  // Price-based collections are a gift idea, not where a product lives.
  const home = collections.find((c) => c.slug !== 'gifts-under-15' && c.matches(product))
  const trail = [
    { name: 'Home', path: '' },
    home
      ? { name: home.navLabel, path: `/collections/${home.slug}` }
      : { name: 'Shop', path: '/shop' },
    { name: product.name, path: `/products/${product.slug}` },
  ]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((step, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: step.name,
      item: `${siteUrl}${step.path}`,
    })),
  }
}
