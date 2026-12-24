import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { hasPermission } from '@/lib/auth/permissions'
import { getReportDetail } from '@/lib/data'
import { formatDateTime } from '@/lib/format'
import { scoringGuideFor } from '@/lib/assessments/engine'
import { StatusBadge } from '@/components/ui'
import { PrescriptionForm, PrintButton } from '@/components/report-actions'

export const metadata = { title: '测评报告' }
export const dynamic = 'force-dynamic'

type PageProps = { params: Promise<{ id: string }> }

export default async function ReportDetailPage({ params }: PageProps) {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  const { id } = await params
  const reportId = Number(id)
  if (!Number.isInteger(reportId) || reportId <= 0) notFound()

  const report = await getReportDetail(user, reportId)
  if (!report) notFound()

  const data = report.reportData
  const dimensions = Object.entries(data?.dimensions ?? {})
  const maxValue = Math.max(...dimensions.map(([, value]) => Number(value) || 0), 1)
  const descriptions = data?.dimensionDescriptions ?? {}
  const actions = data?.actions ?? []
  const canReview = hasPermission(user.role, 'reports:write')

  return (
    <div className="stack">
      <div className="page-head no-print">
        <div>
          <p className="eyebrow">测评报告</p>
          <h1>{report.title}</h1>
          <p>点击下载后，在浏览器打印窗口中选择“存储为 PDF”即可保存。</p>
        </div>
        <div className="page-actions">
          <Link className="btn btn-secondary" href="/app/reports">
            <ArrowLeft size={15} /> 返回报告列表
          </Link>
          <PrintButton />
        </div>
      </div>

      <article className="report-card report-sheet">
        <header className="report-letterhead">
          <div className="report-brand">
            <span className="report-seal">心</span>
            <div>
              <strong>心测</strong>
              <span>职业与心理测评报告</span>
            </div>
          </div>
          <span className="report-number">R{String(report.id).padStart(6, '0')}</span>
        </header>

        <div className="report-title-block">
          <p>{report.questionnaireTitle}</p>
          <h2>{report.title}</h2>
        </div>

        <div className="report-meta">
          <span>用户：{report.userName}</span>
          <span>生成时间：{formatDateTime(report.createdAt)}</span>
          {report.reviewedAt ? <span>审核时间：{formatDateTime(report.reviewedAt)}</span> : null}
          <span>
            状态：<StatusBadge status={report.status} />
          </span>
        </div>

        <div className="report-hero">
          <div>
            <span className="report-kicker">核心结果</span>
            <strong className="big">{data?.level ?? report.level}</strong>
            <div className="muted">{data?.summary ?? report.summary}</div>
          </div>
          <div className="report-score">
            <span>关键分值</span>
            <strong>{data?.score ?? report.score}</strong>
          </div>
        </div>

        <section className="report-section">
          <div className="report-section-head">
            <h2>维度结果</h2>
            <span>分值按原始计分单位显示</span>
          </div>
          {dimensions.length === 0 ? (
            <p className="muted">这份报告没有维度数据。</p>
          ) : (
            <div className="bar-list">
              {dimensions.map(([label, value]) => (
                <div className="bar-row" key={label}>
                  <span>{label}</span>
                  <span className="bar-track" aria-hidden="true">
                    <span
                      className="bar-fill"
                      style={{ display: 'block', width: `${Math.max(2, Math.min(100, (Number(value) / maxValue) * 100))}%` }}
                    />
                  </span>
                  <b>{String(value)}</b>
                </div>
              ))}
            </div>
          )}
          <p className="report-figure-note">柱形长度用于比较本报告内各维度的相对高低，不代表跨量表可比。</p>
          {Object.keys(descriptions).length > 0 ? (
            <dl className="kv" style={{ marginTop: 18 }}>
              {dimensions
                .filter(([label]) => descriptions[label])
                .map(([label]) => (
                  <div key={label} style={{ display: 'contents' }}>
                    <dt>{label}</dt>
                    <dd>{descriptions[label]}</dd>
                  </div>
                ))}
            </dl>
          ) : null}
        </section>

        <section className="report-section">
          <h2>结果解读与行动建议</h2>
          <p>{data?.recommendation || report.recommendation}</p>
          <ol className="report-actions">
            {actions.map((action, index) => (
              <li key={index}>{action}</li>
            ))}
          </ol>
        </section>

        <section className="report-section">
          <h2>咨询师建议</h2>
          {report.counselorNote ? (
            <div className="report-note">
              <p style={{ whiteSpace: 'pre-wrap', marginBottom: 6 }}>{report.counselorNote}</p>
              <p className="small muted" style={{ margin: 0 }}>
                {report.reviewedByName ? `由 ${report.reviewedByName} ` : ''}
                {report.reviewedAt ? `于 ${formatDateTime(report.reviewedAt)} 审核` : '已审核'}
              </p>
            </div>
          ) : (
            <p className="muted">咨询师尚未填写建议。你可以在「信息留言」中向工作人员说明你的疑问。</p>
          )}
          {canReview ? (
            <div style={{ marginTop: 18 }}>
              <PrescriptionForm
                initialNote={report.counselorNote}
                reportId={report.id}
                reviewed={report.status === 'reviewed'}
              />
            </div>
          ) : null}
        </section>

        <section className="report-section report-method">
          <h2>计分与阅读说明</h2>
          <p>{scoringGuideFor(report.questionnaireCode)}</p>
          <p>请结合自己的真实经历阅读结果。单次作答会受当时状态影响，不宜把任何维度视为固定标签。</p>
        </section>

        <footer className="report-footer">
          <div className="disclaimer">
            本报告基于在线测评自动生成，<strong>仅供自我了解、升学与职业规划参考，不替代专业诊断或治疗</strong>。
            如果你对结果有疑问，或正经历明显困扰，建议与具备资质的心理咨询师或专业人员进一步沟通。
          </div>
          <p>心测 · 职业与心理测评平台 · 报告 R{String(report.id).padStart(6, '0')}</p>
        </footer>
      </article>
    </div>
  )
}
