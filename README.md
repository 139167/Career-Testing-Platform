# Career-Testing-Platform

[**English**](README.md) | [简体中文](README.zh-CN.md)

**在线心理与职业测评平台** · Online psychological and career assessment prototype
FastAPI + SQLite service and a React + Vite single-page front end, for localhost use

[![Python](https://img.shields.io/badge/Python-3.9%2B-3776AB?logo=python&logoColor=white)](#7-quick-start)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.116%2B-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-003B57?logo=sqlite&logoColor=white)](https://sqlite.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![License](https://img.shields.io/badge/License-Apache_2.0-yellow.svg)](LICENSE)

> **Project type**: local prototype of an online assessment platform; not a clinical or diagnostic instrument
>
> **Author**: not recorded in the repository (no author field, no `CITATION.cff`)
>
> **Stack**: Python 3.9+ · FastAPI 0.116+ · SQLite (WAL) · React 19 · Vite 8
>
> **Reference scales**: five PDFs in `Test Reference/`, digitised into `backend/assessments/assessment_data.json`

This repository is a working local prototype of a three-role assessment platform: a FastAPI + SQLite service, five psychometric scales transcribed from `Test Reference/`, and a React SPA. A reader can start both processes, deploy a scale to a user, answer it with resumable drafts, and print the generated report.

---

## Table of contents

- [1. Background and goals](#1-background-and-goals)
- [2. Design overview](#2-design-overview)
- [3. Scale inventory and verified capabilities](#3-scale-inventory-and-verified-capabilities)
- [4. Repository layout](#4-repository-layout)
- [5. Code structure](#5-code-structure)
- [6. Interfaces and configuration](#6-interfaces-and-configuration)
- [7. Quick start](#7-quick-start)
- [8. Using the platform](#8-using-the-platform)
- [9. Code-documentation mapping](#9-code-documentation-mapping)
- [10. Deployment and security](#10-deployment-and-security)
- [11. Limitations and future work](#11-limitations-and-future-work)
- [12. License and acknowledgements](#12-license-and-acknowledgements)

---

## 1. Background and goals

Career and personality scales still circulate as PDFs and are scored by hand. A small counselling team needs to send a scale to specific students, see who answered, compute dimensions consistently and return a readable report, without operating a full assessment SaaS. The prototype asks:

1. How much of a paper scale fits one shared schema (`questionnaires → questions → options`) before per-scale code is unavoidable?
2. Can three roles share one API and one permission table while staff accounts stay entirely off the web?
3. Can a 60-item session survive a reload without losing answers or allowing a duplicate submission?
4. What is the minimum honest security and disclosure posture for a local prototype storing contact details and test results?

The scales are transcribed, not validated; no norms or diagnostic claims are attached. Sections 2–3 describe what exists, 10 what must change before a network deployment, 11 what is missing.

## 2. Design overview

| Component | Design |
|---|---|
| **Backend and storage** | One FastAPI module (`backend/app/main.py`, 1,370 lines) with schema, auth, permissions, routes, seeds and logic; one SQLite file, 13 tables, `foreign_keys = ON`, WAL, 5 s busy timeout; no ORM, no migration framework |
| **Front end** | React 19 + Vite 8 SPA in `frontend/src/main.jsx` (998 lines), `lucide-react` icons, one 466-line stylesheet; desktop layout (`min-width: 1180px`) |
| **Roles and accounts** | `user` / `counselor` / `developer` with fixed permission sets (7 / 11 / 14); users self-register on the web, staff accounts only through `backend/manage_accounts.py` on the server |
| **Scale data and scoring** | 5 scales / 263 items in `assessment_data.json`, inserted into the shared questionnaire tables; rule-based dispatch on `questionnaires.code` with five dedicated rules plus a generic fallback |
| **Reports and drafts** | `report_data_json` holds dimensions, top-3, actions and chart data; `response_drafts` upserts answers keyed by user, assignment and questionnaire and is cleared on submit |
| **Communication, audit, seeding** | Direct or broadcast messages; fault reports with three severities and states; append-only `audit_logs`; seeds idempotent per `code` |

The role boundary is server-side, not cosmetic: `/api/auth/register` writes the literal `'user'`, and the only code path that can create a `counselor` or `developer` is `backend/manage_accounts.py`, run by an operator. There is no role-change route, no account-creation screen and no way to promote a web-registered account.

Questionnaire content is data; only the scoring formulas are code. Questionnaires created through `POST /api/questionnaires` reuse the same tables and the generic rule in 3.2, so the schema does not change per scale. Interface copy is Chinese, with a few English eyebrow labels.

## 3. Scale inventory and verified capabilities

**No benchmark, load test, reliability study or clinical validation was run, and none exists in the repository.** Every number below was recounted from `backend/assessments/assessment_data.json` and `backend/assessments/engine.py`; the previous README's counts were not reused.

### 3.1 Inventory

| Scale `code` | Title | Reference PDF | Items | Dimensions | Response | Reverse items |
|---|---|---|---:|---:|---|---:|
| `career_maturity` | 职业成熟度量表 | `Test Reference/职业成熟度量表.pdf` | 51 | 8 | 5-point Likert, 1–5 | 17 |
| `career_values` | 职业价值倾向测量 | `Test Reference/价值观.pdf` | 41 | 8 | 1–10 | 0 |
| `study_choice` | 升学选择测验 | `Test Reference/升学选择测验.pdf` | 45 | 10 | A / B / △ | 0 |
| `holland_interest` | 职业兴趣测量 | `Test Reference/兴趣.pdf` | 66 | 6 | A. 是 / B. 否 | 0 |
| `personality_type` | 职业人格类型测量 | `Test Reference/人格类型.pdf` | 60 | 4 axes | A / B | 0 |
| **Total** | 5 scales | 5 PDFs | **263** | **40 scored keys** | — | **17** |

The 40 keys are 8 + 8 + 10 + 6 + 8 (`personality_type` exposes 8 pole counters for 4 axes). On a fresh database the reference scales get IDs 4–8, because three demo questionnaires (IDs 1–3, `code = NULL`, 14 items) seed first.

### 3.2 Dimension map and scoring rules

| Scale | Dimension scores | Level rule |
|---|---|---|
| `career_maturity` | Mean of 6–7 items per dimension: 信息应用, 职业认知, 自我认知, 个人调适, 职业态度 (6 each), 价值观念, 职业选择, 条件评估 (7 each), 2 dp | Overall = mean of the 8 means, 2 dp; `较成熟` at ≥ 3.00, else `欠成熟`; recommendation lists dimensions below 3 |
| `career_values` | Mean of 5–6 items per dimension on the 1–10 response: 技术/职能型, 管理型, 自主/独立型, 安全/稳定型 (6 items), 服务型, 挑战型, 生活型, 创造型 (5 each) | `score` and `level` are the highest mean and its dimension name; top 3 go into the recommendation |
| `study_choice` | A adds 2 to the pair's first category, B adds 2 to the second, △ adds 1 to both; 10 category totals always present | `特别感兴趣` at ≥ 13, `感兴趣` at ≥ 10, else `兴趣待探索`; `score` is the top total |
| `holland_interest` | One point per `A. 是` across 6 RIASEC dimensions of 11 items each | Top 3 dimensions form a 3-letter code (`RIA` format); `level` is the code, `score` the top count |
| `personality_type` | One point per answer across 4 axes of 15 items each, 8 pole counters | Majority per axis (ties resolve to E, S, T, J) gives a 4-letter type; `level` is the type, `score` the largest pole count |

- **Reverse scoring** exists only in `career_maturity`: 17 of 51 items are stored as negative indices and scored `6 - raw` to stay on 1–5. They are items 12, 16, 19, 28, 29, 34, 35, 36, 38, 39, 44, 45, 46, 47, 48, 49, 51.
- **No norms.** Every score is a raw mean or count; the cut-offs 3.00, 10 and 13 and the generic ratios 0.8 / 0.6 are hand-set constants in `engine.py` and `main.py`. Ties resolve by declaration order because the sorts are stable.
- **Generic fallback**: questionnaires without a `code` score `total = sum(option values)` against `max = 5 × item count`, with ratios ≥ 0.8 → `优势明显`, ≥ 0.6 → `发展良好`, else `需要支持`, and one dimension per question (`维度1…维度N`).

### 3.3 Verified capabilities

| Capability | Code | Verified behaviour |
|---|---|---|
| Self-registration and staff provisioning | `POST /api/auth/register`; `manage_accounts.py` | Registration forces `role = 'user'`, requires consent, 6–128 char password, 3–64 char username; the CLI accepts only staff roles and deletes sessions on password reset or disable |
| Assignment and answering | `POST /api/assignments`; `QuestionnaireRunner`; `GET`/`PUT /api/response-drafts` | Staff assign a scale with an optional due date; users see only their own tasks; one question per page with progress, jump list, unanswered alert and 500 ms draft autosave (answers, index, consent flag) |
| Submission and scoring | `POST /api/responses` | Every item required and option-validated; a second submission on a completed assignment returns 409; draft deleted; report created as `generated` |
| Reports and printing | `GET /api/reports`; `GET /api/reports/{id}/print` | Review sets `reviewed`, `reviewed_at`, `counselor_note`; print view is self-contained HTML with `R%06d`, non-diagnostic notice, dimension bars and `window.print()` |
| Messaging and fault reports | `/api/messages`; `/api/feedback` | Direct (`receiver_id`) or broadcast (`NULL`); severity low / medium / high; status open / processing / resolved |
| Audit and database browser | `log_audit()`; `GET /api/admin/tables` | 12 audit call sites in `main.py` plus 3 in the CLI (actor `NULL`); developer browses 9 of 13 tables, newest 6 rows each, without `password_hash` or `token` |

### 3.4 Report structure

`engine.report_payload()` builds this object; the API stores it in `reports.report_data_json` and merges it into `GET /api/reports`.

```jsonc
{"score": 0, "level": "…",
 "dimensions": {"维度名": 0},                        // declaration order preserved
 "summary": "…", "recommendation": "…",
 "top_dimensions": [["维度名", 0]],                  // top 3 as [name, value]
 "dimension_descriptions": {},                       // only career_values fills this (8)
 "actions": ["…", "…", "…"],                          // always 3 fixed strings
 "chart": [{"label": "维度名", "value": 0}]}
```

`dimension_descriptions` is non-empty only for `career_values`; `personality_type` passes its type description as `recommendation` instead. The print view has no server-side PDF step.

## 4. Repository layout

```
Career-Testing-Platform/
├── README.md                        English (this file)
├── README.zh-CN.md                  Chinese
├── LICENSE                          Apache License 2.0
├── .gitignore                       ignores backend/data/, node_modules/, .venv/, dist/
├── Test Reference/                  source PDFs, not parsed at runtime
│   ├── 人格类型.pdf
│   ├── 价值观.pdf
│   ├── 兴趣.pdf
│   ├── 升学选择测验.pdf
│   └── 职业成熟度量表.pdf
├── backend/
│   ├── app/
│   │   └── main.py                  FastAPI app, schema, seeds, auth, routes (1,370 lines)
│   ├── assessments/
│   │   ├── __init__.py              empty package marker
│   │   ├── assessment_data.json     263 items, dimension index maps, category map
│   │   └── engine.py                scoring rules and printable report HTML
│   ├── manage_accounts.py           server-side staff account CLI
│   ├── requirements.txt             Python dependencies
│   └── data/                        created at first startup, git-ignored
│       └── app.sqlite3              runtime SQLite database
└── frontend/
    ├── index.html                   Vite entry (#root)
    ├── package.json                 dev / build / preview scripts
    ├── package-lock.json            pinned JavaScript versions
    └── src/
        ├── main.jsx                 React SPA (998 lines)
        └── styles.css               OA-style layout, desktop-only (466 lines)
```

`backend/data/` does not exist in a fresh clone; it is created on first startup. There is no `docs/`, test directory, CI configuration or `vite.config.js`.

## 5. Code structure

### 5.1 Layers

| Layer | Files | Responsibility |
|---|---|---|
| **HTTP and domain** | `backend/app/main.py` | Pydantic models, 27 routes, permission dependencies, scoring dispatch, seeds, audit |
| **Persistence** | `backend/app/main.py` (`db()`, `create_schema()`) | Connection per request, 13-table schema, PRAGMAs, additive column migration |
| **Scale content** | `backend/assessments/assessment_data.json` | 263 items, 8 top-level structures, negative indices for reverse items, 45-pair category map |
| **Scoring and reports** | `backend/assessments/engine.py` | `build_assessments()`, five scoring branches, `report_payload()`, `printable_report_html()` |
| **CLI and SPA** | `backend/manage_accounts.py`; `frontend/src/main.jsx`, `frontend/src/styles.css` | Staff account operations; login, role tabs, runner, report cards, messaging, feedback, DB browser |
| **Runtime data** | `backend/data/app.sqlite3` | Generated, git-ignored, rebuilt from seeds if deleted |

### 5.2 Data flow

```mermaid
flowchart LR
    SPA[React SPA: login, runner, reports] --> API[FastAPI routes + permission guard]
    API --> DB[(SQLite: users, scales, drafts, responses, reports)]
    API --> COMMS[(messages, feedback, audit_logs)]
    DATA[assessment_data.json] --> ENGINE[engine.py: scores + report payload]
    API --> ENGINE --> DB
```

### 5.3 Core modules

| File | Description |
|---|---|
| `backend/app/main.py` | `ROLE_PERMISSIONS`; `db()` (FK/WAL/busy timeout); `hash_password()` / `verify_password()`; `get_current_user()`; `require_permission()`; `seed_if_empty()`; `seed_reference_assessments()`; `calculate_score()`; `log_audit()`; `admin_tables()` |
| `backend/assessments/engine.py` | `ASSESSMENTS` built at import; `score_assessment()` five branches; reverse handling `6 - raw`; `report_payload()`; `printable_report_html()` |
| `backend/assessments/assessment_data.json` | `career_maturity_questions` (51), `career_maturity_dims` (8), `values_questions` (41), `values_dims` (8), `study_pairs` (45), `study_category_map` (45), `interest_items` (66), `mbti_items` (60) |
| `backend/manage_accounts.py` | argparse CLI; `STAFF_ROLES = {developer, counselor}`; interactive password confirmation with an 8-character minimum |
| `frontend/src/main.jsx` | `API_BASE` from `VITE_API_BASE`; `roleTabs`; `Login`; `QuestionnaireRunner` (500 ms draft debounce); `ReportList`; `openPrintableReport` |
| `frontend/src/styles.css` | Login shell, sidebar, cards, tables, report bars; `body { min-width: 1180px }` |

## 6. Interfaces and configuration

### 6.1 HTTP API (27 routes)

| Group | Routes | Guard |
|---|---|---|
| System and auth | `GET /api/health`<br>`POST /api/auth/login`<br>`POST /api/auth/register`<br>`POST /api/auth/logout`<br>`GET /api/auth/me` | none for health, login, register; session for logout and me |
| Profile | `GET /api/profile`<br>`PUT /api/profile`<br>`POST /api/profile/password` | session |
| Dashboard and users | `GET /api/dashboard`<br>`GET /api/users?role=` | `dashboard:read`<br>`assignments:read` |
| Questionnaires | `GET /api/questionnaires`<br>`GET /api/questionnaires/{id}`<br>`POST /api/questionnaires` | `questionnaires:read`<br>`questionnaires:read`<br>`questionnaires:write` |
| Assignments | `GET /api/assignments`<br>`POST /api/assignments` | `questionnaires:read` (user) or `assignments:read` (staff)<br>`assignments:write` |
| Drafts and responses | `GET /api/response-drafts`<br>`PUT /api/response-drafts`<br>`POST /api/responses` | `responses:write` |
| Reports | `GET /api/reports`<br>`GET /api/reports/{id}/print`<br>`POST /api/reports/prescription` | `reports:read`<br>`reports:read`<br>`reports:write` |
| Messages and feedback | `GET`/`POST /api/messages`<br>`GET`/`POST /api/feedback`<br>`POST /api/feedback/status` | `messages:read`/`write`; `feedback:write` (own) or `feedback:read` (all); `feedback:read` for the status write |
| Admin | `GET /api/admin/tables` | `admin:read` |

All responses are JSON except the print route; errors are `{"detail": "..."}` with the Chinese messages from the source.

### 6.2 Roles and permissions

| Role | Created by | Permissions | Data scope |
|---|---|---|---|
| `user` | web self-registration only | 7: `dashboard:read`, `questionnaires:read`, `responses:write`, `reports:read`, `messages:read`, `messages:write`, `feedback:write` | Own assignments, drafts, responses, reports, profile, fault reports; broadcasts |
| `counselor` | `manage_accounts.py create-staff` | 11: the user set plus `assignments:read`, `assignments:write`, `questionnaires:write`, `reports:write`, `feedback:read` | All users, assignments, reports and feedback; cannot submit a response |
| `developer` | `manage_accounts.py create-staff` | 14: the counselor set plus `responses:write`, `admin:read`, `audit:read` | Everything above plus the database browser; can submit a response for debugging |

`audit:read` is declared but no route requires it; `audit_logs` is reachable only through the `admin:read`-guarded table browser. `GET /api/assignments` and `GET /api/feedback` branch on role inside the handler rather than through a fixed permission.

### 6.3 Credentials, sessions and settings

| Setting | Value |
|---|---|
| Password hash | PBKDF2-HMAC-SHA256, 210,000 iterations, 16-byte random salt, `pbkdf2_sha256$210000$<salt>$<digest>` (`main.py:22`, `main.py:195`) |
| Session token | `secrets.token_urlsafe(32)`, stored verbatim as `sessions.token` (primary key), sent as `Authorization: Bearer <token>`, kept client-side in `localStorage` key `ctp-session` (`main.py:799`, `main.jsx:978`) |
| Session expiry | column `expires_at` exists but is never written or checked (`main.py:279`) |
| Database | `backend/data/app.sqlite3`; 13 tables (`users`, `sessions`, `user_profiles`, `questionnaires`, `questions`, `options`, `assignments`, `responses`, `response_drafts`, `reports`, `messages`, `feedback`, `audit_logs`); `foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000` (`main.py:173-180`) |
| CORS | only `http://localhost:5173` and `http://127.0.0.1:5173` (`main.py:72`) |
| API base / port | `VITE_API_BASE`, default `http://127.0.0.1:8000` (`main.jsx:23`); uvicorn on 8000, `PORT` read only by `python3 app/main.py` (`main.py:1366`) |
| Input limits | login password ≥ 4; registration password ≥ 6; username 3–64 chars `^[A-Za-z0-9_@.-]+$` (`main.py:81-88`) |

```jsonc
// POST /api/auth/login -> 200
{"token": "<url-safe token>",
 "user": {"id": 2, "username": "counselor", "display_name": "李老师",
          "role": "counselor", "role_label": "心理咨询师", "department": "心理咨询中心"},
 "permissions": ["assignments:read", "assignments:write", "..."]}
// POST /api/responses -> 200
{"response_id": 1, "report_id": 1, "score": 5, "level": "需要支持", "dimensions": {"职业认知": 1, "...": 1}}
```

A draft `PUT` sends `{"answers": [...], "current_index": 0, "consent_started": true}` and returns `{"status": "saved", "updated_at": "..."}`.

## 7. Quick start

- Python 3.9+ (verified on 3.9.6); Node.js `^20.19.0 || >=22.12.0`, the range Vite 8.1.5 declares in `frontend/package-lock.json`.
- No database server and no GPU; SQLite is a local file.

```bash
# terminal 1 — API
cd backend
python3 -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
python3 -m pip install -r requirements.txt
python3 -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# terminal 2 — SPA
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`; health is `http://127.0.0.1:8000/api/health`. First startup creates `backend/data/app.sqlite3` and seeds 4 users, 8 questionnaires (3 demo + 5 reference), 277 questions, 1,122 option rows, 2 assignments, 1 message and 1 fault report.

| Username | Role | Password | Seed note |
|---|---|---|---|
| `dev` | developer | `123456` | 系统开发者, 平台技术部 |
| `counselor` | counselor | `123456` | 李老师, 心理咨询中心 |
| `user` | user | `123456` | 张同学, 高三一班; one pending assignment |
| `user2` | user | `123456` | 王同学; seeded but not on the login shortcut buttons |

`seed_if_empty()` hashes the literal `123456` for each seeded user (`main.py:430-443`). These are demo values, not deployment defaults — see 10.1.

## 8. Using the platform

There is no automated test suite, fixture or CI; the calls below were executed against a fresh database while this README was written.

```bash
BASE=http://127.0.0.1:8000
TOKEN=$(curl -s -X POST $BASE/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"user","password":"123456"}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])')
```

| Task | Command | Output |
|---|---|---|
| Health check | `curl -s $BASE/api/health` | `{"status":"ok","database":"sqlite","time":"..."}` |
| Log in | `curl -s -X POST $BASE/api/auth/login -H 'Content-Type: application/json' -d '{"username":"user","password":"123456"}'` | token, user object, 7 permissions |
| List questionnaires | `curl -s $BASE/api/questionnaires -H "Authorization: Bearer $TOKEN"` | 8 active rows; 5 carry a `code` |
| Save a draft | `curl -s -X PUT "$BASE/api/response-drafts?questionnaire_id=1&assignment_id=1" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"answers":[],"current_index":0,"consent_started":true}'` | `{"status":"saved","updated_at":"..."}` |
| Print a report | `curl -s $BASE/api/reports/1/print -H "Authorization: Bearer $TOKEN"` | `text/html` report page, after a submission |
| Create a staff account | `python3 manage_accounts.py create-staff --role counselor --username teacher01 --display-name 王老师 --department 心理咨询中心` | prompts twice for a password (≥ 8), prints the new user ID |

Run the CLI commands inside `backend/`.

## 9. Code-documentation mapping

| Claim / document | Code | Status |
|---|---|---|
| Five reference scales seeded idempotently | `seed_reference_assessments()` checks `code` before insert (`main.py:557`) | ✅ |
| 263 items, split 51 / 41 / 45 / 66 / 60 | `assessment_data.json`, recounted for this README | ✅ |
| 17 reverse-scored items, only in `career_maturity` | negative indices; `6 - raw` (`engine.py:119-120`) | ✅ |
| Report fields: dimensions, top-3, actions, chart | `report_payload()` (`engine.py:189`) | ✅ |
| Users self-register; staff only server-side | literal `'user'` in register (`main.py:820`); `STAFF_ROLES` (`manage_accounts.py:13`) | ✅ |
| "5 级量表" on the intro card | hard-coded in `main.jsx:675` | ⚠️ wrong for the 1–10 and two-option scales |
| Session expiry | `sessions.expires_at` never written or checked | ⚠️ not implemented |
| Prescription validates the report | `update_prescription()` updates by ID without a lookup (`main.py:1244`) | ⚠️ returns `reviewed` for an unknown ID (verified) |
| Draft upsert deduplicates | `ON CONFLICT(user_id, assignment_id, questionnaire_id)` (`main.py:1110`) | ⚠️ a draft without `assignment_id` duplicates; SQLite treats `NULL` as distinct (verified: 2 rows) |
| Staff password minimum 8 | `read_password()` (`manage_accounts.py:22`) | ⚠️ interactive only; `--password` bypasses it and login accepts 4 chars |
| `audit:read` permission | declared (`main.py:45`), no route requires it | ⚠️ unused; audit visible only via the table browser |

## 10. Deployment and security

### 10.1 Replace the demo credentials before any networked deployment

> **Warning**: `seed_if_empty()` creates `dev`, `counselor`, `user` and `user2` with the password `123456` (`main.py:430-443`). These accounts exist only for the local prototype. Any deployment reachable by anyone else must reset every staff credential with `manage_accounts.py set-password` and clear the demo seed data first. Never expose this stack with the seeded passwords.

```bash
cd backend
python3 manage_accounts.py set-password --username dev
python3 manage_accounts.py set-password --username counselor
```

Both prompt twice for a password of at least 8 characters and delete all sessions of that account; accounts whose role is not `developer` or `counselor` are refused. To remove the demo data as well (tested on a temporary database):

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

The end state is 2 staff users plus the 5 `code`-tagged scales (263 items), with no demo questionnaires, assignments, messages, reports or fault reports. Because `seed_if_empty()` fires only when `users` is empty, keeping the staff accounts prevents the demo data from returning; `seed_reference_assessments()` re-inserts only the five tagged scales. `manage_accounts.py disable` refuses `user`-role accounts, so SQL is the only supported cleanup path for them.

### 10.2 Who can create which account

There are exactly three roles. A `user` exists only through web self-registration, where the server writes `role = 'user'` and requires the privacy-consent flag. A `counselor` or `developer` exists only through `manage_accounts.py create-staff` on the server; that command rejects every other role, and `set-password`, `disable` and `enable` also refuse non-staff accounts. No API route, form or UI control creates or promotes a staff account, and the SPA selects its tabs from the server-returned `session.user.role`.

### 10.3 Controls that exist

| Control | Implementation |
|---|---|
| SQL, integrity, storage | `?` placeholders for all business queries; `foreign_keys = ON`, WAL, 5 s busy timeout; cascades on questions, options, drafts, sessions, profiles |
| Password and session auth | PBKDF2-HMAC-SHA256, 210,000 iterations, 16-byte salt, `secrets.compare_digest`; Bearer token joined against `sessions` and `users.is_active = 1`, deleted on logout |
| Role and data scoping | `require_permission()` on every protected route; users see only their own assignments, reports, drafts and fault reports; the print route filters on `r.user_id` |
| Field redaction | `/api/admin/tables` removes `password_hash` and `token` and exposes 9 of 13 tables (not `sessions`, `user_profiles`, `options` or `response_drafts`) |
| Audit trail | Append-only `audit_logs` with actor, action, entity and JSON metadata; staff CLI events use actor `NULL` |
| Runtime data and disclosure | `.gitignore` excludes `backend/data/`, `*.sqlite3`, `.venv/`, `node_modules/`, `dist/`; the print view states it is not a diagnosis |

### 10.4 Gaps that block a network deployment

- No TLS, no session expiry and no revocation list: uvicorn serves plain HTTP, and tokens live in `localStorage` until logout, password change or disable, with no CSRF token, rate limit or lockout.
- Registration is open to anyone who reaches the port: no email verification, invitation code or CAPTCHA.
- PII sits in plaintext columns (`phone`, `email`, `emergency_contact`, `school`, `age_group`, `gender`); there is no encryption at rest beyond the filesystem and no export or delete workflow.
- The SQLite file is the only copy: no backup job, no point-in-time recovery, one writer.
- Staff authorisation is role-wide, not per record: any counselor reads every report, and `POST /api/reports/prescription` marks an arbitrary report ID reviewed.

## 11. Limitations and future work

1. **Not validated, no norms.** The five scales are transcriptions with rule-based scoring; no reliability, validity or invariance study exists, and the 3.00 / 10 / 13 cut-offs are hand-set.
2. **Mixed formats.** `career_maturity` is 1–5 with reverse items, `career_values` is 1–10, and two scales are forced-choice; raw scores are not comparable across scales, and ties resolve by declaration order.
3. **The JSON is the only transcription check.** No script compares it with the PDFs, and the seeded scales cannot be edited, deleted or versioned through the API or UI.
4. **Two API edges leak.** A draft without `assignment_id` can insert duplicate rows, and `POST /api/responses` accepts an unassigned submission even though the SPA only offers assigned tasks.
5. **No automated tests or CI.** Every check here was ad hoc against a temporary database; there is no regression suite for the five scorers or the permission matrix.
6. **Single-node and desktop-only.** SQLite, one process, two ad-hoc `ensure_column()` migrations and no schema-version table; the SPA sets `min-width: 1180px`, and nothing enforces purpose limitation or retention for the 10 optional profile fields.

Future work: a test suite for the scorers and permission matrix; fixing the `NULL` draft key; session expiry and rotation; per-record staff scoping; export and deletion for consent withdrawal; norm tables per scale; a mobile layout; and a PostgreSQL path with TLS.

## 12. License and acknowledgements

- **License**: Apache License 2.0, see [LICENSE](LICENSE). The file is the standard Apache 2.0 text and names no copyright holder; there is no `NOTICE` file.
- **Third-party code**: FastAPI, uvicorn, Pydantic, React, Vite and `lucide-react` keep their own licenses; `backend/requirements.txt` uses lower bounds, while `frontend/package-lock.json` pins the JavaScript tree.
- **Reference PDFs**: the five files under `Test Reference/` are included as source material. The repository records no publisher, author or redistribution permission for them; verify reuse rights before republishing.
- **Citation**: no paper, DOI or `CITATION.cff`; nothing to cite beyond the repository itself.
- **Acknowledgements**: none are recorded in the repository.
