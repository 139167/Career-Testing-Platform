import './env'
import { asc, eq, inArray } from 'drizzle-orm'
import { closeDb, getDb, getSql } from '../lib/db'
import { auditLogs, options, questions, questionnaires, reports, users } from '../lib/db/schema'
import { createStaffAccount } from '../lib/seed'

/**
 * Local end-to-end smoke test. It drives the real HTTP API (register, login,
 * drafts, assignment, scoring, review, messaging, feedback, privacy flows) and
 * then deletes the temporary accounts it created.
 *
 * Usage: SMOKE_BASE_URL=http://localhost:3000 npm run smoke
 */

const BASE = (process.env.SMOKE_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const baseUrl = new URL(BASE)
if (!['localhost', '127.0.0.1', '::1'].includes(baseUrl.hostname) && process.env.SMOKE_ALLOW_REMOTE !== '1') {
  throw new Error('Smoke test only runs against localhost (set SMOKE_ALLOW_REMOTE=1 to override).')
}

class Client {
  private cookies = new Map<string, string>()
  lastSetCookie = ''

  async request(
    path: string,
    options: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
  ): Promise<{ status: number; json: any; text: string }> {
    const headers: Record<string, string> = { ...(options.headers ?? {}) }
    if (options.body !== undefined) headers['Content-Type'] = 'application/json'
    if (this.cookies.size > 0) {
      headers.Cookie = [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join('; ')
    }
    const response = await fetch(`${BASE}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      redirect: 'manual',
      cache: 'no-store',
    })
    const setCookies = response.headers.getSetCookie()
    for (const cookie of setCookies) {
      this.lastSetCookie = cookie
      const pair = cookie.split(';')[0]
      const separator = pair.indexOf('=')
      const name = pair.slice(0, separator)
      const value = pair.slice(separator + 1)
      if (!value) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
    const text = await response.text()
    let json: any = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      /* HTML page */
    }
    return { status: response.status, json, text }
  }
}

let passed = 0
function check(condition: unknown, label: string): void {
  if (!condition) throw new Error(`FAIL: ${label}`)
  passed += 1
  console.log(`PASS  ${label}`)
}

const createdUserIds: number[] = []

async function main() {
  const db = getDb()
  const sql = getSql()
  // The smoke run performs several login attempts; reset local counters so the script is repeatable.
  await sql`DELETE FROM rate_limits`

  const [assessment] = await db
    .select({ id: questionnaires.id, code: questionnaires.code, title: questionnaires.title })
    .from(questionnaires)
    .where(eq(questionnaires.code, 'career_maturity'))
    .limit(1)
  if (!assessment) throw new Error('Built-in assessments not found. Run: npm run db:setup')
  const questionnaireId = assessment.id
  const questionRows = await db
    .select({ id: questions.id, position: questions.position })
    .from(questions)
    .where(eq(questions.questionnaireId, questionnaireId))
    .orderBy(asc(questions.position))
  const optionRows = await db
    .select({ questionId: options.questionId, value: options.value, position: options.position })
    .from(options)
    .innerJoin(questions, eq(options.questionId, questions.id))
    .where(eq(questions.questionnaireId, questionnaireId))
    .orderBy(asc(options.position))
  const firstValue = new Map<number, number>()
  for (const row of optionRows) {
    if (!firstValue.has(row.questionId)) firstValue.set(row.questionId, row.value)
  }
  const allAnswers = questionRows.map((row) => ({ questionId: row.id, value: firstValue.get(row.id)! }))
  check(allAnswers.length === 51, 'career maturity questionnaire has 51 questions')

  const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
  const userUsername = `smoke_u_${suffix}`
  const userPassword = 'Smoke-User-Pass-2026!'
  const counselorUsername = `smoke_c_${suffix}`
  const counselorPassword = 'Smoke-Counselor-Pass-2026!'
  const developerUsername = `smoke_d_${suffix}`
  const developerPassword = 'Smoke-Developer-Pass-2026!'

  const user = new Client()
  const counselor = new Client()
  const developer = new Client()

  try {
    const anonymous = new Client()
    check((await anonymous.request('/api/profile', { method: 'PATCH', body: {} })).status === 401, 'anonymous profile update is 401')
    check((await anonymous.request('/api/responses', { method: 'POST', body: {} })).status === 401, 'anonymous submit is 401')

    // --- registration + session cookie hardening ---
    let res = await user.request('/api/auth/register', {
      method: 'POST',
      body: { username: userUsername, password: userPassword, displayName: '冒烟测试用户', consentPrivacy: true },
    })
    check(res.status === 201, 'user can self-register')
    check(user.lastSetCookie.includes('HttpOnly'), 'session cookie is HttpOnly')
    check(user.lastSetCookie.toLowerCase().includes('samesite=lax'), 'session cookie is SameSite=Lax')
    const userId = res.json.user.id as number
    createdUserIds.push(userId)

    res = await user.request('/api/auth/register', {
      method: 'POST',
      body: { username: userUsername, password: userPassword, displayName: '重名', consentPrivacy: true },
    })
    check(res.status === 409, 'duplicate username is rejected with 409')

    // --- page rendering with session cookie ---
    res = await user.request('/app')
    check(res.status === 200 && res.text.includes('今天想更了解自己'), 'authenticated dashboard renders')
    res = await user.request('/app/profile')
    check(res.status === 200 && res.text.includes('个人档案'), 'profile page renders')
    res = await user.request('/app/messages')
    check(res.status === 200 && res.text.includes('留言记录'), 'messages page renders')
    res = await user.request('/app/feedback')
    check(res.status === 200 && res.text.includes('提交问题反馈'), 'feedback page renders')
    res = await user.request('/app/reports')
    check(res.status === 200 && res.text.includes('你还没有测评报告'), 'empty reports page renders')
    res = await user.request('/app/tests')
    check(res.status === 200 && res.text.includes(assessment.title), 'assessment list renders the built-in scale')
    res = await user.request(`/app/tests/${questionnaireId}`)
    check(res.status === 200 && res.text.includes('开始作答'), 'runner intro renders')

    // --- drafts (standalone, no assignment) ---
    res = await user.request(`/api/response-drafts?questionnaireId=${questionnaireId}`)
    check(res.status === 200 && res.json.answers.length === 0, 'fresh draft is empty')
    const partial = allAnswers.slice(0, 3)
    res = await user.request('/api/response-drafts', {
      method: 'PUT',
      body: { questionnaireId, answers: partial, currentIndex: 2, consentStarted: true },
    })
    check(res.status === 200, 'partial draft saves')
    res = await user.request(`/api/response-drafts?questionnaireId=${questionnaireId}`)
    check(res.status === 200 && res.json.answers.length === 3 && res.json.consentStarted === true, 'draft is resumed')
    res = await user.request('/api/response-drafts', {
      method: 'PUT',
      body: { questionnaireId, answers: [{ questionId: questionRows[0].id, value: 99 }], currentIndex: 0, consentStarted: true },
    })
    check(res.status === 400, 'draft with invalid option value is rejected')

    // --- staff accounts come from the server-side command path only ---
    const counselorId = await createStaffAccount({
      role: 'counselor',
      username: counselorUsername,
      displayName: '冒烟测试咨询师',
      department: '测试',
      password: counselorPassword,
    })
    createdUserIds.push(counselorId)
    const developerId = await createStaffAccount({
      role: 'developer',
      username: developerUsername,
      displayName: '冒烟测试开发者',
      department: '测试',
      password: developerPassword,
    })
    createdUserIds.push(developerId)
    res = await counselor.request('/api/auth/login', {
      method: 'POST',
      body: { username: counselorUsername, password: counselorPassword },
    })
    check(res.status === 200 && res.json.user.role === 'counselor', 'counselor can log in')
    res = await counselor.request('/app/deploy')
    check(res.status === 200 && res.text.includes('部署测评'), 'counselor deploy page renders')
    res = await counselor.request('/app/questionnaires/new')
    check(res.status === 200 && res.text.includes('创建自定义问卷'), 'counselor questionnaire builder renders')
    res = await counselor.request('/app/messages')
    check(res.status === 200 && res.text.includes('留言记录'), 'counselor messages page renders')
    res = await counselor.request('/app/feedback')
    check(res.status === 200 && res.text.includes('提交问题反馈'), 'counselor feedback page renders')
    res = await developer.request('/api/auth/login', {
      method: 'POST',
      body: { username: developerUsername, password: developerPassword },
    })
    check(res.status === 200 && res.json.user.role === 'developer', 'developer can log in')

    res = await counselor.request('/api/assignments', {
      method: 'POST',
      body: { questionnaireId, userId: userId + 100000 },
    })
    check(res.status === 404, 'assignment to unknown user is rejected')
    res = await user.request('/api/assignments', {
      method: 'POST',
      body: { questionnaireId, userId: userId + 100000 },
    })
    check(res.status === 403, 'normal user cannot deploy assessments')
    res = await counselor.request('/api/responses', {
      method: 'POST',
      body: { questionnaireId, answers: allAnswers },
    })
    check(res.status === 403, 'counselor cannot submit a response')

    res = await counselor.request('/api/assignments', {
      method: 'POST',
      body: { questionnaireId, userId, dueDate: '2027-01-31' },
    })
    check(res.status === 201, 'counselor can assign a questionnaire to a user')
    const assignmentId = res.json.id as number
    res = await counselor.request('/api/assignments', {
      method: 'POST',
      body: { questionnaireId, userId },
    })
    check(res.status === 409, 'duplicate pending assignment is rejected')

    res = await user.request('/app/tests')
    check(res.status === 200 && res.text.includes('开始作答'), 'assignment appears in the user test list')
    res = await user.request(`/app/tests/${questionnaireId}?assignment=${assignmentId}`)
    check(res.status === 200 && res.text.includes('开始作答'), 'assessment runner opens for the assignment')
    res = await user.request(`/api/response-drafts?questionnaireId=${questionnaireId}&assignmentId=${assignmentId}`)
    check(res.status === 200 && res.json.answers.length === 0, 'assignment draft starts empty')

    res = await user.request('/api/responses', {
      method: 'POST',
      body: { questionnaireId, assignmentId, answers: partial },
    })
    check(res.status === 400, 'incomplete submission is rejected')
    res = await user.request('/api/responses', {
      method: 'POST',
      body: { questionnaireId, assignmentId, answers: allAnswers },
    })
    check(res.status === 201 && typeof res.json.reportId === 'number', 'complete submission generates a report')
    const reportId = res.json.reportId as number
    check(res.json.score === 2.32, 'all-first-option maturity score matches golden vector (2.32)')
    res = await user.request('/api/responses', {
      method: 'POST',
      body: { questionnaireId, assignmentId, answers: allAnswers },
    })
    check(res.status === 409, 'double submission of an assignment is rejected')
    res = await user.request(`/api/response-drafts?questionnaireId=${questionnaireId}&assignmentId=${assignmentId}`)
    check(res.status === 200 && res.json.completed === true, 'completed assignment cannot resume drafting')

    res = await user.request(`/app/reports/${reportId}`)
    check(res.status === 200 && res.text.includes('报告编号'), 'user can open their report page')
    res = await counselor.request(`/app/reports/${reportId}`)
    check(res.status === 200, 'counselor can open any report')
    res = await counselor.request(`/api/reports/${reportId}/prescription`, {
      method: 'POST',
      body: { note: '冒烟测试咨询建议：请结合高分维度进一步探索。' },
    })
    check(res.status === 200, 'counselor can save a prescription')
    res = await user.request(`/app/reports/${reportId}`)
    check(res.status === 200 && res.text.includes('冒烟测试咨询建议'), 'user sees the counselor note on the report')

    // --- messages ---
    res = await user.request('/api/messages', { method: 'POST', body: { content: '冒烟测试：想咨询一下我的报告。' } })
    check(res.status === 201, 'user can message the front desk')
    res = await counselor.request('/api/messages')
    check(res.status === 200 && res.json.messages.some((m: any) => m.content.includes('冒烟测试')), 'counselor sees front-desk message')
    res = await counselor.request('/api/messages', {
      method: 'POST',
      body: { receiverId: userId, content: '冒烟测试回复：欢迎预约解读。' },
    })
    check(res.status === 201, 'counselor can reply to a user')
    res = await user.request('/api/messages')
    check(res.status === 200 && res.json.messages.some((m: any) => m.content.includes('冒烟测试回复')), 'user sees reply')
    res = await developer.request('/api/messages')
    check(res.status === 200 && res.json.messages.length >= 2, 'developer sees all messages')

    // --- feedback ---
    res = await user.request('/api/feedback', {
      method: 'POST',
      body: { title: '冒烟测试反馈', description: '页面上某个按钮点击后没有反应。', severity: 'medium' },
    })
    check(res.status === 201, 'user can submit feedback')
    const feedbackId = res.json.id as number
    res = await counselor.request(`/api/feedback/${feedbackId}`, {
      method: 'PATCH',
      body: { status: 'resolved' },
    })
    check(res.status === 200, 'counselor can resolve feedback')
    res = await user.request('/api/feedback')
    check(res.status === 200 && res.json.feedback.some((item: any) => item.id === feedbackId && item.status === 'resolved'), 'user sees feedback status updated')

    // --- privacy: export, password rotation, logout, deletion ---
    res = await user.request('/api/profile/export')
    check(res.status === 200 && JSON.parse(res.text).reports.length >= 1, 'user can export their own data')
    const newPassword = 'Smoke-User-NewPass-2026!'
    res = await user.request('/api/profile/password', {
      method: 'POST',
      body: { oldPassword: userPassword, newPassword },
    })
    check(res.status === 200, 'user can change password')
    const oldLogin = new Client()
    res = await oldLogin.request('/api/auth/login', { method: 'POST', body: { username: userUsername, password: userPassword } })
    check(res.status === 401, 'old password no longer works')
    res = await oldLogin.request('/api/auth/login', { method: 'POST', body: { username: userUsername, password: newPassword } })
    check(res.status === 200, 'new password works')

    // --- audit endpoint/page for developers only ---
    res = await developer.request('/app/audit')
    check(res.status === 200 && res.text.includes('审计日志'), 'developer can open audit log page')
    res = await counselor.request('/app/audit')
    check(res.status === 307 || res.status === 303, 'counselor is redirected away from the audit page')
    res = await developer.request('/app/deploy')
    check(res.status === 200, 'developer can open the deploy page')

    // --- audit rows exist without exposing secrets ---
    const auditCount = await sql`SELECT COUNT(*)::int AS c FROM audit_logs WHERE entity_type = 'response' AND entity_id IS NOT NULL`
    check(Number(auditCount[0].c) >= 1, 'submit action is written to audit_logs')

    // --- login rate limiting ---
    const fake = `smoke_nobody_${suffix}`
    for (let attempt = 0; attempt < 8; attempt += 1) {
      res = await anonymous.request('/api/auth/login', {
        method: 'POST',
        body: { username: fake, password: 'wrong-password' },
      })
    }
    check(res.status === 401, '8 failed logins still return 401')
    res = await anonymous.request('/api/auth/login', {
      method: 'POST',
      body: { username: fake, password: 'wrong-password' },
    })
    check(res.status === 429, '9th failed login is rate limited')

    // --- account deletion cascades owned data ---
    res = await user.request('/api/profile', { method: 'DELETE', body: { password: newPassword } })
    check(res.status === 200, 'user can delete their own account')
    res = await user.request('/api/profile', { method: 'PATCH', body: { displayName: 'xx' } })
    check(res.status === 401, 'deleted account session is no longer valid')
    const leftover = await db
      .select({ id: reports.id })
      .from(reports)
      .where(eq(reports.userId, userId))
    check(leftover.length === 0, 'deleting the user cascades reports')

    console.log(`\n${passed} checks passed.`)
  } finally {
    // Clean up the accounts created by this smoke run (assigned records, reports, sessions cascade).
    try {
      if (createdUserIds.length > 0) {
        await db.delete(auditLogs).where(inArray(auditLogs.actorId, createdUserIds))
        await db.delete(users).where(inArray(users.id, createdUserIds))
      }
      await sql`DELETE FROM rate_limits`
    } catch (cleanupError) {
      console.error('smoke cleanup failed:', cleanupError)
    }
    await closeDb()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
