/**
 * Category landing pages (/collections/<slug>).
 *
 * Each collection is a rule over the live product list, not a hand-picked set,
 * so new products show up on their own and nothing here needs a database
 * change. Copy must stay factual: only say what the product data supports
 * (materials, what is in the range). Prices and counts are rendered from the
 * live products on the page, never written into the copy.
 *
 * Pure data + functions (no Prisma, no React) — safe for client components.
 */

import type { Product } from '@/lib/product-types'

export type Collection = {
  slug: string
  /** Short label for navigation and cards. */
  navLabel: string
  navLabelZh: string
  /** <title> (the site name is appended by the root layout). */
  title: string
  h1: string
  /** 2–3 factual sentences shown under the heading. */
  intro: string
  metaDescription: string
  matches: (product: Product) => boolean
}

const hasCategory = (p: Product, slug: string) => p.category === slug || (p.categories?.includes(slug) ?? false)
const named = (p: Product, pattern: RegExp) => pattern.test(p.name)
const forDogs = (p: Product) => p.petType === 'Dog' || p.petType === 'Both'
const forCats = (p: Product) => p.petType === 'Cat' || p.petType === 'Both'
// A few toys are filed under "accessories" in the admin, so go by name as well.
const isToy = (p: Product) => hasCategory(p, 'toys') || named(p, /\btoys?\b/i)
const isLeash = (p: Product) => named(p, /\bleash|\bslip lead/i)
const isCollar = (p: Product) => named(p, /\bcollar/i)
const isWasteBagGear = (p: Product) => named(p, /\bwaste bag|\bpoop bag/i)

/** Shown in this order in navigation and on /collections. */
export const collections: Collection[] = [
  {
    slug: 'dog-toys',
    navLabel: 'Dog Toys',
    navLabelZh: '狗狗玩具',
    title: 'Dog Toys — Fetch, Tug & Chew',
    h1: 'Dog Toys',
    intro:
      'Fetch, tug, and chew toys for dogs: TPR flying discs, bones, and pull rings, a rope ball with a reflective nylon rope, lightweight foam balls, and natural wool balls. Mix a few shapes and textures to keep playtime interesting.',
    metaDescription:
      'Shop PawLL dog toys: TPR flying discs, bones and pull rings, rope balls, foam balls, and wool balls. Ships from Arlington, VA — free standard shipping over $35.',
    matches: (p) => isToy(p) && forDogs(p),
  },
  {
    slug: 'cat-toys',
    navLabel: 'Cat Toys',
    navLabelZh: '猫咪玩具',
    title: 'Cat Toys — Wands, Catnip Fish & Wool Balls',
    h1: 'Cat Toys',
    intro:
      'Toys that give indoor cats something to stalk, bat, and pounce on: catnip-filled plush fish with a built-in bell, a feather teaser wand with a silver vine stick, and natural wool balls.',
    metaDescription:
      'Shop PawLL cat toys: catnip plush fish with a bell, a feather teaser wand with silver vine, and natural wool balls. Free standard shipping on orders over $35.',
    matches: (p) => isToy(p) && forCats(p),
  },
  {
    slug: 'dog-collars-leashes',
    navLabel: 'Collars & Leashes',
    navLabelZh: '项圈和牵引绳',
    title: 'Dog Collars & Leashes',
    h1: 'Dog Collars & Leashes',
    intro:
      'Collars and leashes for everyday walks: patterned polyester-webbing collars with matching leashes, a velvet collar with a gold-tone metal buckle, a shock-absorbing nylon leash, and a braided slip lead. Choose your pattern and size on each product page.',
    metaDescription:
      'Shop PawLL dog collars and leashes: patterned webbing collars with matching leashes, a velvet collar, a shock-absorbing leash, and a braided slip lead.',
    matches: (p) => (isCollar(p) || isLeash(p)) && forDogs(p),
  },
  {
    slug: 'pet-beds',
    navLabel: 'Pet Beds',
    navLabelZh: '宠物床和宠物窝',
    title: 'Pet Beds & Caves for Cats and Dogs',
    h1: 'Pet Beds & Caves',
    intro:
      'Soft places to nap: a plush calming bed with raised edges and an anti-slip bottom, and a semi-enclosed fleece cave for pets who like to hide away.',
    metaDescription:
      'Shop PawLL pet beds: a plush calming bed with an anti-slip bottom and a semi-enclosed fleece cave for cats and dogs. Ships from Arlington, VA.',
    matches: (p) => hasCategory(p, 'beds'),
  },
  {
    slug: 'walk-essentials',
    navLabel: 'Walk Essentials',
    navLabelZh: '外出用品',
    title: 'Dog Walk Essentials — Leashes, Waste Bags & Holders',
    h1: 'Walk Essentials',
    intro:
      'Everything that goes out the door with you: leashes, waste bags, and a waste bag holder that comes with two rolls of bags.',
    metaDescription:
      'Dog walk essentials from PawLL: leashes, waste bags, and a bag holder that comes with two rolls. Free standard shipping on orders over $35.',
    matches: (p) => isLeash(p) || isWasteBagGear(p),
  },
  {
    slug: 'gifts-under-15',
    navLabel: 'Gifts Under $15',
    navLabelZh: '$15 以下的礼物',
    title: 'Pet Gifts Under $15',
    h1: 'Pet Gifts Under $15',
    intro:
      'Small treats for the dogs and cats on your list — toys and walk gear with options under $15. Add a few to one order to reach free standard shipping at $35.',
    metaDescription:
      'Pet gifts under $15 from PawLL: dog and cat toys, waste bags, and walk gear. Stocking stuffers that ship from Arlington, VA.',
    matches: (p) => p.price > 0 && p.price < 15,
  },
]

export function getCollection(slug: string): Collection | undefined {
  return collections.find((c) => c.slug === slug)
}

export function productsInCollection(collection: Collection, products: Product[]): Product[] {
  return products.filter(collection.matches)
}

/**
 * Slugs of the placeholder collections this page shipped with (three invented
 * themes that all listed the same eight products). Kept so old URLs redirect to
 * the collections index instead of 404ing.
 */
export const RETIRED_COLLECTION_SLUGS = ['spring-social-club', 'cozy-evenings', 'weekend-travel-kit']
