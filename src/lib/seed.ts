import { eq } from 'drizzle-orm'
import { getDb } from './db'
import { auditLogs, options, questions, questionnaires, userProfiles, users } from './db/schema'
import { buildSeedAssessments } from './assessments/engine'
import { hashPassword } from './auth/password'

export async function seedBuiltInAssessments(): Promise<{ created: string[]; skipped: string[] }> {
  const db = getDb()
  const created: string[] = []
  const skipped: string[] = []

  for (const assessment of buildSeedAssessments()) {
    const [existing] = await db
      .select({ id: questionnaires.id })
      .from(questionnaires)
      .where(eq(questionnaires.code, assessment.code))
      .limit(1)
    if (existing) {
      skipped.push(assessment.code)
      continue
    }
    await db.transaction(async (tx) => {
      const [questionnaire] = await tx
        .insert(questionnaires)
        .values({
          code: assessment.code,
          title: assessment.title,
          category: assessment.category,
          description: assessment.description,
          status: 'active',
        })
        .returning({ id: questionnaires.id })
      const insertedQuestions = await tx
        .insert(questions)
        .values(
          assessment.questions.map((question, index) => ({
            questionnaireId: questionnaire.id,
            position: index + 1,
            text: question.text,
            dimension: question.dimension,
            reverseScore: question.reverseScore ?? false,
            metadata: question.metadata ?? {},
          })),
        )
        .returning({ id: questions.id, position: questions.position })
      const idByPosition = new Map(insertedQuestions.map((row) => [row.position, row.id]))
      const optionValues = assessment.questions.flatMap((question, index) =>
        question.options.map((option, optionIndex) => ({
          questionId: idByPosition.get(index + 1)!,
          position: optionIndex + 1,
          label: option.label,
          value: option.value,
        })),
      )
      // Insert in batches to keep each parameter list comfortably below Postgres' 65535 limit.
      for (let index = 0; index < optionValues.length; index += 500) {
        await tx.insert(options).values(optionValues.slice(index, index + 500))
      }
    })
    created.push(assessment.code)
  }

  return { created, skipped }
}

export async function createStaffAccount(input: {
  role: 'developer' | 'counselor'
  username: string
  displayName: string
  department?: string
  password: string
}): Promise<number> {
  if (input.role !== 'developer' && input.role !== 'counselor') {
    throw new Error('role 只能是 developer 或 counselor')
  }
  if (input.password.length < 10) throw new Error('密码至少需要 10 个字符')
  const username = input.username.trim().toLowerCase()
  if (!/^[a-z0-9_@.-]{3,32}$/.test(username)) {
    throw new Error('用户名只能包含字母、数字、下划线、@、点和短横线，长度 3-32')
  }
  const db = getDb()
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username))
    .limit(1)
  if (existing) throw new Error(`账号已存在：${username}`)

  const passwordHash = await hashPassword(input.password)
  const userId = await db.transaction(async (tx) => {
    const [user] = await tx
      .insert(users)
      .values({
        username,
        displayName: input.displayName,
        role: input.role,
        department: input.department ?? '',
        passwordHash,
      })
      .returning({ id: users.id })
    await tx.insert(userProfiles).values({
      userId: user.id,
      consentPrivacy: true,
      consentAt: new Date(),
    })
    await tx.insert(auditLogs).values({
      actorId: null,
      action: 'server_create_staff',
      entityType: 'user',
      entityId: user.id,
      metadata: { role: input.role },
    })
    return user.id
  })
  return userId
}
