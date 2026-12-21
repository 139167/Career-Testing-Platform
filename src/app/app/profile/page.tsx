import { redirect } from 'next/navigation'
import { Download } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { getProfile } from '@/lib/data'
import { ROLE_LABELS } from '@/lib/auth/permissions'
import { DeleteAccountForm, PasswordForm, ProfileForm } from '@/components/profile-forms'

export const metadata = { title: '个人档案' }
export const dynamic = 'force-dynamic'

export default async function ProfilePage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const profile = await getProfile(user.id)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">个人档案</p>
          <h1>管理你的资料与账号</h1>
          <p>档案信息帮助你获得更贴合的测评建议；除称呼外均为选填，可随时修改。</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>基础信息</h2>
            <p>当前登录账号：@{user.username} · {ROLE_LABELS[user.role]}</p>
          </div>
        </div>
        <ProfileForm
          initial={{
            displayName: user.displayName,
            department: user.department,
            ageGroup: profile?.ageGroup ?? '',
            gender: profile?.gender ?? '',
            educationStage: profile?.educationStage ?? '',
            school: profile?.school ?? '',
            majorInterest: profile?.majorInterest ?? '',
            assessmentGoal: profile?.assessmentGoal ?? '',
            phone: profile?.phone ?? '',
            email: profile?.email ?? '',
            emergencyContact: profile?.emergencyContact ?? '',
          }}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>账号安全</h2>
            <p>修改密码后，其他设备上的登录会话会自动失效。</p>
          </div>
        </div>
        <PasswordForm />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>数据与账号</h2>
            <p>你可以随时导出自己的数据，或永久注销账号。</p>
          </div>
          <a className="btn btn-secondary btn-sm" href="/api/profile/export">
            <Download size={15} /> 导出我的数据 (JSON)
          </a>
        </div>
        <p className="small muted" style={{ marginBottom: 18 }}>
          导出的 JSON 包含账号信息、档案、测评作答、报告、反馈与留言。导出内容可能包含你的作答，请妥善保管文件。
        </p>
        {user.role === 'user' ? (
          <DeleteAccountForm />
        ) : (
          <p className="small muted">
            工作人员账号由平台在服务器端管理；如需停用或重置密码，请联系其他开发者或使用服务器端管理命令。
          </p>
        )}
      </section>
    </div>
  )
}
