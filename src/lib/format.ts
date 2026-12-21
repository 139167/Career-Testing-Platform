const dateFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const dateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return '—'
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return '—'
  return dateTimeFormatter.format(date)
}

export const ROLE_NAMES: Record<string, string> = {
  developer: '开发者',
  counselor: '心理咨询师',
  user: '用户',
}

export function roleName(role: string): string {
  return ROLE_NAMES[role] ?? role
}

export const STATUS_LABELS: Record<string, string> = {
  pending: '待完成',
  completed: '已完成',
  generated: '待审核',
  reviewed: '已审核',
  open: '待处理',
  processing: '处理中',
  resolved: '已解决',
  active: '启用',
  archived: '已停用',
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status
}

export const SEVERITY_LABELS: Record<string, string> = {
  low: '一般',
  medium: '较急',
  high: '紧急',
}
