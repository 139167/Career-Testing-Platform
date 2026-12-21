import { NextResponse, type NextRequest } from 'next/server'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, requirePermission, requireUser } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, feedback } from '@/lib/db/schema'
import { listFeedback } from '@/lib/data'
import { consumeRateLimit } from '@/lib/rate-limit'
import { feedbackSchema } from '@/lib/validation'

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const rows = await listFeedback(user)
    return NextResponse.json({ feedback: rows }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return apiErrorResponse(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'feedback:write')
    const data = await parseBody(req, feedbackSchema)
    const limit = await consumeRateLimit(`feedback:user:${user.id}`, 20, 60 * 60)
    if (!limit.allowed) throw new ApiError(429, '反馈提交过于频繁，请稍后再试')
    const db = getDb()
    const id = await db.transaction(async (tx) => {
      const [row] = await tx
        .insert(feedback)
        .values({
          userId: user.id,
          title: data.title,
          description: data.description,
          severity: data.severity,
        })
        .returning({ id: feedback.id })
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'create',
        entityType: 'feedback',
        entityId: row.id,
      })
      return row.id
    })
    return NextResponse.json({ id, status: 'open' }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
