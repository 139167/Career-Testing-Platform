import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        <p className="eyebrow">404</p>
        <h1>没有找到这个页面</h1>
        <p className="muted">链接可能已失效，或者你没有权限查看这份内容。</p>
        <div className="pill-row" style={{ justifyContent: 'center', marginTop: 20 }}>
          <Link className="btn btn-primary" href="/">
            返回首页
          </Link>
          <Link className="btn btn-secondary" href="/app">
            进入工作台
          </Link>
        </div>
      </div>
    </div>
  )
}
