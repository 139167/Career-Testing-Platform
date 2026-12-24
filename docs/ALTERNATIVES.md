# Vercel 之外的备选部署方案

应用支持 Node.js 22 或 25，并依赖 PostgreSQL；部署到其它平台不需要改业务代码。  
（Railway 免费额度、Render 免费数据库期限等信息可能变化，注册前以平台页面为准。）

| 方案 | 成本 / 额度（2026-12 查） | 适合度与注意 |
| --- | --- | --- |
| **Railway（推荐，最接近 Vercel 的体验）** | Free 计划每月 $5 usage credits，不要信用卡，服务空闲会休眠 | 一个项目里直接加 PostgreSQL；GitHub 部署 + 自动域名。Steps 见下 |
| Render | Free web service 15 分钟无访问休眠，冷启动约 1 分钟；Free Postgres 30 天后过期 | 便宜但免费数据库不是长期方案；正式使用建议 Neon（付费/新账号）或付费 Postgres |
| Netlify | Free 计划有每月 credits；支持 Next.js App Router | 需要另配 Postgres（Neon 等）；Next.js 运行时细节以平台文档为准 |
| 国内轻量云服务器 | 付费（约几十元/月），可长期在线 | 大陆访问最稳；域名要 ICP 备案；可用 Docker Compose + Caddy |
| Cloudflare Workers / Pages | 免费额度大 | 后端要改写成 Worker，D1 与现有 PostgreSQL Drizzle 迁移不兼容，工作量大 |
| GitHub Pages + Supabase | 免费 | GitHub Pages 只能放静态前端，登录/数据库/接口要改成 Supabase 客户端直连，需写 RLS，等于二次改造；不适合现在临时切换 |
| localhost.run 隧道 | 免费、临时 | 只用于演示；本机关机/隧道重连就失效，域名会轮换，不能算正式上线 |

## Railway 部署步骤（推荐备选）

1. 用 GitHub 登录 **https://railway.com**，New Project → Deploy from GitHub repo → 选 `139167/Career-Testing-Platform`，分支 `main`。
2. 在同一个项目里 New → Database → **PostgreSQL**。
3. 打开 web service 的 Variables：
   - `DATABASE_URL` → 通过 "Add Reference" 引用 Postgres 的 `DATABASE_URL`（Railway 内部连接串）
   - `APP_URL` →  Railway 生成的公网地址（先部署一次，拿到地址后再补也可以；同源校验会接受请求自身 origin）
   - `REGISTRATION_OPEN` → `true`
4. Settings / Deploy：Build Command `npm run build`，Start Command `npm run start`，Healthcheck Path `/api/health`。
   （Railway 通常会自动识别 Next.js；若默认启动命令不对，手动改成上面的命令。）
5. 初始化数据库：在 Railway 的 Postgres → Connect → Public Network 复制**公网**连接串，在本机执行：

   ```bash
   export DATABASE_URL='postgresql://...@...railway.app:.../railway'
   npm run db:migrate
   npm run db:seed
   npm run staff -- create-staff --role developer --username <开发者> --display-name <姓名> --department 平台技术部
   npm run staff -- create-staff --role counselor --username <咨询师> --display-name <姓名> --department 心理咨询中心
   ```

   Railway 不提供 `DATABASE_URL_UNPOOLED`，`DATABASE_URL` 用公网连接串即可（只用于这一次命令）。
6. 部署后验收：

   ```bash
   npm run verify:deploy -- https://<railway-域名>
   VERIFY_USERNAME=<开发者> VERIFY_PASSWORD=<密码> npm run verify:deploy -- https://<railway-域名>
   ```

7. 如要自动部署：Railway 的 GitHub 连接默认在 push 到关联分支时重新部署；以项目设置里的
   "Autodeploy" 开关为准。

## Render 注意

- `render.yaml` / Build `npm run build` / Start `npm run start` 同样可用；但它的 **Free Postgres 30 天后过期**，不建议把它当作长期公共服务的数据库。
- 如果愿意用 Neon 数据库，Render 只负责 Web Service 也可以：把 `DATABASE_URL` 指向 Neon pooled 串，`APP_URL` 设为 Render 域名。

## 不影响任何方案的事实

- 迁移、种子、工作人员账号创建都是通过 `.env`/环境变量里的 `DATABASE_URL` 完成的；应用运行时只需要 pooled `DATABASE_URL`。
- 上线后都可以用 `npm run verify:deploy -- <公网地址>` 验证。
- 当前 Vercel 申诉不需要撤销；无论最终用 Railway 还是 Vercel，代码相同。
