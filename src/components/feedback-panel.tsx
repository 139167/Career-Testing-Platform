'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { FeedbackView } from '@/lib/data'
import type { SessionUser } from '@/lib/auth/session'
import { formatDateTime } from '@/lib/format'
import { SeverityBadge, StatusBadge } from '@/components/ui'

const STATUS_OPTIONS = [
  { value: 'open', label: '待处理' },
  { value: 'processing', label: '处理中' },
  { value: 'resolved', label: '已解决' },
]

function FeedbackStatusSelect({ item }: { item: FeedbackView }) {
  const router = useRouter()
  const [status, setStatus] = useState(item.status)
  const [saving, setSaving] = useState(false)

  async function update(next: string) {
    setStatus(next)
    setSaving(true)
    try {
      const response = await fetch(`/api/feedback/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      })
      if (!response.ok) {
        setStatus(item.status)
        return
      }
      router.refresh()
    } catch {
      setStatus(item.status)
    } finally {
      setSaving(false)
    }
  }

  return (
    <label className="small muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      状态
      <select
        disabled={saving}
        onChange={(event) => void update(event.target.value)}
        style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '4px 8px' }}
        value={status}
      >
        {STATUS_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

export default function FeedbackPanel({
  user,
  items,
}: {
  user: SessionUser
  items: FeedbackView[]
}) {
  const router = useRouter()
  const isStaff = user.role !== 'user'
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [severity, setSeverity] = useState('medium')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, severity }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        setError(data.error || '反馈提交失败')
        return
      }
      setTitle('')
      setDescription('')
      setSeverity('medium')
      setMessage('反馈已提交，工作人员会尽快处理。')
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
            <h2>提交问题反馈</h2>
            <p>遇到页面故障、数据异常或功能建议，可以在下面告诉我们。请勿填写他人的隐私信息。</p>
          </div>
        </div>
        {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
        {message ? <div className="alert alert-success" role="status" style={{ marginBottom: 12 }}>{message}</div> : null}
        <form onSubmit={onSubmit}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="feedback-title">标题</label>
              <input
                id="feedback-title"
                maxLength={120}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="一句话概括问题"
                required
                value={title}
              />
            </div>
            <div className="field">
              <label htmlFor="feedback-severity">紧急程度</label>
              <select
                id="feedback-severity"
                onChange={(event) => setSeverity(event.target.value)}
                value={severity}
              >
                <option value="low">一般</option>
                <option value="medium">较急</option>
                <option value="high">紧急</option>
              </select>
            </div>
            <div className="field span-2">
              <label htmlFor="feedback-description">具体描述</label>
              <textarea
                id="feedback-description"
                maxLength={2000}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="在哪个页面、做了什么操作、看到了什么现象？"
                required
                rows={4}
                value={description}
              />
            </div>
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" disabled={loading} type="submit">
              {loading ? '正在提交…' : '提交反馈'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{isStaff ? '全部反馈' : '我的反馈记录'}</h2>
            <p>{isStaff ? '按提交时间倒序显示，可在这里更新处理状态。' : '工作人员会按状态处理你的反馈。'}</p>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="empty">
            <strong>还没有反馈记录</strong>
            <span className="small">提交后你可以在这里查看处理进度。</span>
          </div>
        ) : (
          <div className="message-list">
            {items.map((item) => (
              <article className="message-item" key={item.id}>
                <div className="message-head">
                  {isStaff ? <strong style={{ color: 'var(--ink)' }}>{item.userName}</strong> : null}
                  <strong style={{ color: 'var(--ink)', fontSize: 14 }}>{item.title}</strong>
                  <SeverityBadge severity={item.severity} />
                  <StatusBadge status={item.status} />
                  <span style={{ marginLeft: 'auto' }}>{formatDateTime(item.createdAt)}</span>
                </div>
                <div className="message-body">{item.description}</div>
                {isStaff ? (
                  <div style={{ marginTop: 10 }}>
                    <FeedbackStatusSelect item={item} />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
