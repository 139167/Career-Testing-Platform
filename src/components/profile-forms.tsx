'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'

type ProfileValues = {
  displayName: string
  department: string
  ageGroup: string
  gender: string
  educationStage: string
  school: string
  majorInterest: string
  assessmentGoal: string
  phone: string
  email: string
  emergencyContact: string
}

function apiErrorMessage(data: unknown): string | null {
  if (typeof data === 'object' && data !== null && 'error' in data) {
    const value = (data as { error?: unknown }).error
    if (typeof value === 'string') return value
  }
  return null
}

export function ProfileForm({ initial }: { initial: ProfileValues }) {
  const router = useRouter()
  const [form, setForm] = useState(initial)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update<K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        setError(apiErrorMessage(data) || '保存失败，请稍后再试')
        return
      }
      setMessage('个人档案已保存。')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
      {message ? <div className="alert alert-success" role="status" style={{ marginBottom: 14 }}>{message}</div> : null}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="profile-display-name">称呼 *</label>
          <input
            id="profile-display-name"
            maxLength={80}
            onChange={(event) => update('displayName', event.target.value)}
            required
            value={form.displayName}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-department">部门 / 班级</label>
          <input
            id="profile-department"
            maxLength={120}
            onChange={(event) => update('department', event.target.value)}
            placeholder="例如：高三（2）班"
            value={form.department}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-age">年龄段</label>
          <input
            id="profile-age"
            maxLength={40}
            onChange={(event) => update('ageGroup', event.target.value)}
            placeholder="例如：18–24 岁"
            value={form.ageGroup}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-gender">性别（选填）</label>
          <input
            id="profile-gender"
            maxLength={40}
            onChange={(event) => update('gender', event.target.value)}
            value={form.gender}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-school">学校</label>
          <input
            id="profile-school"
            maxLength={120}
            onChange={(event) => update('school', event.target.value)}
            value={form.school}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-stage">学段 / 身份</label>
          <input
            id="profile-stage"
            maxLength={80}
            onChange={(event) => update('educationStage', event.target.value)}
            placeholder="例如：大学 / 已工作"
            value={form.educationStage}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-major">兴趣方向</label>
          <input
            id="profile-major"
            maxLength={160}
            onChange={(event) => update('majorInterest', event.target.value)}
            placeholder="例如：计算机、心理学"
            value={form.majorInterest}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-goal">测评目标</label>
          <input
            id="profile-goal"
            maxLength={240}
            onChange={(event) => update('assessmentGoal', event.target.value)}
            placeholder="例如：想确认自己偏好的职业方向"
            value={form.assessmentGoal}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-email">邮箱</label>
          <input
            id="profile-email"
            maxLength={120}
            onChange={(event) => update('email', event.target.value)}
            type="email"
            value={form.email}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-phone">联系电话</label>
          <input
            id="profile-phone"
            maxLength={40}
            onChange={(event) => update('phone', event.target.value)}
            value={form.phone}
          />
        </div>
        <div className="field span-2">
          <label htmlFor="profile-emergency">紧急联系人（选填）</label>
          <input
            id="profile-emergency"
            maxLength={120}
            onChange={(event) => update('emergencyContact', event.target.value)}
            placeholder="联系人及联系方式"
            value={form.emergencyContact}
          />
        </div>
      </div>
      <p className="small muted">以上除称呼外均为选填。填写的信息仅用于测评与咨询服务，可随时修改。</p>
      <div className="form-actions">
        <button className="btn btn-primary" disabled={loading} type="submit">
          {loading ? '正在保存…' : '保存档案'}
        </button>
      </div>
    </form>
  )
}

export function PasswordForm() {
  const router = useRouter()
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')
    setError('')
    if (newPassword.length < 10) {
      setError('新密码至少需要 10 个字符')
      return
    }
    if (newPassword !== confirm) {
      setError('两次输入的新密码不一致')
      return
    }
    setLoading(true)
    try {
      const response = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldPassword, newPassword }),
      })
      const data: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        setError(apiErrorMessage(data) || '修改密码失败')
        return
      }
      setOldPassword('')
      setNewPassword('')
      setConfirm('')
      setMessage('密码已修改。其他设备上的登录会话已失效，本设备保持登录。')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 14 }}>{error}</div> : null}
      {message ? <div className="alert alert-success" role="status" style={{ marginBottom: 14 }}>{message}</div> : null}
      <div className="form-grid">
        <div className="field span-2">
          <label htmlFor="password-old">当前密码</label>
          <input
            autoComplete="current-password"
            id="password-old"
            maxLength={128}
            onChange={(event) => setOldPassword(event.target.value)}
            required
            type="password"
            value={oldPassword}
          />
        </div>
        <div className="field">
          <label htmlFor="password-new">新密码</label>
          <input
            autoComplete="new-password"
            id="password-new"
            minLength={10}
            maxLength={128}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            type="password"
            value={newPassword}
          />
          <span className="hint">至少 10 个字符，建议使用密码管理器</span>
        </div>
        <div className="field">
          <label htmlFor="password-confirm">确认新密码</label>
          <input
            autoComplete="new-password"
            id="password-confirm"
            onChange={(event) => setConfirm(event.target.value)}
            required
            type="password"
            value={confirm}
          />
        </div>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" disabled={loading} type="submit">
          {loading ? '正在修改…' : '修改密码'}
        </button>
      </div>
    </form>
  )
}

export function DeleteAccountForm() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!open) {
      setOpen(true)
      return
    }
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/profile', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      })
      const data: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        setError(apiErrorMessage(data) || '注销失败')
        setLoading(false)
        return
      }
      router.push('/')
      router.refresh()
    } catch {
      setError('网络异常，请稍后重试')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onDelete}>
      <p className="small muted">
        注销会删除你的账号、个人档案、测评作答、报告、反馈与留言，且无法恢复。如果只是想暂停使用，可以不注销。
      </p>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>{error}</div> : null}
      {open ? (
        <div className="field">
          <label htmlFor="delete-password">输入当前密码以确认注销</label>
          <input
            autoComplete="current-password"
            id="delete-password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </div>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-danger" disabled={loading} type="submit">
          {loading ? '正在注销…' : open ? '确认永久注销账号' : '我想注销账号'}
        </button>
      </div>
    </form>
  )
}
