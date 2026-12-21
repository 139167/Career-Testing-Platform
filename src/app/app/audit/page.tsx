import { redirect } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { getSessionUser } from '@/lib/auth/session'
import { hasPermission } from '@/lib/auth/permissions'
import { listAuditLogs } from '@/lib/data'
import { formatDateTime } from '@/lib/format'

export const metadata = { title: '审计日志' }
export const dynamic = 'force-dynamic'

const ACTION_LABELS: Record<string, string> = {
  submit: '提交测评',
  review: '审核报告',
  create: '新建',
  update_status: '更新状态',
  register: '注册账号',
  change_password: '修改密码',
  delete_account: '注销账号',
  server_create_staff: '命令行创建工作人员',
  server_set_staff_password: '命令行重置密码',
  server_enable_staff: '命令行启用工作人员',
  server_disable_staff: '命令行停用工作人员',
}

const ENTITY_LABELS: Record<string, string> = {
  user: '用户',
  questionnaire: '问卷',
  assignment: '测评任务',
  response: '作答',
  report: '报告',
  message: '留言',
  feedback: '反馈',
}

export default async function AuditPage() {
  const user = await getSessionUser()
  if (!user) redirect('/login')
  if (!hasPermission(user.role, 'audit:read')) redirect('/app')
  const logs = await listAuditLogs()

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <p className="eyebrow">开发者工具</p>
          <h1>审计日志</h1>
          <p>记录关键操作（最近 200 条）。出于隐私考虑，不再提供原始用户数据表样例浏览。</p>
        </div>
      </div>

      <div className="alert alert-info" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <ShieldCheck size={18} style={{ flex: '0 0 auto', marginTop: 3 }} />
        <span>
          旧版「数据库管理」会把用户表、留言表的原始行直接展示给开发者，存在隐私暴露风险。
          新版改为仅展示最小化的审计记录：操作者、动作、对象与时间，不再展示密码哈希、会话令牌或档案明细。
        </span>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>最近操作</h2>
            <p>共 {logs.length} 条记录。</p>
          </div>
        </div>
        {logs.length === 0 ? (
          <div className="empty">
            <strong>暂无审计记录</strong>
            <span className="small">关键操作发生后会自动记录在这里。</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>时间</th>
                  <th>操作者</th>
                  <th>动作</th>
                  <th>对象</th>
                  <th>附加信息</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="nowrap">{formatDateTime(log.createdAt)}</td>
                    <td>{log.actorName ?? '系统 / 命令行'}</td>
                    <td>{ACTION_LABELS[log.action] ?? log.action}</td>
                    <td>
                      {ENTITY_LABELS[log.entityType] ?? log.entityType}
                      {log.entityId ? ` #${log.entityId}` : ''}
                    </td>
                    <td>
                      {log.metadata && Object.keys(log.metadata).length > 0 ? (
                        <code style={{ fontSize: 12, wordBreak: 'break-all' }}>
                          {JSON.stringify(log.metadata)}
                        </code>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
