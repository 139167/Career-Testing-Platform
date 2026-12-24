import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth/session'
import { hasPermission } from '@/lib/auth/permissions'
import { listQuestionnaires } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { StatusBadge } from '@/components/ui'
import NewQuestionnaireForm from '@/components/new-questionnaire-form'

export const metadata = { title: '新增问卷' }
export const dynamic = 'force-dynamic'

export default async function NewQuestionnairePage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (!hasPermission(user.role, 'questionnaires:write')) redirect('/app')
  const questionnaires = await listQuestionnaires()

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">新增问卷</p>
          <h1>创建一份自定义问卷</h1>
          <p>填写标题、简介与题目，系统会自动生成 5 级选项；创建后可在部署测评中分配给用户。</p>
        </div>
        <Link className="btn btn-secondary" href="/app/questionnaires">
          查看量表题库
        </Link>
      </div>

      <NewQuestionnaireForm />

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>全部问卷</h2>
            <p>共 {questionnaires.length} 份，包含内置标准量表与自定义问卷。</p>
          </div>
          <Link className="btn btn-secondary btn-sm" href="/app/deploy">
            去部署
          </Link>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>标题</th>
                <th>分类</th>
                <th>题数</th>
                <th>来源</th>
                <th>状态</th>
                <th>创建时间</th>
              </tr>
            </thead>
            <tbody>
              {questionnaires.map((item) => (
                <tr key={item.id}>
                  <td className="strong">{item.title}</td>
                  <td>{item.category}</td>
                  <td>{item.questionCount}</td>
                  <td>{item.code ? '内置量表' : item.creatorName || '自定义'}</td>
                  <td>
                    <StatusBadge status={item.status} />
                  </td>
                  <td>{formatDate(item.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
