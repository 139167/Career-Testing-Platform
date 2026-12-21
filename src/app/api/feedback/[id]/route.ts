import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, parseId, requirePermission } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, feedback } from '@/lib/db/schema'
import { feedbackStatusSchema } from '@/lib/validation'

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'feedback:read')
    const { id } = await context.params
    const feedbackId = parseId(id)
    const data = await parseBody(req, feedbackStatusSchema)
    const db = getDb()
    const [existing] = await db
      .select({ id: feedback.id })
      .from(feedback)
      .where(eq(feedback.id, feedbackId))
      .limit(1)
    if (!existing) throw new ApiError(404, '反馈不存在')
    const now = new Date()
    await db.transaction(async (tx) => {
      await tx
        .update(feedback)
        .set({
          status: data.status,
          updatedAt: now,
          resolvedAt: data.status === 'resolved' ? now : null,
        })
        .where(eq(feedback.id, feedbackId))
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'update_status',
        entityType: 'feedback',
        entityId: feedbackId,
        metadata: { status: data.status },
      })
    })
    return NextResponse.json({ status: data.status })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
