/**
 * Read-only post-deployment verification for a public URL.
 *
 * Usage:
 *   npm run verify:deploy -- https://your-project.vercel.app
 *   VERIFY_USERNAME=... VERIFY_PASSWORD=... npm run verify:deploy -- https://...
 *
 * Without credentials it checks the public surface only. With credentials it
 * additionally logs in, opens the authenticated workspace and reads messages,
 * then logs that session out. It never writes application data.
 */

type Json = Record<string, unknown> | null

let passed = 0

function check(condition: unknown, label: string): void {
  if (!condition) throw new Error(`FAIL: ${label}`)
  passed += 1
  console.log(`PASS  ${label}`)
}

async function main() {
  const target = process.argv[2] ?? process.env.DEPLOY_URL
  if (!target) {
    console.error('Usage: npm run verify:deploy -- https://your-project.vercel.app')
    process.exit(2)
  }
  const base = target.replace(/\/+$/, '')
  const parsed = new URL(base)
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('DEPLOY_URL must be http(s)')
  const isHttps = parsed.protocol === 'https:'
  console.log(`Verifying ${base}\n`)

  const root = await fetch(`${base}/`, { redirect: 'manual' })
  const rootText = await root.text()
  check(root.status === 200, 'landing page returns 200')
  check(rootText.includes('更了解自己') && rootText.includes('在线心理与职业测评平台'), 'landing page content is present')
  check(root.headers.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options is set')
  check(root.headers.get('x-frame-options') === 'DENY', 'X-Frame-Options is set')
  check(Boolean(root.headers.get('referrer-policy')), 'Referrer-Policy is set')
  check(Boolean(root.headers.get('strict-transport-security')), 'HSTS header is set')

  const health = await fetch(`${base}/api/health`, { redirect: 'manual' })
  const healthJson = (await health.json().catch(() => null)) as Json
  check(health.status === 200 && healthJson?.status === 'ok', 'health endpoint reports ok')

  const loginPage = await fetch(`${base}/login`, { redirect: 'manual' })
  const loginText = await loginPage.text()
  check(loginPage.status === 200 && loginText.includes('欢迎回来'), 'login page renders')

  const registerPage = await fetch(`${base}/register`, { redirect: 'manual' })
  check(registerPage.status === 200, 'register page renders')

  const privacy = await fetch(`${base}/privacy`, { redirect: 'manual' })
  const privacyText = await privacy.text()
  check(privacy.status === 200 && privacyText.includes('隐私说明与使用说明'), 'privacy notice renders')

  const dashboard = await fetch(`${base}/app`, { redirect: 'manual' })
  const dashboardLocation = dashboard.headers.get('location') ?? ''
  check(
    [302, 303, 307, 308].includes(dashboard.status) && dashboardLocation.includes('/login'),
    'anonymous workspace request redirects to /login',
  )

  const anonymousSend = await fetch(`${base}/api/responses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    redirect: 'manual',
  })
  check(anonymousSend.status === 401, 'anonymous response submission is rejected with 401')

  const anonymousProfile = await fetch(`${base}/api/profile`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    redirect: 'manual',
  })
  check(anonymousProfile.status === 401, 'anonymous profile update is rejected with 401')

  const username = process.env.VERIFY_USERNAME
  const password = process.env.VERIFY_PASSWORD
  if (username && password) {
    const login = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
      redirect: 'manual',
    })
    const loginJson = (await login.json().catch(() => null)) as { user?: { role?: string }; error?: string } | null
    check(login.status === 200 && Boolean(loginJson?.user?.role), `staff/user login works (${loginJson?.user?.role ?? 'no role'})`)
    const setCookies = login.headers.getSetCookie()
    const sessionCookie = setCookies.find((value) => value.startsWith('ctp_session='))
    check(Boolean(sessionCookie), 'login sets the session cookie')
    check(Boolean(sessionCookie && /HttpOnly/i.test(sessionCookie)), 'session cookie is HttpOnly')
    check(Boolean(sessionCookie && /SameSite=Lax/i.test(sessionCookie)), 'session cookie is SameSite=Lax')
    if (isHttps) check(Boolean(sessionCookie && /;\s*Secure/i.test(sessionCookie)), 'session cookie is Secure over HTTPS')

    const cookieHeader = setCookies.map((value) => value.split(';')[0]).join('; ')
    const authedDashboard = await fetch(`${base}/app`, {
      headers: { Cookie: cookieHeader },
      redirect: 'manual',
    })
    const authedText = await authedDashboard.text()
    check(authedDashboard.status === 200 && authedText.includes('心测工作台'), 'authenticated workspace renders')

    const messages = await fetch(`${base}/api/messages`, {
      headers: { Cookie: cookieHeader },
      redirect: 'manual',
    })
    const messagesJson = (await messages.json().catch(() => null)) as { messages?: unknown } | null
    check(messages.status === 200 && Array.isArray(messagesJson?.messages), 'authenticated messages API works')

    const logout = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookieHeader },
      redirect: 'manual',
    })
    check(logout.status === 200, 'logout works')
  } else {
    console.log('SKIP  authenticated checks (set VERIFY_USERNAME and VERIFY_PASSWORD to enable)')
  }

  console.log(`\n${passed} deployment checks passed for ${base}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
