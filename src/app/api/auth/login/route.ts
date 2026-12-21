import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody } from '@/lib/api'
import { getDb } from '@/lib/db'
import { users } from '@/lib/db/schema'
import { verifyPassword } from '@/lib/auth/password'
import { SESSION_COOKIE, createSession, sessionCookieOptions } from '@/lib/auth/session'
import { consumeRateLimit, getClientIp, hashIp } from '@/lib/rate-limit'
import { loginSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const data = await parseBody(req, loginSchema)
    const username = data.username.toLowerCase()
    const ip = hashIp(getClientIp(req))

    const perIp = await consumeRateLimit(`login:ip:${ip}`, 40, 15 * 60)
    if (!perIp.allowed) throw new ApiError(429, '尝试次数过多，请稍后再试')
    const perAccount = await consumeRateLimit(`login:account:${ip}:${username}`, 8, 15 * 60)
    if (!perAccount.allowed) throw new ApiError(429, '该账号尝试次数过多，请 15 分钟后再试')

    const db = getDb()
    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1)
    const valid = user ? await verifyPassword(data.password, user.passwordHash) : false
    if (!user || !valid || !user.isActive) {
      throw new ApiError(401, '用户名或密码错误')
    }

    const { token, expiresAt } = await createSession(user.id)
    const response = NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        department: user.department,
      },
    })
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expiresAt))
    return response
  } catch (error) {
    return apiErrorResponse(error)
  }
}
