/**
 * The cart's free-shipping progress bar must count down to the same threshold
 * the checkout enforces, so the cart never promises a different amount.
 */

import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { FreeShipBar } from '@/components/FreeShipBar'
import { FREE_STANDARD_THRESHOLD } from '@/lib/shipping-rates'

vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }) }))

describe('FreeShipBar', () => {
  it('counts down to the threshold the checkout enforces', () => {
    render(<FreeShipBar subtotal={FREE_STANDARD_THRESHOLD - 12.5} />)
    expect(screen.getByText('$12.50')).toBeTruthy()
    expect(screen.queryByText(/unlocked free shipping/i)).toBeNull()
  })

  it('unlocks at exactly the threshold', () => {
    render(<FreeShipBar subtotal={FREE_STANDARD_THRESHOLD} />)
    expect(screen.getByText(/unlocked free shipping/i)).toBeTruthy()
  })
})
