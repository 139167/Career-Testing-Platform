import { and, asc, count, desc, eq, isNull, or } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { getDb } from './db'
import {
  assignments,
  auditLogs,
  feedback,
  messages,
  options,
  questions,
  questionnaires,
  reports,
  responses,
  userProfiles,
  users,
} from './db/schema'
import type { ReportData } from './db/schema'
import type { SessionUser } from './auth/session'
import type { Role } from './auth/permissions'

export type QuestionnaireListItem = {
  id: number
  code: string | null
  title: string
  category: string
  description: string
  status: string
  questionCount: number
  creatorName: string | null
  createdAt: Date
}

export type QuestionView = {
  id: number
  position: number
  text: string
  dimension: string
  reverseScore: boolean
  metadata: Record<string, unknown>
  options: { id: number; label: string; value: number }[]
}

export type QuestionnaireDetail = {
  id: number
  code: string | null
  title: string
  category: string
  description: string
  status: string
  createdAt: Date
  questions: QuestionView[]
}

export async function listQuestionnaires(): Promise<QuestionnaireListItem[]> {
  const db = getDb()
  const rows = await db
    .select({
      id: questionnaires.id,
      code: questionnaires.code,
      title: questionnaires.title,
      category: questionnaires.category,
      description: questionnaires.description,
      status: questionnaires.status,
      creatorName: users.displayName,
      createdAt: questionnaires.createdAt,
    })
    .from(questionnaires)
    .leftJoin(users, eq(questionnaires.createdBy, users.id))
    .orderBy(desc(questionnaires.createdAt))
  const counts = await db
    .select({ questionnaireId: questions.questionnaireId, value: count() })
    .from(questions)
    .groupBy(questions.questionnaireId)
  const countMap = new Map(counts.map((row) => [row.questionnaireId, Number(row.value)]))
  return rows.map((row) => ({ ...row, questionCount: countMap.get(row.id) ?? 0 }))
}

export async function getQuestionnaireDetail(id: number): Promise<QuestionnaireDetail | null> {
  const db = getDb()
  const [questionnaire] = await db
    .select({
      id: questionnaires.id,
      code: questionnaires.code,
      title: questionnaires.title,
      category: questionnaires.category,
      description: questionnaires.description,
      status: questionnaires.status,
      createdAt: questionnaires.createdAt,
    })
    .from(questionnaires)
    .where(eq(questionnaires.id, id))
    .limit(1)
  if (!questionnaire) return null
  const questionRows = await db
    .select({
      id: questions.id,
      position: questions.position,
      text: questions.text,
      dimension: questions.dimension,
      reverseScore: questions.reverseScore,
      metadata: questions.metadata,
    })
    .from(questions)
    .where(eq(questions.questionnaireId, id))
    .orderBy(asc(questions.position))
  const optionRows = await db
    .select({
      id: options.id,
      questionId: options.questionId,
      label: options.label,
      value: options.value,
    })
    .from(options)
    .innerJoin(questions, eq(options.questionId, questions.id))
    .where(eq(questions.questionnaireId, id))
    .orderBy(asc(options.position))
  const optionsByQuestion = new Map<number, { id: number; label: string; value: number }[]>()
  for (const option of optionRows) {
    const list = optionsByQuestion.get(option.questionId) ?? []
    list.push({ id: option.id, label: option.label, value: option.value })
    optionsByQuestion.set(option.questionId, list)
  }
  return {
    ...questionnaire,
    questions: questionRows.map((question) => ({
      ...question,
      metadata: question.metadata ?? {},
      options: optionsByQuestion.get(question.id) ?? [],
    })),
  }
}

export type AssignmentView = {
  id: number
  questionnaireId: number
  questionnaireTitle: string
  category: string
  userId: number
  userName: string
  status: string
  dueDate: string | null
  createdAt: Date
  completedAt: Date | null
}

