# 在线心理学测试平台

在线心理学测试平台是一个面向心理测评、职业测评与咨询服务场景的 Web 平台。平台由 Python3 FastAPI 服务端和 React 网页端组成，通过 SQLite 作为原型阶段核心数据层，为开发者、心理咨询师和普通用户提供问卷部署、测试作答、评分计算、报告生成、信息留言、故障反馈和系统维护等能力。

## 角色与示例账号

| 角色 | 账号 | 密码 | 主要能力 |
| --- | --- | --- | --- |
| 开发者 | `dev` | `123456` | 系统概览、问卷调试、报告检查、数据库浏览、故障处理 |
| 心理咨询师 | `counselor` | `123456` | 卷子部署、报告审核、新增问卷、咨询建议、留言反馈 |
| 用户 | `user` | `123456` | 完成问卷、查看报告、留言咨询、反馈故障 |

## 技术栈

- 前端：React + Vite + CSS，OA 系统风格管理后台界面。
- 后端：Python3 + FastAPI。
- 数据库：SQLite，本地文件位于 `backend/data/app.sqlite3`。

## 数据安全与合规原型设计

- SQLite 使用参数化 SQL，避免字符串拼接写入业务参数。
- 启用 `PRAGMA foreign_keys = ON` 和 WAL 模式，提升一致性与并发读写体验。
- 密码使用 PBKDF2-SHA256 加盐哈希，不明文保存。
- 通过 Bearer token 会话和角色权限表限制 API 访问。
- 开发者数据库浏览接口会脱敏 `password_hash`、`token` 等敏感字段。
- 关键操作写入 `audit_logs` 审计表。
- 运行期数据库、虚拟环境、前端依赖目录均已加入 `.gitignore`，避免误提交本地数据。

## 本地启动

### 1. 启动后端

```bash
cd backend
/usr/bin/python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

健康检查：`http://127.0.0.1:8000/api/health`

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

默认访问：`http://127.0.0.1:5173`

## 核心业务流程

1. 使用用户账号登录，进入个人首页。
2. 在“完成卷子”中打开待完成任务并提交答案。
3. 后端基于 SQLite 中的问卷题目与选项分值自动评分，生成报告。
4. 咨询师登录后在“报告审核”中查看报告并填写咨询建议/处方。
5. 开发者可在“数据库管理”中查看各 SQLite 表的样例数据，并在“问卷调试”中快速生成调试报告。
6. 三类角色可通过留言和故障反馈完成沟通与维护闭环。

## 项目结构

```text
backend/
  app/main.py           # FastAPI API、SQLite schema、种子数据和业务逻辑
  requirements.txt      # Python 依赖
frontend/
  src/main.jsx          # React 应用入口和页面组件
  src/styles.css        # OA 风格界面样式
  package.json          # 前端依赖与脚本
```

## 原始规划

本项目定位为结构清晰、功能可扩展的在线心理学测试平台原型，后续可继续扩展真实心理测评量表、报告模板、通知机制、数据备份、权限细化与部署安全策略。
