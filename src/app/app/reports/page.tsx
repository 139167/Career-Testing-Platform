import Link from 'next/link'
import { redirect } from 'next/navigation'
import { FileText } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { listReports } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { EmptyState, StatusBadge } from '@/components/ui'

export const metadata = { title: '测评报告' }
export const dynamic = 'force-dynamic'

export default async function ReportsPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const reports = await listReports(user)
  const isStaff = user.role !== 'user'

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">{isStaff ? '报告审核' : '我的报告'}</p>
          <h1>{isStaff ? '报告列表' : '每一次测评的结果'}</h1>
          <p>
            {isStaff
              ? '查看所有用户生成的报告，并为报告填写咨询建议。用户只能看到自己的报告。'
              : '点击报告可以查看维度结果、行动建议与咨询师留言，并支持打印或另存为 PDF。'}
          </p>
        </div>
      </div>

      <section className="panel">
        {reports.length === 0 ? (
          <EmptyState
            title={isStaff ? '还没有用户生成报告' : '你还没有测评报告'}
            hint={isStaff ? '用户完成测评后，报告会自动出现在这里。' : '完成一份测评后，这里会出现你的结果。'}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {isStaff ? <th>用户</th> : null}
                  <th>报告</th>
                  <th>核心结果</th>
                  <th>状态</th>
                  <th>生成时间</th>
                  {isStaff ? <th>审核时间</th> : null}
                  <th />
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    {isStaff ? <td>{report.userName}</td> : null}
                    <td>
                      <Link className="strong" href={`/app/reports/${report.id}`}>
                        {report.title}
                      </Link>
                      <div className="small muted">{report.questionnaireTitle}</div>
                    </td>
                    <td>{report.level}</td>
                    <td>
                      <StatusBadge status={report.status} />
                    </td>
                    <td className="nowrap">{formatDate(report.createdAt)}</td>
                    {isStaff ? <td className="nowrap">{formatDate(report.reviewedAt)}</td> : null}
                    <td style={{ textAlign: 'right' }}>
                      <Link className="btn btn-secondary btn-sm" href={`/app/reports/${report.id}`}>
                        <FileText size={14} />
                        {isStaff && report.status !== 'reviewed' ? '审核' : '查看'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
