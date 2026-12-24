import { NextResponse, type NextRequest } from 'next/server'
import { apiErrorResponse, assertSameOrigin, parseBody, requirePermission } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, options, questions, questionnaires } from '@/lib/db/schema'
import { questionnaireCreateSchema } from '@/lib/validation'

const LIKERT_LABELS = ['非常不同意', '不同意', '一般', '同意', '非常同意']

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'questionnaires:write')
    const data = await parseBody(req, questionnaireCreateSchema)
    const db = getDb()
    const id = await db.transaction(async (tx) => {
      const [questionnaire] = await tx
        .insert(questionnaires)
        .values({
          code: null,
          title: data.title,
          category: data.category,
          description: data.description,
          status: 'active',
          createdBy: user.id,
        })
        .returning({ id: questionnaires.id })
      const insertedQuestions = await tx
        .insert(questions)
        .values(
          data.questions.map((question, index) => ({
            questionnaireId: questionnaire.id,
            position: index + 1,
            text: question.text,
            dimension: question.dimension || '总体',
            reverseScore: question.reverseScore,
          })),
        )
        .returning({ id: questions.id, position: questions.position })
      const byPosition = new Map(insertedQuestions.map((row) => [row.position, row.id]))
      await tx.insert(options).values(
        data.questions.flatMap((_, index) =>
          LIKERT_LABELS.map((label, optionIndex) => ({
            questionId: byPosition.get(index + 1)!,
            position: optionIndex + 1,
            label,
            value: optionIndex + 1,
          })),
        ),
      )
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'create',
        entityType: 'questionnaire',
        entityId: questionnaire.id,
      })
      return questionnaire.id
    })
    return NextResponse.json({ id }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
