import { asc, eq } from 'drizzle-orm'
import { ApiError } from '@/lib/api'
import { getDb } from '@/lib/db'
import { options, questions, questionnaires } from '@/lib/db/schema'
import type { Answer } from '@/lib/db/schema'
import type { ScoringQuestion } from './engine'

export type LoadedQuestionnaire = {
  id: number
  code: string | null
  title: string
  status: string
  questions: ScoringQuestion[]
  validValues: Map<number, Set<number>>
}

export async function loadQuestionnaireForScoring(id: number): Promise<LoadedQuestionnaire> {
  const db = getDb()
  const [questionnaire] = await db
    .select({
      id: questionnaires.id,
      code: questionnaires.code,
      title: questionnaires.title,
      status: questionnaires.status,
    })
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1)
  if (!questionnaire) throw new ApiError(404, '问卷不存在')

  const questionRows = await db
    .select({
      id: questions.id,
      position: questions.position,
      dimension: questions.dimension,
      reverseScore: questions.reverseScore,
      metadata: questions.metadata,
    })
    .from(questions)
    .where(eq(questions.questionnaireId, id))
    .orderBy(asc(questions.position))
  if (questionRows.length === 0) throw new ApiError(400, '问卷暂无题目')

  const optionRows = await db
    .select({ questionId: options.questionId, value: options.value })
    .from(options)
    .innerJoin(questions, eq(options.questionId, questions.id))
    .where(eq(questions.questionnaireId, id))

  const validValues = new Map<number, Set<number>>()
  for (const row of optionRows) {
    const set = validValues.get(row.questionId) ?? new Set<number>()
    set.add(row.value)
    validValues.set(row.questionId, set)
  }

  return {
    ...questionnaire,
    questions: questionRows.map((row) => ({
      ...row,
      metadata: row.metadata ?? {},
    })),
    validValues,
  }
}

export function validateAnswers(
  loaded: LoadedQuestionnaire,
  answers: Answer[],
  opts: { requireComplete: boolean },
): void {
  const questionIds = new Set(loaded.questions.map((question) => question.id))
  const seen = new Set<number>()
  for (const answer of answers) {
    if (!questionIds.has(answer.questionId)) throw new ApiError(400, '答案包含无效题目')
    if (seen.has(answer.questionId)) throw new ApiError(400, '答案包含重复题目')
    seen.add(answer.questionId)
    if (!loaded.validValues.get(answer.questionId)?.has(answer.value)) {
      throw new ApiError(400, '答案包含无效选项')
    }
  }
  if (opts.requireComplete && seen.size !== loaded.questions.length) {
    throw new ApiError(400, `还有 ${loaded.questions.length - seen.size} 道题未作答`)
  }
}