export async function listAssignments(user: SessionUser): Promise<AssignmentView[]> {
  const db = getDb()
  const base = db
    .select({
      id: assignments.id,
      questionnaireId: assignments.questionnaireId,
      questionnaireTitle: questionnaires.title,
      category: questionnaires.category,
      userId: assignments.userId,
      userName: users.displayName,
      status: assignments.status,
      dueDate: assignments.dueDate,
      createdAt: assignments.createdAt,
      completedAt: assignments.completedAt,
    })
    .from(assignments)
    .innerJoin(questionnaires, eq(assignments.questionnaireId, questionnaires.id))
    .innerJoin(users, eq(assignments.userId, users.id))
  const rows =
    user.role === 'user'
      ? await base.where(eq(assignments.userId, user.id)).orderBy(desc(assignments.createdAt)).limit(100)
      : await base.orderBy(desc(assignments.createdAt)).limit(200)
  return rows
}

export type ReportListItem = {
  id: number
  title: string
  userId: number
  userName: string
  questionnaireTitle: string
  status: string
  score: number
  level: string
  counselorNote: string
  createdAt: Date
  reviewedAt: Date | null
}

export async function listReports(user: SessionUser): Promise<ReportListItem[]> {
  const db = getDb()
  const base = db
    .select({
      id: reports.id,
      title: reports.title,
      userId: reports.userId,
      userName: users.displayName,
      questionnaireTitle: questionnaires.title,
      status: reports.status,
      score: responses.score,
      level: responses.level,
      counselorNote: reports.counselorNote,
      createdAt: reports.createdAt,
      reviewedAt: reports.reviewedAt,
    })
    .from(reports)
    .innerJoin(users, eq(reports.userId, users.id))
    .innerJoin(questionnaires, eq(reports.questionnaireId, questionnaires.id))
    .innerJoin(responses, eq(reports.responseId, responses.id))
  const rows =
    user.role === 'user'
      ? await base.where(eq(reports.userId, user.id)).orderBy(desc(reports.createdAt)).limit(100)
      : await base.orderBy(desc(reports.createdAt)).limit(200)
  return rows
}

export type ReportDetail = ReportListItem & {
  questionnaireId: number
  questionnaireCode: string | null
  responseId: number
  summary: string
  recommendation: string
  reportData: ReportData
  reviewedByName: string | null
  answers: { questionId: number; value: number }[]
} | null

export async function getReportDetail(user: SessionUser, reportId: number): Promise<ReportDetail> {
  const db = getDb()
  const reviewer = alias(users, 'reviewer')
  const [row] = await db
    .select({
      id: reports.id,
      title: reports.title,
      userId: reports.userId,
      userName: users.displayName,
      questionnaireId: reports.questionnaireId,
      questionnaireTitle: questionnaires.title,
      questionnaireCode: questionnaires.code,
      responseId: reports.responseId,
      summary: reports.summary,
      recommendation: reports.recommendation,
      reportData: reports.reportData,
      status: reports.status,
      score: responses.score,
      level: responses.level,
      counselorNote: reports.counselorNote,
      reviewerName: reviewer.displayName,
      createdAt: reports.createdAt,
      reviewedAt: reports.reviewedAt,
      answers: responses.answers,
    })
    .from(reports)
    .innerJoin(users, eq(reports.userId, users.id))
    .innerJoin(questionnaires, eq(reports.questionnaireId, questionnaires.id))
    .innerJoin(responses, eq(reports.responseId, responses.id))
    .leftJoin(reviewer, eq(reports.reviewedBy, reviewer.id))
    .where(eq(reports.id, reportId))
    .limit(1)
  if (!row) return null
  if (user.role === 'user' && row.userId !== user.id) return null
  const { reviewerName, ...rest } = row
  return { ...rest, reviewedByName: reviewerName ?? null }
}

export type MessageView = {
  id: number
  senderId: number
  senderName: string
  senderRole: Role
  receiverId: number | null
  receiverName: string | null
  content: string
  createdAt: Date
}

export function messageVisibility(user: SessionUser) {
  if (user.role === 'developer') return undefined
  if (user.role === 'user') {
    return or(eq(messages.senderId, user.id), eq(messages.receiverId, user.id))
  }
  return or(eq(messages.senderId, user.id), eq(messages.receiverId, user.id), isNull(messages.receiverId))
}

