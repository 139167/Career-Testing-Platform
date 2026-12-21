import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, userProfiles, users } from '@/lib/db/schema'
import { hashPassword } from '@/lib/auth/password'
import { SESSION_COOKIE, createSession, sessionCookieOptions } from '@/lib/auth/session'
import { consumeRateLimit, getClientIp, hashIp } from '@/lib/rate-limit'
import { registerSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    if (process.env.REGISTRATION_OPEN === 'false') {
      throw new ApiError(403, '当前暂未开放新用户注册')
    }
    const ip = hashIp(getClientIp(req))
    const limit = await consumeRateLimit(`register:ip:${ip}`, 5, 60 * 60)
    if (!limit.allowed) throw new ApiError(429, '注册过于频繁，请稍后再试')

    const data = await parseBody(req, registerSchema)
    const username = data.username.toLowerCase()
    const db = getDb()
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, username))
      .limit(1)
    if (existing) throw new ApiError(409, '该用户名已被使用')

    const passwordHash = await hashPassword(data.password)
    const now = new Date()
    const user = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          username,
          displayName: data.displayName,
          role: 'user',
          department: data.department,
          passwordHash,
        })
        .returning({
          id: users.id,
          username: users.username,
          displayName: users.displayName,
          role: users.role,
          department: users.department,
        })
      await tx.insert(userProfiles).values({
        userId: created.id,
        ageGroup: data.ageGroup,
        gender: data.gender,
        educationStage: data.educationStage,
        school: data.school,
        majorInterest: data.majorInterest,
        assessmentGoal: data.assessmentGoal,
        phone: data.phone,
        email: data.email,
        emergencyContact: data.emergencyContact,
        consentPrivacy: true,
        consentAt: now,
      })
      await tx.insert(auditLogs).values({
        actorId: created.id,
        action: 'register',
        entityType: 'user',
        entityId: created.id,
      })
      return created
    })

    const { token, expiresAt } = await createSession(user.id)
    const response = NextResponse.json({ user }, { status: 201 })
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt))
    return response
  } catch (error) {
    return apiErrorResponse(error)
  }
}
