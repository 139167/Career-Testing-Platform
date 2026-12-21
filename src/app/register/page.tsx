import Link from 'next/link'
import { redirect } from 'next/navigation'
import { RegisterForm } from '@/components/auth-forms'
import { getSessionUser } from '@/lib/auth/session'

export const metadata = { title: '注册' }
export const dynamic = 'force-dynamic'

export default async function RegisterPage() {
  if (await getSessionUser()) redirect('/app')

  return (
    <div className="auth-page">
      <div className="auth-card wide">
        <Link className="brand" href="/" style={{ marginBottom: 22 }}>
          <span className="brand-mark">心</span>
          <span>
            <span className="brand-name">心测</span>
            <span className="brand-sub">职业与心理测评平台</span>
          </span>
        </Link>
        <div className="auth-head">
          <h1>创建你的账号</h1>
          <p>注册后即可直接开始测评；更多个人档案信息可以稍后补充。</p>
        </div>
        <RegisterForm />
      </div>
    </div>
  )
}
