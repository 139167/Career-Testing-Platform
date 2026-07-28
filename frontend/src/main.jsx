import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ClipboardCheck,
  Database,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Send,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react'
import './styles.css'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000'

const roleTabs = {
  developer: [
    { key: 'overview', label: '系统概览', icon: LayoutDashboard },
    { key: 'debug', label: '问卷调试', icon: Activity },
    { key: 'reports', label: '报告检查', icon: FileText },
    { key: 'database', label: '数据库管理', icon: Database },
    { key: 'messages', label: '信息留言', icon: MessageSquare },
    { key: 'feedback', label: '故障反馈', icon: AlertTriangle },
  ],
  counselor: [
    { key: 'overview', label: '咨询工作台', icon: LayoutDashboard },
    { key: 'deploy', label: '卷子部署', icon: Send },
    { key: 'reports', label: '报告审核', icon: ClipboardCheck },
    { key: 'create', label: '新增卷子', icon: FilePlus2 },
    { key: 'messages', label: '信息留言', icon: MessageSquare },
    { key: 'feedback', label: '故障反馈', icon: AlertTriangle },
  ],
  user: [
    { key: 'overview', label: '个人首页', icon: LayoutDashboard },
    { key: 'tests', label: '完成卷子', icon: ClipboardCheck },
    { key: 'reports', label: '查看报告', icon: FileText },
    { key: 'messages', label: '信息留言', icon: MessageSquare },
    { key: 'feedback', label: '故障反馈', icon: AlertTriangle },
  ],
}

const statusMap = {
  pending: '待完成',
  completed: '已完成',
  generated: '待审核',
  reviewed: '已审核',
  open: '待处理',
  processing: '处理中',
  resolved: '已解决',
  active: '启用',
  draft: '草稿',
}

const demoAccounts = [
  { username: 'dev', password: '123456', label: '开发者', icon: ShieldCheck },
  { username: 'counselor', password: '123456', label: '咨询师', icon: Stethoscope },
  { username: 'user', password: '123456', label: '用户', icon: UserCheck },
]

function cx(...names) {
  return names.filter(Boolean).join(' ')
}

function formatDate(value) {
  if (!value) return '-'
  return value.slice(0, 10)
}

function Badge({ children, tone = 'blue' }) {
  return <span className={`badge badge-${tone}`}>{children}</span>
}

function EmptyState({ title = '暂无数据', hint = '完成一次操作后，这里会自动更新。' }) {
  return (
    <div className="empty">
      <div className="empty-icon">◎</div>
      <strong>{title}</strong>
      <span>{hint}</span>
    </div>
  )
}

function useApi(session) {
  return useMemo(() => {
    async function request(path, options = {}) {
      const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
          ...(options.headers || {}),
        },
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(payload.detail || '请求失败')
      }
      return payload
    }
    return { request }
  }, [session])
}

function Login({ onLogin }) {
  const [form, setForm] = useState({ username: 'user', password: '123456' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.detail || '登录失败')
      onLogin(payload)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-shell">
      <div className="login-brand">
        <div className="brand-mark">心</div>
        <p className="eyebrow">Career Testing Platform</p>
        <h1>在线心理学测试平台</h1>
        <p>
          面向开发者、心理咨询师与普通用户的企业 OA 风格测评管理系统，支持问卷部署、在线作答、自动评分、报告审核、留言与故障反馈。
        </p>
        <div className="security-list">
          <span>SQLite 参数化存储</span>
          <span>角色权限隔离</span>
          <span>密码 PBKDF2 哈希</span>
          <span>审计日志留痕</span>
        </div>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div>
          <p className="eyebrow">统一身份认证</p>
          <h2>登录工作台</h2>
        </div>
        <label>
          账号
          <input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
        </label>
        <label>
          密码
          <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        {error && <div className="error-box">{error}</div>}
        <button className="primary-button" disabled={loading}>
          {loading ? '登录中...' : '进入系统'}
        </button>
        <div className="demo-grid">
          {demoAccounts.map((account) => {
            const Icon = account.icon
            return (
              <button
                type="button"
                key={account.username}
                onClick={() => setForm({ username: account.username, password: account.password })}
              >
                <Icon size={16} />
                {account.label}
              </button>
            )
          })}
        </div>
      </form>
    </div>
  )
}

