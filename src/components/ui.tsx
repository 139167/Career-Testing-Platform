import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import { SEVERITY_LABELS, statusLabel } from '@/lib/format'

const STATUS_TONES: Record<string, string> = {
  pending: 'orange',
  completed: 'green',
  generated: 'orange',
  reviewed: 'green',
  open: 'red',
  processing: 'blue',
  resolved: 'green',
  active: 'green',
  archived: 'gray',
}

export function Badge({ tone = 'blue', children }: { tone?: string; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={STATUS_TONES[status] ?? 'gray'}>{statusLabel(status)}</Badge>
}

export function SeverityBadge({ severity }: { severity: string }) {
  const tone = severity === 'high' ? 'red' : severity === 'low' ? 'gray' : 'orange'
  return <Badge tone={tone}>{SEVERITY_LABELS[severity] ?? severity}</Badge>
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="empty">
      <Inbox size={26} strokeWidth={1.6} />
      <strong>{title}</strong>
      {hint ? <span className="small">{hint}</span> : null}
    </div>
  )
}

export type StatCard = { label: string; value: number; tone: string }

export function StatCards({ cards }: { cards: StatCard[] }) {
  return (
    <div className="stat-grid">
      {cards.map((card) => (
        <div className={`stat-card tone-${card.tone}`} key={card.label}>
          <div className="stat-label">{card.label}</div>
          <div className="stat-value">{card.value}</div>
        </div>
      ))}
    </div>
  )
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return <div className={`alert alert-${kind}`}>{children}</div>
}
