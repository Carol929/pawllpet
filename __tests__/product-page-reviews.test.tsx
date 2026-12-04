/**
 * The reviews part of a product page: stars and an average only when buyers
 * have reviewed the product, and the review form only for a customer who
 * bought it. The page's other dependencies are stubbed; fetch answers from
 * what each test sets up.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import type { Product } from '@/lib/product-types'

const session = vi.hoisted(() => ({ user: null as null | { id: string } }))

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}))
// A stand-in for next/image: the page's pictures are not what is under test.
vi.mock('next/image', () => ({
  default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/lib/cart-context', () => ({ useCart: () => ({ addItem: vi.fn() }) }))
vi.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user: session.user }) }))
vi.mock('@/lib/i18n', () => ({ useLocale: () => ({ locale: 'en' }) }))
vi.mock('@/lib/use-products', () => ({ useProducts: () => ({ products: [] }) }))
vi.mock('@/lib/wishlist-context', () => ({
  useWishlist: () => ({ toggle: vi.fn(), isWished: () => false }),
}))
vi.mock('@/lib/recently-viewed', () => ({ recordView: vi.fn() }))
vi.mock('@/components/ProductGrid', () => ({ ProductGrid: () => null }))
vi.mock('@/components/RecentlyViewed', () => ({ RecentlyViewed: () => null }))

// Import AFTER mocking
import { ProductDetailClient } from '@/app/products/[slug]/ProductDetailClient'

const product = (rating: number): Product => ({
  id: 'prod_wool',
  slug: 'wool-ball',
  name: 'Wool Ball',
  category: 'toys',
  petType: 'Both',
  price: 4.99,
  rating,
  isNew: false,
  isBestSeller: false,
  isDrop: false,
  isBundle: false,
  image: '/wool.jpg',
  description: 'A ball made of wool.',
  stock: 5,
})

type ApiReview = {
  id: string
  rating: number
  title?: string
  body?: string
  createdAt: string
  user: { name: string }
}
const apiReview = (id: string, rating: number, body: string, name: string): ApiReview => ({
  id,
  rating,
  body,
  createdAt: '2026-11-20T15:00:00.000Z',
  user: { name },
})

let reviews: ApiReview[]
let canReview: boolean
let postResponse: { status: number; body: unknown }
const posted: unknown[] = []

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

beforeEach(() => {
  session.user = null
  reviews = []
  canReview = false
  postResponse = { status: 200, body: {} }
  posted.length = 0
  window.HTMLElement.prototype.scrollIntoView = vi.fn()
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/products/wool-ball/reviews/eligibility') return json({ canReview })
      if (url === '/api/products/wool-ball/reviews' && init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)))
        return json(postResponse.body, postResponse.status)
      }
      if (url === '/api/products/wool-ball/reviews') return json(reviews)
      if (url === '/api/pets') return json([])
      throw new Error(`unexpected fetch: ${url}`)
    }),
  )
})

const fetchedUrls = () => vi.mocked(fetch).mock.calls.map(([url]) => url)
const reviewsLoaded = () =>
  waitFor(() => expect(fetchedUrls()).toContain('/api/products/wool-ball/reviews'))
const openReviewsTab = () => userEvent.click(screen.getByRole('button', { name: /^Reviews \(/ }))
const ratingRow = () => screen.queryByRole('button', { name: /^Rated / })

describe('product page — a product no buyer has reviewed', () => {
  it('shows no stars, no average and no "0.0" anywhere', async () => {
    const { container } = render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    expect(ratingRow()).toBeNull()

    await openReviewsTab()
    expect(screen.getByText('No reviews yet.')).toBeInTheDocument()
    expect(container.querySelector('.pdp-review-summary')).toBeNull()
    expect(container.querySelector('.pdp-rating-stars')).toBeNull()
    expect(container.textContent).not.toContain('0.0')
    // the old summary printed a star next to a dash and "0 reviews"
    const tab = container.querySelector('.pdp-reviews')
    expect(tab?.textContent).not.toContain('—')
    expect(tab?.textContent).not.toMatch(/0 reviews/)
    expect(tab?.querySelector('svg')).toBeNull()
    expect(screen.getByRole('button', { name: 'Reviews (0)' })).toBeInTheDocument()
  })

  it('drops the rating it was rendered with once the review list comes back empty', async () => {
    // What a stale page would look like: the server said 5.0, but there is no
    // buyer review to show beneath it.
    render(<ProductDetailClient product={product(5)} />)
    await waitFor(() => expect(ratingRow()).toBeNull())
  })

  it('does not invite everyone to "be the first to review"', async () => {
    const { container } = render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    await openReviewsTab()
    expect(container.textContent).not.toMatch(/be the first/i)
  })
})

describe('product page — a product buyers have reviewed', () => {
  beforeEach(() => {
    reviews = [
      apiReview('r2', 4, 'Rolls well.', 'Bo Park'),
      apiReview('r1', 5, 'My cat loves it.', 'Ann Lee'),
    ]
  })

  it('shows the average and count of the reviews it lists', async () => {
    render(<ProductDetailClient product={product(4.5)} />)
    const row = await screen.findByRole('button', {
      name: 'Rated 4.5 out of 5, 2 reviews — read reviews',
    })
    expect(within(row).getByText('4.5 · 2 reviews')).toBeInTheDocument()

    await userEvent.click(row)
    expect(screen.getByText('Rolls well.')).toBeInTheDocument()
    expect(screen.getByText('My cat loves it.')).toBeInTheDocument()
    expect(screen.getByText('2 reviews')).toBeInTheDocument()
  })

  it('takes the average from the listed reviews when the page was rendered with a different one', async () => {
    render(<ProductDetailClient product={product(0)} />)
    expect(
      await screen.findByRole('button', { name: 'Rated 4.5 out of 5, 2 reviews — read reviews' }),
    ).toBeInTheDocument()
  })

  it('says "1 review" for one', async () => {
    reviews = [apiReview('r1', 3, 'Fine.', 'Ann Lee')]
    render(<ProductDetailClient product={product(3)} />)
    expect(
      await screen.findByRole('button', { name: 'Rated 3.0 out of 5, 1 review — read reviews' }),
    ).toBeInTheDocument()
  })
})

describe('product page — who gets the review form', () => {
  const NOTE = 'Reviews come from customers who bought this item.'

  it('tells a visitor who is not signed in where reviews come from, and never asks whether they may review', async () => {
    render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    await openReviewsTab()
    expect(screen.getByText(NOTE)).toBeInTheDocument()
    expect(screen.queryByText('Write a Review')).toBeNull()
    expect(fetchedUrls()).not.toContain('/api/products/wool-ball/reviews/eligibility')
  })

  it('tells a signed-in customer who has not bought the product the same thing', async () => {
    session.user = { id: 'window_shopper' }
    render(<ProductDetailClient product={product(0)} />)
    await waitFor(() =>
      expect(fetchedUrls()).toContain('/api/products/wool-ball/reviews/eligibility'),
    )
    await openReviewsTab()
    expect(screen.getByText(NOTE)).toBeInTheDocument()
    expect(screen.queryByText('Write a Review')).toBeNull()
  })

  it('gives the form to a customer who bought the product, and lists their review once saved', async () => {
    session.user = { id: 'buyer_a' }
    canReview = true
    render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    await openReviewsTab()

    expect(await screen.findByText('Write a Review')).toBeInTheDocument()
    expect(screen.queryByText(NOTE)).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: '4 out of 5' }))
    await userEvent.type(screen.getByPlaceholderText('Title (optional)'), 'Good ball')
    await userEvent.type(screen.getByPlaceholderText('Share your experience...'), 'Rolls well.')
    reviews = [apiReview('r1', 4, 'Rolls well.', 'Ann Lee')]
    await userEvent.click(screen.getByRole('button', { name: 'Submit Review' }))

    await waitFor(() =>
      expect(posted).toEqual([{ rating: 4, title: 'Good ball', body: 'Rolls well.' }]),
    )
    expect(
      await screen.findByRole('button', { name: 'Rated 4.0 out of 5, 1 review — read reviews' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reviews (1)' })).toBeInTheDocument()
  })

  it('shows the server’s reason when a review is refused', async () => {
    session.user = { id: 'buyer_a' }
    canReview = true
    postResponse = {
      status: 403,
      body: { error: 'Only customers who have bought this item can review it.' },
    }
    render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    await openReviewsTab()
    await userEvent.click(await screen.findByRole('button', { name: 'Submit Review' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Only customers who have bought this item can review it.',
    )
    expect(ratingRow()).toBeNull()
  })

  it('caps the title and body at the lengths the server accepts', async () => {
    session.user = { id: 'buyer_a' }
    canReview = true
    render(<ProductDetailClient product={product(0)} />)
    await reviewsLoaded()
    await openReviewsTab()
    expect(await screen.findByPlaceholderText('Title (optional)')).toHaveAttribute(
      'maxlength',
      '120',
    )
    expect(screen.getByPlaceholderText('Share your experience...')).toHaveAttribute(
      'maxlength',
      '2000',
    )
  })
})
