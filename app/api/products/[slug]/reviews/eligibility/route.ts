export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/user-auth'
import { hasPurchased } from '@/lib/verified-reviews'

// The answer is about one signed-in customer; it must never be cached or shared.
const PRIVATE = { headers: { 'Cache-Control': 'private, no-store' } }

/**
 * GET /api/products/[slug]/reviews/eligibility
 *
 * Whether the visitor may review this product: { canReview } is true only for
 * a signed-in customer who bought it (lib/reviews.ts). The product page uses
 * it to decide between the review form and a one-line explanation; the POST
 * handler enforces the same rule on its own.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const authResult = await requireUser(request)
  if (authResult instanceof NextResponse) return NextResponse.json({ canReview: false }, PRIVATE)

  const product = await prisma.product.findFirst({
    where: { slug: params.slug },
    select: { id: true },
  })
  if (!product) return NextResponse.json({ canReview: false }, { status: 404, ...PRIVATE })

  return NextResponse.json(
    { canReview: await hasPurchased(authResult.userId, product.id) },
    PRIVATE,
  )
}
