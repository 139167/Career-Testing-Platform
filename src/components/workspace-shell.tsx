'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  AlertTriangle,
  BookOpenText,
  ClipboardCheck,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCog,
} from 'lucide-react'
import type { SessionUser } from '@/lib/auth/session'
import { ROLE_LABELS } from '@/lib/auth/permissions'

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard }

const NAVIGATION: Record<SessionUser['role'], NavItem[]> = {
  user: [
    { href: '/app', label: '个人首页', icon: LayoutDashboard },
    { href: '/app/tests', label: '完成测评', icon: ClipboardCheck },
    { href: '/app/reports', label: '我的报告', icon: FileText },
    { href: '/app/profile', label: '个人档案', icon: UserCog },
    { href: '/app/messages', label: '信息留言', icon: MessageSquare },
    { href: '/app/feedback', label: '问题反馈', icon: AlertTriangle },
  ],
  counselor: [
    { href: '/app', label: '咨询工作台', icon: LayoutDashboard },
    { href: '/app/deploy', label: '部署测评', icon: Send },
    { href: '/app/reports', label: '报告审核', icon: FileText },
    { href: '/app/questionnaires', label: '量表题库', icon: BookOpenText },
    { href: '/app/questionnaires/new', label: '新增问卷', icon: FilePlus2 },
    { href: '/app/messages', label: '信息留言', icon: MessageSquare },
    { href: '/app/feedback', label: '问题反馈', icon: AlertTriangle },
  ],
  developer: [
    { href: '/app', label: '系统概览', icon: LayoutDashboard },
    { href: '/app/deploy', label: '部署测评', icon: Send },
    { href: '/app/reports', label: '报告审核', icon: FileText },
    { href: '/app/questionnaires', label: '量表题库', icon: BookOpenText },
    { href: '/app/questionnaires/new', label: '新增问卷', icon: FilePlus2 },
    { href: '/app/audit', label: '审计日志', icon: ShieldCheck },
    { href: '/app/messages', label: '信息留言', icon: MessageSquare },
    { href: '/app/feedback', label: '问题反馈', icon: AlertTriangle },
  ],
}

function matches(pathname: string, href: string): boolean {
  if (href === '/app') return pathname === '/app'
  if (href === '/app/questionnaires') return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

export default function WorkspaceShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [loggingOut, setLoggingOut] = useState(false)
  const items = NAVIGATION[user.role]
  const activeItem = items.find((item) => matches(pathname, item.href))

  async function logout() {
    setLoggingOut(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      router.push('/')
      router.refresh()
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/app" style={{ textDecoration: 'none' }}>
          <span className="brand-mark">心</span>
          <span>
            <span className="brand-name">心测工作台</span>
            <span className="brand-sub">职业与心理测评</span>
          </span>
        </Link>
        <nav className="side-nav" aria-label="工作台导航">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <Link
                aria-current={matches(pathname, item.href) ? 'page' : undefined}
                className={`nav-link${matches(pathname, item.href) ? ' active' : ''}`}
                href={item.href}
                key={item.href}
              >
                <Icon size={17} />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="sidebar-foot">
          职业与心理测评平台
          <br />
          结果仅供自我了解与规划参考
        </div>
      </aside>

      <main className="app-main">
        <header className="topbar">
          <div>
            <p className="eyebrow">
              {ROLE_LABELS[user.role]} · {user.department || '平台用户'}
            </p>
            <h1>{activeItem?.label ?? '心测工作台'}</h1>
          </div>
          <div className="user-pill">
            <div className="who">
              <strong>{user.displayName}</strong>
              <span>@{user.username}</span>
            </div>
            <span className="avatar" aria-hidden="true">
              {user.displayName.slice(0, 1)}
            </span>
            <button className="btn btn-ghost btn-sm" disabled={loggingOut} onClick={logout} type="button">
              <LogOut size={15} />
              {loggingOut ? '退出中…' : '退出'}
            </button>
          </div>
        </header>
        <div className="content">{children}</div>
      </main>
    </div>
  )
}
