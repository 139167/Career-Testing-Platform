from __future__ import annotations

import json
import os
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from hashlib import pbkdf2_hmac
from pathlib import Path
from typing import Any, Optional, Union

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from assessments.engine import ASSESSMENTS, printable_report_html, score_assessment

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "app.sqlite3"
PBKDF2_ITERATIONS = 210_000

ROLE_LABELS = {
    "developer": "开发者",
    "counselor": "心理咨询师",
    "user": "用户",
}

ROLE_PERMISSIONS = {
    "developer": {
        "dashboard:read",
        "questionnaires:read",
        "questionnaires:write",
        "assignments:read",
        "assignments:write",
        "responses:write",
        "reports:read",
        "reports:write",
        "messages:read",
        "messages:write",
        "feedback:read",
        "feedback:write",
        "admin:read",
        "audit:read",
    },
    "counselor": {
        "dashboard:read",
        "questionnaires:read",
        "questionnaires:write",
        "assignments:read",
        "assignments:write",
        "reports:read",
        "reports:write",
        "messages:read",
        "messages:write",
        "feedback:read",
        "feedback:write",
    },
    "user": {
        "dashboard:read",
        "questionnaires:read",
        "responses:write",
        "reports:read",
        "messages:read",
        "messages:write",
        "feedback:write",
    },
}

app = FastAPI(title="在线心理学测试平台 API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64)
    password: str = Field(min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64, pattern="^[A-Za-z0-9_@.-]+$")
    password: str = Field(min_length=6, max_length=128)
    display_name: str = Field(min_length=2, max_length=80)
    department: str = Field(default="", max_length=120)
    age_group: str = Field(default="", max_length=40)
    gender: str = Field(default="", max_length=40)
    education_stage: str = Field(default="", max_length=80)
    school: str = Field(default="", max_length=120)
    major_interest: str = Field(default="", max_length=160)
    assessment_goal: str = Field(default="", max_length=240)
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=120)
    emergency_contact: str = Field(default="", max_length=120)
    consent_privacy: bool


class ProfileUpdate(BaseModel):
    display_name: str = Field(min_length=2, max_length=80)
    department: str = Field(default="", max_length=120)
    age_group: str = Field(default="", max_length=40)
    gender: str = Field(default="", max_length=40)
    education_stage: str = Field(default="", max_length=80)
    school: str = Field(default="", max_length=120)
    major_interest: str = Field(default="", max_length=160)
    assessment_goal: str = Field(default="", max_length=240)
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=120)
    emergency_contact: str = Field(default="", max_length=120)


class PasswordChangeRequest(BaseModel):
    old_password: str = Field(min_length=4, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class AssignmentCreate(BaseModel):
    questionnaire_id: int
    user_id: int
    due_date: Optional[str] = None


class AnswerItem(BaseModel):
    question_id: int
    value: int


class SubmitResponseRequest(BaseModel):
    assignment_id: Optional[int] = None
    questionnaire_id: int
    answers: list[AnswerItem]


class DraftSaveRequest(BaseModel):
    answers: list[AnswerItem] = Field(default_factory=list)
    current_index: int = Field(default=0, ge=0)
    consent_started: bool = False


class MessageCreate(BaseModel):
    receiver_id: Optional[int] = None
    content: str = Field(min_length=1, max_length=1200)


class FeedbackCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    description: str = Field(min_length=4, max_length=1200)
    severity: str = Field(default="medium", pattern="^(low|medium|high)$")


class QuestionnaireCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=40)
    description: str = Field(min_length=4, max_length=1000)
    questions: list[str] = Field(min_length=2)


class PrescriptionUpdate(BaseModel):
    report_id: int
    counselor_note: str = Field(min_length=2, max_length=1200)


class FeedbackStatusUpdate(BaseModel):
    feedback_id: int
    status: str = Field(pattern="^(open|processing|resolved)$")


@contextmanager
def db() -> Any:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute("PRAGMA journal_mode = WAL")
    connection.execute("PRAGMA busy_timeout = 5000")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    salt = salt or secrets.token_bytes(16)
    digest = pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt.hex()}${digest.hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, iterations, salt_hex, digest_hex = encoded.split("$", 3)
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    candidate = pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt_hex), int(iterations))
    return secrets.compare_digest(candidate.hex(), digest_hex)


def row_to_dict(row: Optional[sqlite3.Row]) -> Optional[dict[str, Any]]:
    if row is None:
        return None
    return {key: row[key] for key in row.keys()}


def parse_json(value: Optional[str], fallback: Any) -> Any:
    if not value:
        return fallback
    return json.loads(value)


def ensure_profile(connection: sqlite3.Connection, user_id: int, consent_privacy: bool = False) -> None:
    connection.execute(
        """
        INSERT OR IGNORE INTO user_profiles (user_id, consent_privacy, updated_at)
        VALUES (?, ?, ?)
        """,
        (user_id, 1 if consent_privacy else 0, now_iso()),
    )


def profile_payload(user_row: sqlite3.Row, profile_row: Optional[sqlite3.Row]) -> dict[str, Any]:
    profile = row_to_dict(profile_row) or {}
    return {
        **public_user(user_row),
        "age_group": profile.get("age_group", ""),
        "gender": profile.get("gender", ""),
        "education_stage": profile.get("education_stage", ""),
        "school": profile.get("school", ""),
        "major_interest": profile.get("major_interest", ""),
        "assessment_goal": profile.get("assessment_goal", ""),
        "phone": profile.get("phone", ""),
        "email": profile.get("email", ""),
        "emergency_contact": profile.get("emergency_contact", ""),
        "consent_privacy": bool(profile.get("consent_privacy", 0)),
        "profile_updated_at": profile.get("updated_at", ""),
    }


def get_profile(connection: sqlite3.Connection, user_id: int) -> dict[str, Any]:
    user_row = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    if not user_row:
        raise HTTPException(status_code=404, detail="用户不存在")
    ensure_profile(connection, user_id)
    profile_row = connection.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user_id,)).fetchone()
    return profile_payload(user_row, profile_row)


