import { and, desc, eq } from 'drizzle-orm'
import { notFound, redirect } from 'next/navigation'
import TestRunner from '@/components/test-runner'
import { getSessionUser } from '@/lib/auth/session'
import { getQuestionnaireDetail } from '@/lib/data'
import { getDb } from '@/lib/db'
import { assignments, reports, responses } from '@/lib/db/schema'
import { readDraft } from '@/lib/submissions'
import { ApiError } from '@/lib/api'

export const dynamic = 'force-dynamic'
export const metadata = { title: '作答' }

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function TestRunnerPage({ params, searchParams }: PageProps) {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (user.role !== 'user') redirect('/app')

  const { id } = await params
  const query = await searchParams
  const questionnaireId = Number(id)
  if (!Number.isInteger(questionnaireId) || questionnaireId <= 0) notFound()

  const rawAssignment = Array.isArray(query.assignment) ? query.assignment[0] : query.assignment
  let assignmentId: number | null = null
  if (rawAssignment !== undefined && rawAssignment !== '') {
    assignmentId = Number(rawAssignment)
    if (!Number.isInteger(assignmentId) || assignmentId <= 0) notFound()
  }

  const detail = await getQuestionnaireDetail(questionnaireId)
  if (!detail || detail.status !== 'active') notFound()

  let dueDate: string | null = null
  let completedReportId: number | null = null
  if (assignmentId) {
    const db = getDb()
    const [assignment] = await db
      .select({
        id: assignments.id,
        questionnaireId: assignments.questionnaireId,
        status: assignments.status,
        dueDate: assignments.dueDate,
      })
      .from(assignments)
      .where(and(eq(assignments.id, assignmentId), eq(assignments.userId, user.id)))
      .limit(1)
    if (!assignment || assignment.questionnaireId !== questionnaireId) notFound()
    dueDate = assignment.dueDate
    if (assignment.status === 'completed') {
      const [report] = await db
        .select({ id: reports.id })
        .from(reports)
        .innerJoin(responses, eq(reports.responseId, responses.id))
        .where(and(eq(responses.assignmentId, assignmentId), eq(responses.userId, user.id)))
        .orderBy(desc(reports.createdAt))
        .limit(1)
      completedReportId = report?.id ?? null
    }
  }

  let draft
  try {
    draft = await readDraft(user, questionnaireId, assignmentId)
  } catch (error) {
    if (error instanceof ApiError) notFound()
    throw error
  }

  return (
    <TestRunner
      assignmentId={assignmentId}
      dueDate={dueDate}
      initialAnswers={draft.answers}
      initialCompleted={draft.completed}
      initialIndex={draft.currentIndex}
      initialStarted={draft.consentStarted}
      completedReportId={completedReportId}
      questionnaire={{
        id: detail.id,
        title: detail.title,
        category: detail.category,
        description: detail.description,
        questions: detail.questions,
      }}
    />
  )
}
