import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'

export const userRoleEnum = pgEnum('user_role', ['developer', 'counselor', 'user'])

export type Answer = { questionId: number; value: number }
export type Dimensions = Record<string, number>
export type ReportData = {
  score: number
  level: string
  dimensions: Dimensions
  summary: string
  recommendation: string
  topDimensions: [string, number][]
  dimensionDescriptions: Record<string, string>
  actions: string[]
  chart: { label: string; value: number }[]
}

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    username: varchar('username', { length: 64 }).notNull().unique(),
    displayName: varchar('display_name', { length: 80 }).notNull(),
    role: userRoleEnum('role').notNull().default('user'),
    department: varchar('department', { length: 120 }).notNull().default(''),
    passwordHash: text('password_hash').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('users_role_idx').on(t.role)],
)

export const sessions = pgTable(
  'sessions',
  {
    tokenHash: varchar('token_hash', { length: 64 }).primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('sessions_user_idx').on(t.userId),
    index('sessions_expires_idx').on(t.expiresAt),
  ],
)

export const userProfiles = pgTable('user_profiles', {
  userId: integer('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  ageGroup: varchar('age_group', { length: 40 }).notNull().default(''),
  gender: varchar('gender', { length: 40 }).notNull().default(''),
  educationStage: varchar('education_stage', { length: 80 }).notNull().default(''),
  school: varchar('school', { length: 120 }).notNull().default(''),
  majorInterest: varchar('major_interest', { length: 160 }).notNull().default(''),
  assessmentGoal: varchar('assessment_goal', { length: 240 }).notNull().default(''),
  phone: varchar('phone', { length: 40 }).notNull().default(''),
  email: varchar('email', { length: 120 }).notNull().default(''),
  emergencyContact: varchar('emergency_contact', { length: 120 }).notNull().default(''),
  consentPrivacy: boolean('consent_privacy').notNull().default(false),
  consentAt: timestamp('consent_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const questionnaires = pgTable(
  'questionnaires',
  {
    id: serial('id').primaryKey(),
    code: varchar('code', { length: 64 }).unique(),
    title: varchar('title', { length: 120 }).notNull(),
    category: varchar('category', { length: 40 }).notNull(),
    description: text('description').notNull().default(''),
    status: varchar('status', { length: 20 }).notNull().default('active'),
    createdBy: integer('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('questionnaires_status_idx').on(t.status)],
)

export const questions = pgTable(
  'questions',
  {
    id: serial('id').primaryKey(),
    questionnaireId: integer('questionnaire_id')
      .notNull()
      .references(() => questionnaires.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    text: text('text').notNull(),
    dimension: varchar('dimension', { length: 80 }).notNull().default(''),
    reverseScore: boolean('reverse_score').notNull().default(false),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [uniqueIndex('questions_questionnaire_position_idx').on(t.questionnaireId, t.position)],
)

export const options = pgTable(
  'options',
  {
    id: serial('id').primaryKey(),
    questionId: integer('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    label: text('label').notNull(),
    value: integer('value').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [uniqueIndex('options_question_position_idx').on(t.questionId, t.position)],
)

export const assignments = pgTable(
  'assignments',
  {
    id: serial('id').primaryKey(),
    questionnaireId: integer('questionnaire_id')
      .notNull()
      .references(() => questionnaires.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    assignedBy: integer('assigned_by').references(() => users.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    dueDate: date('due_date', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('assignments_user_status_idx').on(t.userId, t.status)],
)

export const responses = pgTable(
  'responses',
  {
    id: serial('id').primaryKey(),
    assignmentId: integer('assignment_id').references(() => assignments.id, {
      onDelete: 'set null',
    }),
    questionnaireId: integer('questionnaire_id')
      .notNull()
      .references(() => questionnaires.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').$type<Answer[]>().notNull(),
    score: doublePrecision('score').notNull().default(0),
    level: varchar('level', { length: 80 }).notNull().default(''),
    dimensions: jsonb('dimensions').$type<Dimensions>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('responses_user_idx').on(t.userId),
    uniqueIndex('responses_assignment_unique_idx')
      .on(t.assignmentId)
      .where(sql`${t.assignmentId} IS NOT NULL`),
  ],
)

export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    responseId: integer('response_id')
      .notNull()
      .references(() => responses.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    questionnaireId: integer('questionnaire_id')
      .notNull()
      .references(() => questionnaires.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 160 }).notNull(),
    summary: text('summary').notNull().default(''),
    recommendation: text('recommendation').notNull().default(''),
    reportData: jsonb('report_data').$type<ReportData>().notNull(),
    status: varchar('status', { length: 20 }).notNull().default('generated'),
    counselorNote: text('counselor_note').notNull().default(''),
    reviewedBy: integer('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('reports_user_idx').on(t.userId), index('reports_created_idx').on(t.createdAt)],
)

export const responseDrafts = pgTable(
  'response_drafts',
  {
    id: serial('id').primaryKey(),
    assignmentId: integer('assignment_id').references(() => assignments.id, {
      onDelete: 'cascade',
    }),
    draftKey: varchar('draft_key', { length: 32 }).notNull(),
    questionnaireId: integer('questionnaire_id')
      .notNull()
      .references(() => questionnaires.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    answers: jsonb('answers').$type<Answer[]>().notNull().default([]),
    currentIndex: integer('current_index').notNull().default(0),
    consentStarted: boolean('consent_started').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('response_drafts_scope_idx').on(t.userId, t.questionnaireId, t.draftKey),
  ],
)

export const messages = pgTable(
  'messages',
  {
    id: serial('id').primaryKey(),
    senderId: integer('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    receiverId: integer('receiver_id').references(() => users.id, { onDelete: 'cascade' }),
    content: text('content').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('messages_receiver_idx').on(t.receiverId)],
)

export const feedback = pgTable(
  'feedback',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description').notNull(),
    severity: varchar('severity', { length: 16 }).notNull().default('medium'),
    status: varchar('status', { length: 16 }).notNull().default('open'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [index('feedback_user_idx').on(t.userId), index('feedback_status_idx').on(t.status)],
)

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorId: integer('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 64 }).notNull(),
    entityType: varchar('entity_type', { length: 64 }).notNull(),
    entityId: integer('entity_id'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)],
)

export const rateLimits = pgTable('rate_limits', {
  key: varchar('key', { length: 255 }).primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
})

export type User = typeof users.$inferSelect
export type Questionnaire = typeof questionnaires.$inferSelect
export type Question = typeof questions.$inferSelect
export type Option = typeof options.$inferSelect
export type Assignment = typeof assignments.$inferSelect
export type Report = typeof reports.$inferSelect
export type ResponseRow = typeof responses.$inferSelect
export type Feedback = typeof feedback.$inferSelect
export type Message = typeof messages.$inferSelect
export type UserProfile = typeof userProfiles.$inferSelect
