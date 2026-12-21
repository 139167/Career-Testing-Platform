import { NextResponse, type NextRequest } from 'next/server'
import { apiErrorResponse, assertSameOrigin, parseBody, requirePermission } from '@/lib/api'
import { submitResponse } from '@/lib/submissions'
import { submitSchema } from '@/lib/validation'

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req)
    const user = await requirePermission(req, 'responses:write')
    const data = await parseBody(req, submitSchema)
    const result = await submitResponse(user, {
      questionnaireId: data.questionnaireId,
      assignmentId: data.assignmentId ?? null,
      answers: data.answers,
    })
    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error)
  }
}
