/**
 * The review rules that need no database (lib/reviews.ts) and what a submitted
 * review may contain (lib/validations/review.ts).
 */

import * as fs from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import {
  NO_RATING,
  PAID_ORDER_STATUSES,
  REVIEW_BODY_MAX,
  REVIEW_TITLE_MAX,
  orderCountsAsPurchase,
  purchaseKey,
  shownRating,
  summarizeRatings,
} from '@/lib/reviews'
import { parseReviewInput } from '@/lib/validations/review'

describe('orderCountsAsPurchase', () => {
  it.each(['paid', 'processing', 'shipped', 'delivered', 'cancellation_requested'])(
    'counts a %s order',
    (status) => {
      expect(orderCountsAsPurchase({ status, deliveredAt: null })).toBe(true)
    },
  )

  it('covers every paid status the rest of the app uses', () => {
    expect([...PAID_ORDER_STATUSES].sort()).toEqual([
      'cancellation_requested',
      'delivered',
      'paid',
      'processing',
      'shipped',
    ])
  })

  it('does not count an order that was never paid', () => {
    expect(orderCountsAsPurchase({ status: 'pending', deliveredAt: null })).toBe(false)
  })

  it('does not count an order cancelled before it arrived', () => {
    expect(orderCountsAsPurchase({ status: 'cancelled', deliveredAt: null })).toBe(false)
  })

  it('counts an order cancelled after it arrived — the customer had the product', () => {
    expect(
      orderCountsAsPurchase({ status: 'cancelled', deliveredAt: new Date('2026-11-20T15:00:00Z') }),
    ).toBe(true)
    expect(
      orderCountsAsPurchase({ status: 'cancelled', deliveredAt: '2026-11-20T15:00:00Z' }),
    ).toBe(true)
  })

  it('does not count a status it has never heard of', () => {
    expect(orderCountsAsPurchase({ status: 'refunded', deliveredAt: null })).toBe(false)
    expect(orderCountsAsPurchase({ status: '', deliveredAt: null })).toBe(false)
  })
})

describe('purchaseKey', () => {
  it('cannot confuse one customer + product with another', () => {
    expect(purchaseKey('ab', 'c')).not.toBe(purchaseKey('a', 'bc'))
    expect(purchaseKey('user_1', 'prod_1')).toBe(purchaseKey('user_1', 'prod_1'))
  })
})

describe('parseReviewInput', () => {
  const parsed = (input: unknown) => {
    const result = parseReviewInput(input)
    if (!result.ok) throw new Error(`expected a valid review, got: ${result.error}`)
    return result.data
  }
  const rejected = (input: unknown) => {
    const result = parseReviewInput(input)
    if (result.ok) throw new Error('expected the review to be rejected')
    return result.error
  }

  it('accepts a rating with a title and a body, trimmed', () => {
    expect(
      parsed({ rating: 4, title: '  Sturdy  ', body: '  Survived a week with a terrier.\n' }),
    ).toEqual({
      rating: 4,
      title: 'Sturdy',
      body: 'Survived a week with a terrier.',
    })
  })

  it('accepts a rating on its own', () => {
    expect(parsed({ rating: 5 })).toEqual({ rating: 5, title: null, body: null })
    expect(parsed({ rating: 1, title: null, body: undefined })).toEqual({
      rating: 1,
      title: null,
      body: null,
    })
  })

  it('stores text that is empty or only spaces as null', () => {
    expect(parsed({ rating: 3, title: '', body: '   ' })).toEqual({
      rating: 3,
      title: null,
      body: null,
    })
  })

  it('ignores fields it does not know', () => {
    expect(
      parsed({ rating: 5, userId: 'someone_else', productId: 'other', createdAt: '2020-01-01' }),
    ).toEqual({
      rating: 5,
      title: null,
      body: null,
    })
  })

  it.each([
    ['missing', {}],
    ['zero', { rating: 0 }],
    ['six', { rating: 6 }],
    ['negative', { rating: -1 }],
    ['a fraction', { rating: 4.5 }],
    ['a numeric string', { rating: '5' }],
    ['null', { rating: null }],
    ['true', { rating: true }],
    ['NaN', { rating: Number.NaN }],
  ])('rejects a rating that is %s', (_label, input) => {
    expect(rejected(input)).toBe('Rating must be a whole number from 1 to 5.')
  })

  it('measures length after trimming', () => {
    expect(parsed({ rating: 5, title: `  ${'t'.repeat(REVIEW_TITLE_MAX)}  ` }).title).toHaveLength(
      REVIEW_TITLE_MAX,
    )
    expect(parsed({ rating: 5, body: `${'b'.repeat(REVIEW_BODY_MAX)}\n\n` }).body).toHaveLength(
      REVIEW_BODY_MAX,
    )
  })

  it('rejects a title or body over the limit, and says which', () => {
    expect(rejected({ rating: 5, title: 't'.repeat(REVIEW_TITLE_MAX + 1) })).toBe(
      'Title must be 120 characters or fewer.',
    )
    expect(rejected({ rating: 5, body: 'b'.repeat(REVIEW_BODY_MAX + 1) })).toBe(
      'Review must be 2,000 characters or fewer.',
    )
  })

  it('rejects a title or body that is not text', () => {
    expect(rejected({ rating: 5, title: 42 })).toBe('Title must be text.')
    expect(rejected({ rating: 5, body: { $ne: null } })).toBe('Review must be text.')
  })

  it.each([[null], [undefined], ['five stars'], [5], [[]]])(
    'rejects a request body of %j',
    (input) => {
      expect(parseReviewInput(input).ok).toBe(false)
    },
  )
})

