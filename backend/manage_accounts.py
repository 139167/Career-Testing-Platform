import argparse
import secrets
import sqlite3
import sys
from getpass import getpass
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))

from app.main import create_schema, db, ensure_profile, ensure_profiles_for_existing_users, hash_password, log_audit, now_iso

STAFF_ROLES = {"developer", "counselor"}


def require_staff_role(role: str) -> str:
    if role not in STAFF_ROLES:
        raise argparse.ArgumentTypeError("role 只能是 developer 或 counselor；普通用户请通过网页注册")
    return role


def read_password(args: argparse.Namespace) -> str:
    if args.password:
        return args.password
    first = getpass("请输入密码：")
    second = getpass("请再次输入密码：")
    if first != second:
        raise SystemExit("两次输入的密码不一致")
    if len(first) < 8:
        raise SystemExit("服务器端管理账号密码至少 8 位")
    return first


def setup_database(connection: sqlite3.Connection) -> None:
    create_schema(connection)
    ensure_profiles_for_existing_users(connection)


def create_staff(args: argparse.Namespace) -> None:
    password = read_password(args)
    with db() as connection:
        setup_database(connection)
        exists = connection.execute("SELECT id FROM users WHERE username = ?", (args.username,)).fetchone()
        if exists:
            raise SystemExit("账号已存在")
        cursor = connection.execute(
            """
            INSERT INTO users (username, display_name, role, password_hash, department, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (args.username, args.display_name, args.role, hash_password(password), args.department, now_iso()),
        )
        user_id = cursor.lastrowid
        ensure_profile(connection, user_id, True)
        connection.execute(
            """
            UPDATE user_profiles
            SET email = ?, major_interest = ?, assessment_goal = ?, consent_privacy = 1, updated_at = ?
            WHERE user_id = ?
            """,
            (args.email, args.specialty, args.work_scope, now_iso(), user_id),
        )
        log_audit(connection, None, "server_create_staff", "user", user_id, {"role": args.role})
        print(f"已创建 {args.role} 账号：{args.username}，用户 ID：{user_id}")


def set_password(args: argparse.Namespace) -> None:
    password = read_password(args)
    with db() as connection:
        setup_database(connection)
        user = connection.execute("SELECT id, role FROM users WHERE username = ?", (args.username,)).fetchone()
        if not user:
            raise SystemExit("账号不存在")
        if user["role"] not in STAFF_ROLES:
            raise SystemExit("该命令只允许维护 developer/counselor 账号密码")
        connection.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(password), user["id"]))
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
        log_audit(connection, None, "server_set_staff_password", "user", user["id"])
        print(f"已重置服务器端管理账号密码：{args.username}")


def set_active(args: argparse.Namespace, active: int) -> None:
    with db() as connection:
        setup_database(connection)
        user = connection.execute("SELECT id, role FROM users WHERE username = ?", (args.username,)).fetchone()
        if not user:
            raise SystemExit("账号不存在")
        if user["role"] not in STAFF_ROLES:
            raise SystemExit("该命令只允许启停 developer/counselor 账号")
        connection.execute("UPDATE users SET is_active = ? WHERE id = ?", (active, user["id"]))
        connection.execute("DELETE FROM sessions WHERE user_id = ?", (user["id"],))
        log_audit(connection, None, "server_set_staff_active", "user", user["id"], {"is_active": bool(active)})
        print(f"已{'启用' if active else '停用'}账号：{args.username}")


def list_staff(_: argparse.Namespace) -> None:
    with db() as connection:
        setup_database(connection)
        rows = connection.execute(
            """
            SELECT id, username, display_name, role, department, is_active, created_at
            FROM users
            WHERE role IN ('developer', 'counselor')
            ORDER BY role, id
            """
        ).fetchall()
        for row in rows:
            status = "启用" if row["is_active"] else "停用"
            print(f"#{row['id']} {row['role']} {row['username']} {row['display_name']} {row['department']} {status} {row['created_at']}")


def main() -> None:
    parser = argparse.ArgumentParser(description="服务器端开发者/咨询师账号管理工具")
    subparsers = parser.add_subparsers(dest="command", required=True)

    create_parser = subparsers.add_parser("create-staff", help="创建开发者或咨询师账号")
    create_parser.add_argument("--role", required=True, type=require_staff_role, help="developer 或 counselor")
    create_parser.add_argument("--username", required=True)
    create_parser.add_argument("--display-name", required=True)
    create_parser.add_argument("--department", default="")
    create_parser.add_argument("--email", default="")
    create_parser.add_argument("--specialty", default="")
    create_parser.add_argument("--work-scope", default="")
    create_parser.add_argument("--password", default="", help="可选；不传则安全交互输入")
    create_parser.set_defaults(func=create_staff)

    password_parser = subparsers.add_parser("set-password", help="重置开发者或咨询师密码")
    password_parser.add_argument("--username", required=True)
    password_parser.add_argument("--password", default="", help="可选；不传则安全交互输入")
    password_parser.set_defaults(func=set_password)

    disable_parser = subparsers.add_parser("disable", help="停用开发者或咨询师账号")
    disable_parser.add_argument("--username", required=True)
    disable_parser.set_defaults(func=lambda args: set_active(args, 0))

    enable_parser = subparsers.add_parser("enable", help="启用开发者或咨询师账号")
    enable_parser.add_argument("--username", required=True)
    enable_parser.set_defaults(func=lambda args: set_active(args, 1))

    list_parser = subparsers.add_parser("list-staff", help="列出开发者和咨询师账号")
    list_parser.set_defaults(func=list_staff)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
