import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, ClipboardCheck, FileText, MessageSquare, ShieldCheck, UserCog } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { getDashboard, listAssignments, listReports } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { StatCards, StatusBadge, EmptyState } from '@/components/ui'

export const metadata = { title: '首页' }
export const dynamic = 'force-dynamic'

const ROLE_INTROS = {
  user: '从一次测评开始，把兴趣、价值观与职业成熟度变成更清晰的自我认识。',
  counselor: '查看待审核报告、为用户部署测评，并持续跟踪咨询进展。',
  developer: '查看平台运行概览、审计日志，并维护问卷与用户支持流程。',
} as const

export default async function DashboardPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const cards = await getDashboard(user)

  const assignments = user.role === 'user' ? await listAssignments(user) : []
  const pending = assignments.filter((item) => item.status === 'pending').slice(0, 4)
  const reports = await listReports(user)
  const recentReports = reports.slice(0, 4)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">你好，{user.displayName}</p>
          <h1>{user.role === 'user' ? '今天想更了解自己哪一面？' : '欢迎回到心测工作台'}</h1>
          <p>{ROLE_INTROS[user.role]}</p>
        </div>
        {user.role === 'user' ? (
          <div className="page-actions">
            <Link className="btn btn-primary" href="/app/tests">
              开始测评 <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <div className="page-actions">
            <Link className="btn btn-primary" href="/app/reports">
              查看报告 <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </div>

      <StatCards cards={cards} />

      <div className="grid-2">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{user.role === 'user' ? '待完成的测评' : '最近生成的报告'}</h2>
              <p>{user.role === 'user' ? '咨询师为你部署的测评任务会出现在这里。' : '按生成时间倒序显示最新报告。'}</p>
            </div>
            <Link className="btn btn-ghost btn-sm" href={user.role === 'user' ? '/app/tests' : '/app/reports'}>
              查看全部
            </Link>
          </div>

          {user.role === 'user' ? (
            pending.length === 0 ? (
              <EmptyState title="暂时没有待完成的测评" hint="可以到「完成测评」里直接选择一份量表开始。" />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>问卷</th>
                      <th>截止日期</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((item) => (
                      <tr key={item.id}>
                        <td className="strong">{item.questionnaireTitle}</td>
                        <td>{formatDate(item.dueDate)}</td>
                        <td>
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
            )
          ) : recentReports.length === 0 ? (
            <EmptyState title="暂无报告" hint="用户完成测评后，报告会自动出现在这里。" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>用户</th>
                    <th>报告</th>
                    <th>状态</th>
                    <th>时间</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {recentReports.map((report) => (
                    <tr key={report.id}>
                      <td>{report.userName}</td>
                      <td className="strong">{report.title}</td>
                      <td>
                        <StatusBadge status={report.status} />
                      </td>
                      <td>{formatDate(report.createdAt)}</td>
                      <td>
                        <Link className="link-button" href={`/app/reports/${report.id}`}>
                          查看
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{user.role === 'user' ? '我的最近报告' : '快捷入口'}</h2>
              <p>{user.role === 'user' ? '每一次测评的结果都可以在这里回看。' : '常用管理操作。'}</p>
            </div>
          </div>
          {user.role === 'user' ? (
            <div className="message-list">
              {recentReports.length === 0 ? (
                <EmptyState title="还没有测评报告" hint="完成第一份测评后，这里会出现你的结果。" />
              ) : (
                recentReports.map((report) => (
                  <Link className="quick-link" href={`/app/reports/${report.id}`} key={report.id}>
                    <strong>{report.title}</strong>
                    <span>
                      {formatDate(report.createdAt)} · {report.level}
                    </span>
                  </Link>
                ))
              )}
            </div>
          ) : (
            <div className="quick-grid">
              <Link className="quick-link" href="/app/deploy">
                <ClipboardCheck size={19} />
                <strong>部署测评</strong>
                <span>把量表分配给用户</span>
              </Link>
              <Link className="quick-link" href="/app/reports">
                <FileText size={19} />
                <strong>报告审核</strong>
                <span>查看并填写咨询建议</span>
              </Link>
              <Link className="quick-link" href="/app/messages">
                <MessageSquare size={19} />
                <strong>信息留言</strong>
                <span>回复用户咨询</span>
              </Link>
              {user.role === 'developer' ? (
                <Link className="quick-link" href="/app/audit">
                  <ShieldCheck size={19} />
                  <strong>审计日志</strong>
                  <span>查看关键操作记录</span>
                </Link>
              ) : (
                <Link className="quick-link" href="/app/questionnaires/new">
                  <UserCog size={19} />
                  <strong>新增问卷</strong>
                  <span>创建自定义量表</span>
                </Link>
              )}
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>使用小提示</h2>
            <p>测评只是自我探索的起点，不是给自己贴标签。</p>
          </div>
        </div>
        <div className="feature-grid" style={{ marginBottom: 0 }}>
          <div className="feature">
            <h3>按自己的真实感受作答</h3>
            <p>没有“正确”的选项。尽量选择最符合平时状态的一项。</p>
          </div>
          <div className="feature">
            <h3>把报告当作对话材料</h3>
            <p>和高分 / 低分维度对照自己的经历，比只看一个类型更有帮助。</p>
          </div>
          <div className="feature">
            <h3>随时回看与导出</h3>
            <p>报告可以在个人档案里导出为 JSON，也可以在报告页打印或另存为 PDF。</p>
          </div>
        </div>
      </section>
    </div>
  )
}
