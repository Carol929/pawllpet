import { z } from 'zod'
import { REVIEW_BODY_MAX, REVIEW_TITLE_MAX } from '@/lib/reviews'

const RATING_MESSAGE = 'Rating must be a whole number from 1 to 5.'

/** Optional text: trimmed, capped, and null when left empty. */
const optionalText = (label: string, max: number) =>
  z
    .string({ invalid_type_error: `${label} must be text.` })
    .trim()
    .max(max, `${label} must be ${max.toLocaleString('en-US')} characters or fewer.`)
    .nullish()
    .transform((value) => value || null)

/** What POST /api/products/[slug]/reviews accepts. Who may post is lib/reviews.ts. */
export const reviewInputSchema = z.object({
  rating: z
    .number({ required_error: RATING_MESSAGE, invalid_type_error: RATING_MESSAGE })
    .int(RATING_MESSAGE)
    .min(1, RATING_MESSAGE)
    .max(5, RATING_MESSAGE),
  title: optionalText('Title', REVIEW_TITLE_MAX),
  body: optionalText('Review', REVIEW_BODY_MAX),
})

export type ReviewInput = z.infer<typeof reviewInputSchema>

/** A parsed review, or the sentence to show the customer. */
export function parseReviewInput(
  input: unknown,
): { ok: true; data: ReviewInput } | { ok: false; error: string } {
  const parsed = reviewInputSchema.safeParse(input)
  if (parsed.success) return { ok: true, data: parsed.data }
  return {
    ok: false,
    error: parsed.error.issues[0]?.message ?? 'Please check your review and try again.',
  }
}
