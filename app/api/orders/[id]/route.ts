export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { requireUser } from '@/lib/user-auth'
import { customerOrderSelect } from '@/lib/customer-order'

export async function GET(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params
  const authResult = await requireUser(request)
  if (authResult instanceof NextResponse) return authResult

  const order = await prisma.order.findFirst({
    where: { id: params.id, userId: authResult.userId },
    // Customer-facing columns only — never the whole row (lib/customer-order.ts).
    select: customerOrderSelect,
  })

  if (!order) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json(order)
}