describe('summarizeRatings', () => {
  it('has nothing to say when there are no ratings', () => {
    expect(summarizeRatings([])).toEqual(NO_RATING)
    expect(NO_RATING).toEqual({ average: 0, count: 0 })
  })

  it('averages and counts', () => {
    expect(summarizeRatings([5])).toEqual({ average: 5, count: 1 })
    expect(summarizeRatings([5, 4])).toEqual({ average: 4.5, count: 2 })
    expect(summarizeRatings([5, 4, 1, 2])).toEqual({ average: 3, count: 4 })
  })
})

// ═══════════════════════════════════════════════════════════
// The rules only hold if nothing reaches the reviews table
// around them. The table once held reviews written by a script
// (16 five-star rows in 20 seconds), shown on every product page.
// ═══════════════════════════════════════════════════════════

describe('the reviews table is only reached through the buyers-only code', () => {
  const root = path.resolve(__dirname, '..')
  const sourceFiles = (dir: string): string[] =>
    fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
      const rel = `${dir}/${entry.name}`
      if (entry.isDirectory()) return sourceFiles(rel)
      return /\.(ts|tsx|js|mjs|cjs)$/.test(entry.name) ? [rel] : []
    })
  const filesMatching = (dirs: string[], pattern: RegExp) =>
    dirs
      .flatMap(sourceFiles)
      .filter((file) => pattern.test(fs.readFileSync(path.join(root, file), 'utf8')))
      .sort()

  const LIST_AND_WRITE = 'app/api/products/[slug]/reviews/route.ts'

  it('has no script that writes reviews', () => {
    expect(fs.existsSync(path.join(root, 'scripts/seed-reviews.ts'))).toBe(false)
    expect(
      filesMatching(
        ['scripts', 'prisma'],
        /\breview\.(create|createMany|upsert|update|updateMany)\b/,
      ),
    ).toEqual([])
  })

  it('writes a review in exactly one place — the endpoint that checks for a purchase', () => {
    expect(
      filesMatching(
        ['app', 'lib', 'components'],
        /\breview\.(create|createMany|upsert|update|updateMany)\b/,
      ),
    ).toEqual([LIST_AND_WRITE])
    const route = fs.readFileSync(path.join(root, LIST_AND_WRITE), 'utf8')
    expect(route.indexOf('hasPurchased(')).toBeGreaterThan(-1)
    expect(route.indexOf('hasPurchased(')).toBeLessThan(route.indexOf('review.upsert('))
  })

  it('reads reviews only where they are filtered to buyers', () => {
    expect(
      filesMatching(
        ['app', 'lib', 'components'],
        /\breview\.(findMany|findFirst|findUnique|aggregate|count|groupBy)\b/,
      ),
    ).toEqual([LIST_AND_WRITE, 'app/api/reviews/recent/route.ts', 'lib/verified-reviews.ts'])
    for (const file of [LIST_AND_WRITE, 'app/api/reviews/recent/route.ts']) {
      expect(fs.readFileSync(path.join(root, file), 'utf8')).toMatch(
        /onlyFromBuyers\(\s*await prisma\.review\.findMany\(/,
      )
    }
  })
})

describe('shownRating — what a product page may print', () => {
  it('prints nothing for a product no buyer has reviewed', () => {
    expect(shownRating(0, null)).toBeNull()
    expect(shownRating(0, [])).toBeNull()
  })

  it('prints nothing once the review list arrives empty, whatever the page was rendered with', () => {
    // The stale case: the server said 5.0 but there is no buyer review to show.
    expect(shownRating(5, [])).toBeNull()
  })

  it('prints the server average, without a count, until the list arrives', () => {
    expect(shownRating(4.5, null)).toEqual({ average: 4.5, count: null })
  })

  it('prints what the loaded reviews add up to', () => {
    expect(shownRating(0, [5, 4])).toEqual({ average: 4.5, count: 2 })
    expect(shownRating(5, [3])).toEqual({ average: 3, count: 1 })
  })
})
