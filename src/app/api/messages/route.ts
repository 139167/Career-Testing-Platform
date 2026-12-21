import { NextResponse, type NextRequest } from 'next/server'
import { eq } from 'drizzle-orm'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, requirePermission } from '@/lib/api'
import { getDb } from '@/lib/db'
import { auditLogs, messages, users } from '@/lib/db/schema'
import { listMessages } from '@/lib/data'
import { consumeRateLimit } from '@/lib/rate-limit'
import { messageSchema } from '@/lib/validation'

export async function GET(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'messages:read')
    const rows = await listMessages(user)
    return NextResponse.json({ messages: rows }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return apiErrorResponse(error)
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'messages:write')
    const data = await parseBody(req, messageSchema)
    const limit = await consumeRateLimit(`message:user:${user.id}`, 30, 60 * 60)
    if (!limit.allowed) throw new ApiError(429, '留言过于频繁，请稍后再试')

    const db = getDb()
    let receiverId = data.receiverId ?? null
    if (receiverId !== null) {
      const [receiver] = await db
        .select({ id: users.id, role: users.role, isActive: users.isActive })
        .from(users)
        .where(eq(users.id, receiverId))
        .limit(1)
      if (!receiver) throw new ApiError(404, '收件人不存在')
      if (!receiver.isActive) throw new ApiError(400, '收件人账号已停用')
      if (receiver.id === user.id) throw new ApiError(400, '不能给自己留言')
      if (user.role === 'user' && receiver.role === 'user') {
        throw new ApiError(403, '普通用户之间暂不支持私信，请通过咨询台联系工作人员')
      }
      receiverId = receiver.id
    }
    const id = await db.transaction(async (tx) => {
      const [message] = await tx
        .insert(messages)
        .values({ senderId: user.id, receiverId, content: data.content })
        .returning({ id: messages.id })
      await tx.insert(auditLogs).values({
        actorId: user.id,
        action: 'create',
        entityType: 'message',
        entityId: message.id,
      })
      return message.id
    })
    return NextResponse.json({ id }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
