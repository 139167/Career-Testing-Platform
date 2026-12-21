import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/auth-forms'
import { getSessionUser } from '@/lib/auth/session'

export const metadata = { title: '登录' }
export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  if (await getSessionUser()) redirect('/app')

  return (
    <div className="auth-page">
      <div className="auth-card">
        <Link className="brand" href="/" style={{ marginBottom: 22 }}>
          <span className="brand-mark">心</span>
          <span>
            <span className="brand-name">心测</span>
            <span className="brand-sub">职业与心理测评平台</span>
          </span>
        </Link>
        <div className="auth-head">
          <h1>欢迎回来</h1>
          <p>登录后继续你的测评、报告与留言。</p>
        </div>
        <LoginForm />
      </div>
    </div>
  )
}