def create_schema(connection: sqlite3.Connection) -> None:
    connection.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            display_name TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('developer', 'counselor', 'user')),
            password_hash TEXT NOT NULL,
            department TEXT NOT NULL DEFAULT '',
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            expires_at TEXT
        );

        CREATE TABLE IF NOT EXISTS user_profiles (
            user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            age_group TEXT NOT NULL DEFAULT '',
            gender TEXT NOT NULL DEFAULT '',
            education_stage TEXT NOT NULL DEFAULT '',
            school TEXT NOT NULL DEFAULT '',
            major_interest TEXT NOT NULL DEFAULT '',
            assessment_goal TEXT NOT NULL DEFAULT '',
            phone TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL DEFAULT '',
            emergency_contact TEXT NOT NULL DEFAULT '',
            consent_privacy INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS questionnaires (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            code TEXT UNIQUE,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('draft', 'active', 'archived')),
            created_by INTEGER REFERENCES users(id),
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS questions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id) ON DELETE CASCADE,
            text TEXT NOT NULL,
            dimension TEXT NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS options (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
            label TEXT NOT NULL,
            value INTEGER NOT NULL,
            sort_order INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id),
            user_id INTEGER NOT NULL REFERENCES users(id),
            assigned_by INTEGER REFERENCES users(id),
            status TEXT NOT NULL CHECK(status IN ('pending', 'completed')),
            due_date TEXT,
            created_at TEXT NOT NULL,
            completed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS responses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            assignment_id INTEGER REFERENCES assignments(id),
            questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id),
            user_id INTEGER NOT NULL REFERENCES users(id),
            answers_json TEXT NOT NULL,
            score INTEGER NOT NULL,
            level TEXT NOT NULL,
            dimensions_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS response_drafts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            assignment_id INTEGER REFERENCES assignments(id) ON DELETE CASCADE,
            questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id),
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            answers_json TEXT NOT NULL,
            current_index INTEGER NOT NULL DEFAULT 0,
            consent_started INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            UNIQUE(user_id, assignment_id, questionnaire_id)
        );

        CREATE TABLE IF NOT EXISTS reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            response_id INTEGER NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id),
            questionnaire_id INTEGER NOT NULL REFERENCES questionnaires(id),
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            recommendation TEXT NOT NULL,
            report_data_json TEXT NOT NULL DEFAULT '{}',
            counselor_note TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL CHECK(status IN ('generated', 'reviewed')),
            created_at TEXT NOT NULL,
            reviewed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id INTEGER NOT NULL REFERENCES users(id),
            receiver_id INTEGER REFERENCES users(id),
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            read_at TEXT
        );

        CREATE TABLE IF NOT EXISTS feedback (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL REFERENCES users(id),
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            severity TEXT NOT NULL CHECK(severity IN ('low', 'medium', 'high')),
            status TEXT NOT NULL CHECK(status IN ('open', 'processing', 'resolved')),
            created_at TEXT NOT NULL,
            resolved_at TEXT
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            actor_id INTEGER REFERENCES users(id),
            action TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id INTEGER,
            metadata_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL
        );
        """
    )


def ensure_profiles_for_existing_users(connection: sqlite3.Connection) -> None:
    rows = connection.execute("SELECT id FROM users").fetchall()
    for row in rows:
        ensure_profile(connection, row["id"], False)


def ensure_column(connection: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    columns = {row["name"] for row in connection.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in columns:
        connection.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def migrate_existing_schema(connection: sqlite3.Connection) -> None:
    ensure_column(connection, "questionnaires", "code", "TEXT")
    ensure_column(connection, "reports", "report_data_json", "TEXT NOT NULL DEFAULT '{}'")
    connection.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_questionnaires_code ON questionnaires(code) WHERE code IS NOT NULL")


def seed_if_empty(connection: sqlite3.Connection) -> None:
    exists = connection.execute("SELECT COUNT(*) AS count FROM users").fetchone()["count"]
    if exists:
        return

    users = [
        ("dev", "系统开发者", "developer", "平台技术部"),
        ("counselor", "李老师", "counselor", "心理咨询中心"),
        ("user", "张同学", "user", "高三一班"),
        ("user2", "王同学", "user", "高三二班"),
    ]
    for username, display_name, role, department in users:
        connection.execute(
            """
            INSERT INTO users (username, display_name, role, password_hash, department, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (username, display_name, role, hash_password("123456"), department, now_iso()),
        )

    counselor_id = connection.execute("SELECT id FROM users WHERE username = ?", ("counselor",)).fetchone()["id"]
    dev_id = connection.execute("SELECT id FROM users WHERE username = ?", ("dev",)).fetchone()["id"]
    user_id = connection.execute("SELECT id FROM users WHERE username = ?", ("user",)).fetchone()["id"]
    user2_id = connection.execute("SELECT id FROM users WHERE username = ?", ("user2",)).fetchone()["id"]

    seed_profiles = [
        (dev_id, "", "", "", "", "系统维护与数据安全", "平台调试、数据库维护与接口验证", "", "dev@example.local", "", 1),
        (counselor_id, "", "", "", "", "心理咨询与职业规划", "测评部署、报告审核与咨询跟进", "", "counselor@example.local", "", 1),
        (user_id, "高中阶段", "未填写", "高三", "示例中学", "职业规划、升学选择", "了解职业成熟度并制定升学行动计划", "", "user@example.local", "家长 13800000000", 1),
        (user2_id, "高中阶段", "未填写", "高三", "示例中学", "兴趣探索", "了解兴趣倾向，为专业选择提供参考", "", "user2@example.local", "", 1),
    ]
    for item in seed_profiles:
        connection.execute(
            """
            INSERT INTO user_profiles (user_id, age_group, gender, education_stage, school, major_interest, assessment_goal, phone, email, emergency_contact, consent_privacy, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (*item, now_iso()),
        )

    questionnaires = [
        {
            "title": "职业成熟度量表",
            "category": "职业测评",
            "description": "评估学生在职业认知、决策准备和行动计划方面的成熟度。",
            "created_by": counselor_id,
            "questions": [
                ("我清楚自己适合哪些职业方向。", "职业认知"),
                ("我了解目标职业需要的能力和学历路径。", "信息探索"),
                ("面对升学或就业选择时，我能比较不同方案的利弊。", "决策能力"),
                ("我已经制定了近期学习或能力提升计划。", "行动计划"),
                ("遇到职业选择困惑时，我会主动寻求帮助。", "支持利用"),
            ],
        },
        {
            "title": "兴趣倾向测验",
            "category": "兴趣测评",
            "description": "帮助用户了解自身兴趣偏好，为专业和职业探索提供参考。",
            "created_by": counselor_id,
            "questions": [
                ("我喜欢分析数据、规律或复杂问题。", "研究型"),
                ("我喜欢设计、写作、音乐或其他创造性活动。", "艺术型"),
                ("我喜欢组织活动并推动团队完成目标。", "企业型"),
                ("我愿意帮助他人解决学习、情绪或生活问题。", "社会型"),
                ("我喜欢按照清晰规则完成细致的事务工作。", "常规型"),
            ],
        },
        {
            "title": "价值观问卷",
            "category": "心理测评",
            "description": "识别个人在稳定性、成长性、贡献感和自主性方面的核心价值倾向。",
            "created_by": dev_id,
            "questions": [
                ("我重视稳定、安全和可预期的发展环境。", "稳定性"),
                ("我希望工作或学习能持续带来成长挑战。", "成长性"),
                ("我看重自己的努力是否能帮助他人或社会。", "贡献感"),
                ("我希望拥有较高的自主安排空间。", "自主性"),
            ],
        },
    ]

    option_labels = ["非常不同意", "不同意", "一般", "同意", "非常同意"]
    for item in questionnaires:
        cursor = connection.execute(
            """
            INSERT INTO questionnaires (title, category, description, status, created_by, created_at)
            VALUES (?, ?, ?, 'active', ?, ?)
            """,
            (item["title"], item["category"], item["description"], item["created_by"], now_iso()),
        )
        questionnaire_id = cursor.lastrowid
        for index, (text, dimension) in enumerate(item["questions"], start=1):
            question_cursor = connection.execute(
                """
                INSERT INTO questions (questionnaire_id, text, dimension, sort_order)
                VALUES (?, ?, ?, ?)
                """,
                (questionnaire_id, text, dimension, index),
            )
            question_id = question_cursor.lastrowid
            for option_index, label in enumerate(option_labels, start=1):
                connection.execute(
                    """
                    INSERT INTO options (question_id, label, value, sort_order)
                    VALUES (?, ?, ?, ?)
                    """,
                    (question_id, label, option_index, option_index),
                )

    connection.execute(
        """
        INSERT INTO assignments (questionnaire_id, user_id, assigned_by, status, due_date, created_at)
        VALUES (1, ?, ?, 'pending', '2026-08-15', ?), (2, ?, ?, 'pending', '2026-08-20', ?)
        """,
        (user_id, counselor_id, now_iso(), user2_id, counselor_id, now_iso()),
    )
    connection.execute(
        """
        INSERT INTO messages (sender_id, receiver_id, content, created_at)
        VALUES (?, ?, '请在本周内完成职业成熟度量表，报告生成后我会进行解读。', ?)
        """,
        (counselor_id, user_id, now_iso()),
    )
    connection.execute(
        """
        INSERT INTO feedback (user_id, title, description, severity, status, created_at)
        VALUES (?, '报告页面加载较慢', '进入报告详情时偶尔需要刷新才能显示图表。', 'medium', 'processing', ?)
        """,
        (user_id, now_iso()),
    )


def seed_reference_assessments(connection: sqlite3.Connection) -> None:
    creator = connection.execute("SELECT id FROM users WHERE role = 'counselor' ORDER BY id LIMIT 1").fetchone()
    creator_id = creator["id"] if creator else None
    for code, assessment in ASSESSMENTS.items():
        exists = connection.execute("SELECT id FROM questionnaires WHERE code = ?", (code,)).fetchone()
        if exists:
            continue
        cursor = connection.execute(
            """
            INSERT INTO questionnaires (code, title, category, description, status, created_by, created_at)
            VALUES (?, ?, ?, ?, 'active', ?, ?)
            """,
            (code, assessment["title"], assessment["category"], assessment["description"], creator_id, now_iso()),
        )
        questionnaire_id = cursor.lastrowid
        for index, item in enumerate(assessment["questions"], start=1):
            question_cursor = connection.execute(
                """
                INSERT INTO questions (questionnaire_id, text, dimension, sort_order)
                VALUES (?, ?, ?, ?)
                """,
                (questionnaire_id, item["text"], item["dimension"], index),
            )
            question_id = question_cursor.lastrowid
            for option_index, option in enumerate(item["options"], start=1):
                connection.execute(
                    """
                    INSERT INTO options (question_id, label, value, sort_order)
                    VALUES (?, ?, ?, ?)
                    """,
                    (question_id, option["label"], option["value"], option_index),
                )


def log_audit(connection: sqlite3.Connection, actor_id: Optional[int], action: str, entity_type: str, entity_id: Optional[int] = None, metadata: Optional[dict[str, Any]] = None) -> None:
    connection.execute(
        """
        INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, metadata_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (actor_id, action, entity_type, entity_id, json.dumps(metadata or {}, ensure_ascii=False), now_iso()),
    )


