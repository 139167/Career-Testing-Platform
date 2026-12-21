import { and, eq } from 'drizzle-orm'
import { ApiError } from './api'
import { getDb } from './db'
import { assignments, auditLogs, reports, responseDrafts, responses } from './db/schema'
import type { Answer } from './db/schema'
import { scoreAssessment } from './assessments/engine'
import { loadQuestionnaireForScoring, validateAnswers } from './assessments/service'
import type { SessionUser } from './auth/session'

export type ResponseContext = {
  userId: number
  assignmentId: number | null
  assignmentStatus: 'pending' | 'completed' | null
}

export function draftKey(assignmentId: number | null): string {
  return assignmentId ? `a:${assignmentId}` : 'self'
}

export async function resolveResponseContext(
  user: SessionUser,
  questionnaireId: number,
  assignmentId?: number | null,
): Promise<ResponseContext> {
  if (!assignmentId) {
    return { userId: user.id, assignmentId: null, assignmentStatus: null }
  }
  const db = getDb()
  const [assignment] = await db
    .select({
      id: assignments.id,
      userId: assignments.userId,
      questionnaireId: assignments.questionnaireId,
      status: assignments.status,
    })
    .from(assignments)
    .where(eq(assignments.id, assignmentId))
    .limit(1)
  if (!assignment) throw new ApiError(404, '测评任务不存在')
  if (user.role === 'user' && assignment.userId !== user.id) {
    throw new ApiError(403, '不能操作他人的测评任务')
  }
  if (assignment.questionnaireId !== questionnaireId) {
    throw new ApiError(400, '测评任务与问卷不匹配')
  }
  return {
    userId: assignment.userId,
    assignmentId: assignment.id,
    assignmentStatus: assignment.status === 'completed' ? 'completed' : 'pending',
  }
}

export async function readDraft(user: SessionUser, questionnaireId: number, assignmentId?: number | null) {
  const context = await resolveResponseContext(user, questionnaireId, assignmentId)
  if (context.assignmentStatus === 'completed') {
    return { completed: true, answers: [] as Answer[], currentIndex: 0, consentStarted: false, updatedAt: '' }
  }
  const key = draftKey(context.assignmentId)
  const db = getDb()
  const [draft] = await db
    .select()
    .from(responseDrafts)
    .where(
      and(
        eq(responseDrafts.userId, context.userId),
        eq(responseDrafts.questionnaireId, questionnaireId),
        eq(responseDrafts.draftKey, key),
      ),
    )
    .limit(1)
  return {
    completed: false,
    answers: draft?.answers ?? ([] as Answer[]),
    currentIndex: draft?.currentIndex ?? 0,
    consentStarted: draft?.consentStarted ?? false,
    updatedAt: draft?.updatedAt?.toISOString() ?? '',
  }
}

export async function writeDraft(
  user: SessionUser,
  input: {
    questionnaireId: number
    assignmentId?: number | null
    answers: Answer[]
    currentIndex: number
    consentStarted: boolean
  },
) {
  const loaded = await loadQuestionnaireForScoring(input.questionnaireId)
  if (loaded.status !== 'active') throw new ApiError(400, '该问卷已停用')
  validateAnswers(loaded, input.answers, { requireComplete: false })
  const context = await resolveResponseContext(user, input.questionnaireId, input.assignmentId)
  if (context.assignmentStatus === 'completed') {
    throw new ApiError(409, '该测评任务已完成，不能继续保存草稿')
  }
  const db = getDb()
  const key = draftKey(context.assignmentId)
  const now = new Date()
  await db
    .insert(responseDrafts)
    .values({
      userId: context.userId,
      questionnaireId: input.questionnaireId,
      assignmentId: context.assignmentId,
      draftKey: key,
      answers: input.answers,
      currentIndex: input.currentIndex,
      consentStarted: input.consentStarted,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [responseDrafts.userId, responseDrafts.questionnaireId, responseDrafts.draftKey],
      set: {
        answers: input.answers,
        currentIndex: input.currentIndex,
        consentStarted: input.consentStarted,
        updatedAt: now,
      },
    })
  return { status: 'saved' as const, updatedAt: now.toISOString() }
}

export async function submitResponse(
  user: SessionUser,
  input: {
    questionnaireId: number
    assignmentId?: number | null
    answers: Answer[]
  },
) {
  const loaded = await loadQuestionnaireForScoring(input.questionnaireId)
  if (loaded.status !== 'active') throw new ApiError(400, '该问卷已停用')
  const context = await resolveResponseContext(user, input.questionnaireId, input.assignmentId)
  if (context.assignmentStatus === 'completed') {
    throw new ApiError(409, '该测评任务已完成，不能重复提交')
  }
  validateAnswers(loaded, input.answers, { requireComplete: true })
  const reportData = scoreAssessment(loaded.code, input.answers, loaded.questions)
  const db = getDb()
  const now = new Date()

  const result = await db.transaction(async (tx) => {
    if (context.assignmentId) {
      const updated = await tx
        .update(assignments)
        .set({ status: 'completed', completedAt: now })
        .where(and(eq(assignments.id, context.assignmentId), eq(assignments.status, 'pending')))
        .returning({ id: assignments.id })
      if (updated.length === 0) {
        throw new ApiError(409, '该测评任务已完成，不能重复提交')
      }
    }
    const [response] = await tx
      .insert(responses)
      .values({
        assignmentId: context.assignmentId,
        questionnaireId: input.questionnaireId,
        userId: context.userId,
        answers: input.answers,
        score: reportData.score,
        level: reportData.level,
        dimensions: reportData.dimensions,
      })
      .returning({ id: responses.id })
    const [report] = await tx
      .insert(reports)
      .values({
        responseId: response.id,
        userId: context.userId,
        questionnaireId: input.questionnaireId,
        title: `${loaded.title}测评报告`,
        summary: reportData.summary,
        recommendation: reportData.recommendation,
        reportData,
        status: 'generated',
      })
      .returning({ id: reports.id })
    await tx
      .delete(responseDrafts)
      .where(
        and(
          eq(responseDrafts.userId, context.userId),
          eq(responseDrafts.questionnaireId, input.questionnaireId),
          eq(responseDrafts.draftKey, draftKey(context.assignmentId)),
        ),
      )
    await tx.insert(auditLogs).values({
      actorId: user.id,
      action: 'submit',
      entityType: 'response',
      entityId: response.id,
      metadata: { score: reportData.score, level: reportData.level },
    })
    return { responseId: response.id, reportId: report.id }
  })

  return {
    ...result,
    score: reportData.score,
    level: reportData.level,
    dimensions: reportData.dimensions,
  }
}