export async function listMessages(user: SessionUser): Promise<MessageView[]> {
  const db = getDb()
  const sender = alias(users, 'sender')
  const receiver = alias(users, 'receiver')
  const base = db
    .select({
      id: messages.id,
      senderId: messages.senderId,
      senderName: sender.displayName,
      senderRole: sender.role,
      receiverId: messages.receiverId,
      receiverName: receiver.displayName,
      content: messages.content,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .innerJoin(sender, eq(messages.senderId, sender.id))
    .leftJoin(receiver, eq(messages.receiverId, receiver.id))
  const condition = messageVisibility(user)
  const rows = await (condition ? base.where(condition) : base)
    .orderBy(desc(messages.createdAt))
    .limit(200)
  return rows
}

export type FeedbackView = {
  id: number
  userId: number
  userName: string
  title: string
  description: string
  severity: string
  status: string
  createdAt: Date
  updatedAt: Date
  resolvedAt: Date | null
}

export async function listFeedback(user: SessionUser): Promise<FeedbackView[]> {
  const db = getDb()
  const base = db
    .select({
      id: feedback.id,
      userId: feedback.userId,
      userName: users.displayName,
      title: feedback.title,
      description: feedback.description,
      severity: feedback.severity,
      status: feedback.status,
      createdAt: feedback.createdAt,
      updatedAt: feedback.updatedAt,
      resolvedAt: feedback.resolvedAt,
    })
    .from(feedback)
    .innerJoin(users, eq(feedback.userId, users.id))
  if (user.role === 'user') {
    return await base.where(eq(feedback.userId, user.id)).orderBy(desc(feedback.createdAt)).limit(100)
  }
  return await base.orderBy(desc(feedback.createdAt)).limit(200)
}

export type DashboardCard = { label: string; value: number; tone: string }

export async function getDashboard(user: SessionUser): Promise<DashboardCard[]> {
  const db = getDb()
  if (user.role === 'user') {
    const [pending] = await db
      .select({ value: count() })
      .from(assignments)
      .where(and(eq(assignments.userId, user.id), eq(assignments.status, 'pending')))
    const [reportCount] = await db
      .select({ value: count() })
      .from(reports)
      .where(eq(reports.userId, user.id))
    const [messageCount] = await db
      .select({ value: count() })
      .from(messages)
      .where(eq(messages.receiverId, user.id))
    return [
      { label: '待完成测评', value: Number(pending?.value ?? 0), tone: 'primary' },
      { label: '我的报告', value: Number(reportCount?.value ?? 0), tone: 'success' },
      { label: '收到留言', value: Number(messageCount?.value ?? 0), tone: 'warning' },
    ]
  }
  const [userCount] = await db.select({ value: count() }).from(users).where(eq(users.role, 'user'))
  const [questionnaireCount] = await db
    .select({ value: count() })
    .from(questionnaires)
    .where(eq(questionnaires.status, 'active'))
  const [reportCount] = await db.select({ value: count() }).from(reports)
  const [openFeedback] = await db.select({ value: count() }).from(feedback).where(eq(feedback.status, 'open'))
  return [
    { label: '注册用户', value: Number(userCount?.value ?? 0), tone: 'primary' },
    { label: '启用问卷', value: Number(questionnaireCount?.value ?? 0), tone: 'success' },
    { label: '累计报告', value: Number(reportCount?.value ?? 0), tone: 'warning' },
    { label: '待处理反馈', value: Number(openFeedback?.value ?? 0), tone: 'danger' },
  ]
}

export async function getProfile(userId: number) {
  const db = getDb()
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1)
  return profile ?? null
}

export type ActiveUser = {
  id: number
  username: string
  displayName: string
  role: Role
  department: string
}

export async function listActiveUsers(role?: Role): Promise<ActiveUser[]> {
  const db = getDb()
  const base = db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      department: users.department,
    })
    .from(users)
    .where(role ? and(eq(users.isActive, true), eq(users.role, role)) : eq(users.isActive, true))
  return await base.orderBy(asc(users.displayName)).limit(500)
}

export type AuditLogView = {
  id: number
  actorId: number | null
  actorName: string | null
  action: string
  entityType: string
  entityId: number | null
  metadata: Record<string, unknown>
  createdAt: Date
}

export async function listAuditLogs(): Promise<AuditLogView[]> {
  const db = getDb()
  const rows = await db
    .select({
      id: auditLogs.id,
      actorId: auditLogs.actorId,
      actorName: users.displayName,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(200)
  return rows
}