def public_user(row: Union[sqlite3.Row, dict[str, Any]]) -> dict[str, Any]:
    data = dict(row)
    return {
        "id": data["id"],
        "username": data["username"],
        "display_name": data["display_name"],
        "role": data["role"],
        "role_label": ROLE_LABELS[data["role"]],
        "department": data["department"],
    }


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="未登录或令牌无效")
    token = authorization.removeprefix("Bearer ").strip()
    with db() as connection:
        row = connection.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND u.is_active = 1
            """,
            (token,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="会话不存在或已失效")
        return public_user(row)


def require_permission(permission: str):
    def dependency(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
        if permission not in ROLE_PERMISSIONS[user["role"]]:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="当前角色无权访问该功能")
        return user

    return dependency


def get_questionnaire_detail(connection: sqlite3.Connection, questionnaire_id: int) -> dict[str, Any]:
    questionnaire = connection.execute(
        "SELECT * FROM questionnaires WHERE id = ?",
        (questionnaire_id,),
    ).fetchone()
    if not questionnaire:
        raise HTTPException(status_code=404, detail="问卷不存在")
    questions = connection.execute(
        "SELECT * FROM questions WHERE questionnaire_id = ? ORDER BY sort_order",
        (questionnaire_id,),
    ).fetchall()
    question_items = []
    for question in questions:
        options = connection.execute(
            "SELECT id, label, value FROM options WHERE question_id = ? ORDER BY sort_order",
            (question["id"],),
        ).fetchall()
        question_items.append({**row_to_dict(question), "options": [row_to_dict(option) for option in options]})
    return {**row_to_dict(questionnaire), "questions": question_items}


def resolve_response_context(connection: sqlite3.Connection, assignment_id: Optional[int], questionnaire_id: int, user: dict[str, Any]) -> tuple[Optional[sqlite3.Row], int, int]:
    if assignment_id:
        assignment = connection.execute("SELECT * FROM assignments WHERE id = ?", (assignment_id,)).fetchone()
        if not assignment:
            raise HTTPException(status_code=404, detail="任务不存在")
        if user["role"] == "user" and assignment["user_id"] != user["id"]:
            raise HTTPException(status_code=403, detail="不能操作他人的测评任务")
        if assignment["questionnaire_id"] != questionnaire_id:
            raise HTTPException(status_code=400, detail="任务与问卷不匹配")
        return assignment, assignment["questionnaire_id"], assignment["user_id"]
    return None, questionnaire_id, user["id"]


def get_valid_answer_values(connection: sqlite3.Connection, question_ids: set[int]) -> dict[int, set[int]]:
    if not question_ids:
        return {}
    placeholders = ",".join("?" for _ in question_ids)
    rows = connection.execute(
        f"SELECT question_id, value FROM options WHERE question_id IN ({placeholders})",
        tuple(question_ids),
    ).fetchall()
    valid_values: dict[int, set[int]] = {question_id: set() for question_id in question_ids}
    for row in rows:
        valid_values[row["question_id"]].add(row["value"])
    return valid_values


def validate_answer_subset(connection: sqlite3.Connection, questionnaire_id: int, answers: list[AnswerItem]) -> None:
    question_rows = connection.execute("SELECT id FROM questions WHERE questionnaire_id = ?", (questionnaire_id,)).fetchall()
    valid_ids = {row["id"] for row in question_rows}
    valid_values = get_valid_answer_values(connection, valid_ids)
    for answer in answers:
        if answer.question_id not in valid_ids:
            raise HTTPException(status_code=400, detail="草稿包含无效题目")
        if answer.value not in valid_values.get(answer.question_id, set()):
            raise HTTPException(status_code=400, detail="草稿包含无效选项")


def normalize_answers_for_scoring(question_rows: list[sqlite3.Row], answers: list[AnswerItem]) -> list[dict[str, int]]:
    order_by_id = {row["id"]: index for index, row in enumerate(question_rows, start=1)}
    return [{"question_id": order_by_id[answer.question_id], "value": answer.value} for answer in answers]


def report_view_payload(row: sqlite3.Row) -> dict[str, Any]:
    item = row_to_dict(row) or {}
    dimensions = parse_json(item.pop("dimensions_json", "{}"), {})
    report_data = parse_json(item.pop("report_data_json", "{}"), {})
    report_data.setdefault("dimensions", dimensions)
    report_data.setdefault("score", item.get("score"))
    report_data.setdefault("level", item.get("level"))
    report_data.setdefault("summary", item.get("summary", ""))
    report_data.setdefault("recommendation", item.get("recommendation", ""))
    return {**item, **report_data, "dimensions": report_data.get("dimensions", dimensions)}


def calculate_score(connection: sqlite3.Connection, questionnaire_id: int, answers: list[AnswerItem]) -> tuple[float, str, dict[str, Any], str, str, dict[str, Any]]:
    questionnaire = connection.execute(
        "SELECT code FROM questionnaires WHERE id = ?",
        (questionnaire_id,),
    ).fetchone()
    question_rows = connection.execute(
        "SELECT id, dimension FROM questions WHERE questionnaire_id = ? ORDER BY sort_order",
        (questionnaire_id,),
    ).fetchall()
    dimensions_by_question = {row["id"]: row["dimension"] for row in question_rows}
    if not dimensions_by_question:
        raise HTTPException(status_code=404, detail="问卷暂无题目")

    submitted = {answer.question_id: answer.value for answer in answers}
    missing = [question_id for question_id in dimensions_by_question if question_id not in submitted]
    if missing:
        raise HTTPException(status_code=400, detail="仍有题目未作答")
    validate_answer_subset(connection, questionnaire_id, answers)

    code = questionnaire["code"] if questionnaire else None
    if code in ASSESSMENTS:
        report = score_assessment(code, normalize_answers_for_scoring(question_rows, answers))
        return report["score"], report["level"], report["dimensions"], report["summary"], report["recommendation"], report

    total = 0
    dimension_scores: dict[str, int] = {}
    for question_id, value in submitted.items():
        total += value
        dimension = dimensions_by_question[question_id]
        dimension_scores[dimension] = dimension_scores.get(dimension, 0) + value

    max_score = len(dimensions_by_question) * 5
    ratio = total / max_score
    if ratio >= 0.8:
        level = "优势明显"
        summary = "测评结果显示，你在本项能力或倾向上表现突出，具备较好的自我认知和行动基础。"
        recommendation = "建议继续保持当前优势，并将测评结果转化为阶段目标和具体行动计划。"
    elif ratio >= 0.6:
        level = "发展良好"
        summary = "测评结果显示，你已经具备一定基础，但仍有部分维度可以继续深化。"
        recommendation = "建议结合报告中的高低分维度，优先选择一到两个方向进行探索和练习。"
    else:
        level = "需要支持"
        summary = "测评结果显示，你在相关领域仍处于探索阶段，可能需要更多信息、陪伴或专业支持。"
        recommendation = "建议与咨询师进一步沟通，拆解困惑来源，并制定更小、更可执行的改进步骤。"
    report = {
        "score": total,
        "level": level,
        "dimensions": dimension_scores,
        "summary": summary,
        "recommendation": recommendation,
        "top_dimensions": sorted(dimension_scores.items(), key=lambda x: x[1], reverse=True)[:3],
        "dimension_descriptions": {},
        "actions": ["与咨询师沟通报告结果。", "选择一个高分维度形成行动计划。"],
        "chart": [{"label": key, "value": value} for key, value in dimension_scores.items()],
    }
    return total, level, dimension_scores, summary, recommendation, report


@app.on_event("startup")
def startup() -> None:
    with db() as connection:
        create_schema(connection)
        migrate_existing_schema(connection)
        seed_if_empty(connection)
        ensure_profiles_for_existing_users(connection)
        seed_reference_assessments(connection)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "database": "sqlite", "time": now_iso()}


@app.post("/api/auth/login")
def login(payload: LoginRequest) -> dict[str, Any]:
    with db() as connection:
        user = connection.execute(
            "SELECT * FROM users WHERE username = ? AND is_active = 1",
            (payload.username,),
        ).fetchone()
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="账号或密码错误")
        token = secrets.token_urlsafe(32)
        connection.execute(
            "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
            (token, user["id"], now_iso()),
        )
        ensure_profile(connection, user["id"])
        log_audit(connection, user["id"], "login", "session", None)
        return {"token": token, "user": public_user(user), "permissions": sorted(ROLE_PERMISSIONS[user["role"]])}


@app.post("/api/auth/register")
def register(payload: RegisterRequest) -> dict[str, Any]:
    if not payload.consent_privacy:
        raise HTTPException(status_code=400, detail="注册前必须阅读并同意隐私与测评说明")
    with db() as connection:
        exists = connection.execute("SELECT id FROM users WHERE username = ?", (payload.username,)).fetchone()
        if exists:
            raise HTTPException(status_code=409, detail="该账号已被使用")
        cursor = connection.execute(
            """
            INSERT INTO users (username, display_name, role, password_hash, department, created_at)
            VALUES (?, ?, 'user', ?, ?, ?)
            """,
            (payload.username, payload.display_name, hash_password(payload.password), payload.department, now_iso()),
        )
        user_id = cursor.lastrowid
        connection.execute(
            """
            INSERT INTO user_profiles (user_id, age_group, gender, education_stage, school, major_interest, assessment_goal, phone, email, emergency_contact, consent_privacy, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                user_id,
                payload.age_group,
                payload.gender,
                payload.education_stage,
                payload.school,
                payload.major_interest,
                payload.assessment_goal,
                payload.phone,
                payload.email,
                payload.emergency_contact,
                now_iso(),
            ),
        )
        token = secrets.token_urlsafe(32)
        connection.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user_id, now_iso()))
        user = connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        log_audit(connection, user_id, "register", "user", user_id, {"role": "user"})
        return {"token": token, "user": public_user(user), "permissions": sorted(ROLE_PERMISSIONS["user"])}


