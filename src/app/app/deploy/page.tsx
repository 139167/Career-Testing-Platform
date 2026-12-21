import { redirect } from 'next/navigation'
import { getSessionUser } from '@/lib/auth/session'
import { hasPermission } from '@/lib/auth/permissions'
import { listActiveUsers, listAssignments, listQuestionnaires } from '@/lib/data'
import DeployPanel from '@/components/deploy-panel'

export const metadata = { title: '部署测评' }
export const dynamic = 'force-dynamic'

export default async function DeployPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (!hasPermission(user.role, 'assignments:write')) redirect('/app')

  const [assignments, questionnaires, users] = await Promise.all([
    listAssignments(user),
    listQuestionnaires(),
    listActiveUsers('user'),
  ])

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">部署测评</p>
          <h1>把合适的量表分配给用户</h1>
          <p>部署后，用户会收到一个待完成测评任务；用户提交后你可以在报告审核中查看结果。</p>
        </div>
      </div>
      <DeployPanel
        assignments={assignments}
        questionnaires={questionnaires.filter((item) => item.status === 'active')}
        users={users}
      />
    </div>
  )
}
