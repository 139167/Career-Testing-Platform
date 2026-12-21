'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string }
    return data.error || `请求失败（${response.status}）`
  } catch {
    return `请求失败（${response.status}）`
  }
}

export function LoginForm() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      if (!response.ok) {
        setError(await readError(response))
        return
      }
      router.push('/app')
      router.refresh()
    } catch {
      setError('网络异常，请检查连接后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="field">
        <label htmlFor="login-username">用户名</label>
        <input
          id="login-username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          maxLength={64}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="请输入用户名"
          required
          value={username}
        />
      </div>
      <div className="field">
        <label htmlFor="login-password">密码</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={128}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="请输入密码"
          required
          value={password}
        />
      </div>
      <button className="btn btn-primary" disabled={loading} style={{ width: '100%' }} type="submit">
        {loading ? '正在登录…' : '登录'}
      </button>
      <p className="auth-foot">
        还没有账号？<Link href="/register">免费注册</Link>
        <br />
        登录即表示你已阅读 <Link href="/privacy">隐私说明</Link>
      </p>
    </form>
  )
}

export function RegisterForm() {
  const router = useRouter()
  const [form, setForm] = useState({
    username: '',
    displayName: '',
    password: '',
    confirm: '',
    consent: false,
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (form.password !== form.confirm) {
      setError('两次输入的密码不一致')
      return
    }
    if (form.password.length < 10) {
      setError('密码至少需要 10 个字符')
      return
    }
    if (!form.consent) {
      setError('需要阅读并同意隐私说明后才能注册')
      return
    }
    setLoading(true)
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username,
          displayName: form.displayName,
          password: form.password,
          consentPrivacy: form.consent,
        }),
      })
      if (!response.ok) {
        setError(await readError(response))
        return
      }
      router.push('/app')
      router.refresh()
    } catch {
      setError('网络异常，请检查连接后重试')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error ? <div className="alert alert-error" role="alert" style={{ marginBottom: 16 }}>{error}</div> : null}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="register-display-name">怎么称呼你</label>
          <input
            id="register-display-name"
            autoComplete="nickname"
            maxLength={80}
            onChange={(event) => update('displayName', event.target.value)}
            placeholder="例如：小林"
            required
            value={form.displayName}
          />
        </div>
        <div className="field">
          <label htmlFor="register-username">用户名</label>
          <input
            id="register-username"
            autoComplete="username"
            autoCapitalize="none"
            maxLength={32}
            onChange={(event) => update('username', event.target.value)}
            placeholder="字母、数字、下划线"
            required
            value={form.username}
          />
          <span className="hint">登录使用，3–32 个字符</span>
        </div>
        <div className="field">
          <label htmlFor="register-password">密码</label>
          <input
            id="register-password"
            autoComplete="new-password"
            minLength={10}
            maxLength={128}
            onChange={(event) => update('password', event.target.value)}
            placeholder="至少 10 个字符"
            required
            type="password"
            value={form.password}
          />
        </div>
        <div className="field">
          <label htmlFor="register-confirm">确认密码</label>
          <input
            id="register-confirm"
            autoComplete="new-password"
            onChange={(event) => update('confirm', event.target.value)}
            placeholder="再输入一次"
            required
            type="password"
            value={form.confirm}
          />
        </div>
      </div>
      <label className="check-row">
        <input
          checked={form.consent}
          onChange={(event) => update('consent', event.target.checked)}
          type="checkbox"
        />
        <span>
          我已阅读并同意 <Link href="/privacy" target="_blank">隐私说明</Link>，了解测评结果仅供自我了解与规划参考，不构成医学诊断。
        </span>
      </label>
      <button className="btn btn-primary" disabled={loading} style={{ width: '100%' }} type="submit">
        {loading ? '正在创建账号…' : '注册并开始使用'}
      </button>
      <p className="auth-foot">
        已有账号？<Link href="/login">直接登录</Link>
      </p>
    </form>
  )
}
