import Link from 'next/link'

export const metadata = { title: '隐私说明' }

export default function PrivacyPage() {
  return (
    <div className="landing">
      <div className="landing-inner" style={{ maxWidth: 860 }}>
        <header className="landing-nav">
          <Link className="brand" href="/">
            <span className="brand-mark">心</span>
            <span>
              <span className="brand-name">心测</span>
              <span className="brand-sub">职业与心理测评平台</span>
            </span>
          </Link>
          <Link className="btn btn-secondary btn-sm" href="/">
            返回首页
          </Link>
        </header>

        <article className="panel" style={{ padding: '36px 40px' }}>
          <p className="eyebrow">生效日期：2026 年 12 月 21 日</p>
          <h1 style={{ fontSize: 30 }}>隐私说明与使用说明</h1>
          <p className="muted">
            我们重视你的个人信息与测评结果。这份说明用尽量简单的语言解释我们收集什么、怎么使用，以及你可以做什么。
          </p>

          <hr className="divider" />

          <h2>一、我们收集哪些信息</h2>
          <ul>
            <li>
              <strong>账号信息</strong>：用户名、显示称呼、密码（以加盐哈希形式保存，不保存明文）、角色与部门。
            </li>
            <li>
              <strong>个人档案（选填）</strong>：年龄段、性别、学段、学校、兴趣方向、测评目标、电话、邮箱与紧急联系人。你可以不填。
            </li>
            <li>
              <strong>测评数据</strong>：你的作答、草稿、得分、维度结果以及据此生成的报告。
            </li>
            <li>
              <strong>沟通信息</strong>：你在信息留言、问题反馈中提交的内容。
            </li>
            <li>
              <strong>安全与审计信息</strong>：登录会话、操作记录（如提交测评、审核报告）以及用于防止撞库的限流记录（IP 仅以摘要形式参与记录）。
            </li>
          </ul>

          <h2>二、我们如何使用这些信息</h2>
          <ul>
            <li>完成登录认证与账号管理；</li>
            <li>按内置量表规则计分、生成报告，并让授权的咨询师提供咨询建议；</li>
            <li>响应你的留言、反馈与数据权利请求；</li>
            <li>维护平台安全、排查故障与审计操作。</li>
          </ul>
          <p>我们不会将你的个人信息出售给第三方，也不会把测评结果用于精准广告。</p>

          <h2>三、存储与第三方服务</h2>
          <p>
            数据保存在平台的 PostgreSQL 数据库中。平台可能使用第三方云托管与数据库服务（例如
            Vercel、Neon）来提供服务器托管与数据存储；这些服务商在其服务范围内处理数据。数据传输使用 HTTPS。
            除法律要求或你明确同意外，我们不会向其他第三方披露你的可识别个人信息。
          </p>

          <h2>四、保留期限与删除</h2>
          <p>
            账号与测评数据在你使用平台期间保留。你可以在「个人档案」页面注销账号；注销后，你的账号、档案、作答、报告、
            反馈与留言会随账号一并删除（审计日志中的操作记录可能保留，但不再包含可直接识别你身份的信息）。
          </p>

          <h2>五、你的权利</h2>
          <ul>
            <li>在「个人档案」查看和更正你的档案；</li>
            <li>通过「导出我的数据」下载一份 JSON 报告，包含账号、档案、测评作答、报告、反馈与留言；</li>
            <li>通过「注销账号」删除账号与个人数据；</li>
            <li>通过站内信息留言联系我们，提出查询、更正或删除请求。</li>
          </ul>

          <h2>六、未成年人</h2>
          <p>
            未满 18 周岁的用户请在监护人阅读并同意本说明后使用。若发现未经监护人同意收集了未成年人信息，
            请通过站内留言联系，我们会尽快处理。
          </p>

          <h2>七、测评的性质与边界</h2>
          <p>
            <strong>测评结果仅供自我了解、升学与职业规划参考，不构成医学诊断、心理治疗或就业决策依据。</strong>
            量表题目整理自仓库内的参考 PDF，用于教学与原型探索。若你正经历明显困扰，请及时寻求具备资质的专业帮助。
          </p>

          <h2>八、联系我们</h2>
          <p>
            登录后可通过「信息留言」向平台工作人员咨询；账号相关问题也可通过平台内反馈渠道提交。
            我们会尽快查看并回复。
          </p>

          <hr className="divider" />
          <p className="small muted">
            如本说明发生重要变化，我们会在平台内显著位置提示。继续使用即表示你已阅读更新后的说明。
          </p>
        </article>
      </div>
    </div>
  )
}
