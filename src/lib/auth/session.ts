import { createHash, randomBytes } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import type { NextRequest } from 'next/server'
import { and, eq, gt, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { sessions, users } from '@/lib/db/schema'
import type { Role } from './permissions'

export const SESSION_COOKIE = 'ctp_session'
export const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000

export type SessionUser = {
  id: number
  username: string
  displayName: string
  role: Role
  department: string
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function createSession(userId: number): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  const db = getDb()
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()))
  await db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt })
  return { token, expiresAt }
}

async function lookup(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null
  const rows = await getDb()
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      role: users.role,
      department: users.department,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        gt(sessions.expiresAt, new Date()),
        eq(users.isActive, true),
      ),
    )
    .limit(1)
  return rows[0] ?? null
}

/** Session for the current server-component request (deduplicated per request). */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies()
  return lookup(store.get(SESSION_COOKIE)?.value)
})

export async function getSessionUserFromRequest(req: NextRequest): Promise<SessionUser | null> {
  return lookup(req.cookies.get(SESSION_COOKIE)?.value)
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(token)))
}

export async function destroySessionsForUser(userId: number): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.userId, userId))
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  }
}
