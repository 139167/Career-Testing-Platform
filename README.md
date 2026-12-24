# 心测 · 职业与心理测评平台

面向自我探索、升学与职业规划的在线测评平台，支持三类角色协同：用户自助注册并完成测评，心理咨询师部署测评与审核报告，开发者查看审计日志并维护平台。

这是对原 FastAPI + SQLite + React/Vite 原型的一次**全栈重写**：

- 前后端统一为 **Next.js App Router + TypeScript**
- 数据库由本地 SQLite 迁移为 **PostgreSQL（生产环境使用 Neon）**
- 从零补上测试、权限、限流、数据导出/注销、部署与 CI 配置
- 保留原来的 **5 套量表、263 道题与全部计分规则**（含 17 道反向计分题）

> 本平台的测评结果仅供自我了解、升学与职业规划参考，**不构成医学诊断、心理治疗或就业决策依据**。

## 功能

- **用户**：注册 / 登录 / 退出、个人档案、直接开始或继续标准量表、咨询师部署的定向测评、自动保存草稿与断点续答、提交前确认、查看报告、导出排版好的 A4 PDF、信息留言、问题反馈、导出个人数据（JSON）、注销账号。
- **咨询师**：咨询工作台、向普通用户部署问卷、查看并审核报告（填写咨询建议）、在量表题库核对题目与计分口径、创建支持反向题和维度均分的自定义问卷（5 级李克特）、查看待处理反馈、回复留言。
- **开发者**：系统概览、部署 / 审核 / 新增问卷、查看审计日志、处理反馈。旧版会暴露原始用户表与留言的「数据库管理」页面已移除，改为最小化审计日志。
- **平台**：角色权限矩阵、服务端会话、登录 / 注册 / 留言 / 反馈限流、同源校验、输入校验、审计日志、隐私说明页面。

## 技术栈

| 层 | 选型 |
| --- | --- |
| Web | Next.js 15（App Router）、React 19、TypeScript |
| 数据库 | PostgreSQL（生产：Neon Serverless Postgres） |
| 数据访问 | Drizzle ORM + drizzle-kit 迁移 + postgres.js |
| 认证 | 数据库会话 + HttpOnly / SameSite=Lax Cookie，密码使用 scrypt 加盐哈希 |
| 校验 | Zod |
| 测试 | Vitest（量表计分兼容性）+ HTTP 端到端冒烟脚本 |
| 部署 | Vercel（`hkg1` 香港区域）+ GitHub 自动部署；GitHub Actions CI |

## 快速开始（本地）

需要 Node.js 22 或 25（推荐使用 `.nvmrc` 指定的 Node 25），以及 Docker（仅用于最省事地启动本地 PostgreSQL）。

```bash
cp .env.example .env.local
docker compose up -d db          # 本机 5433 端口，账号 postgres / 密码 ctp / 库 ctp
npm ci
npm run db:setup                 # 执行迁移 + 写入 5 套内置量表
npm run dev                      # http://localhost:3000
```

默认不创建任何演示账号。请用服务器端命令创建工作人员账号：

```bash
npm run staff -- create-staff --role developer --username maintainer01 --display-name 维护人员
npm run staff -- create-staff --role counselor --username teacher01 --display-name 王老师 --department 心理咨询中心
```

不传 `--password` 时会生成一次性随机密码并打印一次。普通用户请直接在网页上注册；咨询师与开发者账号不能从网页注册。

其他管理命令：

```bash
npm run staff -- list-staff
npm run staff -- set-password --username teacher01
npm run staff -- disable --username teacher01
npm run staff -- enable --username teacher01
```

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串；Vercel 上填写 Neon 的 **pooled** 连接串 |
| `APP_URL` | 对外访问地址，用于同源校验；Vercel 上填 `https://<你的域名>` |
| `REGISTRATION_OPEN` | `true` 开放自助注册；`false` 关闭（默认开放） |
| `SEED_DEV_USERNAME` / `SEED_DEV_PASSWORD` | 可选，`db:seed` 时顺便创建开发者账号 |
| `SEED_COUNSELOR_USERNAME` / `SEED_COUNSELOR_PASSWORD` | 可选，`db:seed` 时顺便创建咨询师账号 |

`.env.local` 已被 git 忽略，不要把真实密钥提交到仓库。

## 内置量表

题目最初整理自 5 份本地参考 PDF；这些原始文件位于 `Test Reference/`，已加入 `.gitignore`，只保留在作者本机，不随 GitHub 仓库分发。可公开的题目与维度映射在 `src/lib/assessments/data.json`，计分逻辑在 `src/lib/assessments/engine.ts`。

