# Career-Testing-Platform

[English](README.md) | **简体中文**

**在线心理与职业测评平台** · Online psychological and career assessment prototype
FastAPI + SQLite 服务与 React + Vite 单页前端，仅面向本机运行

[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)](#7-快速开始)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.116%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![License](https://img.shields.io/badge/License-Apache_2.0-yellow.svg)](LICENSE)

> **项目类型**：在线测评平台本地原型；非临床、非诊断工具
>
> **作者**：仓库未记录（无作者字段，也无 `CITATION.cff`）
>
> **技术栈**：Python 3.9+ · FastAPI 0.116+ · SQLite（WAL） · React 19 · Vite 8
>
> **参考量表**：`Test Reference/` 下 5 份 PDF，数字化结果在 `backend/assessments/assessment_data.json`

本仓库是一个可运行的三角色测评平台本地原型：FastAPI + SQLite 服务、从 `Test Reference/` 转录的 5 个心理测量量表，以及 React 单页前端。读者可以启动两个进程、把量表部署给指定用户、借助可断点续答的草稿完成作答，并打印生成的报告。

---

## 目录

- [1. 背景与目标](#1-背景与目标)
- [2. 设计概览](#2-设计概览)
- [3. 量表清单与已验证能力](#3-量表清单与已验证能力)
- [4. 仓库结构](#4-仓库结构)
- [5. 代码结构](#5-代码结构)
- [6. 接口与配置](#6-接口与配置)
- [7. 快速开始](#7-快速开始)
- [8. 平台使用](#8-平台使用)
- [9. 代码与文档对应关系](#9-代码与文档对应关系)
- [10. 部署与安全](#10-部署与安全)
- [11. 局限与后续工作](#11-局限与后续工作)
- [12. 许可与致谢](#12-许可与致谢)

---

## 1. 背景与目标

职业与人格量表仍以 PDF 形式分发、靠人工计分。小型咨询团队需要把量表发给指定学生、查看谁已完成、用一致的方式计算维度分，并交付可读报告，而不必采购或运维一整套测评 SaaS。这个原型要回答四个问题：

1. 一份纸质量表有多大比例能装进同一套 `questionnaires → questions → options` 数据模型，而不必为每个量表写代码？
2. 三种角色能否共用一套 API 和一张权限表，同时把工作人员账号完全挡在网页之外？
3. 一次 60 题的作答会话能否在刷新后不丢答案、也不产生重复提交？
4. 对保存联系方式和测评结果的本地原型来说，诚实的最低安全与告知底线是什么？

量表经过转录，但未做心理测量学验证，平台不附带常模或诊断结论。第 2–3 节说明已实现内容，第 10 节说明联网部署前必须改动什么，第 11 节说明缺什么。

## 2. 设计概览

| 组件 | 设计 |
|---|---|
| **后端与存储** | 单个 FastAPI 模块（`backend/app/main.py`，1,370 行）承载 schema、鉴权、权限、路由、种子和业务逻辑；单个 SQLite 文件，13 张表，`foreign_keys = ON`、WAL、5 秒 busy timeout；无 ORM、无迁移框架 |
| **前端** | React 19 + Vite 8 单页应用（`frontend/src/main.jsx`，998 行），`lucide-react` 图标，466 行样式；桌面布局（`min-width: 1180px`） |
| **角色与账号** | `user` / `counselor` / `developer`，权限集固定为 7 / 11 / 14；用户在网页自助注册，工作人员账号只能由服务器端 `backend/manage_accounts.py` 创建 |
| **量表数据与评分** | `assessment_data.json` 中的 5 个量表 / 263 题写入共用问卷表；按 `questionnaires.code` 分发到对应评分规则，5 套专用规则加 1 套通用回退 |
| **报告与草稿** | `report_data_json` 保存维度、前三项、行动建议和图表；`response_drafts` 按用户、任务与问卷 upsert 答案，提交后清除 |
| **沟通、审计、种子** | 定向或广播留言；三级严重度、三态故障反馈；追加式 `audit_logs`；种子按 `code` 幂等 |

角色边界落在服务端而非界面：`/api/auth/register` 写入字面量 `'user'`，唯一能创建 `counselor` 或 `developer` 的代码路径是运维在服务器上执行的 `backend/manage_accounts.py`。系统没有修改角色的接口、没有建号页面，也没有把网页注册账号提升为工作人员的任何入口。

问卷内容是数据，只有评分公式是代码。通过 `POST /api/questionnaires` 新建的问卷复用同样三张表，并走 3.2 的通用规则，因此 schema 不随量表变化。界面文案以中文为主，仅少量英文眉标。

## 3. 量表清单与已验证能力

**本文档没有运行任何基准测试、压力测试、信度研究或临床验证，仓库中也不存在这类测量。** 下文所有数字均重新统计自 `backend/assessments/assessment_data.json` 与 `backend/assessments/engine.py`，未沿用旧 README 的计数。

### 3.1 量表清单

| 量表 `code` | 名称 | 参考 PDF | 题数 | 维度 | 作答方式 | 反向题 |
|---|---|---|---:|---:|---|---:|
| `career_maturity` | 职业成熟度量表 | `Test Reference/职业成熟度量表.pdf` | 51 | 8 | 5 级 Likert，1–5 | 17 |
| `career_values` | 职业价值倾向测量 | `Test Reference/价值观.pdf` | 41 | 8 | 1–10 | 0 |
| `study_choice` | 升学选择测验 | `Test Reference/升学选择测验.pdf` | 45 | 10 | A / B / △ | 0 |
| `holland_interest` | 职业兴趣测量 | `Test Reference/兴趣.pdf` | 66 | 6 | A. 是 / B. 否 | 0 |
| `personality_type` | 职业人格类型测量 | `Test Reference/人格类型.pdf` | 60 | 4 组轴 | A / B | 0 |
| **合计** | 5 个量表 | 5 份 PDF | **263** | **40 个计分键** | — | **17** |

40 个计分键为 8 + 8 + 10 + 6 + 8（`personality_type` 的 4 组轴展开为 8 个极计分）。全新数据库上参考量表 ID 为 4–8，因为先写入 3 份演示问卷（ID 1–3，`code = NULL`，共 14 题）。

### 3.2 维度划分与评分规则

| 量表 | 维度分 | 等级规则 |
|---|---|---|
| `career_maturity` | 每个维度取 6–7 题均值（信息应用、职业认知、自我认知、个人调适、职业态度各 6 题；价值观念、职业选择、条件评估各 7 题），保留 2 位小数 | 8 个维度均值的平均，保留 2 位；≥ 3.00 为 `较成熟`，否则 `欠成熟`；建议列出低于 3 的维度 |
| `career_values` | 1–10 作答，每个维度取 5–6 题均值：技术/职能型、管理型、自主/独立型、安全/稳定型（6 题）、服务型、挑战型、生活型、创造型（各 5 题） | `score` 与 `level` 取最高均值及其维度名；前三项写入建议 |
| `study_choice` | 选 A 给该对第一范畴 +2，选 B 给第二范畴 +2，选 △ 两者各 +1；始终输出 10 个范畴总分 | ≥ 13 为 `特别感兴趣`，≥ 10 为 `感兴趣`，否则 `兴趣待探索`；`score` 为最高总分 |
| `holland_interest` | 选择 `A. 是` 记 1 分，6 个 RIASEC 维度各 11 题 | 前三维度组成三字母代码（`RIA` 格式）；`level` 为该代码，`score` 为最高分 |
| `personality_type` | 4 组轴各 15 题，选 A/B 各计 1 分，共 8 个极计分 | 每组取多数（平票取 E、S、T、J），得四字母类型；`level` 为类型，`score` 为最大极计分 |

- **反向计分**仅存在于 `career_maturity`：51 题中 17 题以负索引保存，按 `6 - raw` 计分以保持 1–5 分。题号为 12、16、19、28、29、34、35、36、38、39、44、45、46、47、48、49、51。
- **无常模。** 所有分数都是原始均值或计数；3.00、10、13 三个阈值和 0.8 / 0.6 的通用比例都是 `engine.py` 与 `main.py` 中的手写常量。排序稳定，平票按声明顺序决定。
- **通用回退**：无 `code` 的问卷按 `total = 选项分值之和` 对 `max = 5 × 题数` 计分，比例 ≥ 0.8 → `优势明显`，≥ 0.6 → `发展良好`，否则 `需要支持`；每题一个维度（`维度1…维度N`）。

### 3.3 已实现能力

| 能力 | 代码 | 已验证行为 |
|---|---|---|
| 自助注册与工作人员建号 | `POST /api/auth/register`；`manage_accounts.py` | 注册强制 `role = 'user'`，必须同意隐私说明，密码 6–128 位、账号 3–64 位；CLI 只接受工作人员角色，重置密码或停用时删除该账号全部会话 |
| 任务部署与作答 | `POST /api/assignments`；`QuestionnaireRunner`；`GET`/`PUT /api/response-drafts` | 工作人员选择量表与用户并可设截止日期；用户只看到自己的任务；单题分页、进度条、题号跳转、未答提醒，500 ms 防抖自动保存答案、当前题号与同意标记 |
| 提交与评分 | `POST /api/responses` | 要求全部作答并校验选项；已完成任务再次提交返回 409；删除对应草稿；报告以 `generated` 生成 |
| 报告与打印 | `GET /api/reports`；`GET /api/reports/{id}/print` | 审核写入 `reviewed`、`reviewed_at`、`counselor_note`；打印页为自包含 HTML，含 `R%06d`、非诊断声明、维度条与 `window.print()` |
| 留言与故障反馈 | `/api/messages`；`/api/feedback` | 定向（`receiver_id`）或广播（`NULL`）；严重度低 / 中 / 高；状态待处理 / 处理中 / 已解决 |
| 审计与数据库浏览 | `log_audit()`；`GET /api/admin/tables` | `main.py` 中 12 处审计调用，CLI 另有 3 处（actor 为 `NULL`）；开发者可浏览 13 张表中的 9 张，每张最新 6 行，且移除 `password_hash` 与 `token` |

### 3.4 报告结构

`engine.report_payload()` 生成下列对象；API 原样存入 `reports.report_data_json`，并在 `GET /api/reports` 中合并返回。

```jsonc
{"score": 0, "level": "…",
 "dimensions": {"维度名": 0},                        // 保留声明顺序
 "summary": "…", "recommendation": "…",
 "top_dimensions": [["维度名", 0]],                  // 前三项，[名称, 分数]
 "dimension_descriptions": {},                       // 仅 career_values 填充（8 条）
 "actions": ["…", "…", "…"],                          // 固定 3 条
 "chart": [{"label": "维度名", "value": 0}]}
```

`dimension_descriptions` 只有 `career_values` 会填充；`personality_type` 把类型描述放进 `recommendation`。打印页没有服务端 PDF 步骤。

## 4. 仓库结构

```
Career-Testing-Platform/
├── README.md                        英文（本文件）
├── README.zh-CN.md                  中文
├── LICENSE                          Apache License 2.0
├── .gitignore                       忽略 backend/data/、node_modules/、.venv/、dist/
├── Test Reference/                  源 PDF，运行时不解析
│   ├── 人格类型.pdf
│   ├── 价值观.pdf
│   ├── 兴趣.pdf
│   ├── 升学选择测验.pdf
│   └── 职业成熟度量表.pdf
├── backend/
│   ├── app/
│   │   └── main.py                  FastAPI 应用、schema、种子、鉴权、路由（1,370 行）
│   ├── assessments/
│   │   ├── __init__.py              空包标记
│   │   ├── assessment_data.json     263 题、维度索引表、范畴映射
│   │   └── engine.py                评分规则与打印版报告 HTML
│   ├── manage_accounts.py           服务器端工作人员账号 CLI
│   ├── requirements.txt             Python 依赖
│   └── data/                        首次启动创建，已加入 .gitignore
│       └── app.sqlite3              运行期 SQLite 数据库
└── frontend/
    ├── index.html                   Vite 入口（#root）
    ├── package.json                 dev / build / preview 脚本
    ├── package-lock.json            锁定的 JavaScript 版本
    └── src/
        ├── main.jsx                 React 单页应用（998 行）
        └── styles.css               OA 风格布局，仅桌面（466 行）
```

全新克隆中不存在 `backend/data/`，它在首次启动时创建。仓库中没有 `docs/`、测试目录、CI 配置或 `vite.config.js`。

## 5. 代码结构

### 5.1 分层

| 层 | 文件 | 职责 |
|---|---|---|
| **HTTP 与业务** | `backend/app/main.py` | Pydantic 模型、27 条路由、权限依赖、评分分发、种子、审计 |
| **持久化** | `backend/app/main.py`（`db()`、`create_schema()`） | 每请求一个连接、13 张表、PRAGMA、增量列迁移 |
| **量表内容** | `backend/assessments/assessment_data.json` | 263 题、8 个顶层结构、反向题负索引、45 对范畴映射 |
| **评分与报告** | `backend/assessments/engine.py` | `build_assessments()`、5 个评分分支、`report_payload()`、`printable_report_html()` |
| **CLI 与前端** | `backend/manage_accounts.py`；`frontend/src/main.jsx`、`frontend/src/styles.css` | 工作人员账号操作；登录、角色页签、作答器、报告卡、留言、反馈、数据库浏览 |
| **运行期数据** | `backend/data/app.sqlite3` | 自动生成、被 git 忽略、删除后可由种子重建 |

### 5.2 数据流

```mermaid
flowchart LR
    SPA[React 单页：登录、作答、报告] --> API[FastAPI 路由 + 权限守卫]
    API --> DB[(SQLite：用户、量表、草稿、作答、报告)]
    API --> COMMS[(留言、反馈、审计日志)]
    DATA[assessment_data.json] --> ENGINE[engine.py：评分 + 报告负载]
    API --> ENGINE --> DB
```

### 5.3 核心模块

| 文件 | 说明 |
|---|---|
| `backend/app/main.py` | `ROLE_PERMISSIONS`；`db()`（FK/WAL/busy timeout）；`hash_password()` / `verify_password()`；`get_current_user()`；`require_permission()`；`seed_if_empty()`；`seed_reference_assessments()`；`calculate_score()`；`log_audit()`；`admin_tables()` |
| `backend/assessments/engine.py` | 导入时构建 `ASSESSMENTS`；`score_assessment()` 5 个分支；反向计分 `6 - raw`；`report_payload()`；`printable_report_html()` |
| `backend/assessments/assessment_data.json` | `career_maturity_questions`（51）、`career_maturity_dims`（8）、`values_questions`（41）、`values_dims`（8）、`study_pairs`（45）、`study_category_map`（45）、`interest_items`（66）、`mbti_items`（60） |
| `backend/manage_accounts.py` | argparse CLI；`STAFF_ROLES = {developer, counselor}`；交互式两次输入密码，最少 8 位 |
| `frontend/src/main.jsx` | `API_BASE` 取自 `VITE_API_BASE`；`roleTabs`；`Login`；`QuestionnaireRunner`（草稿 500 ms 防抖）；`ReportList`；`openPrintableReport` |
| `frontend/src/styles.css` | 登录页、侧栏、卡片、表格、报告条；`body { min-width: 1180px }` |

## 6. 接口与配置

### 6.1 HTTP 接口（27 条）

| 分组 | 路由 | 守卫 |
|---|---|---|
| 系统与登录 | `GET /api/health`<br>`POST /api/auth/login`<br>`POST /api/auth/register`<br>`POST /api/auth/logout`<br>`GET /api/auth/me` | health、login、register 免鉴权；logout、me 需会话 |
| 个人档案 | `GET /api/profile`<br>`PUT /api/profile`<br>`POST /api/profile/password` | 会话 |
| 工作台与用户 | `GET /api/dashboard`<br>`GET /api/users?role=` | `dashboard:read`<br>`assignments:read` |
| 问卷 | `GET /api/questionnaires`<br>`GET /api/questionnaires/{id}`<br>`POST /api/questionnaires` | `questionnaires:read`<br>`questionnaires:read`<br>`questionnaires:write` |
| 任务 | `GET /api/assignments`<br>`POST /api/assignments` | 用户 `questionnaires:read`，工作人员 `assignments:read`<br>`assignments:write` |
| 草稿与作答 | `GET /api/response-drafts`<br>`PUT /api/response-drafts`<br>`POST /api/responses` | `responses:write` |
| 报告 | `GET /api/reports`<br>`GET /api/reports/{id}/print`<br>`POST /api/reports/prescription` | `reports:read`<br>`reports:read`<br>`reports:write` |
| 留言与反馈 | `GET`/`POST /api/messages`<br>`GET`/`POST /api/feedback`<br>`POST /api/feedback/status` | `messages:read`/`write`；`feedback:write`（本人）或 `feedback:read`（全部）；状态写入需 `feedback:read` |
| 管理 | `GET /api/admin/tables` | `admin:read` |

除打印路由外均返回 JSON；错误形如 `{"detail": "..."}`，文案取自源码中的中文。

### 6.2 角色与权限

| 角色 | 创建方式 | 权限 | 数据范围 |
|---|---|---|---|
| `user` | 仅网页自助注册 | 7 项：`dashboard:read`、`questionnaires:read`、`responses:write`、`reports:read`、`messages:read`、`messages:write`、`feedback:write` | 自己的任务、草稿、作答、报告、档案、故障反馈；广播留言 |
| `counselor` | `manage_accounts.py create-staff` | 11 项：用户权限集加 `assignments:read`、`assignments:write`、`questionnaires:write`、`reports:write`、`feedback:read` | 全部用户、任务、报告与反馈；不能提交作答 |
| `developer` | `manage_accounts.py create-staff` | 14 项：咨询师权限集加 `responses:write`、`admin:read`、`audit:read` | 上述全部，另加数据库浏览；可为调试提交作答 |

`audit:read` 已声明但没有任何路由要求，`audit_logs` 只能通过 `admin:read` 守卫的表浏览器查看。`GET /api/assignments` 与 `GET /api/feedback` 在处理器内部按角色分支，而非走固定权限。

### 6.3 凭据、会话与配置

| 配置 | 值 |
|---|---|
| 密码哈希 | PBKDF2-HMAC-SHA256，210,000 次迭代，16 字节随机盐，编码为 `pbkdf2_sha256$210000$<salt>$<digest>`（`main.py:22`、`main.py:195`） |
| 会话令牌 | `secrets.token_urlsafe(32)`，原样存为 `sessions.token`（主键），以 `Authorization: Bearer <token>` 发送，前端存于 `localStorage` 键 `ctp-session`（`main.py:799`、`main.jsx:978`） |
| 会话过期 | 存在 `expires_at` 列，但从不写入也不校验（`main.py:279`） |
| 数据库 | `backend/data/app.sqlite3`；13 张表（`users`、`sessions`、`user_profiles`、`questionnaires`、`questions`、`options`、`assignments`、`responses`、`response_drafts`、`reports`、`messages`、`feedback`、`audit_logs`）；`foreign_keys = ON`、`journal_mode = WAL`、`busy_timeout = 5000`（`main.py:173-180`） |
| CORS | 仅 `http://localhost:5173` 与 `http://127.0.0.1:5173`（`main.py:72`） |
| API 地址 / 端口 | `VITE_API_BASE`，默认 `http://127.0.0.1:8000`（`main.jsx:23`）；uvicorn 监听 8000，`PORT` 仅由 `python3 app/main.py` 读取（`main.py:1366`） |
| 输入限制 | 登录密码 ≥ 4；注册密码 ≥ 6；账号 3–64 位，匹配 `^[A-Za-z0-9_@.-]+$`（`main.py:81-88`） |

```jsonc
// POST /api/auth/login -> 200
{"token": "<url-safe token>",
 "user": {"id": 2, "username": "counselor", "display_name": "李老师",
          "role": "counselor", "role_label": "心理咨询师", "department": "心理咨询中心"},
 "permissions": ["assignments:read", "assignments:write", "..."]}
// POST /api/responses -> 200
{"response_id": 1, "report_id": 1, "score": 5, "level": "需要支持", "dimensions": {"职业认知": 1, "...": 1}}
```

草稿 `PUT` 发送 `{"answers": [...], "current_index": 0, "consent_started": true}`，返回 `{"status": "saved", "updated_at": "..."}`。

## 7. 快速开始

- Python 3.9+（已在 3.9.6 验证）；Node.js `^20.19.0 || >=22.12.0`，即 Vite 8.1.5 在 `frontend/package-lock.json` 中声明的范围。
- 不需要数据库服务，也不需要 GPU；SQLite 就是本地文件。

```bash
# 终端 1 — API
cd backend
python3 -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# 终端 2 — 单页前端
cd frontend
npm install
npm run dev
```

打开 `http://127.0.0.1:5173`；健康检查为 `http://127.0.0.1:8000/api/health`。首次启动创建 `backend/data/app.sqlite3`，并写入 4 个用户、8 份问卷（3 份演示 + 5 份参考）、277 道题、1,122 条选项、2 个任务、1 条留言和 1 条故障反馈。

| 账号 | 角色 | 密码 | 种子说明 |
|---|---|---|---|
| `dev` | developer | `123456` | 系统开发者，平台技术部 |
| `counselor` | counselor | `123456` | 李老师，心理咨询中心 |
| `user` | user | `123456` | 张同学，高三一班；有一个待完成任务 |
| `user2` | user | `123456` | 王同学；已写入种子，但不在登录快捷按钮中 |

`seed_if_empty()` 为每个种子用户哈希字面量 `123456`（`main.py:430-443`）。这些是演示值而非部署默认值，见 10.1。

## 8. 平台使用

仓库没有自动化测试、fixture 或 CI；下列调用是在撰写本文档时对全新数据库实际执行的。

```bash
BASE=http://127.0.0.1:8000
TOKEN=$(curl -s -X POST $BASE/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"user","password":"123456"}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')
```

| 任务 | 命令 | 输出 |
|---|---|---|
| 健康检查 | `curl -s $BASE/api/health` | `{"status":"ok","database":"sqlite","time":"..."}` |
| 登录 | `curl -s -X POST $BASE/api/auth/login -H 'Content-Type: application/json' -d '{"username":"user","password":"123456"}'` | 令牌、用户对象、7 项权限 |
| 列出问卷 | `curl -s $BASE/api/questionnaires -H "Authorization: Bearer $TOKEN"` | 8 条启用记录，其中 5 条带 `code` |
| 保存草稿 | `curl -s -X PUT "$BASE/api/response-drafts?questionnaire_id=1&assignment_id=1" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"answers":[],"current_index":0,"consent_started":true}'` | `{"status":"saved","updated_at":"..."}` |
| 打印报告 | `curl -s $BASE/api/reports/1/print -H "Authorization: Bearer $TOKEN"` | `text/html` 报告页，需先有提交 |
| 创建工作人员账号 | `python3 manage_accounts.py create-staff --role counselor --username teacher01 --display-name 王老师 --department 心理咨询中心` | 两次输入密码（≥ 8 位），打印新用户 ID |

CLI 命令需在 `backend/` 目录下执行。

## 9. 代码与文档对应关系

| 文档 / 说法 | 代码 | 状态 |
|---|---|---|
| 5 个参考量表幂等写入 | `seed_reference_assessments()` 插入前检查 `code`（`main.py:557`） | ✅ |
| 263 题，按 51 / 41 / 45 / 66 / 60 分布 | `assessment_data.json`，本文重新统计 | ✅ |
| 17 道反向题，仅 `career_maturity` | 负索引；`6 - raw`（`engine.py:119-120`） | ✅ |
| 报告字段：维度、前三项、行动建议、图表 | `report_payload()`（`engine.py:189`） | ✅ |
| 用户自助注册；工作人员仅服务器端 | 注册写入字面量 `'user'`（`main.py:820`）；`STAFF_ROLES`（`manage_accounts.py:13`） | ✅ |
| 说明页上的“5 级量表” | `main.jsx:675` 中硬编码 | ⚠️ 对 1–10 和两个二选一量表不成立 |
| 会话过期 | `sessions.expires_at` 从不写入或校验 | ⚠️ 未实现 |
| 审核接口校验报告 | `update_prescription()` 按 ID 直接更新，无存在性检查（`main.py:1244`） | ⚠️ 不存在的 ID 也返回 `reviewed`（已验证） |
| 草稿 upsert 去重 | `ON CONFLICT(user_id, assignment_id, questionnaire_id)`（`main.py:1110`） | ⚠️ 无 `assignment_id` 的草稿会重复插入，SQLite 视 `NULL` 为互不相同（已验证：2 行） |
| 工作人员密码最少 8 位 | `read_password()`（`manage_accounts.py:22`） | ⚠️ 仅交互输入生效；`--password` 可绕过，登录只要求 4 位 |
| `audit:read` 权限 | 已声明（`main.py:45`），无路由要求 | ⚠️ 未使用；审计只能通过表浏览器查看 |

## 10. 部署与安全

### 10.1 联网部署前必须更换演示凭据

> **警告**：`seed_if_empty()` 会创建 `dev`、`counselor`、`user`、`user2`，密码均为 `123456`（`main.py:430-443`）。这些账号只用于本地原型。任何他人可访问的部署，必须先通过 `manage_accounts.py set-password` 重置全部工作人员凭据，并清除演示种子数据。严禁带着种子密码对外暴露本系统。

```bash
cd backend
python3 manage_accounts.py set-password --username dev
python3 manage_accounts.py set-password --username counselor
```

两条命令都会要求两次输入至少 8 位的新密码，并删除该账号的全部会话；角色不是 `developer` 或 `counselor` 的账号会被拒绝。若要同时清除演示数据（已在临时数据库上验证）：

```bash
cd backend
sqlite3 data/app.sqlite3 <<'SQL'
PRAGMA foreign_keys = ON;
BEGIN;
DELETE FROM audit_logs; DELETE FROM reports; DELETE FROM responses;
DELETE FROM response_drafts; DELETE FROM assignments; DELETE FROM messages;
DELETE FROM feedback;
DELETE FROM user_profiles WHERE user_id IN (SELECT id FROM users WHERE role = 'user');
DELETE FROM users WHERE role = 'user';
DELETE FROM questionnaires WHERE code IS NULL;
COMMIT;
SQL
```

最终状态为 2 个工作人员账号加 5 个带 `code` 的量表（263 题），不再有演示问卷、任务、留言、报告或故障反馈。因为 `seed_if_empty()` 只在 `users` 为空时触发，保留工作人员账号即可阻止演示数据回填；`seed_reference_assessments()` 只会补回 5 个带 `code` 的量表。`manage_accounts.py disable` 拒绝 `user` 角色，因此演示用户只能按上述 SQL 清理。

### 10.2 谁能创建哪类账号

系统只有三种角色。`user` 只能通过网页自助注册产生，由服务端写入 `role = 'user'` 并要求勾选隐私同意。`counselor` 与 `developer` 只能由服务器端 `manage_accounts.py create-staff` 创建，该命令拒绝其他任何角色，`set-password`、`disable`、`enable` 同样拒绝非工作人员账号。没有任何 API、表单或界面控件能创建或提升工作人员账号，前端页签完全取自服务端返回的 `session.user.role`。

### 10.3 已具备的控制

| 控制 | 实现 |
|---|---|
| SQL、完整性与存储 | 所有业务查询使用 `?` 占位符；`foreign_keys = ON`、WAL、5 秒 busy timeout；题目、选项、草稿、会话、档案配置级联删除 |
| 密码与会话鉴权 | PBKDF2-HMAC-SHA256，210,000 次迭代，16 字节盐，`secrets.compare_digest`；Bearer 令牌与 `sessions`、`users.is_active = 1` 联查，退出即删行 |
| 角色与数据范围 | 每条受保护路由都走 `require_permission()`；用户只看自己的任务、报告、草稿与故障反馈；打印路由对用户按 `r.user_id` 过滤 |
| 敏感字段脱敏 | `/api/admin/tables` 移除 `password_hash` 与 `token`，只暴露 13 张表中的 9 张（不含 `sessions`、`user_profiles`、`options`、`response_drafts`） |
| 审计轨迹 | 追加式 `audit_logs`，记录 actor、action、entity 与 JSON metadata；CLI 事件 actor 为 `NULL` |
| 运行期数据与告知 | `.gitignore` 排除 `backend/data/`、`*.sqlite3`、`.venv/`、`node_modules/`、`dist/`；打印版报告声明不构成诊断 |

### 10.4 联网部署前必须补齐的缺口

- 没有 TLS、没有会话过期、没有吊销列表：uvicorn 走明文 HTTP，令牌留在 `localStorage` 直到退出、改密或停用，且没有 CSRF、限流或登录锁定。
- 任何能访问端口的人都能注册：没有邮箱验证、邀请码或验证码。
- PII 以明文列存储（`phone`、`email`、`emergency_contact`、`school`、`age_group`、`gender`），除文件系统外无静态加密，也没有导出或删除流程。
- SQLite 文件是唯一副本：没有备份任务、没有时间点恢复，只有一个写入者。
- 工作人员授权是角色级而非记录级：任何咨询师都能读全部报告，`POST /api/reports/prescription` 可把任意报告 ID 标记为已审核。

## 11. 局限与后续工作

1. **未经验证、无常模。** 5 个量表是转录加规则化计分；没有信度、效度或不变性研究，3.00 / 10 / 13 三个阈值是手写常量。
2. **作答格式不统一。** `career_maturity` 为 1–5 且含反向题，`career_values` 为 1–10，另外两个是二选一；原始分不可跨量表比较，平票按声明顺序决定。
3. **JSON 是唯一的转录校验。** 没有脚本把 JSON 与 PDF 对照，已写入的量表也无法通过 API 或界面编辑、删除或版本化。
4. **两处 API 边界会漏。** 无 `assignment_id` 的草稿可插入重复行；`POST /api/responses` 接受未分配任务的提交，尽管前端只提供已分配任务。
5. **没有自动化测试或 CI。** 本文所有检查都是针对临时数据库的临时验证，5 个评分器与权限矩阵都没有回归测试。
6. **单机且仅桌面。** SQLite、单进程、仅两个 `ensure_column()` 临时迁移、无 schema 版本表；前端设置 `min-width: 1180px`，10 个可选档案字段也没有目的限制或保留期限。

后续工作：为评分器与权限矩阵补测试；修复 `NULL` 草稿键；实现会话过期与轮换；工作人员按记录授权；支持撤回同意时的导出与删除；为每个量表补常模；补移动端布局；以及带 TLS 的 PostgreSQL 部署路径。

## 12. 许可与致谢

- **许可**：Apache License 2.0，见 [LICENSE](LICENSE)。该文件是标准 Apache 2.0 文本，未填写版权人；仓库中没有 `NOTICE` 文件。
- **第三方代码**：FastAPI、uvicorn、Pydantic、React、Vite 与 `lucide-react` 遵循各自许可；`backend/requirements.txt` 使用下界约束，`frontend/package-lock.json` 锁定 JavaScript 依赖树。
- **参考 PDF**：`Test Reference/` 下 5 份文件作为源材料随仓库提供。仓库未记录其出版方、作者或再分发授权，公开再分发前请自行确认权利。
- **引用**：没有论文、DOI 或 `CITATION.cff`，除仓库本身外无可引用条目。
- **致谢**：仓库未记录致谢信息。
