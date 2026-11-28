import { describe, it, expect } from 'vitest'
import { FREE_GIFT_MIN_PAID_TOTAL, freeGiftBlocked } from '@/lib/checkout-rules'

describe('freeGiftBlocked', () => {
  it('does not treat a variant-priced item as a gift', () => {
    // Regression: the Bone variant of the fetch toys costs $9.99 while its
    // product row has a base price of 0. That order was refused with
    // "Spend $10 or more to redeem your free gift".
    expect(freeGiftBlocked([{ price: 9.99, quantity: 1 }])).toBe(false)
  })

  it('allows any order without a free line, however small', () => {
    expect(freeGiftBlocked([{ price: 4.99, quantity: 1 }])).toBe(false)
  })

  it('blocks a gift when the paid items are under the minimum', () => {
    expect(freeGiftBlocked([{ price: 0, quantity: 1 }, { price: 9.99, quantity: 1 }])).toBe(true)
  })

  it('blocks an order that is only a gift', () => {
    expect(freeGiftBlocked([{ price: 0, quantity: 1 }])).toBe(true)
  })

  it('allows a gift once the paid items reach the minimum', () => {
    expect(freeGiftBlocked([{ price: 0, quantity: 1 }, { price: FREE_GIFT_MIN_PAID_TOTAL, quantity: 1 }])).toBe(false)
  })

  it('counts quantity toward the minimum', () => {
    expect(freeGiftBlocked([{ price: 0, quantity: 1 }, { price: 4.99, quantity: 3 }])).toBe(false)
  })
})
