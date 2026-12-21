'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

const PLACEHOLDER = `我乐于主动与陌生人交流 | 沟通
遇到困难时我能够坚持完成任务 | 韧性
在团队中我经常提出新想法 | 创新`

export default function NewQuestionnaireForm() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('心理测评')
  const [description, setDescription] = useState('')
  const [questionsText, setQuestionsText] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const questions = questionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const parts = line.split('|')
        const text = parts[0].trim()
        const dimension = parts.slice(1).join('|').trim() || '总体'
        return { text, dimension }
      })
    if (questions.length < 2) {
      setError('至少需要 2 道题目，每行一道。')
      return
    }
    setLoading(true)
    try {
      const response = await fetch('/api/questionnaires', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, category, description, questions }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string; id?: number }
      if (!response.ok) {
        setError(data.error || '创建失败，请稍后再试')
        return
      }
      router.push('/app/deploy')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form className="panel" onSubmit={onSubmit}>
      <div className="panel-head">
        <div>
          <h2>创建自定义问卷</h2>
          <p>新问卷使用 5 级李克特选项（非常不同意 → 非常同意），提交后自动按通用规则计分。</p>
        </div>
      </div>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="new-questionnaire-title">标题</label>
          <input
            id="new-questionnaire-title"
            maxLength={120}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="例如：团队协作风格问卷"
            required
            value={title}
          />
        </div>
        <div className="field">
          <label htmlFor="new-questionnaire-category">分类</label>
          <input
            id="new-questionnaire-category"
            list="questionnaire-categories"
            maxLength={40}
            onChange={(event) => setCategory(event.target.value)}
            required
            value={category}
          />
          <datalist id="questionnaire-categories">
            <option value="心理测评" />
            <option value="职业测评" />
            <option value="升学测评" />
            <option value="兴趣测评" />
            <option value="人格测评" />
          </datalist>
        </div>
        <div className="field span-2">
          <label htmlFor="new-questionnaire-description">简介</label>
          <textarea
            id="new-questionnaire-description"
            maxLength={1000}
            minLength={4}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="这份问卷想了解什么？"
            required
            rows={3}
            value={description}
          />
        </div>
        <div className="field span-2">
          <label htmlFor="new-questionnaire-questions">题目（每行一道，可用 | 标注维度）</label>
          <textarea
            id="new-questionnaire-questions"
            onChange={(event) => setQuestionsText(event.target.value)}
            placeholder={PLACEHOLDER}
            required
            rows={10}
            style={{ fontFamily: 'inherit' }}
            value={questionsText}
          />
          <span className="hint">
            例如「我乐于与陌生人交流 | 沟通」。同一维度的题目得分会合并；未标注维度时归入「总体」。
          </span>
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" disabled={loading} type="submit">
          {loading ? '正在创建…' : '创建问卷'}
        </button>
      </div>
    </form>
  )
}
