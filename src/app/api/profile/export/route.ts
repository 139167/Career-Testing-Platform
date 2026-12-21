import { NextResponse, type NextRequest } from 'next/server'
import { desc, eq, or } from 'drizzle-orm'
import { apiErrorResponse, requireUser } from '@/lib/api'
import { getDb } from '@/lib/db'
import {
  assignments,
  feedback,
  messages,
  questionnaires,
  reports,
  responses,
  userProfiles,
} from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

/** A user's own data in JSON (privacy access / portability request). */
export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req)
    const db = getDb()
    const [profile] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1)
    const myAssignments = await db
      .select({
        id: assignments.id,
        questionnaireTitle: questionnaires.title,
        status: assignments.status,
        createdAt: assignments.createdAt,
        completedAt: assignments.completedAt,
      })
      .from(assignments)
      .innerJoin(questionnaires, eq(assignments.questionnaireId, questionnaires.id))
      .where(eq(assignments.userId, user.id))
      .orderBy(desc(assignments.createdAt))
    const myResponses = await db
      .select({
        id: responses.id,
        questionnaireId: responses.questionnaireId,
        answers: responses.answers,
        score: responses.score,
        level: responses.level,
        dimensions: responses.dimensions,
        createdAt: responses.createdAt,
      })
      .from(responses)
      .where(eq(responses.userId, user.id))
    const myReports = await db
      .select({
        id: reports.id,
        title: reports.title,
        summary: reports.summary,
        recommendation: reports.recommendation,
        reportData: reports.reportData,
        counselorNote: reports.counselorNote,
        status: reports.status,
        createdAt: reports.createdAt,
        reviewedAt: reports.reviewedAt,
      })
      .from(reports)
      .where(eq(reports.userId, user.id))
    const myFeedback = await db.select().from(feedback).where(eq(feedback.userId, user.id))
    const myMessages = await db
      .select({
        id: messages.id,
        receiverId: messages.receiverId,
        content: messages.content,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(or(eq(messages.senderId, user.id), eq(messages.receiverId, user.id)))

    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        department: user.department,
      },
      profile: profile ?? null,
      assignments: myAssignments,
      responses: myResponses,
      reports: myReports,
      feedback: myFeedback,
      messages: myMessages,
    }
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ctp-data-export.json"',
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
