export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/user-auth'
import { NOT_A_BUYER_MESSAGE, NO_RATING } from '@/lib/reviews'
import { parseReviewInput } from '@/lib/validations/review'
import { hasPurchased, onlyFromBuyers, ratingsByProduct } from '@/lib/verified-reviews'

/**
 * GET /api/products/[slug]/reviews
 *
 * The product's reviews, newest first — only those written by customers who
 * bought it (lib/reviews.ts).
 */
export async function GET(_request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const product = await prisma.product.findFirst({ where: { slug: params.slug }, select: { id: true } })
  if (!product) return NextResponse.json([], { status: 404 })

  const reviews = await onlyFromBuyers(
    await prisma.review.findMany({
      where: { productId: product.id },
      include: { user: { select: { fullName: true, avatarUrl: true } } },
      orderBy: { createdAt: 'desc' },
    }),
  )

  return NextResponse.json(reviews.map(r => ({
    id: r.id,
    rating: r.rating,
    title: r.title,
    body: r.body,
    createdAt: r.createdAt,
    user: { name: r.user.fullName, avatar: r.user.avatarUrl },
  })))
}

/**
 * POST /api/products/[slug]/reviews
 *
 * Write (or replace) the signed-in customer's review of a product they bought.
 */
export async function POST(request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  const params = await props.params
  const authResult = await requireUser(request)
  if (authResult instanceof NextResponse) return authResult
  const { userId } = authResult

  const product = await prisma.product.findFirst({ where: { slug: params.slug }, select: { id: true } })
  if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 })

  const input = parseReviewInput(await request.json().catch(() => null))
  if (!input.ok) return NextResponse.json({ error: input.error }, { status: 400 })

  if (!(await hasPurchased(userId, product.id))) {
    return NextResponse.json({ error: NOT_A_BUYER_MESSAGE }, { status: 403 })
  }

  const { rating, title, body } = input.data
  const review = await prisma.review.upsert({
    where: { productId_userId: { productId: product.id, userId } },
    create: { productId: product.id, userId, rating, title, body },
    update: { rating, title, body },
  })

  // Keep the stored average in step, counting buyers' reviews only. The
  // storefront does not read this column — it computes the rating the same way
  // on every request (lib/verified-reviews.ts) — but anything that queries the
  // table directly should find a true number there.
  const { average } = (await ratingsByProduct([product.id])).get(product.id) ?? NO_RATING
  await prisma.product.update({ where: { id: product.id }, data: { rating: average } })

  return NextResponse.json(review)
}
