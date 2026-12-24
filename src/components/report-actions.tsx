'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Download } from 'lucide-react'

export function PrintButton() {
  return (
    <button className="btn btn-secondary no-print" onClick={() => window.print()} type="button">
      <Download size={15} />
      下载 PDF 报告
    </button>
  )
}

export function PrescriptionForm({
  reportId,
  initialNote,
  reviewed,
}: {
  reportId: number
  initialNote: string
  reviewed: boolean
}) {
  const router = useRouter()
  const [note, setNote] = useState(initialNote)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const response = await fetch(`/api/reports/${reportId}/prescription`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string }
      if (!response.ok) {
        setError(data.error || '保存失败，请稍后再试')
        return
      }
      setMessage('咨询建议已保存。')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="no-print" onSubmit={onSubmit}>
      {error ? <div className="alert alert-error" role="alert">{error}</div> : null}
      {message ? <div className="alert alert-success" role="status">{message}</div> : null}
      <div className="field">
        <label htmlFor="counselor-note">
          {reviewed ? '修改咨询建议' : '填写咨询建议'}
        </label>
        <textarea
          id="counselor-note"
          maxLength={1200}
          minLength={2}
          onChange={(event) => setNote(event.target.value)}
          placeholder="结合报告结果，给用户一段具体、可执行的建议。"
          required
          rows={5}
          value={note}
        />
        <span className="hint">用户会在报告中看到这段内容；请勿写入未经核实的诊断性表述。</span>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" disabled={loading} type="submit">
          {loading ? '正在保存…' : reviewed ? '更新咨询建议' : '保存并标记为已审核'}
        </button>
      </div>
    </form>
  )
}
