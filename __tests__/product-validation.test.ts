import { describe, expect, it } from 'vitest'
import { productCreateSchema, productUpdateSchema } from '@/lib/validations/product'

const required = {
  name: 'Wool Ball',
  slug: 'wool-ball',
  description: 'A ball.',
  categoryId: 'cat_1',
  petType: 'Cat' as const,
}

describe('productUpdateSchema', () => {
  it('returns only the fields that were sent', () => {
    // The update route saves every field that is not undefined and replaces
    // the variants when they are present, so a default slipping in here would
    // zero the price and stock and delete the options of a live product.
    expect(productUpdateSchema.parse({})).toEqual({})
    expect(productUpdateSchema.parse({ isNew: true })).toEqual({ isNew: true })
    expect(productUpdateSchema.parse({ status: 'live' })).toEqual({ status: 'live' })
  })

  it('still accepts values that equal the create defaults', () => {
    expect(productUpdateSchema.parse({ price: 0, stock: 0, variants: [] })).toEqual({
      price: 0,
      stock: 0,
      variants: [],
    })
  })

  it('still rejects bad values', () => {
    expect(productUpdateSchema.safeParse({ price: -1 }).success).toBe(false)
    expect(productUpdateSchema.safeParse({ stock: 1.5 }).success).toBe(false)
    expect(productUpdateSchema.safeParse({ length: 109 }).success).toBe(false)
  })
})

describe('productCreateSchema', () => {
  it('fills in the defaults for a new product', () => {
    expect(productCreateSchema.parse(required)).toEqual({
      ...required,
      categoryIds: [],
      price: 0,
      stock: 0,
      status: 'draft',
      isNew: false,
      isBestSeller: false,
      isDrop: false,
      isBundle: false,
      imageUrls: [],
      variants: [],
    })
  })
})
