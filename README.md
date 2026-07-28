# 在线心理学测试平台

在线心理学测试平台是一个面向心理测评、职业测评与咨询服务场景的 Web 平台。平台由 Python3 FastAPI 服务端和 React 网页端组成，通过 SQLite 作为原型阶段核心数据层，为开发者、心理咨询师和普通用户提供问卷部署、测试作答、评分计算、报告生成、信息留言、故障反馈和系统维护等能力。

## 角色与账号管理

| 角色 | 账号来源 | 示例账号 | 密码 | 主要能力 |
| --- | --- | --- | --- | --- |
| 开发者 | 只能服务器端命令创建/维护 | `dev` | `123456` | 系统概览、问卷调试、报告检查、数据库浏览、故障处理 |
| 心理咨询师 | 只能服务器端命令创建/维护 | `counselor` | `123456` | 卷子部署、报告审核、新增问卷、咨询建议、留言反馈 |
| 用户 | 可在网页端自助注册 | `user` | `123456` | 完成问卷、查看报告、个人档案、留言咨询、反馈故障 |

网页端只开放普通用户注册。咨询师和开发者账号属于平台工作人员账号，不提供前端自助注册、前端创建或前端角色提升入口。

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
- 答题草稿保存到 SQLite `response_drafts` 表，支持断点续答；正式提交后自动清理对应草稿。
- 运行期数据库、虚拟环境、前端依赖目录均已加入 `.gitignore`，避免误提交本地数据。

## 本地启动

### 1. 启动后端

```bash
cd backend
/usr/bin/python3 -m pip install --user -r requirements.txt
/usr/bin/python3 -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

健康检查：`http://127.0.0.1:8000/api/health`

### 服务器端工作人员账号管理

咨询师和开发者账号只能在服务器端使用命令创建、停用、启用或重置密码。普通用户不要使用这些命令创建，应通过网页注册。

```bash
cd backend

# 创建咨询师账号
/usr/bin/python3 manage_accounts.py create-staff --role counselor --username teacher01 --display-name 王老师 --department 心理咨询中心

# 创建开发者账号
/usr/bin/python3 manage_accounts.py create-staff --role developer --username maintainer01 --display-name 维护人员 --department 平台技术部

# 列出工作人员账号
/usr/bin/python3 manage_accounts.py list-staff

# 重置工作人员密码
/usr/bin/python3 manage_accounts.py set-password --username teacher01

# 停用/启用工作人员账号
/usr/bin/python3 manage_accounts.py disable --username teacher01
/usr/bin/python3 manage_accounts.py enable --username teacher01
```

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev
```

默认访问：`http://127.0.0.1:5173`

## 真实参考量表

后端启动时会将 `Test Reference/` 中参考 PDF 整理出的真实卷子写入 SQLite，已有相同 `code` 的问卷不会重复插入。当前内置量表包括：

- 职业成熟度量表：51 题，按职业信息应用、职业认知、自我认知、个人调适等维度评分，包含反向题处理。
- 职业价值倾向测量：41 题，按技术/职能、管理、自主、安全、服务、挑战、生活、创造八类职业价值倾向评分。
- 升学选择测验：45 组 A/B/△ 选择题，生成升学兴趣范畴排序。
- 职业兴趣测量：基于霍兰德 R/I/A/S/E/C 六型兴趣，生成前三兴趣代码。
- 职业人格类型测量：60 道二选一题，生成 E/I、S/N、T/F、J/P 偏好类型。

量表题目和选项存放在 SQLite；专用评分逻辑集中在 `backend/assessments/engine.py`，题目原始数据存放在 `backend/assessments/assessment_data.json`。报告会保存结构化维度、前三维度、行动建议和图表数据，并提供“打印 / 另存为 PDF”的 HTML 打印版报告。

## 核心业务流程

1. 普通用户可在网页端注册账号，注册时填写基础测评档案并确认隐私说明。
2. 用户登录后可在“个人管理”中维护姓名、学段、学校、兴趣方向、测评目标、联系方式等档案，并可修改密码。
3. 咨询师和开发者账号只能由服务器端 `manage_accounts.py` 命令创建、停用、启用或重置密码。
4. 用户进入“完成卷子”后，先阅读单次测评说明与非诊断声明，再开始作答。
5. 答题过程支持单题分页、进度条、上一题/下一题、题号跳转、未答题提醒、自动保存草稿和断点续答。
6. 用户提交前需要确认；提交后该任务会锁定，后端防止重复提交。
7. 后端基于 SQLite 中的问卷题目与选项分值自动评分，生成报告。
8. 咨询师登录后在“报告审核”中查看报告并填写咨询建议/处方。
9. 开发者可在“数据库管理”中查看各 SQLite 表的样例数据，并在“问卷调试”中快速生成调试报告。
10. 三类角色可通过留言和故障反馈完成沟通与维护闭环。

## 项目结构

```text
backend/
  app/main.py                         # FastAPI API、SQLite schema、种子数据和业务逻辑
  assessments/engine.py               # 真实参考量表专用评分与打印报告模板
  assessments/assessment_data.json     # 从参考 PDF 整理出的量表题目、维度和评分映射
  manage_accounts.py                  # 服务器端开发者/咨询师账号管理命令
  requirements.txt                    # Python 依赖
frontend/
  src/main.jsx                        # React 应用入口和页面组件
  src/styles.css                      # OA 风格界面样式
  package.json                        # 前端依赖与脚本
```

## 原始规划

本项目定位为结构清晰、功能可扩展的在线心理学测试平台原型，后续可继续扩展真实心理测评量表、报告模板、通知机制、数据备份、权限细化与部署安全策略。