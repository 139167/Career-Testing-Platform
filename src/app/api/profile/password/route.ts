import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, assertSameOrigin, parseBody, requireUser } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, users } from '@/lib/db/schema'
import { hashPassword, verifyPassword } from '@/lib/auth/password'
import {
  SESSION_COOKIE,
  createSession,
  destroySessionsForUser,
  sessionCookieOptions,
} from '@/lib/auth/session'
import { passwordChangeSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requireUser(req)
    const data = await parseBody(req, passwordChangeSchema)
    const db = getDb()
    const [row] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1)
    if (!row || !(await verifyPassword(data.oldPassword, row.passwordHash))) {
      return NextResponse.json({ error: '当前密码不正确' }, { status: 400 })
    }
    await db
      .update(users)
      .set({ passwordHash: await hashPassword(data.newPassword), updatedAt: new Date() })
      .where(eq(users.id, user.id))
    // Invalidate every existing session and issue a fresh one for this device.
    await destroySessionsForUser(user.id)
    const { token, expiresAt } = await createSession(user.id)
    await db.insert(auditLogs).values({
      actorId: user.id,
      action: 'change_password',
      entityType: 'user',
      entityId: user.id,
    })
    const response = NextResponse.json({ status: 'password_changed' })
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt))
    return response
  } catch (error) {
    return apiErrorResponse(error)
  }
}
