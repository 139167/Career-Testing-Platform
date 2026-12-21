import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ClipboardCheck } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { listAssignments, listQuestionnaires } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { Badge, EmptyState, StatusBadge } from '@/components/ui'

export const metadata = { title: '完成测评' }
export const dynamic = 'force-dynamic'

export default async function TestsPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (user.role !== 'user') redirect('/app')

  const [assignments, questionnaires] = await Promise.all([
    listAssignments(user),
    listQuestionnaires(),
  ])
  const pending = assignments.filter((item) => item.status === 'pending')
  const completed = assignments.filter((item) => item.status === 'completed').slice(0, 8)
  const assignedIds = new Set(assignments.map((item) => item.questionnaireId))
  const direct = questionnaires.filter(
    (item) => item.status === 'active' && (item.code !== null || assignedIds.has(item.id)),
  )

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">完成测评</p>
          <h1>选择一份量表，开始了解自己</h1>
          <p>下列标准量表可以直接开始；咨询师专门为你部署的问卷会显示在待完成列表中。</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>咨询师部署的测评</h2>
            <p>这些任务有截止日期，完成后会在「我的报告」中生成结果。</p>
          </div>
        </div>
        {assignments.length === 0 ? (
          <EmptyState title="还没有咨询师部署的测评" hint="你也可以直接选择下面的公开量表开始。" />
        ) : (
          <div className="stack" style={{ gap: 18 }}>
            {pending.length > 0 ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>问卷</th>
                      <th>类型</th>
                      <th>截止日期</th>
                      <th>状态</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((item) => (
                      <tr key={item.id}>
                        <td className="strong">{item.questionnaireTitle}</td>
                        <td>{item.category}</td>
                        <td>{formatDate(item.dueDate)}</td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <Link
                            className="btn btn-primary btn-sm"
                            href={`/app/tests/${item.questionnaireId}?assignment=${item.id}`}
                          >
                            开始作答
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted">目前没有待完成的定向测评。</p>
            )}
            {completed.length > 0 ? (
              <div>
                <h3 className="small muted" style={{ marginBottom: 8 }}>
                  已完成的测评任务
                </h3>
                <div className="pill-row">
                  {completed.map((item) => (
                    <Link className="btn btn-secondary btn-sm" href="/app/reports" key={item.id}>
                      {item.questionnaireTitle}
                      <StatusBadge status={item.status} />
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section>
        <div className="panel-head">
          <div>
            <h2>可立即开始的标准量表</h2>
            <p>共 {direct.length} 份。每份测评都支持自动保存与断点续答。</p>
          </div>
        </div>
        {direct.length === 0 ? (
          <EmptyState title="暂无可用的量表" hint="请稍后再来，或联系平台工作人员。" />
        ) : (
          <div className="grid-3">
            {direct.map((item) => (
              <article className="panel" key={item.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="pill-row">
                  <Badge tone={item.code ? 'blue' : 'orange'}>{item.category}</Badge>
                  <Badge tone="gray">{item.questionCount} 道题</Badge>
                </div>
                <h3 style={{ fontSize: 18, marginBottom: 0 }}>{item.title}</h3>
                <p className="small muted" style={{ flex: 1, margin: 0 }}>
                  {item.description}
                </p>
                <Link className="btn btn-primary btn-sm" href={`/app/tests/${item.id}`} style={{ marginTop: 4 }}>
                  <ClipboardCheck size={15} />
                  开始 / 继续测评 <ArrowRight size={14} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
