/**
 * /checkout/cancel — where Stripe sends a customer who backs out of payment.
 * The page cancels the unpaid order as it loads; this checks what it sends,
 * because the API rejects a cancellation without a reason.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

const search = vi.hoisted(() => ({ params: new URLSearchParams() }))

vi.mock('next/navigation', () => ({ useSearchParams: () => search.params }))
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }))
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }) }))

// Import AFTER mocking
import CheckoutCancel from '@/app/checkout/cancel/page'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue({ ok: true, json: async () => ({ status: 'cancelled' }) })
  vi.stubGlobal('fetch', fetchMock)
  search.params = new URLSearchParams('orderId=cmorder0000000000abcd1234')
})

describe('/checkout/cancel', () => {
  it('cancels the unpaid order with a reason, which the API requires', async () => {
    render(<CheckoutCancel />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/orders/cmorder0000000000abcd1234/cancel')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(init.body as string)).toEqual({ reason: 'Checkout cancelled by customer', onlyIfPending: true })
  })

  it('asks only for an unpaid order to be cancelled, so a reload after paying files no cancellation request', async () => {
    render(<CheckoutCancel />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string).onlyIfPending).toBe(true)
  })

  it('tells the customer the order is cancelled once the API says so', async () => {
    render(<CheckoutCancel />)
    expect(await screen.findByText('Order #ABCD1234 has been cancelled')).toBeInTheDocument()
  })

  it('does not claim the order is cancelled when it was not (already paid)', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ status: 'paid' }) })
    render(<CheckoutCancel />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(screen.queryByText(/has been cancelled/)).not.toBeInTheDocument()
  })

  it('calls nothing without an order id', () => {
    search.params = new URLSearchParams()
    render(<CheckoutCancel />)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
