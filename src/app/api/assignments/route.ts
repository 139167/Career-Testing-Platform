import { NextResponse, type NextRequest } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, requirePermission } from '@/lib/api'
import { getDb } from '@/lib/db'
import { assignments, auditLogs, questionnaires, users } from '@/lib/db/schema'
import { assignmentCreateSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const actor = await requirePermission(req, 'assignments:write')
    const data = await parseBody(req, assignmentCreateSchema)
    const db = getDb()
    const [questionnaire] = await db
      .select({ id: questionnaires.id, status: questionnaires.status })
      .from(questionnaires)
      .where(eq(questionnaires.id, data.questionnaireId))
      .limit(1)
    if (!questionnaire) throw new ApiError(404, '问卷不存在')
    if (questionnaire.status !== 'active') throw new ApiError(400, '只能部署启用中的问卷')

    const [target] = await db
      .select({ id: users.id, role: users.role, isActive: users.isActive })
      .from(users)
      .where(eq(users.id, data.userId))
      .limit(1)
    if (!target) throw new ApiError(404, '用户不存在')
    if (target.role !== 'user') throw new ApiError(400, '只能向普通用户部署问卷')
    if (!target.isActive) throw new ApiError(400, '该用户账号已停用')

    const [pending] = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.questionnaireId, data.questionnaireId),
          eq(assignments.userId, data.userId),
          eq(assignments.status, 'pending'),
        ),
      )
      .limit(1)
    if (pending) throw new ApiError(409, '该用户已有一个相同的待完成测评任务')

    const id = await db.transaction(async (tx) => {
      const [assignment] = await tx
        .insert(assignments)
        .values({
          questionnaireId: data.questionnaireId,
          userId: data.userId,
          assignedBy: actor.id,
          status: 'pending',
          dueDate: data.dueDate ?? null,
        })
        .returning({ id: assignments.id })
      await tx.insert(auditLogs).values({
        actorId: actor.id,
        action: 'create',
        entityType: 'assignment',
        entityId: assignment.id,
        metadata: { questionnaireId: data.questionnaireId, userId: data.userId },
      })
      return assignment.id
    })
    return NextResponse.json({ id, status: 'pending' }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
