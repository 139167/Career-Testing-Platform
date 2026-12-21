import { NextResponse, type NextRequest } from 'next/server'
import { ZodError, z } from 'zod'
import { getSessionUserFromRequest, type SessionUser } from './auth/session'
import { hasPermission, type Permission } from './auth/permissions'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function apiErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? '请求参数不合法' },
      { status: 400 },
    )
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code?: unknown }).code)
    if (code === '23505') {
      return NextResponse.json({ error: '该记录已存在（用户名或编号可能已被占用）' }, { status: 409 })
    }
  }
  console.error('[api] unexpected error', error)
  return NextResponse.json({ error: '服务器内部错误，请稍后重试' }, { status: 500 })
}

export async function parseBody<S extends z.ZodTypeAny>(req: NextRequest, schema: S): Promise<z.output<S>> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    throw new ApiError(400, '请求体不是合法的 JSON')
  }
  return schema.parse(body)
}

export async function requireUser(req: NextRequest): Promise<SessionUser> {
  const user = await getSessionUserFromRequest(req)
  if (!user) throw new ApiError(401, '请先登录')
  return user
}

export async function requirePermission(req: NextRequest, permission: Permission): Promise<SessionUser> {
  const user = await requireUser(req)
  if (!hasPermission(user.role, permission)) {
    throw new ApiError(403, '当前账号无权执行该操作')
  }
  return user
}

/** Reject browser requests coming from a foreign origin (defence-in-depth on top of SameSite=Lax). */
export function assertSameOrigin(req: NextRequest): void {
  const origin = req.headers.get('origin')
  if (!origin) return
  const allowed = new Set<string>()
  const addOrigin = (candidate: string | undefined) => {
    if (!candidate) return
    try {
      allowed.add(new URL(candidate).origin)
    } catch {
      /* ignore malformed values */
    }
  }

  addOrigin(req.url)
  addOrigin(process.env.APP_URL)
  // Vercel exposes hostnames without a protocol on every deployment.
  for (const host of [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]) {
    if (host) addOrigin(`https://${host}`)
  }
  if (!allowed.has(origin)) {
    throw new ApiError(403, '跨站请求被拒绝')
  }
}

export function parseId(value: string): number {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, '无效的编号')
  return id
}

export function noStoreJson(data: unknown, status = 200): NextResponse {
  const response = NextResponse.json(data, { status })
  response.headers.set('Cache-Control', 'no-store')
  return response
}
