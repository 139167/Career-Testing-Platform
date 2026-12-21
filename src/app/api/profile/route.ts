import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { apiErrorResponse, assertSameOrigin, parseBody, requireUser } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, sessions, userProfiles, users } from '@/lib/db/schema'
import { verifyPassword } from '@/lib/auth/password'
import { SESSION_COOKIE } from '@/lib/auth/session'
import { profileSchema } from '@/lib/validation'

export async function PATCH(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requireUser(req)
    const data = await parseBody(req, profileSchema)
    const { displayName, department, ...profileFields } = data
    const db = getDb()
    const now = new Date()
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ displayName, department, updatedAt: now })
        .where(eq(users.id, user.id))
      const [existing] = await tx
        .select({ userId: userProfiles.userId })
        .from(userProfiles)
        .where(eq(userProfiles.userId, user.id))
        .limit(1)
      if (existing) {
        await tx
          .update(userProfiles)
          .set({ ...profileFields, updatedAt: now })
          .where(eq(userProfiles.userId, user.id))
      } else {
        await tx.insert(userProfiles).values({
          userId: user.id,
          ...profileFields,
          consentPrivacy: true,
          consentAt: now,
          updatedAt: now,
        })
      }
    })
    return NextResponse.json({ status: 'updated' })
  } catch (error) {
    return apiErrorResponse(error)
  }
}

const deleteSchema = z.object({
  password: z.string().min(1, '请输入当前密码以确认注销').max(128),
})

export async function DELETE(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requireUser(req)
    const data = await parseBody(req, deleteSchema)
    const db = getDb()
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1)
    if (!row || !(await verifyPassword(data.password, row.passwordHash))) {
      return NextResponse.json({ error: '密码不正确' }, { status: 400 })
    }
    await db.transaction(async (tx) => {
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'delete_account',
        entityType: 'user',
        entityId: user.id,
      })
      await tx.delete(sessions).where(eq(sessions.userId, user.id))
      await tx.delete(users).where(eq(users.id, user.id))
    })
    const response = NextResponse.json({ status: 'deleted' })
    response.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
    return response
  } catch (error) {
    return apiErrorResponse(error)
  }
}
