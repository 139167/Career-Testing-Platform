import Link from 'next/link'
import {
  ArrowRight,
  ClipboardCheck,
  LineChart,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { buildSeedAssessments } from '@/lib/assessments/engine'
import { getSessionUser } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

const FEATURES = [
  {
    icon: ClipboardCheck,
    title: '五套结构化量表',
    text: '职业成熟度、职业价值观、升学选择、霍兰德兴趣与职业人格，共 263 道题。',
  },
  {
    icon: LineChart,
    title: '作答即生成报告',
    text: '后端按量表规则自动计分，生成维度结果、行动建议，并支持打印 / 另存为 PDF。',
  },
  {
    icon: UserRound,
    title: '咨询师协同',
    text: '咨询师可部署测评、查看报告并补充咨询建议；用户随时查看自己的测评记录。',
  },
  {
    icon: ShieldCheck,
    title: '隐私与安全',
    text: '独立账号与角色权限、会话 Cookie、登录限流、审计日志，支持导出与注销个人数据。',
  },
  {
    icon: Sparkles,
    title: '可续答的答题体验',
    text: '每答一题自动保存，意外离开也能断点恢复；提交前会确认未完成题目。',
  },
  {
    icon: ClipboardCheck,
    title: '三种角色工作台',
    text: '用户、心理咨询师、开发者各自拥有清晰的工作区与权限边界。',
  },
]

export default async function LandingPage() {
  const user = await getSessionUser()
  const assessments = buildSeedAssessments()

  return (
    <div className="landing">
      <div className="landing-inner">
        <header className="landing-nav">
          <div className="brand">
            <span className="brand-mark">心</span>
            <span>
              <span className="brand-name">心测</span>
              <span className="brand-sub">Career &amp; Wellbeing Assessment</span>
            </span>
          </div>
          <nav className="pill-row" aria-label="主导航">
            <Link className="btn btn-ghost" href="/privacy">
              隐私说明
            </Link>
            {user ? (
              <Link className="btn btn-primary" href="/app">
                进入工作台 <ArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link className="btn btn-ghost" href="/login">
                  登录
                </Link>
                <Link className="btn btn-primary" href="/register">
                  免费注册
                </Link>
              </>
            )}
          </nav>
        </header>

        <section className="hero">
          <div>
            <p className="eyebrow">在线心理与职业测评平台</p>
            <h1>更了解自己，<br />再做重要的选择。</h1>
            <p className="lead">
              通过五套结构化的职业与升学测评，把模糊的兴趣、价值倾向与
              职业成熟度变成可以阅读、可以讨论的报告，并由心理咨询师提供进一步解读。
            </p>
            <div className="hero-actions">
              <Link className="btn btn-primary" href={user ? '/app' : '/register'}>
                {user ? '进入我的工作台' : '开始一次测评'} <ArrowRight size={16} />
              </Link>
              <a className="btn btn-secondary" href="#scales">
                看看有哪些量表
              </a>
            </div>
            <div className="hero-points">
              <span>✓ 5 套量表 · 263 道题</span>
              <span>✓ 自动生成结构化报告</span>
              <span>✓ 咨询师人工建议</span>
            </div>
          </div>

          <aside className="hero-card" aria-label="示例报告预览">
            <p className="eyebrow">示例结果预览</p>
            <h2>职业兴趣六型分布</h2>
            <div className="hero-metric">
              <strong>RIA</strong>
              <span className="muted">前三兴趣代码</span>
            </div>
            <div className="mini-bars">
              {[
                ['现实型 R', 72],
                ['研究型 I', 64],
                ['艺术型 A', 58],
                ['社会型 S', 40],
                ['企业型 E', 33],
                ['常规型 C', 28],
              ].map(([label, value]) => (
                <div className="mini-bar" key={label}>
                  <span>{label}</span>
                  <i>
                    <b style={{ width: `${value}%` }} />
                  </i>
                  <span>{value}</span>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 18, marginBottom: 0 }}>
              示意数据，仅用于展示报告形态；正式报告以实际作答计分为准。
            </p>
          </aside>
        </section>

        <section className="section-title" id="features">
          <div>
            <p className="eyebrow">完整闭环</p>
            <h2>从作答到解读，一条顺畅的路径</h2>
          </div>
          <p>面向自我探索、升学与职业规划的轻量测评工具，不替代专业诊断。</p>
        </section>
        <section className="feature-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon
            return (
              <article className="feature" key={feature.title}>
                <span className="feature-icon">
                  <Icon size={19} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            )
          })}
        </section>

        <section className="section-title" id="scales">
          <div>
            <p className="eyebrow">五套参考量表</p>
            <h2>你可以探索的方向</h2>
          </div>
          <p>题目整理自仓库内《Test Reference》中的参考量表 PDF，保留原有计分规则。</p>
        </section>
        <section className="scale-grid">
          {assessments.map((assessment) => (
            <article className="scale-card" key={assessment.code}>
              <span className="badge badge-blue">{assessment.category}</span>
              <strong>{assessment.title}</strong>
              <span>{assessment.questions.length} 道题</span>
              <span>{assessment.description.slice(0, 38)}…</span>
            </article>
          ))}
        </section>

        <footer className="landing-footer">
          <p>
            本平台提供的测评结果仅供自我了解、升学与职业规划参考，不构成医学诊断或治疗建议。
            如你正经历明显困扰，请及时联系专业心理服务机构。
          </p>
          <p>© {new Date().getFullYear()} 心测 · 职业与心理测评平台</p>
        </footer>
      </div>
    </div>
  )
}
