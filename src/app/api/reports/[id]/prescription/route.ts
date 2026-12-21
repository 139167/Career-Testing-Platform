import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, parseId, requirePermission } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, reports } from '@/lib/db/schema'
import { prescriptionSchema } from '@/lib/validation'

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'reports:write')
    const { id } = await context.params
    const reportId = parseId(id)
    const data = await parseBody(req, prescriptionSchema)
    const db = getDb()
    const [existing] = await db
      .select({ id: reports.id })
      .from(reports)
      .where(eq(reports.id, reportId))
      .limit(1)
    if (!existing) throw new ApiError(404, '报告不存在')
    const now = new Date()
    await db.transaction(async (tx) => {
      await tx
        .update(reports)
        .set({ counselorNote: data.note, status: 'reviewed', reviewedBy: user.id, reviewedAt: now })
        .where(eq(reports.id, reportId))
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'review',
        entityType: 'report',
        entityId: reportId,
      })
    })
    return NextResponse.json({ status: 'reviewed' })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
