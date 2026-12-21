'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Send } from 'lucide-react'
import type { MessageView, ActiveUser } from '@/lib/data'
import type { SessionUser } from '@/lib/auth/session'
import { formatDateTime } from '@/lib/format'

export default function MessagesPanel({
  user,
  messages,
  recipients,
}: {
  user: SessionUser
  messages: MessageView[]
  recipients: ActiveUser[]
}) {
  const router = useRouter()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [content, setContent] = useState('')
  const [receiverId, setReceiverId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const isStaff = user.role !== 'user'

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setLoading(true)
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receiverId: receiverId ? Number(receiverId) : null,
          content,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        setError(data.error || '留言发送失败')
        return
      }
      setContent('')
      setMessage('留言已发送。')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  function replyTo(message: MessageView) {
    const otherId = message.senderId === user.id ? message.receiverId : message.senderId
    if (!otherId) return
    setReceiverId(String(otherId))
    setMessage('')
    setError('')
    textareaRef.current?.focus()
  }

  const recipientIds = new Set(recipients.map((item) => item.id))

  return (
    <div className="stack">
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{isStaff ? '发送站内留言' : '给平台工作人员留言'}</h2>
            <p>
              {isStaff
                ? '可以选择收件人；留空则发送到咨询台，所有工作人员都可以看到。'
                : '工作人员会在工作台看到你的留言，并通过站内留言回复你。'}
            </p>
          </div>
        </div>
        {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
        {message ? <div className="alert alert-success" role="status" style={{ marginBottom: 12 }}>{message}</div> : null}
        <form onSubmit={onSubmit}>
          {isStaff ? (
            <div className="field">
              <label htmlFor="message-recipient">收件人</label>
              <select
                id="message-recipient"
                onChange={(event) => setReceiverId(event.target.value)}
                value={receiverId}
              >
                <option value="">咨询台（所有工作人员可见）</option>
                {recipients.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.displayName}（@{item.username}）
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="field">
            <label htmlFor="message-content">留言内容</label>
            <textarea
              id="message-content"
              maxLength={2000}
              onChange={(event) => setContent(event.target.value)}
              placeholder="请描述你的问题或想咨询的内容（最多 2000 字）"
              ref={textareaRef}
              required
              rows={4}
              value={content}
            />
          </div>
          <div className="form-actions">
            <button className="btn btn-primary" disabled={loading} type="submit">
              <Send size={15} /> {loading ? '正在发送…' : '发送留言'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>留言记录</h2>
            <p>按时间倒序显示。普通用户的留言只对本人和工作人员可见。</p>
          </div>
        </div>
        {messages.length === 0 ? (
          <div className="empty">
            <strong>还没有留言</strong>
            <span className="small">有任何关于测评或账号的问题，都可以在这里发出。</span>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((item) => {
              const mine = item.senderId === user.id
              const otherId = mine ? item.receiverId : item.senderId
              return (
                <article className={`message-item${mine ? ' message-mine' : ''}`} key={item.id}>
                  <div className="message-head">
                    <strong style={{ color: 'var(--ink)' }}>{item.senderName}</strong>
                    <span>→ {item.receiverName ?? '咨询台（工作人员）'}</span>
                    {mine ? <span className="badge badge-blue">我发出的</span> : null}
                    <span style={{ marginLeft: 'auto' }}>{formatDateTime(item.createdAt)}</span>
                  </div>
                  <div className="message-body">{item.content}</div>
                  {isStaff && otherId && recipientIds.has(otherId) && otherId !== user.id ? (
                    <div style={{ marginTop: 8 }}>
                      <button className="link-button" onClick={() => replyTo(item)} type="button">
                        回复这条留言
                      </button>
                    </div>
                  ) : null}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
