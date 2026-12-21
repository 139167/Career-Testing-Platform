# 上线 Runbook：Vercel + Neon

> 状态（2026-12-21）：代码、测试、CI 已就绪；Vercel 账号注册正在申诉中。  
> 申诉通过后按本文件顺序执行即可上线。

## 已完成的前置条件

- `main` 已包含全栈重构，GitHub Actions CI（typecheck + 41 项单测 + 生产构建）通过。
- 本地 62 项 HTTP 冒烟检查通过（注册、登录、草稿、部署、提交、报告审核、留言、反馈、导出、改密、限流、注销）。
- 已用 `localhost.run` 隧道对公网地址做过一轮验证：首页、`/api/health`、登录、注册、登录后的工作台都正常。
  - 该链接依赖本机在线，域名会轮换，**不是正式部署**。
- 已有 [vercel.json](../vercel.json)（香港 `hkg1` 区域）、`.github/workflows/ci.yml`、Drizzle 迁移和初始数据脚本。
- 只读线上验收脚本：`npm run verify:deploy -- https://<域名>`。

## Vercel 申诉通过后按顺序执行

### 1. 登录 Vercel CLI

```bash
npx vercel@latest login
```

按提示打开设备授权链接并 Approve（由账号所有者在浏览器完成）。然后确认：

```bash
npx vercel@latest whoami
```

> 本机网络备注：当前代理需要强制 TLS 1.2，CLI 使用 `NODE_USE_ENV_PROXY=1` 和
> `NODE_OPTIONS=--tls-max-v1.2`；同时本机沙箱里 Vercel CLI 的配置目录需使用可写的
> `XDG_*` 目录。换机器后不需要这些。

### 2. 关联项目并连接 GitHub

在仓库根目录：

```bash
npx vercel@latest link --yes --project career-testing-platform
npx vercel@latest git connect
```

- 如果项目名已被占用，换一个名字也可以。
- 确认 Vercel 项目的 Production Branch 是 `main`。
- 之后每次向 `main` push 会自动部署；也可以手动 `npx vercel@latest --prod`。

### 3. 开通 Neon 数据库

推荐用 Vercel Marketplace 的 Neon 集成（会自动把连接串写入项目环境变量）：

```bash
npx vercel@latest integration add neon --name career-testing-db -e production -e preview
```

按交互提示选择免费计划、区域选 **Singapore / `ap-southeast-1`**（与函数区域 `hkg1` 尽量近）。
如果 CLI 需要浏览器验证，打开它给出的链接完成；也可以在 Vercel 控制台：

> Project → Storage / Marketplace → Neon → Create Database → Connect to Project

集成完成后运行 `npx vercel@latest env ls`，确认能看到 `DATABASE_URL`（pooled）和
`DATABASE_URL_UNPOOLED`（direct）。如果变量名不同，进 Neon 控制台复制连接串，手动添加为：

| 变量 | 值 | 环境 |
| --- | --- | --- |
| `DATABASE_URL` | Neon pooled 连接串 | Production（Preview 可选） |
| `DATABASE_URL_UNPOOLED` | Neon direct 连接串 | Production（可选，仅给 CLI 迁移用） |
| `APP_URL` | `https://<你的 Vercel 域名>` | Production |
| `REGISTRATION_OPEN` | `true` | Production |

```bash
printf '%s' 'https://<你的 Vercel 域名>' | npx vercel@latest env add APP_URL production
printf '%s' 'true' | npx vercel@latest env add REGISTRATION_OPEN production
```

> `assertSameOrigin` 也会读取 Vercel 自动注入的 `VERCEL_PROJECT_PRODUCTION_URL` /
> `VERCEL_URL`，所以即使还没设置 `APP_URL`，同源校验也不会误伤。仍建议显式设置。

### 4. 初始化生产数据库（用 direct 连接，在本机执行）

Neon 的 pooled 连接适合应用请求；DDL 和种子数据建议走 direct。仓库里的 CLI 脚本会自动
优先使用 `DATABASE_URL_UNPOOLED`。

```bash
npx vercel@latest env pull .env.production.local --environment=production
set -a; source .env.production.local; set +a

# 先确认存在 DATABASE_URL_UNPOOLED；没有的话把 Neon 控制台的 direct 串写进 DATABASE_URL
npm run db:migrate
npm run db:seed
npm run staff -- create-staff --role developer --username <开发者用户名> --display-name <姓名> --department 平台技术部
npm run staff -- create-staff --role counselor --username <咨询师用户名> --display-name <姓名> --department 心理咨询中心
```

- 不传 `--password` 时会生成一次性随机密码并只打印一次，请立刻转存。
- `.env.production.local` 已被 gitignore，不要提交。
- 如果改了环境变量，记得确认 Vercel Production 上也已设置相同变量，而不是只写在本机文件里。

### 5. 首次部署与验收

先让代码处于 `main`（推送会触发自动部署），也可以直接：

```bash
npx vercel@latest --prod
```

然后：

```bash
# 只读检查：首页、登录页、隐私页、健康检查、安全头、匿名 401 等
npm run verify:deploy -- https://<域名>

# 加上账号登录检查（Cookie 属性、工作台、消息接口、退出）
VERIFY_USERNAME=<开发者用户名> VERIFY_PASSWORD=<密码> npm run verify:deploy -- https://<域名>
```

全部通过后再访问 `https://<域名>/api/health`，确认返回 `{"status":"ok"}`。
最后打开首页、登录开发账号，确认工作台与审计日志页面打开正常。

### 6. 上线后的收尾

- 用上面的开发者账号在「新增问卷」确认自建问卷可以创建、在「部署测评」可以分配。
- 按需设置 `REGISTRATION_OPEN=false` 暂停公开注册（面向公众时保持 `true`）。
- 设置自己的域名；Vercel 会自动签发 HTTPS 证书。
- 记住 Neon 免费套餐有存储/计算限额；在 Neon 控制台确认自动暂停/恢复策略与备份（Neon 分支）。
- 更新 `/privacy` 页面里的联系方式或补充运营主体信息（如需要）。
- 关闭本机临时预览：停止 localhost.run 隧道和本地 Next.js 进程，并删除
  `.data/preview-credentials.txt` 与相关预览账号。

## 回滚

- 应用：Vercel Dashboard → Deployments → 找到一个正常版本 → Instant Rollback；或重新
  `vercel --prod` 一个已知正常的提交。
- 数据库：Neon 控制台可创建/恢复分支（branch）；本次迁移只有一个初始迁移
  `drizzle/0000_stale_riptide.sql`，回滚前先备份/确认数据。

## 如果 Vercel 申诉没有通过

应用本身只依赖 Node 20.9+ 和 PostgreSQL，部署在别的平台不需要改业务代码：

- Render / Railway / Fly.io：设置 `DATABASE_URL` 等环境变量，Start 命令 `npm run start`，
  Build 命令 `npm run build`；数据库另开 PostgreSQL。
- 国内轻量云服务器：Docker + PostgreSQL + Caddy/Nginx 反代，`npm run build && npm run start`。
- 换平台时要同步 `APP_URL`（同源校验也会接受请求自身的 origin），并重新跑一遍
  `npm run verify:deploy`。

CI 里的 typecheck / test / build 与平台无关，换平台不需要删掉。
