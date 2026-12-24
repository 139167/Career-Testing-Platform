import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { ArrowUpRight, RotateCcw } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { hasPermission } from '@/lib/auth/permissions'
import { getQuestionnaireDetail, listQuestionnaires } from '@/lib/data'
import { scoringGuideFor } from '@/lib/assessments/engine'
import { StatusBadge } from '@/components/ui'

export const metadata = { title: '量表题库' }
export const dynamic = 'force-dynamic'

export default async function QuestionBankPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (!hasPermission(user.role, 'questionnaires:read')) notFound()

  const items = await listQuestionnaires()
  const details = await Promise.all(
    items.map(async (item) => ({ item, detail: await getQuestionnaireDetail(item.id) })),
  )
  const totalQuestions = items.reduce((sum, item) => sum + item.questionCount, 0)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">题库与计分</p>
          <h1>量表题库</h1>
          <p>核对每份量表的题目、维度与计分口径。调整题目顺序不会改变维度归属。</p>
        </div>
        {hasPermission(user.role, 'questionnaires:write') ? (
          <Link className="btn btn-primary" href="/app/questionnaires/new">
            新建问卷
          </Link>
        ) : null}
      </div>

      <div className="bank-summary">
        <div>
          <strong>{items.length}</strong>
          <span>份问卷</span>
        </div>
        <div>
          <strong>{totalQuestions}</strong>
          <span>道题目</span>
        </div>
        <div>
          <strong>{items.filter((item) => item.code).length}</strong>
          <span>套专用计分规则</span>
        </div>
      </div>

      <div className="bank-list">
        {details.map(({ item, detail }) => {
          if (!detail) return null
          const dimensions = [...new Set(detail.questions.map((question) => question.dimension).filter(Boolean))]
          const reverseCount = detail.questions.filter((question) => question.reverseScore).length

          return (
            <article className="bank-sheet" key={item.id}>
              <header className="bank-sheet-head">
                <div>
                  <span className="bank-code">{item.code || 'CUSTOM'}</span>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                </div>
                <StatusBadge status={item.status} />
              </header>

              <dl className="bank-facts">
                <div>
                  <dt>题量</dt>
                  <dd>{detail.questions.length} 题</dd>
                </div>
                <div>
                  <dt>维度</dt>
                  <dd>{dimensions.length} 个</dd>
                </div>
                <div>
                  <dt>反向题</dt>
                  <dd>{reverseCount} 题</dd>
                </div>
                <div>
                  <dt>来源</dt>
                  <dd>{item.code ? '内置量表' : item.creatorName || '自定义问卷'}</dd>
                </div>
              </dl>

              <div className="scoring-note">
                <span>计分口径</span>
                <p>{scoringGuideFor(item.code)}</p>
              </div>

              <details className="question-bank-details">
                <summary>展开题目与维度</summary>
                <ol className="question-bank-list">
                  {detail.questions.map((question) => (
                    <li key={question.id}>
                      <span className="question-number">{String(question.position).padStart(2, '0')}</span>
                      <p>{question.text}</p>
                      <span className="question-dimension">{question.dimension || '总体'}</span>
                      {question.reverseScore ? (
                        <span className="reverse-mark" title="反向计分">
                          <RotateCcw size={12} /> 反向
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </details>
            </article>
          )
        })}
      </div>

      <p className="bank-footnote">
        <ArrowUpRight size={14} />
        计分结果用于自我探索与规划参考。通用自定义问卷按五级均分解释，不等同于经过常模检验的标准量表。
      </p>
    </div>
  )
}
