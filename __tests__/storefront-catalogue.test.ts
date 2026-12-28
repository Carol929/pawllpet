/**
 * The helpers that turn catalogue text into the storefront: short card names,
 * colour/size pickers, product page sections, "goes well with" and the shop
 * page's category sections. All read what is typed in the admin, so the cases
 * below use the shapes that appear there.
 */

import { describe, expect, it } from 'vitest'
import { cardDetail, cardName, tidyDashes } from '@/lib/product-names'
import { findVariant, optionValues, readVariantOptions, sizeLetter, startingVariant } from '@/lib/variant-options'
import { parseDescription, withUsUnits } from '@/lib/product-description'
import { relatedProducts } from '@/lib/related'
import { groupIntoSections } from '@/lib/shop-params'
import type { Product } from '@/lib/product-types'

describe('card names', () => {
  it('keeps the first part of a long name and moves the rest to the second line', () => {
    const name = 'Luxury Velvet Dog Collar, Gold-Tone Metal Buckle, Adjustable Neck Strap'
    expect(cardName(name)).toBe('Luxury Velvet Dog Collar')
    expect(cardDetail(name)).toBe('Gold-Tone Metal Buckle, Adjustable Neck Strap')
  })

  it('splits a short name only at " -- "', () => {
    expect(cardName('Dog Balls -- Popcorn Foam')).toBe('Dog Balls')
    expect(cardName('Calming Cat & Dog Bed')).toBe('Calming Cat & Dog Bed')
    expect(cardDetail('Calming Cat & Dog Bed')).toBe('')
  })

  it('does not reduce a name to a single word', () => {
    expect(cardName('Collar, extra wide and padded for large dogs')).toBe('Collar, extra wide and padded for large dogs')
  })

  it('shows a typed " -- " as a dash', () => {
    expect(tidyDashes('Pink -- Wood')).toBe('Pink – Wood')
  })
})

describe('variant options', () => {
  it('splits pattern and size, and finds the variant by its original position', () => {
    const options = readVariantOptions(['Florida Medium', 'Florida Large', 'Totem Medium', 'Totem Large'])
    expect(options.labels).toEqual(['pattern', 'size'])
    expect(optionValues(options, 0)).toEqual(['Florida', 'Totem'])
    expect(optionValues(options, 1, 'Totem')).toEqual(['Medium', 'Large'])
    expect(findVariant(options, ['Totem', 'Medium'])).toBe(2)
  })

  it('returns null for a combination that is not sold', () => {
    const options = readVariantOptions(['Brown — S', 'Brown — M', 'Black — M'])
    expect(findVariant(options, ['Black', 'S'])).toBeNull()
    expect(findVariant(options, ['Black', null])).toBeNull()
  })

  it('leaves names alone when they do not all split the same way', () => {
    const options = readVariantOptions(['Single Ball', 'Set of 3 — Mixed'])
    expect(options.labels).toHaveLength(1)
    expect(options.parts).toEqual([['Single Ball'], ['Set of 3 — Mixed']])
  })

  it('opens on a variant that is in stock, at the listed price', () => {
    expect(startingVariant([{ price: 10, stock: 0 }, { price: 12, stock: 5 }, { price: 10, stock: 3 }], 10)).toBe(2)
    expect(startingVariant([], 10)).toBeNull()
  })

  it('reads the size letter from a variant name', () => {
    expect(sizeLetter('Florida Medium')).toBe('M')
    expect(sizeLetter('Brown — L')).toBe('L')
    expect(sizeLetter('Orange')).toBeNull()
  })
})

describe('product descriptions', () => {
  const parsed = parseDescription(
    [
      'Description: A soft collar for everyday walks. It wipes clean.',
      'Key Features:',
      '• Metal buckle',
      'Holds firmly when a dog pulls.',
      '• Two sizes',
      'Product Details:',
      'Color: Brown',
      'Material: Velvet',
      'Size Chart:',
      'S: Neck 28–48 cm (11.02–18.90 in), Width 2 cm (0.79 in)',
      'Brand Philosophy:',
      'We love pets.',
    ].join('\n'),
  )

  it('moves the opening sentence out and does not repeat it', () => {
    expect(parsed.lead).toBe('A soft collar for everyday walks.')
    expect(parsed.intro).toEqual(['It wipes clean.'])
  })

  it('keeps each feature with the sentence that explains it', () => {
    expect(parsed.sections).toEqual([
      { heading: 'Key Features', text: [], features: [{ title: 'Metal buckle', body: 'Holds firmly when a dog pulls.' }, { title: 'Two sizes' }] },
    ])
  })

  it('reads specs and the size chart', () => {
    expect(parsed.specs).toEqual([['Color', 'Brown']])
    expect(parsed.sizes).toEqual([{ size: 'S', cells: { Neck: '28–48 cm (11.02–18.90 in)', Width: '2 cm (0.79 in)' } }])
  })

  it('copes with an empty description', () => {
    expect(parseDescription(undefined)).toMatchObject({ lead: '', intro: [], sections: [], sizes: [] })
  })

  it('adds US units to metric-only values and leaves the rest alone', () => {
    expect(withUsUnits('20–30 cm')).toBe('7.9–11.8 in (20–30 cm)')
    expect(withUsUnits('10 kg')).toBe('22 lb (10 kg)')
    expect(withUsUnits('4 in')).toBe('4 in')
    expect(withUsUnits('Adjustable')).toBe('Adjustable')
  })
})

const product = (id: string, over: Partial<Product> = {}): Product =>
  ({ id, slug: id, name: id, price: 10, image: '', category: 'accessories', petType: 'Dog', stock: 5, rating: 0, ...over }) as Product

const variants = (...names: string[]) => names.map((name) => ({ name, price: 10, stock: 1 })) as Product['variants']

describe('related products', () => {
  const collar = product('collar', { variants: variants('Totem — S', 'Totem — M') })

  it('puts the matching pattern first, then the same category', () => {
    const all = [
      collar,
      product('toy', { category: 'toys' }),
      product('bags'),
      product('leash', { variants: variants('Totem — S', 'Totem — L') }),
    ]
    expect(relatedProducts(collar, all).map((p) => p.id)).toEqual(['leash', 'bags', 'toy'])
  })

  it('never offers the other animal, the item itself or something sold out', () => {
    const all = [collar, product('cat-toy', { petType: 'Cat' }), product('gone', { stock: 0 }), product('any', { petType: 'Both' })]
    expect(relatedProducts(collar, all).map((p) => p.id)).toEqual(['any'])
  })
})

describe('shop sections', () => {
  it('shows every product once, and nothing goes missing', () => {
    const toy = { id: 't', category: 'toys' }
    const bed = { id: 'b', category: 'beds', categories: ['toys'] }
    const odd = { id: 'o', category: 'misc' }
    const { sections, rest } = groupIntoSections({ toys: [toy] }, [toy, bed, odd])
    const shown = [...sections.flatMap((s) => s.products), ...rest].map((p) => p.id)
    expect(shown.sort()).toEqual(['b', 'o', 't'])
    expect(rest).toEqual([odd])
  })
})