| code | 量表 | 题量 | 计分方式 |
| --- | --- | --- | --- |
| `career_maturity` | 职业成熟度量表 | 51 | 5 级计分，8 个维度，17 道反向题，总体取维度均值；≥3 为「较成熟」 |
| `career_values` | 职业价值倾向测量 | 41 | 1–10 分，8 类职业锚维度均值，取前 3 |
| `study_choice` | 升学选择测验 | 45 | A/B/△，命中范畴各计 2 / 2 / 双方各 1 分；10 个兴趣范畴，阈值 10 / 13 |
| `holland_interest` | 职业兴趣测量 | 66 | 是非题，按 RIASEC 六型计数，输出前三兴趣代码 |
| `personality_type` | 职业人格类型测量 | 60 | 二选一，按 E/I、S/N、T/F、J/P 四轴计票，输出四字母类型 |

计分代码是对原 Python 引擎的忠实移植：`src/lib/assessments/engine.test.ts` 会拿 35 组由旧引擎生成的快照（golden vectors）逐一比对分数、等级、维度、摘要与图表数据，保证结果一致。内置量表按数据库中保存的题目维度与反向标记计分，不再依赖题目排列位置。

自定义问卷同样使用 5 级李克特选项。题目可按 `题干 | 维度 | 反向` 的格式录入；计分时先转换反向题，再计算各维度均分，避免题量更多的维度仅凭题目数量占优。通用问卷没有常模，适合作为讨论和行动起点，不等同于标准量表。

## 测试与验证

```bash
npm run typecheck      # TypeScript 严格检查
npm test               # Vitest：量表计分兼容性、种子数据计数、密码哈希等
npm run build          # 生产构建
npm run smoke          # 见下：需要本地数据库 + 已启动的 npm run dev
```

`npm run smoke` 会向 `http://localhost:3000` 发起真实的 HTTP 请求，覆盖注册/登录、Cookie 属性、草稿保存与恢复、部署任务、完整提交、重复提交拒绝、报告与咨询师建议、留言、反馈、导出、改密、限流、注销及级联删除，最后清理自己创建的账号。它只在 localhost 运行（需要时用 `SMOKE_ALLOW_REMOTE=1` 覆盖）。

部署到公网后，可以用只读验收脚本检查线上地址（设置 `VERIFY_USERNAME` / `VERIFY_PASSWORD` 后会额外验证登录与工作台，不会写入业务数据）：

```bash
npm run verify:deploy -- https://<域名>
VERIFY_USERNAME=<账号> VERIFY_PASSWORD=<密码> npm run verify:deploy -- https://<域名>
```

## 部署到公网（Vercel + Neon）

GitHub Pages 只能托管静态文件，不能运行本项目的 API 与数据库；正确方式是**代码放 GitHub，托管平台从 GitHub 自动部署**。

> 逐步操作顺序、检查清单与回滚方式见 [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)；
> Vercel 申诉期间的备选平台（Railway / Render / 国内服务器）见
> [docs/ALTERNATIVES.md](docs/ALTERNATIVES.md)。

