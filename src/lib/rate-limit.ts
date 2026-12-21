import { createHash } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { getSql } from '@/lib/db'

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return req.headers.get('x-real-ip') ?? 'unknown'
}

export function hashIp(ip: string): string {
  return createHash('sha256').update(ip).digest('hex').slice(0, 24)
}

export type RateLimitResult = { allowed: boolean; count: number; limit: number }

/**
 * Fixed-window, database-backed limiter. Works across serverless instances,
 * unlike an in-memory Map.
 */
export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const sql = getSql()
  const rows = await sql<{ count: number }[]>`
    INSERT INTO rate_limits (key, window_start, count)
    VALUES (${key}, now(), 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        THEN 1 ELSE rate_limits.count + 1
      END,
      window_start = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
        THEN now() ELSE rate_limits.window_start
      END
    RETURNING count
  `
  const count = Number(rows[0]?.count ?? 0)
  return { allowed: count <= limit, count, limit }
}

export async function clearRateLimit(key: string): Promise<void> {
  await getSql()`DELETE FROM rate_limits WHERE key = ${key}`
}
