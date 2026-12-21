import { NextResponse, type NextRequest } from 'next/server'
import { apiErrorResponse, assertSameOrigin } from '@/lib/api'
import { SESSION_COOKIE, destroySession } from '@/lib/auth/session'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    await destroySession(req.cookies.get(SESSION_COOKIE)?.value)
    const response = NextResponse.json({ status: 'logged_out' })
    response.cookies.set(SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
    return response
  } catch (error) {
    return apiErrorResponse(error)
  }
}
