/**
 * A stand-in for the two tables lib/verified-reviews.ts reads, for tests.
 *
 * The mocked Prisma calls are answered by evaluating the `where` they were
 * given against fixture rows — the way the database would — rather than by
 * returning canned results. A test therefore fails when the code asks the
 * wrong question, not only when it mishandles the answer. Any filter shape
 * these helpers do not know throws, so a changed query cannot pass by accident.
 */

export type FakeOrder = {
  userId: string
  status: string
  deliveredAt: Date | null
  /** productId of every line on the order */
  productIds: string[]
}

export type FakeReview = {
  id: string
  productId: string
  userId: string
  rating: number
  title: string | null
  body: string | null
  createdAt: Date
  user: { fullName: string | null; avatarUrl: string | null }
  product: { name: string; slug: string }
}

type IdFilter = string | { in: string[] }

type OrderWhere = {
  userId?: IdFilter
  OR?: Array<{ status?: { in: string[] }; deliveredAt?: { not: null } }>
}

type OrderItemArgs = { where: { productId: IdFilter; order: OrderWhere } }

type ReviewArgs = {
  where?: { productId?: IdFilter; rating?: { gte: number }; body?: { not: null } }
  orderBy?: { createdAt: 'desc' | 'asc' }
  take?: number
}

const known = (object: object, keys: string[], what: string) => {
  const unknown = Object.keys(object).filter((key) => !keys.includes(key))
  if (unknown.length > 0)
    throw new Error(`fake db: unsupported ${what} filter: ${unknown.join(', ')}`)
}

const idMatches = (filter: IdFilter | undefined, value: string) =>
  filter === undefined ||
  (typeof filter === 'string' ? filter === value : filter.in.includes(value))

function orderMatches(order: FakeOrder, where: OrderWhere): boolean {
  known(where, ['userId', 'OR'], 'order')
  if (!idMatches(where.userId, order.userId)) return false
  if (!where.OR) return true
  return where.OR.some((clause) => {
    known(clause, ['status', 'deliveredAt'], 'order OR')
    if (clause.status) return clause.status.in.includes(order.status)
    if (clause.deliveredAt) return order.deliveredAt !== null
    return false
  })
}

const linesOf = (orders: FakeOrder[], { where }: OrderItemArgs) => {
  known(where, ['productId', 'order'], 'orderItem')
  return orders
    .filter((order) => orderMatches(order, where.order))
    .flatMap((order) =>
      order.productIds
        .filter((productId) => idMatches(where.productId, productId))
        .map((productId) => ({
          id: `line:${order.userId}:${productId}`,
          productId,
          order: { userId: order.userId },
        })),
    )
}

/** prisma.orderItem.findMany over the fixture orders. */
export const orderItemFindMany = (orders: () => FakeOrder[]) => async (args: OrderItemArgs) =>
  linesOf(orders(), args)

/** prisma.orderItem.findFirst over the fixture orders. */
export const orderItemFindFirst = (orders: () => FakeOrder[]) => async (args: OrderItemArgs) =>
  linesOf(orders(), args)[0] ?? null

/** prisma.review.findMany over the fixture reviews. */
export const reviewFindMany =
  (reviews: () => FakeReview[]) =>
  async (args: ReviewArgs = {}) => {
    const where = args.where ?? {}
    known(where, ['productId', 'rating', 'body'], 'review')
    let rows = reviews().filter(
      (review) =>
        idMatches(where.productId, review.productId) &&
        (where.rating === undefined || review.rating >= where.rating.gte) &&
        (where.body === undefined || review.body !== null),
    )
    if (args.orderBy) {
      const direction = args.orderBy.createdAt === 'desc' ? -1 : 1
      rows = [...rows].sort((a, b) => direction * (a.createdAt.getTime() - b.createdAt.getTime()))
    }
    return args.take === undefined ? rows : rows.slice(0, args.take)
  }

let nextId = 0

/** A review row with the relations the routes include. */
export function review(
  fields: Partial<FakeReview> & Pick<FakeReview, 'productId' | 'userId' | 'rating'>,
): FakeReview {
  nextId += 1
  return {
    id: `review_${nextId}`,
    title: null,
    body: 'Holds up well.',
    // Later fixtures are newer, so "newest first" is the reverse of creation order.
    createdAt: new Date(Date.UTC(2026, 10, 1, 12, 0, nextId)),
    user: { fullName: `Customer ${fields.userId}`, avatarUrl: null },
    product: { name: `Product ${fields.productId}`, slug: fields.productId },
    ...fields,
  }
}

/** A paid, undelivered order unless told otherwise. */
export function order(
  userId: string,
  productIds: string[],
  fields: Partial<Pick<FakeOrder, 'status' | 'deliveredAt'>> = {},
): FakeOrder {
  return { userId, productIds, status: 'paid', deliveredAt: null, ...fields }
}
