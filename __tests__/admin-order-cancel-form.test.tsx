/**
 * The "Stock" choice on the admin cancellation form: what the admin picks, what
 * is sent to the API as a result, and that the note the API writes about stock
 * is shown once the order is cancelled.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import AdminOrders from '@/app/admin/orders/page'

const fetchMock = vi.fn()

const order = (overrides: Record<string, unknown> = {}) => ({
  id: 'cmorder0000000000abcd1234',
  status: 'paid',
  total: 34.98,
  subtotal: 34.98,
  shipping: 0,
  createdAt: '2026-12-01T15:00:00.000Z',
  cancellationReason: null,
  resolution: null,
  refundAmount: null,
  adminNote: null,
  user: { fullName: 'Jane Doe', email: 'jane@example.com' },
  items: [{ id: 'item_1', name: 'Wool Cat/Dog Balls - Single Ball', image: '/wool.jpg', price: 4.99, quantity: 2 }],
  shippingAddress: { fullName: 'Jane Doe', street: '742 Evergreen Ter', city: 'Arlington', state: 'VA', zip: '22202' },
  ...overrides,
})

const STOCK_NOTE = 'Sorry about that!\nStock put back: 2 × Wool Cat/Dog Balls - Single Ball.'

function serve(listed: ReturnType<typeof order>) {
  fetchMock.mockImplementation(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'PATCH') {
      return { ok: true, json: async () => ({ ...listed, status: 'cancelled', resolution: 'full_refund', refundAmount: listed.total, adminNote: STOCK_NOTE }) }
    }
    return { ok: true, json: async () => ({ orders: [listed], total: 1, pages: 1 }) }
  })
}

function sentToApi(): Record<string, unknown> {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')
  if (!call) throw new Error('the form did not PATCH the order')
  return JSON.parse(call[1].body as string)
}

async function openCancelForm(user: ReturnType<typeof userEvent.setup>) {
  render(<AdminOrders />)
  await user.click(await screen.findByRole('button', { name: /Open order #ABCD1234/ }))
  await user.type(screen.getByPlaceholderText('Why is this order being cancelled?'), 'Customer changed their mind')
}

const confirm = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Confirm Cancellation & Email Customer' }))

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

describe('admin cancellation form — stock', () => {
  it('leaves the decision to the server unless the admin picks something', async () => {
    serve(order())
    const user = userEvent.setup()
    await openCancelForm(user)

    expect(screen.getByDisplayValue('Decide automatically')).toBeInTheDocument()
    await confirm(user)

    await waitFor(() => expect(sentToApi().status).toBe('cancelled'))
    expect(sentToApi()).not.toHaveProperty('restock')
  })

  it('sends restock: true when the admin says the items are still here', async () => {
    serve(order({ status: 'processing', shippedAt: '2026-12-01T15:00:05.000Z', trackingNumber: '9400 1000 0000' }))
    const user = userEvent.setup()
    await openCancelForm(user)

    await user.selectOptions(screen.getByDisplayValue('Decide automatically'), 'Put the items back in stock (they are still with me)')
    await confirm(user)

    await waitFor(() => expect(sentToApi().restock).toBe(true))
  })

  it('sends restock: false when the admin says to leave stock as it is', async () => {
    serve(order())
    const user = userEvent.setup()
    await openCancelForm(user)

    await user.selectOptions(screen.getByDisplayValue('Decide automatically'), 'Leave stock as it is')
    await confirm(user)

    await waitFor(() => expect(sentToApi().restock).toBe(false))
  })

  it('offers no stock choice for an unpaid order: nothing came off the shelf for it', async () => {
    serve(order({ status: 'pending' }))
    const user = userEvent.setup()
    await openCancelForm(user)

    expect(screen.queryByDisplayValue('Decide automatically')).not.toBeInTheDocument()
    await confirm(user)
    await waitFor(() => expect(sentToApi().status).toBe('cancelled'))
    expect(sentToApi()).not.toHaveProperty('restock')
  })

  it('shows what happened to stock once the order is cancelled', async () => {
    serve(order())
    const user = userEvent.setup()
    await openCancelForm(user)
    await confirm(user)

    expect(await screen.findByText(/Stock put back: 2 × Wool Cat\/Dog Balls - Single Ball\./)).toBeInTheDocument()
  })

  it('starts each order on "Decide automatically" again', async () => {
    serve(order())
    const user = userEvent.setup()
    await openCancelForm(user)
    await user.selectOptions(screen.getByDisplayValue('Decide automatically'), 'Leave stock as it is')

    await user.click(screen.getByRole('button', { name: '← Back' }))
    await user.click(await screen.findByRole('button', { name: /Open order #ABCD1234/ }))

    expect(screen.getByDisplayValue('Decide automatically')).toBeInTheDocument()
  })
})