function Shell({ session, onLogout }) {
  const api = useApi(session)
  const [active, setActive] = useState('overview')
  const [data, setData] = useState({})
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const tabs = roleTabs[session.user.role]

  async function loadAll() {
    setLoading(true)
    try {
      const requests = [
        api.request('/api/dashboard'),
        api.request('/api/questionnaires'),
        api.request('/api/assignments'),
        api.request('/api/reports'),
        api.request('/api/messages'),
        api.request('/api/feedback'),
      ]
      if (session.user.role !== 'user') requests.push(api.request('/api/users?role=user'))
      if (session.user.role === 'developer') requests.push(api.request('/api/admin/tables'))
      const result = await Promise.all(requests)
      setData({
        dashboard: result[0],
        questionnaires: result[1],
        assignments: result[2],
        reports: result[3],
        messages: result[4],
        feedback: result[5],
        users: result[6] || [],
        admin: session.user.role === 'developer' ? result[7] : null,
      })
    } catch (err) {
      setNotice(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  async function action(fn, success) {
    setNotice('')
    try {
      await fn()
      setNotice(success)
      await loadAll()
    } catch (err) {
      setNotice(err.message)
    }
  }

  const title = tabs.find((tab) => tab.key === active)?.label || '工作台'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small">心</div>
          <div>
            <strong>心理测评 OA</strong>
            <span>SQLite 安全原型</span>
          </div>
        </div>
        <nav>
          {tabs.map((tab) => {
            const Icon = tab.icon
            return (
              <button key={tab.key} className={cx(active === tab.key && 'active')} onClick={() => setActive(tab.key)}>
                <Icon size={18} />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </aside>
      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">{session.user.role_label} · {session.user.department}</p>
            <h1>{title}</h1>
          </div>
          <div className="user-pill">
            <span>{session.user.display_name}</span>
            <button onClick={onLogout}><LogOut size={16} />退出</button>
          </div>
        </header>
        {notice && <div className="notice">{notice}</div>}
        {loading ? <div className="loading">正在加载 SQLite 业务数据...</div> : (
          <Content active={active} session={session} data={data} api={api} action={action} />
        )}
      </main>
    </div>
  )
}

function Content({ active, session, data, api, action }) {
  if (active === 'overview') return <Overview session={session} data={data} />
  if (active === 'tests') return <Tests data={data} api={api} action={action} />
  if (active === 'deploy') return <Deploy data={data} api={api} action={action} />
  if (active === 'debug') return <DebugPanel data={data} api={api} action={action} />
  if (active === 'reports') return <Reports session={session} data={data} api={api} action={action} />
  if (active === 'database') return <DatabasePanel data={data} />
  if (active === 'create') return <CreateQuestionnaire api={api} action={action} />
  if (active === 'messages') return <Messages data={data} api={api} action={action} />
  if (active === 'feedback') return <Feedback session={session} data={data} api={api} action={action} />
  return null
}

function Overview({ session, data }) {
  const roleCopy = {
    developer: '维护系统稳定、核验评分逻辑、跟踪数据库与反馈工单。',
    counselor: '部署测评任务、审核个人报告，并向用户给出咨询建议。',
    user: '完成待办问卷、查看个人报告，并与咨询师保持沟通。',
  }
  return (
    <section className="stack">
      <div className="hero-panel">
        <div>
          <p className="eyebrow">今日工作台</p>
          <h2>{session.user.display_name}，欢迎回来</h2>
          <p>{roleCopy[session.user.role]}</p>
        </div>
        <Badge tone="blue">{session.user.role_label}</Badge>
      </div>
      <div className="card-grid">
        {data.dashboard?.cards?.map((card) => (
          <div className={`metric metric-${card.tone}`} key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </div>
        ))}
      </div>
      <div className="two-columns">
        <Panel title="最近报告" icon={FileText}>
          <ReportList reports={data.reports?.slice(0, 3)} compact />
        </Panel>
        <Panel title="OA 待办与提醒" icon={ClipboardCheck}>
          <Timeline assignments={data.assignments} feedback={data.feedback} />
        </Panel>
      </div>
    </section>
  )
}

function Panel({ title, icon: Icon, children, actions }) {
  return (
    <section className="panel">
      <div className="panel-header">
        <h3>{Icon && <Icon size={18} />}{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

function Timeline({ assignments = [], feedback = [] }) {
  const items = [
    ...assignments.slice(0, 3).map((item) => ({ title: item.questionnaire_title, meta: statusMap[item.status], type: '测评任务' })),
    ...feedback.slice(0, 2).map((item) => ({ title: item.title, meta: statusMap[item.status], type: '故障反馈' })),
  ]
  if (!items.length) return <EmptyState />
  return (
    <div className="timeline">
      {items.map((item, index) => (
        <div className="timeline-item" key={`${item.type}-${index}`}>
          <span />
          <div><strong>{item.title}</strong><small>{item.type} · {item.meta}</small></div>
        </div>
      ))}
    </div>
  )
}

function Tests({ data, api, action }) {
  const [selected, setSelected] = useState(null)
  const assignment = selected || data.assignments?.find((item) => item.status === 'pending')
  return (
    <section className="stack">
      <Panel title="待完成问卷" icon={ClipboardCheck}>
        <DataTable
          rows={data.assignments || []}
          columns={[
            ['questionnaire_title', '问卷'],
            ['category', '类型'],
            ['due_date', '截止日期', formatDate],
            ['status', '状态', (v) => <Badge tone={v === 'completed' ? 'green' : 'orange'}>{statusMap[v]}</Badge>],
          ]}
          action={(row) => row.status === 'pending' && <button className="link-button" onClick={() => setSelected(row)}>开始作答</button>}
        />
      </Panel>
      {assignment && <QuestionnaireRunner assignment={assignment} api={api} action={action} />}
    </section>
  )
}

function QuestionnaireRunner({ assignment, api, action }) {
  const [detail, setDetail] = useState(null)
  const [answers, setAnswers] = useState({})

  useEffect(() => {
    api.request(`/api/questionnaires/${assignment.questionnaire_id}`).then(setDetail).catch(() => {})
  }, [assignment.questionnaire_id])

  if (!detail) return <div className="loading">正在读取问卷...</div>

  const complete = detail.questions.every((question) => answers[question.id])

  return (
    <Panel title={`在线作答 · ${detail.title}`} icon={FileText}>
      <p className="muted">{detail.description}</p>
      <div className="question-list">
        {detail.questions.map((question, index) => (
          <div className="question-card" key={question.id}>
            <strong>{index + 1}. {question.text}</strong>
            <div className="option-row">
              {question.options.map((option) => (
                <button
                  key={option.id}
                  className={cx(answers[question.id] === option.value && 'selected')}
                  onClick={() => setAnswers({ ...answers, [question.id]: option.value })}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button
        className="primary-button narrow"
        disabled={!complete}
        onClick={() => action(
          () => api.request('/api/responses', {
            method: 'POST',
            body: JSON.stringify({
              assignment_id: assignment.id,
              questionnaire_id: assignment.questionnaire_id,
              answers: Object.entries(answers).map(([question_id, value]) => ({ question_id: Number(question_id), value })),
            }),
          }),
          '问卷已提交，报告已自动生成。',
        )}
      >
        提交并生成报告
      </button>
    </Panel>
  )
}

function Deploy({ data, api, action }) {
  const [form, setForm] = useState({ questionnaire_id: '', user_id: '', due_date: '2026-08-31' })
  return (
    <Panel title="卷子部署" icon={Send}>
      <div className="form-grid">
        <label>选择问卷<select value={form.questionnaire_id} onChange={(e) => setForm({ ...form, questionnaire_id: e.target.value })}>
          <option value="">请选择</option>{data.questionnaires?.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select></label>
        <label>选择用户<select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
          <option value="">请选择</option>{data.users?.map((u) => <option key={u.id} value={u.id}>{u.display_name} · {u.department}</option>)}
        </select></label>
        <label>截止日期<input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></label>
      </div>
      <button className="primary-button narrow" onClick={() => action(
        () => api.request('/api/assignments', { method: 'POST', body: JSON.stringify({ ...form, questionnaire_id: Number(form.questionnaire_id), user_id: Number(form.user_id) }) }),
        '问卷已部署到用户待办。',
      )}>发布任务</button>
      <AssignmentTable assignments={data.assignments} />
    </Panel>
  )
}

function DebugPanel({ data, api, action }) {
  async function quickSubmit(questionnaire) {
    const detail = await api.request(`/api/questionnaires/${questionnaire.id}`)
    return api.request('/api/responses', {
      method: 'POST',
      body: JSON.stringify({
        questionnaire_id: questionnaire.id,
        answers: detail.questions.map((question, index) => ({ question_id: question.id, value: (index % 2) + 4 })),
      }),
    })
  }
  return (
    <section className="stack">
      <Panel title="开发者快速完成测试" icon={Activity}>
        <DataTable
          rows={data.questionnaires || []}
          columns={[
            ['title', '问卷'], ['category', '类型'], ['question_count', '题数'], ['status', '状态', (v) => <Badge tone="green">{statusMap[v]}</Badge>],
          ]}
          action={(row) => <button className="link-button" onClick={() => action(() => quickSubmit(row), '已生成一份调试报告。')}>快速提交</button>}
        />
      </Panel>
      <Panel title="接口与数据安全检查清单" icon={ShieldCheck}>
        <div className="check-grid">
          {['SQLite WAL 模式', '参数化 SQL', 'PBKDF2 密码哈希', 'Bearer 会话令牌', '角色权限控制', '审计日志记录', '运行期数据库忽略提交', '敏感字段脱敏展示'].map((item) => <span key={item}>✓ {item}</span>)}
        </div>
      </Panel>
    </section>
  )
}

function AssignmentTable({ assignments = [] }) {
  return <DataTable rows={assignments} columns={[[ 'questionnaire_title', '问卷' ], [ 'user_name', '用户' ], [ 'due_date', '截止', formatDate ], [ 'status', '状态', (v) => <Badge tone={v === 'completed' ? 'green' : 'orange'}>{statusMap[v]}</Badge> ]]} />
}

function Reports({ session, data, api, action }) {
  const [note, setNote] = useState({})
  return (
    <section className="stack">
      <ReportList reports={data.reports} />
      {session.user.role !== 'user' && (
        <Panel title="咨询建议 / 处方留存" icon={Stethoscope}>
          <div className="prescription-list">
            {(data.reports || []).map((report) => (
              <div className="prescription" key={report.id}>
                <div><strong>{report.title}</strong><small>{report.user_name} · {statusMap[report.status]}</small></div>
                <textarea placeholder="填写咨询建议、处方或后续行动方案" value={note[report.id] ?? report.counselor_note ?? ''} onChange={(e) => setNote({ ...note, [report.id]: e.target.value })} />
                <button className="primary-button narrow" onClick={() => action(
                  () => api.request('/api/reports/prescription', { method: 'POST', body: JSON.stringify({ report_id: report.id, counselor_note: note[report.id] || report.counselor_note || '建议继续跟进。' }) }),
                  '报告已审核并保存咨询建议。',
                )}>保存审核</button>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </section>
  )
}

function ReportList({ reports = [], compact = false }) {
  if (!reports?.length) return <EmptyState title="暂无报告" />
  return (
    <div className="report-grid">
      {reports.map((report) => (
        <article className="report-card" key={report.id}>
          <div className="report-title"><strong>{report.title}</strong><Badge tone={report.status === 'reviewed' ? 'green' : 'orange'}>{statusMap[report.status]}</Badge></div>
          <p>{report.summary}</p>
          {!compact && <p className="recommend">建议：{report.recommendation}</p>}
          <div className="dimension-bars">
            {Object.entries(report.dimensions || {}).map(([name, value]) => (
              <div key={name}><span>{name}</span><div><i style={{ width: `${Math.min(100, value * 20)}%` }} /></div><b>{value}</b></div>
            ))}
          </div>
          <footer>
            <span>{report.user_name}</span><span>总分 {report.score} · {report.level}</span>
          </footer>
          {report.counselor_note && <div className="note-box">咨询师建议：{report.counselor_note}</div>}
        </article>
      ))}
    </div>
  )
}

function DatabasePanel({ data }) {
  return (
    <section className="stack">
      <Panel title="SQLite 数据库总览" icon={Database}>
        <p className="muted">数据库文件：{data.admin?.database}</p>
        <div className="table-cards">
          {data.admin?.tables?.map((table) => (
            <details className="table-card" key={table.name}>
              <summary><strong>{table.name}</strong><Badge>{table.count} 行</Badge></summary>
              <pre>{JSON.stringify(table.sample_rows, null, 2)}</pre>
            </details>
          ))}
        </div>
      </Panel>
    </section>
  )
}

function CreateQuestionnaire({ api, action }) {
  const [form, setForm] = useState({ title: '', category: '心理测评', description: '', questions: '请填写题目一\n请填写题目二\n请填写题目三' })
  return (
    <Panel title="新增卷子" icon={FilePlus2}>
      <div className="form-grid single">
        <label>问卷名称<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：升学选择测验" /></label>
        <label>分类<input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></label>
        <label>说明<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label>题目列表<textarea value={form.questions} onChange={(e) => setForm({ ...form, questions: e.target.value })} /></label>
      </div>
      <button className="primary-button narrow" onClick={() => action(
        () => api.request('/api/questionnaires', { method: 'POST', body: JSON.stringify({ ...form, questions: form.questions.split('\n').map((item) => item.trim()).filter(Boolean) }) }),
        '新问卷已保存并启用。',
      )}>保存问卷</button>
    </Panel>
  )
}

function Messages({ data, api, action }) {
  const [content, setContent] = useState('')
  return (
    <section className="stack">
      <Panel title="发送留言" icon={MessageSquare}>
        <textarea className="wide-textarea" value={content} onChange={(e) => setContent(e.target.value)} placeholder="输入需要沟通的信息，可作为用户咨询、咨询师回复或开发者维护留言。" />
        <button className="primary-button narrow" onClick={() => action(
          () => api.request('/api/messages', { method: 'POST', body: JSON.stringify({ content }) }),
          '留言已发送到公共消息流。',
        )}>发送</button>
      </Panel>
      <Panel title="消息流" icon={Users}>
        <DataTable rows={data.messages || []} columns={[[ 'sender_name', '发送人' ], [ 'receiver_name', '接收人', (v) => v || '公共' ], [ 'content', '内容' ], [ 'created_at', '时间', formatDate ]]} />
      </Panel>
    </section>
  )
}

function Feedback({ session, data, api, action }) {
  const [form, setForm] = useState({ title: '', description: '', severity: 'medium' })
  return (
    <section className="stack">
      <Panel title="提交故障反馈" icon={AlertTriangle}>
        <div className="form-grid">
          <label>标题<input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label>等级<select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}><option value="low">低</option><option value="medium">中</option><option value="high">高</option></select></label>
          <label className="span-2">描述<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        </div>
        <button className="primary-button narrow" onClick={() => action(
          () => api.request('/api/feedback', { method: 'POST', body: JSON.stringify(form) }),
          '故障反馈已提交。',
        )}>提交反馈</button>
      </Panel>
      <Panel title="反馈工单" icon={AlertTriangle}>
        <DataTable
          rows={data.feedback || []}
          columns={[[ 'title', '标题' ], [ 'user_name', '提交人' ], [ 'severity', '等级' ], [ 'status', '状态', (v) => <Badge tone={v === 'resolved' ? 'green' : 'orange'}>{statusMap[v]}</Badge> ], [ 'created_at', '时间', formatDate ]]}
          action={(row) => session.user.role !== 'user' && row.status !== 'resolved' && <button className="link-button" onClick={() => action(() => api.request('/api/feedback/status', { method: 'POST', body: JSON.stringify({ feedback_id: row.id, status: 'resolved' }) }), '反馈工单已标记解决。')}>解决</button>}
        />
      </Panel>
    </section>
  )
}

function DataTable({ rows = [], columns, action }) {
  if (!rows.length) return <EmptyState />
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{columns.map(([key, label]) => <th key={key}>{label}</th>)}{action && <th>操作</th>}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id || JSON.stringify(row)}>
              {columns.map(([key, , render]) => <td key={key}>{render ? render(row[key], row) : row[key]}</td>)}
              {action && <td>{action(row)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function App() {
  const [session, setSession] = useState(() => {
    const stored = localStorage.getItem('ctp-session')
    return stored ? JSON.parse(stored) : null
  })
  function handleLogin(payload) {
    setSession(payload)
    localStorage.setItem('ctp-session', JSON.stringify(payload))
  }
  function logout() {
    localStorage.removeItem('ctp-session')
    setSession(null)
  }
  return session ? <Shell session={session} onLogout={logout} /> : <Login onLogin={handleLogin} />
}

createRoot(document.getElementById('root')).render(<App />)
