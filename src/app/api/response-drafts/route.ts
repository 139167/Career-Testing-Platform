import { NextResponse, type NextRequest } from 'next/server'
import { apiErrorResponse, ApiError, assertSameOrigin, parseBody, parseId, requirePermission } from '@/lib/api'
import { readDraft, writeDraft } from '@/lib/submissions'
import { draftSchema } from '@/lib/validation'

export async function GET(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'responses:write')
    const params = req.nextUrl.searchParams
    const questionnaireId = parseId(params.get('questionnaireId') ?? '')
    const rawAssignment = params.get('assignmentId')
    const assignmentId = rawAssignment ? parseId(rawAssignment) : null
    const draft = await readDraft(user, questionnaireId, assignmentId)
    return NextResponse.json(draft, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return apiErrorResponse(error)
  }
}

export async function PUT(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'responses:write')
    const data = await parseBody(req, draftSchema)
    const result = await writeDraft(user, {
      questionnaireId: data.questionnaireId,
      assignmentId: data.assignmentId ?? null,
      answers: data.answers,
      currentIndex: data.currentIndex,
      consentStarted: data.consentStarted,
    })
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof ApiError) return apiErrorResponse(error)
    if (error instanceof Error && /duplicate key/i.test(error.message)) {
      // A concurrent auto-save request raced the upsert; the next save retries.
      return NextResponse.json({ error: '草稿正在保存，请稍后重试' }, { status: 409 })
    }
    return apiErrorResponse(error)
  }
}
