'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, CheckCircle2, Save } from 'lucide-react'
import type { Answer } from '@/lib/db/schema'

export type RunnerQuestion = {
  id: number
  position: number
  text: string
  dimension: string
  options: { id: number; label: string; value: number }[]
}

export type RunnerQuestionnaire = {
  id: number
  title: string
  category: string
  description: string
  questions: RunnerQuestion[]
}

type Props = {
  questionnaire: RunnerQuestionnaire
  assignmentId: number | null
  dueDate: string | null
  initialAnswers: Answer[]
  initialIndex: number
  initialStarted: boolean
  initialCompleted: boolean
  completedReportId: number | null
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function TestRunner({
  questionnaire,
  assignmentId,
  dueDate,
  initialAnswers,
  initialIndex,
  initialStarted,
  initialCompleted,
  completedReportId,
}: Props) {
  const router = useRouter()
  const total = questionnaire.questions.length

  const [stage, setStage] = useState<'intro' | 'running' | 'completed'>(
    initialCompleted ? 'completed' : initialStarted ? 'running' : 'intro',
  )
  const [answers, setAnswers] = useState<Record<number, number>>(() => {
    const initial: Record<number, number> = {}
    for (const answer of initialAnswers) initial[answer.questionId] = answer.value
    return initial
  })
  const [currentIndex, setCurrentIndex] = useState(() =>
    Math.min(Math.max(initialIndex, 0), Math.max(total - 1, 0)),
  )
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveMessage, setSaveMessage] = useState(
    initialAnswers.length > 0 ? `已恢复上次进度（已作答 ${initialAnswers.length} 题）` : '',
  )
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const answeredCount = useMemo(
    () => questionnaire.questions.filter((question) => answers[question.id] !== undefined).length,
    [answers, questionnaire.questions],
  )
  const complete = answeredCount === total
  const currentQuestion = questionnaire.questions[currentIndex]

  const draftPayload = useMemo(
    () => ({
      questionnaireId: questionnaire.id,
      assignmentId,
      answers: Object.entries(answers).map(([questionId, value]) => ({
        questionId: Number(questionId),
        value: Number(value),
      })),
      currentIndex,
      consentStarted: true,
    }),
    [answers, currentIndex, assignmentId, questionnaire.id],
  )

  async function saveDraft(): Promise<boolean> {
    setSaveState('saving')
    try {
      const response = await fetch('/api/response-drafts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draftPayload),
      })
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error || '草稿保存失败')
      }
      setSaveState('saved')
      setSaveMessage('草稿已自动保存')
      return true
    } catch (err) {
      setSaveState('error')
      setSaveMessage(err instanceof Error ? err.message : '草稿保存失败')
      return false
    }
  }

  useEffect(() => {
    if (stage !== 'running' || submitting || submitted || confirmOpen) return
    const timer = window.setTimeout(() => {
      void saveDraft()
    }, 700)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, currentIndex, stage, submitting, submitted, confirmOpen])

  function start() {
    setError('')
    setStage('running')
  }

  function choose(value: number) {
    setError('')
    setAnswers((current) => ({ ...current, [currentQuestion.id]: value }))
  }

  function goTo(index: number) {
    setError('')
    setConfirmOpen(false)
    setCurrentIndex(Math.min(Math.max(index, 0), total - 1))
  }

  function next() {
    if (answers[currentQuestion.id] === undefined) {
      setError(`第 ${currentIndex + 1} 题还没有作答，请先选择一个选项。`)
      return
    }
    setError('')
    setCurrentIndex((index) => Math.min(index + 1, total - 1))
  }

  function previous() {
    setError('')
    setConfirmOpen(false)
    setCurrentIndex((index) => Math.max(index - 1, 0))
  }

  function requestSubmit() {
    if (!complete) {
      const missing = total - answeredCount
      setError(`还有 ${missing} 道题未作答，请完成全部题目后再提交。`)
      const firstMissing = questionnaire.questions.findIndex((question) => answers[question.id] === undefined)
      if (firstMissing >= 0) setCurrentIndex(firstMissing)
      return
    }
    setError('')
    setConfirmOpen(true)
  }

  async function confirmSubmit() {
    if (submitting) return
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/responses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionnaireId: questionnaire.id,
          assignmentId,
          answers: draftPayload.answers,
        }),
      })
      const data = (await response.json().catch(() => ({}))) as { error?: string; reportId?: number }
      if (!response.ok) {
        setError(data.error || '提交失败，请稍后再试')
        setSubmitting(false)
        return
      }
      setSubmitted(true)
      setConfirmOpen(false)
      if (response.status === 201) {
        router.push(`/app/reports/${data.reportId}`)
        router.refresh()
      }
    } catch {
      setError('网络异常，提交失败。请检查连接后重试。')
      setSubmitting(false)
    }
  }

  async function saveAndExit() {
    const ok = await saveDraft()
    if (ok) router.push('/app/tests')
  }

  if (stage === 'completed') {
    return (
      <div className="runner-card">
        <CheckCircle2 size={32} color="#0e9f8a" />
        <h2 style={{ marginTop: 12 }}>这份测评已经完成</h2>
        <p className="muted">已经提交的测评任务不能重复作答，你可以直接查看报告。</p>
        <div className="runner-actions">
          <Link className="btn btn-secondary" href="/app/tests">
            返回测评列表
          </Link>
          <Link
            className="btn btn-primary"
            href={completedReportId ? `/app/reports/${completedReportId}` : '/app/reports'}
          >
            查看报告 <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    )
  }

  if (stage === 'intro') {
    return (
      <div className="runner-card">
        <p className="eyebrow">{questionnaire.category}</p>
        <h2>{questionnaire.title}</h2>
        <p className="muted">{questionnaire.description}</p>
        <div className="intro-box">
          <p style={{ marginBottom: 8 }}>
            <strong>共 {total} 道题</strong>，预计用时 {Math.max(3, Math.round(total / 6))}–{Math.max(5, Math.round(total / 3))} 分钟。
          </p>
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>请根据你的真实感受作答，没有对错之分。</li>
            <li>每答一题都会自动保存进度，离开后可以回来继续。</li>
            <li>提交后将立即生成报告，并锁定本次作答。</li>
            <li>测评结果仅供自我了解与规划参考，不构成医学诊断。</li>
          </ul>
        </div>
        {assignmentId ? (
          <p className="small muted" style={{ marginTop: 14 }}>
            这是咨询师为你部署的测评{dueDate ? `，截止日期：${dueDate}` : ''}。
          </p>
        ) : null}
        {initialAnswers.length > 0 ? (
          <div className="alert alert-info" style={{ marginTop: 14 }}>
            {saveMessage}，可以继续作答。
          </div>
        ) : null}
        {error ? (
          <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        ) : null}
        <div className="runner-actions">
          <Link className="btn btn-secondary" href="/app/tests">
            <ArrowLeft size={15} /> 返回列表
          </Link>
          <button className="btn btn-primary" onClick={start} type="button">
            {initialAnswers.length > 0 ? '继续作答' : '开始作答'} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    )
  }

  const selectedValue = answers[currentQuestion.id]
  const lastQuestion = currentIndex === total - 1

  return (
    <div className="runner-layout">
      <div className="runner-card">
        <div className="runner-top">
          <p className="eyebrow" style={{ margin: 0 }}>
            {questionnaire.title} · 第 {currentIndex + 1} / {total} 题
          </p>
          <div className="runner-progress" aria-label={`已完成 ${answeredCount} / ${total} 题`}>
            <i style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }} />
          </div>
          <div className="small muted" style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span>已作答 {answeredCount} / {total}</span>
            <span aria-live="polite">
              {saveState === 'saving'
                ? '正在保存草稿…'
                : saveState === 'error'
                  ? `草稿保存失败：${saveMessage}`
                  : saveMessage || '已开启自动保存'}
            </span>
          </div>
        </div>

        <div className="question-text">{currentQuestion.text}</div>
        <div className="option-list" role="group" aria-label="请选择一个选项">
          {currentQuestion.options.map((option, index) => {
            const selected = selectedValue === option.value
            return (
              <button
                aria-pressed={selected}
                className={`option-btn${selected ? ' selected' : ''}`}
                key={option.id}
                onClick={() => choose(option.value)}
                type="button"
              >
                <span className="option-key">{String.fromCharCode(65 + index)}</span>
                <span>{option.label}</span>
              </button>
            )
          })}
        </div>

        {error ? (
          <div className="alert alert-error" role="alert" style={{ marginTop: 14 }}>
            {error}
          </div>
        ) : null}

        {confirmOpen ? (
          <div className="alert alert-info" style={{ marginTop: 16 }}>
            <p style={{ marginBottom: 10 }}>
              <strong>确认提交这份测评吗？</strong>提交后本次作答将不能修改，系统会立即生成报告。
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn btn-primary btn-sm" disabled={submitting} onClick={confirmSubmit} type="button">
                {submitting ? '正在提交…' : '确认提交'
                }
              </button>
              <button
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                type="button"
              >
                再检查一下
              </button>
            </div>
          </div>
        ) : null}

        <div className="runner-actions">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-secondary" disabled={currentIndex === 0} onClick={previous} type="button">
              <ArrowLeft size={15} /> 上一题
            </button>
            {!lastQuestion ? (
              <button className="btn btn-primary" onClick={next} type="button">
                下一题 <ArrowRight size={15} />
              </button>
            ) : null}
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-ghost btn-sm" onClick={saveAndExit} type="button">
              <Save size={14} /> 保存并退出
            </button>
            <button
              className="btn btn-primary"
              disabled={submitting || !complete}
              onClick={requestSubmit}
              title={complete ? '提交测评' : '完成全部题目后可提交'}
              type="button"
            >
              {submitting ? '正在提交…' : '提交并生成报告'}
            </button>
          </div>
        </div>
      </div>

      <aside className="runner-side">
        <h3>答题卡</h3>
        <p className="small muted">已答 {answeredCount} 题，未答 {total - answeredCount} 题。</p>
        <div className="num-grid" style={{ maxHeight: 380, overflowY: 'auto', paddingRight: 2 }}>
          {questionnaire.questions.map((question, index) => (
            <button
              aria-label={`第 ${index + 1} 题`}
              className={`num-btn${answers[question.id] !== undefined ? ' answered' : ''}${
                index === currentIndex ? ' current' : ''
              }`}
              key={question.id}
              onClick={() => goTo(index)}
              type="button"
            >
              {index + 1}
            </button>
          ))}
        </div>
        <p className="small muted" style={{ marginTop: 12, marginBottom: 0 }}>
          题号带有底色表示已作答。点击题号可直接跳转。
        </p>
      </aside>
    </div>
  )
}