@app.post("/api/auth/logout")
def logout(authorization: Optional[str] = Header(default=None), user: dict[str, Any] = Depends(get_current_user)) -> dict[str, str]:
    token = authorization.removeprefix("Bearer ").strip() if authorization else ""
    with db() as connection:
        connection.execute("DELETE FROM sessions WHERE token = ?", (token,))
        log_audit(connection, user["id"], "logout", "session", None)
        return {"status": "logged_out"}


@app.get("/api/auth/me")
def me(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": user, "permissions": sorted(ROLE_PERMISSIONS[user["role"]])}


@app.get("/api/profile")
def read_profile(user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db() as connection:
        return get_profile(connection, user["id"])


@app.put("/api/profile")
def update_profile(payload: ProfileUpdate, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    with db() as connection:
        connection.execute(
            "UPDATE users SET display_name = ?, department = ? WHERE id = ?",
            (payload.display_name, payload.department, user["id"]),
        )
        ensure_profile(connection, user["id"])
        connection.execute(
            """
            UPDATE user_profiles
            SET age_group = ?, gender = ?, education_stage = ?, school = ?, major_interest = ?, assessment_goal = ?, phone = ?, email = ?, emergency_contact = ?, updated_at = ?
            WHERE user_id = ?
            """,
            (
                payload.age_group,
                payload.gender,
                payload.education_stage,
                payload.school,
                payload.major_interest,
                payload.assessment_goal,
                payload.phone,
                payload.email,
                payload.emergency_contact,
                now_iso(),
                user["id"],
            ),
        )
        log_audit(connection, user["id"], "update", "profile", user["id"])
        return get_profile(connection, user["id"])


@app.post("/api/profile/password")
def change_password(payload: PasswordChangeRequest, user: dict[str, Any] = Depends(get_current_user)) -> dict[str, str]:
    with db() as connection:
        row = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        if not row or not verify_password(payload.old_password, row["password_hash"]):
            raise HTTPException(status_code=400, detail="原密码不正确")
        connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(payload.new_password), user["id"]))
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
        log_audit(connection, user["id"], "change_password", "user", user["id"])
        return {"status": "password_changed"}


@app.get("/api/dashboard")
def dashboard(user: dict[str, Any] = Depends(require_permission("dashboard:read"))) -> dict[str, Any]:
    with db() as connection:
        if user["role"] == "user":
            pending = connection.execute(
                "SELECT COUNT(*) AS count FROM assignments WHERE user_id = ? AND status = 'pending'",
                (user["id"],),
            ).fetchone()["count"]
            reports = connection.execute(
                "SELECT COUNT(*) AS count FROM reports WHERE user_id = ?",
                (user["id"],),
            ).fetchone()["count"]
            messages = connection.execute(
                "SELECT COUNT(*) AS count FROM messages WHERE receiver_id = ?",
                (user["id"],),
            ).fetchone()["count"]
            return {
                "cards": [
                    {"label": "待完成问卷", "value": pending, "tone": "primary"},
                    {"label": "个人报告", "value": reports, "tone": "success"},
                    {"label": "收到留言", "value": messages, "tone": "warning"},
                ]
            }
        cards = [
            ("用户总数", "SELECT COUNT(*) AS count FROM users WHERE role = 'user'", "primary"),
            ("启用问卷", "SELECT COUNT(*) AS count FROM questionnaires WHERE status = 'active'", "success"),
            ("生成报告", "SELECT COUNT(*) AS count FROM reports", "warning"),
            ("故障反馈", "SELECT COUNT(*) AS count FROM feedback WHERE status != 'resolved'", "danger"),
        ]
        return {
            "cards": [
                {"label": label, "value": connection.execute(sql).fetchone()["count"], "tone": tone}
                for label, sql, tone in cards
            ]
        }


@app.get("/api/users")
def users(user: dict[str, Any] = Depends(require_permission("assignments:read")), role: Optional[str] = Query(default=None)) -> list[dict[str, Any]]:
    with db() as connection:
        if role:
            rows = connection.execute(
                "SELECT * FROM users WHERE role = ? AND is_active = 1 ORDER BY id",
                (role,),
            ).fetchall()
        else:
            rows = connection.execute("SELECT * FROM users WHERE is_active = 1 ORDER BY id").fetchall()
        return [public_user(row) for row in rows]


@app.get("/api/questionnaires")
def questionnaires(user: dict[str, Any] = Depends(require_permission("questionnaires:read"))) -> list[dict[str, Any]]:
    with db() as connection:
        rows = connection.execute(
            """
            SELECT q.*, u.display_name AS creator_name,
                   (SELECT COUNT(*) FROM questions WHERE questionnaire_id = q.id) AS question_count
            FROM questionnaires q
            LEFT JOIN users u ON u.id = q.created_by
            ORDER BY q.created_at DESC
            """
        ).fetchall()
        return [row_to_dict(row) for row in rows]


@app.get("/api/questionnaires/{questionnaire_id}")
def questionnaire_detail(questionnaire_id: int, user: dict[str, Any] = Depends(require_permission("questionnaires:read"))) -> dict[str, Any]:
    with db() as connection:
        return get_questionnaire_detail(connection, questionnaire_id)


@app.post("/api/questionnaires")
def create_questionnaire(payload: QuestionnaireCreate, user: dict[str, Any] = Depends(require_permission("questionnaires:write"))) -> dict[str, Any]:
    with db() as connection:
        cursor = connection.execute(
            """
            INSERT INTO questionnaires (title, category, description, status, created_by, created_at)
            VALUES (?, ?, ?, 'active', ?, ?)
            """,
            (payload.title, payload.category, payload.description, user["id"], now_iso()),
        )
        questionnaire_id = cursor.lastrowid
        labels = ["非常不同意", "不同意", "一般", "同意", "非常同意"]
        for index, text in enumerate(payload.questions, start=1):
            q_cursor = connection.execute(
                """
                INSERT INTO questions (questionnaire_id, text, dimension, sort_order)
                VALUES (?, ?, ?, ?)
                """,
                (questionnaire_id, text, f"维度{index}", index),
            )
            question_id = q_cursor.lastrowid
            for option_index, label in enumerate(labels, start=1):
                connection.execute(
                    "INSERT INTO options (question_id, label, value, sort_order) VALUES (?, ?, ?, ?)",
                    (question_id, label, option_index, option_index),
                )
        log_audit(connection, user["id"], "create", "questionnaire", questionnaire_id)
        return get_questionnaire_detail(connection, questionnaire_id)


@app.get("/api/assignments")
def assignments(user: dict[str, Any] = Depends(get_current_user)) -> list[dict[str, Any]]:
    if user["role"] == "user":
        permission = "questionnaires:read"
    else:
        permission = "assignments:read"
    if permission not in ROLE_PERMISSIONS[user["role"]]:
        raise HTTPException(status_code=403, detail="当前角色无权访问该功能")
    with db() as connection:
        if user["role"] == "user":
            rows = connection.execute(
                """
                SELECT a.*, q.title AS questionnaire_title, q.category, u.display_name AS user_name
                FROM assignments a
                JOIN questionnaires q ON q.id = a.questionnaire_id
                JOIN users u ON u.id = a.user_id
                WHERE a.user_id = ?
                ORDER BY a.created_at DESC
                """,
                (user["id"],),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT a.*, q.title AS questionnaire_title, q.category, u.display_name AS user_name
                FROM assignments a
                JOIN questionnaires q ON q.id = a.questionnaire_id
                JOIN users u ON u.id = a.user_id
                ORDER BY a.created_at DESC
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]


@app.post("/api/assignments")
def create_assignment(payload: AssignmentCreate, user: dict[str, Any] = Depends(require_permission("assignments:write"))) -> dict[str, Any]:
    with db() as connection:
        cursor = connection.execute(
            """
            INSERT INTO assignments (questionnaire_id, user_id, assigned_by, status, due_date, created_at)
            VALUES (?, ?, ?, 'pending', ?, ?)
            """,
            (payload.questionnaire_id, payload.user_id, user["id"], payload.due_date, now_iso()),
        )
        log_audit(connection, user["id"], "create", "assignment", cursor.lastrowid)
        return {"id": cursor.lastrowid, "status": "pending"}


@app.get("/api/response-drafts")
def read_response_draft(
    questionnaire_id: int = Query(...),
    assignment_id: Optional[int] = Query(default=None),
    user: dict[str, Any] = Depends(require_permission("responses:write")),
) -> dict[str, Any]:
    with db() as connection:
        assignment, resolved_questionnaire_id, response_user_id = resolve_response_context(connection, assignment_id, questionnaire_id, user)
        if assignment and assignment["status"] == "completed":
            return {"answers": [], "current_index": 0, "consent_started": False, "completed": True, "updated_at": ""}
        row = connection.execute(
            """
            SELECT * FROM response_drafts
            WHERE user_id = ? AND questionnaire_id = ? AND assignment_id IS ?
            """,
            (response_user_id, resolved_questionnaire_id, assignment_id),
        ).fetchone()
        if not row:
            return {"answers": [], "current_index": 0, "consent_started": False, "completed": False, "updated_at": ""}
        return {
            "answers": parse_json(row["answers_json"], []),
            "current_index": row["current_index"],
            "consent_started": bool(row["consent_started"]),
            "completed": False,
            "updated_at": row["updated_at"],
        }


@app.put("/api/response-drafts")
def save_response_draft(
    payload: DraftSaveRequest,
    questionnaire_id: int = Query(...),
    assignment_id: Optional[int] = Query(default=None),
    user: dict[str, Any] = Depends(require_permission("responses:write")),
) -> dict[str, Any]:
    with db() as connection:
        assignment, resolved_questionnaire_id, response_user_id = resolve_response_context(connection, assignment_id, questionnaire_id, user)
        if assignment and assignment["status"] == "completed":
            raise HTTPException(status_code=409, detail="该测评任务已完成，不能继续保存草稿")
        validate_answer_subset(connection, resolved_questionnaire_id, payload.answers)
        answers_json = json.dumps([answer.model_dump() for answer in payload.answers], ensure_ascii=False)
        updated_at = now_iso()
        connection.execute(
            """
            INSERT INTO response_drafts (assignment_id, questionnaire_id, user_id, answers_json, current_index, consent_started, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, assignment_id, questionnaire_id) DO UPDATE SET
                answers_json = excluded.answers_json,
                current_index = excluded.current_index,
                consent_started = excluded.consent_started,
                updated_at = excluded.updated_at
            """,
            (assignment_id, resolved_questionnaire_id, response_user_id, answers_json, payload.current_index, 1 if payload.consent_started else 0, updated_at),
        )
        return {"status": "saved", "updated_at": updated_at}


@app.post("/api/responses")
def submit_response(payload: SubmitResponseRequest, user: dict[str, Any] = Depends(require_permission("responses:write"))) -> dict[str, Any]:
    with db() as connection:
        assignment, questionnaire_id, response_user_id = resolve_response_context(connection, payload.assignment_id, payload.questionnaire_id, user)
        if assignment and assignment["status"] == "completed":
            raise HTTPException(status_code=409, detail="该测评任务已完成，不能重复提交")

        total, level, dimensions, summary, recommendation, report_data = calculate_score(connection, questionnaire_id, payload.answers)
        cursor = connection.execute(
            """
            INSERT INTO responses (assignment_id, questionnaire_id, user_id, answers_json, score, level, dimensions_json, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.assignment_id,
                questionnaire_id,
                response_user_id,
                json.dumps([answer.model_dump() for answer in payload.answers], ensure_ascii=False),
                total,
                level,
                json.dumps(dimensions, ensure_ascii=False),
                now_iso(),
            ),
        )
        response_id = cursor.lastrowid
        questionnaire = connection.execute("SELECT title FROM questionnaires WHERE id = ?", (questionnaire_id,)).fetchone()
        report_cursor = connection.execute(
            """
            INSERT INTO reports (response_id, user_id, questionnaire_id, title, summary, recommendation, report_data_json, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'generated', ?)
            """,
            (
                response_id,
                response_user_id,
                questionnaire_id,
                f"{questionnaire['title']}测评报告",
                summary,
                recommendation,
                json.dumps(report_data, ensure_ascii=False),
                now_iso(),
            ),
        )
        if payload.assignment_id:
            connection.execute(
                "UPDATE assignments SET status = 'completed', completed_at = ? WHERE id = ?",
                (now_iso(), payload.assignment_id),
            )
        connection.execute(
            """
            DELETE FROM response_drafts
            WHERE user_id = ? AND questionnaire_id = ? AND assignment_id IS ?
            """,
            (response_user_id, questionnaire_id, payload.assignment_id),
        )
        log_audit(connection, user["id"], "submit", "response", response_id, {"score": total, "level": level})
        return {"response_id": response_id, "report_id": report_cursor.lastrowid, "score": total, "level": level, "dimensions": dimensions}


@app.get("/api/reports")
def reports(user: dict[str, Any] = Depends(require_permission("reports:read"))) -> list[dict[str, Any]]:
    with db() as connection:
        if user["role"] == "user":
            rows = connection.execute(
                """
                SELECT r.*, q.title AS questionnaire_title, u.display_name AS user_name, res.score, res.level, res.dimensions_json
                FROM reports r
                JOIN questionnaires q ON q.id = r.questionnaire_id
                JOIN users u ON u.id = r.user_id
                JOIN responses res ON res.id = r.response_id
                WHERE r.user_id = ?
                ORDER BY r.created_at DESC
                """,
                (user["id"],),
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT r.*, q.title AS questionnaire_title, u.display_name AS user_name, res.score, res.level, res.dimensions_json
                FROM reports r
                JOIN questionnaires q ON q.id = r.questionnaire_id
                JOIN users u ON u.id = r.user_id
                JOIN responses res ON res.id = r.response_id
                ORDER BY r.created_at DESC
                """
            ).fetchall()
        return [report_view_payload(row) for row in rows]


@app.get("/api/reports/{report_id}/print")
def print_report(report_id: int, user: dict[str, Any] = Depends(require_permission("reports:read"))) -> Response:
    with db() as connection:
        if user["role"] == "user":
            row = connection.execute(
                """
                SELECT r.*, q.title AS questionnaire_title, u.display_name AS user_name, res.score, res.level, res.dimensions_json
                FROM reports r
                JOIN questionnaires q ON q.id = r.questionnaire_id
                JOIN users u ON u.id = r.user_id
                JOIN responses res ON res.id = r.response_id
                WHERE r.id = ? AND r.user_id = ?
                """,
                (report_id, user["id"]),
            ).fetchone()
        else:
            row = connection.execute(
                """
                SELECT r.*, q.title AS questionnaire_title, u.display_name AS user_name, res.score, res.level, res.dimensions_json
                FROM reports r
                JOIN questionnaires q ON q.id = r.questionnaire_id
                JOIN users u ON u.id = r.user_id
                JOIN responses res ON res.id = r.response_id
                WHERE r.id = ?
                """,
                (report_id,),
            ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="报告不存在")
        report = report_view_payload(row)
        report["report_no"] = f"R{report['id']:06d}"
        return Response(content=printable_report_html(report), media_type="text/html; charset=utf-8")


@app.post("/api/reports/prescription")
def update_prescription(payload: PrescriptionUpdate, user: dict[str, Any] = Depends(require_permission("reports:write"))) -> dict[str, Any]:
    with db() as connection:
        connection.execute(
            """
            UPDATE reports SET counselor_note = ?, status = 'reviewed', reviewed_at = ? WHERE id = ?
            """,
            (payload.counselor_note, now_iso(), payload.report_id),
        )
        log_audit(connection, user["id"], "review", "report", payload.report_id)
        return {"status": "reviewed"}


@app.get("/api/messages")
def list_messages(user: dict[str, Any] = Depends(require_permission("messages:read"))) -> list[dict[str, Any]]:
    with db() as connection:
        if user["role"] == "developer":
            rows = connection.execute(
                """
                SELECT m.*, s.display_name AS sender_name, r.display_name AS receiver_name
                FROM messages m
                JOIN users s ON s.id = m.sender_id
                LEFT JOIN users r ON r.id = m.receiver_id
                ORDER BY m.created_at DESC
                """
            ).fetchall()
        else:
            rows = connection.execute(
                """
                SELECT m.*, s.display_name AS sender_name, r.display_name AS receiver_name
                FROM messages m
                JOIN users s ON s.id = m.sender_id
                LEFT JOIN users r ON r.id = m.receiver_id
                WHERE m.sender_id = ? OR m.receiver_id = ? OR m.receiver_id IS NULL
                ORDER BY m.created_at DESC
                """,
                (user["id"], user["id"]),
            ).fetchall()
        return [row_to_dict(row) for row in rows]


@app.post("/api/messages")
def create_message(payload: MessageCreate, user: dict[str, Any] = Depends(require_permission("messages:write"))) -> dict[str, Any]:
    with db() as connection:
        cursor = connection.execute(
            "INSERT INTO messages (sender_id, receiver_id, content, created_at) VALUES (?, ?, ?, ?)",
            (user["id"], payload.receiver_id, payload.content, now_iso()),
        )
        log_audit(connection, user["id"], "create", "message", cursor.lastrowid)
        return {"id": cursor.lastrowid}


@app.get("/api/feedback")
def list_feedback(user: dict[str, Any] = Depends(get_current_user)) -> list[dict[str, Any]]:
    if user["role"] == "user" and "feedback:write" not in ROLE_PERMISSIONS[user["role"]]:
        raise HTTPException(status_code=403, detail="当前角色无权访问该功能")
    with db() as connection:
        if user["role"] == "user":
            rows = connection.execute(
                """
                SELECT f.*, u.display_name AS user_name
                FROM feedback f JOIN users u ON u.id = f.user_id
                WHERE f.user_id = ?
                ORDER BY f.created_at DESC
                """,
                (user["id"],),
            ).fetchall()
        else:
            if "feedback:read" not in ROLE_PERMISSIONS[user["role"]]:
                raise HTTPException(status_code=403, detail="当前角色无权访问该功能")
            rows = connection.execute(
                """
                SELECT f.*, u.display_name AS user_name
                FROM feedback f JOIN users u ON u.id = f.user_id
                ORDER BY f.created_at DESC
                """
            ).fetchall()
        return [row_to_dict(row) for row in rows]


@app.post("/api/feedback")
def create_feedback(payload: FeedbackCreate, user: dict[str, Any] = Depends(require_permission("feedback:write"))) -> dict[str, Any]:
    with db() as connection:
        cursor = connection.execute(
            """
            INSERT INTO feedback (user_id, title, description, severity, status, created_at)
            VALUES (?, ?, ?, ?, 'open', ?)
            """,
            (user["id"], payload.title, payload.description, payload.severity, now_iso()),
        )
        log_audit(connection, user["id"], "create", "feedback", cursor.lastrowid)
        return {"id": cursor.lastrowid, "status": "open"}


@app.post("/api/feedback/status")
def update_feedback_status(payload: FeedbackStatusUpdate, user: dict[str, Any] = Depends(require_permission("feedback:read"))) -> dict[str, str]:
    with db() as connection:
        connection.execute(
            "UPDATE feedback SET status = ?, resolved_at = CASE WHEN ? = 'resolved' THEN ? ELSE resolved_at END WHERE id = ?",
            (payload.status, payload.status, now_iso(), payload.feedback_id),
        )
        log_audit(connection, user["id"], "update_status", "feedback", payload.feedback_id, {"status": payload.status})
        return {"status": payload.status}


@app.get("/api/admin/tables")
def admin_tables(user: dict[str, Any] = Depends(require_permission("admin:read"))) -> dict[str, Any]:
    table_names = ["users", "questionnaires", "questions", "assignments", "responses", "reports", "messages", "feedback", "audit_logs"]
    with db() as connection:
        tables = []
        for name in table_names:
            count = connection.execute(f"SELECT COUNT(*) AS count FROM {name}").fetchone()["count"]
            sample_rows = connection.execute(f"SELECT * FROM {name} ORDER BY 1 DESC LIMIT 6").fetchall()
            sanitized_rows = []
            for row in sample_rows:
                item = row_to_dict(row)
                item.pop("password_hash", None)
                item.pop("token", None)
                sanitized_rows.append(item)
            tables.append({"name": name, "count": count, "sample_rows": sanitized_rows})
        return {"database": str(DB_PATH), "tables": tables}


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8000"))
    uvicorn.run("app.main:app", host="127.0.0.1", port=port, reload=True)