1. **创建 Neon 数据库**：可以在 Vercel Marketplace 安装 Neon 集成（推荐，会自动把连接串写进项目环境变量），也可以在 [Neon](https://neon.tech) 新建项目，区域选离香港用户较近的 Singapore。应用使用带 `-pooler` 的 **pooled** 连接串。
2. **初始化生产数据库**（在本机执行，连接串只用于这一次命令）。迁移 / 种子 / 账号管理属于一次性管理操作，建议使用 Neon 的 **direct（不带 `-pooler`）** 连接串：Neon 集成通常会在环境变量里同时提供 `DATABASE_URL_UNPOOLED`，本仓库的 CLI 脚本会自动优先使用它。

   ```bash
   DATABASE_URL='postgresql://...<direct-host>...neon.tech/...' npm run db:migrate
   DATABASE_URL='postgresql://...<direct-host>...neon.tech/...' npm run db:seed
   DATABASE_URL='postgresql://...<direct-host>...neon.tech/...' npm run staff -- create-staff \
     --role developer --username <你的开发者用户名> --display-name <姓名> --department 平台技术部
   ```

   建议再用同样的命令创建一位咨询师账号。迁移脚本使用的数据库用户需要有 DDL 权限。
3. **导入 Vercel**：在 [Vercel](https://vercel.com) 用 GitHub 账号登录 → Add New Project → 选择这个仓库。框架会自动识别为 Next.js。
4. **配置环境变量**（Production；Preview 可按需配置）：
   - `DATABASE_URL` = Neon pooled 连接串
   - `APP_URL` = `https://<你的 Vercel 域名>`（例如 `https://career-testing-platform.vercel.app`）
   - `REGISTRATION_OPEN` = `true`
5. 点击 Deploy。之后每次 push 到 `main` 都会自动重新部署。
6. 打开 `https://<域名>/api/health` 确认返回 `{"status":"ok"}`，再运行 `npm run verify:deploy -- https://<域名>` 做完整验收，并用服务器端创建的账号登录。

`vercel.json` 已把函数区域设为香港 `hkg1`（Hobby 套餐只允许单区域）。数据库请尽量选同一区域（如 Neon 的 Singapore / `ap-southeast-1`）。GitHub Actions 的 CI 在 `.github/workflows/ci.yml`，会跑 typecheck、单测和生产构建。

> 中国大陆网络访问 Vercel / Neon 可能不稳定。如果面向大陆用户且访问体验重要，建议换用国内轻量云服务器 + Docker + PostgreSQL（代码无需改动，改 `DATABASE_URL` 即可），并为域名完成 ICP 备案。

## 目录结构

```text
src/
  app/
    page.tsx                     # 落地页
    login/ register/ privacy/    # 登录、注册、隐私说明
    app/                         # 登录后的工作台（按角色渲染导航）
      page.tsx                   # 仪表盘
      tests/ [id]/               # 测评列表与答题页
      reports/ [id]/             # 报告列表、报告详情与 A4 PDF 输出
      profile/                   # 档案、改密、导出、注销
      messages/ feedback/        # 留言与反馈
      deploy/                    # 部署测评（咨询师 / 开发者）
      questionnaires/            # 量表题库、题目与计分口径
      questionnaires/new/        # 新建自定义问卷（维度、反向题）
      audit/                     # 审计日志（开发者）
    api/                         # 所有写操作与健康检查的 Route Handlers
  components/                    # 客户端交互组件（答题、表单、侧栏等）
  lib/
    assessments/                 # 量表数据、计分引擎、golden 快照测试
    auth/                        # 权限矩阵、密码哈希、会话
    db/                          # Drizzle schema 与连接
    data.ts                      # 服务端查询
    submissions.ts               # 草稿 / 提交 / 计分 / 报告事务
    validation.ts                # Zod 请求校验
  scripts/                       # migrate / seed / staff / smoke
drizzle/                         # 由 drizzle-kit 生成的 SQL 迁移
Test Reference/                  # 本地参考 PDF（已忽略，不进入 Git）
compose.yaml                     # 本地 PostgreSQL
vercel.json                      # Vercel 区域配置
```

## 安全与隐私设计

- 旧版的 `dev` / `counselor` / `user` 三个 `123456` 演示账号不会再被创建；工作人员账号只能通过服务器端命令创建与管理。
- 密码使用 Node `crypto.scrypt`（N=16384, r=8, p=1）加盐哈希；新密码至少 10 位。修改密码后所有旧会话失效并重新签发当前会话。
- 会话令牌是 32 字节随机值；数据库只存它的 SHA-256 摘要。Cookie 为 `HttpOnly`、`SameSite=Lax`，生产环境为 `Secure`，有效期 14 天。
- 登录（IP + 账号）、注册、留言、反馈都有数据库-backed 的固定窗口限流，跨 Serverless 实例生效；登录失败信息不区分账号是否存在。
- 所有写接口校验请求来源（Origin），并使用 Zod 做输入校验；SQL 全部参数化（Drizzle / postgres.js 模板）。
- 角色权限矩阵与旧版一致：普通用户不能部署、不能审核报告；咨询师不能代用户提交；开发者可看审计日志。
- 关键操作写入 `audit_logs`；开发者页面只展示审计信息，不再提供原始用户表 / 档案 / 留言的样例浏览。
- 隐私说明页（`/privacy`）说明收集范围与用途；用户可下载自己的完整 JSON 数据、修改档案、注销账号（级联删除作答、报告、反馈、留言）。
- 已移除旧版把会话 token 存在 `localStorage` 的做法，改用 `HttpOnly` Cookie。

仍需要注意 / 未内建的部分：没有邮箱验证、找回密码或 MFA 流程；没有接入邮件 / 短信服务；没有对象存储（平台不存文件）；没有额外的 WAF / 风控或第三方监控。面向真实公众使用前，建议补上邮箱验证与密码重置、备份策略（Neon 自带历史分支）、域名和隐私联系方式，并按当地法律确认合规要求。

## 关于旧数据

旧版 FastAPI + SQLite + React/Vite 代码已经从仓库工作树中移除（仍可在 git 历史中查看）。本机旧的 SQLite 备份在 `.data/legacy/app.sqlite3`（已被 git 忽略）；其中包含旧版演示账号与本地测试数据，**不会**自动导入新的公共数据库，以免把弱密码演示账号和未经同意的个人数据带到线上。如需使用旧数据，请写一次性迁移脚本，并先清理默认账号与个人信息。

## License

Apache-2.0，见 [LICENSE](LICENSE)。
