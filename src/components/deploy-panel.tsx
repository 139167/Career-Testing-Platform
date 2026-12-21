'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { ActiveUser, AssignmentView, QuestionnaireListItem } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { StatusBadge, EmptyState } from '@/components/ui'

export default function DeployPanel({
  assignments,
  questionnaires,
  users,
}: {
  assignments: AssignmentView[]
  questionnaires: QuestionnaireListItem[]
  users: ActiveUser[]
}) {
  const router = useRouter()
  const [questionnaireId, setQuestionnaireId] = useState('')
  const [userId, setUserId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionnaireId: Number(questionnaireId),
          userId: Number(userId),
          dueDate: dueDate || null,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        setError(data.error || '部署失败')
        return
      }
      setMessage('已部署给该用户，对方登录后会在「完成测评」中看到这个任务。')
      setQuestionnaireId('')
      setUserId('')
      setDueDate('')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>部署测评</h2>
            <p>选择一份启用中的问卷和一个普通用户，对方登录后即可看到该任务。</p>
          </div>
        </div>
        {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
        {message ? <div className="alert alert-success" role="status" style={{ marginBottom: 12 }}>{message}</div> : null}
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="deploy-questionnaire">问卷</label>
              <select
                id="deploy-questionnaire"
                onChange={(event) => setQuestionnaireId(event.target.value)}
                required
                value={questionnaireId}
              >
                <option value="">请选择问卷</option>
                {questionnaires.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}（{item.questionCount} 题）
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="deploy-user">用户</label>
              <select
                id="deploy-user"
                onChange={(event) => setUserId(event.target.value)}
                required
                value={userId}
              >
                <option value="">请选择用户</option>
                {users.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.displayName}（@{item.username}）
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="deploy-due">截止日期（选填）</label>
              <input
                id="deploy-due"
                onChange={(event) => setDueDate(event.target.value)}
                type="date"
                value={dueDate}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" disabled={loading} type="submit">
              {loading ? '正在部署…' : '部署给该用户'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>已有部署记录</h2>
            <p>共 {assignments.length} 条，按创建时间倒序。</p>
          </div>
        </div>
        {assignments.length === 0 ? (
          <EmptyState title="还没有部署记录" hint="部署第一份问卷后，记录会显示在这里。" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>问卷</th>
                  <th>用户</th>
                  <th>截止日期</th>
                  <th>状态</th>
                  <th>部署时间</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((item) => (
                  <tr key={item.id}>
                    <td className="strong">{item.questionnaireTitle}</td>
                    <td>{item.userName}</td>
                    <td>{formatDate(item.dueDate)}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>{formatDate(item.createdAt)}</td>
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
