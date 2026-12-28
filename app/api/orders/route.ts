export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/user-auth'
import { customerOrderSelect } from '@/lib/customer-order'

export async function GET(request: NextRequest) {
  const authResult = await requireUser(request)
  if (authResult instanceof NextResponse) return authResult

  const orders = await prisma.order.findMany({
    where: { userId: authResult.userId },
    // Customer-facing columns only — never the whole row (lib/customer-order.ts).
    select: customerOrderSelect,
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(orders)
}
