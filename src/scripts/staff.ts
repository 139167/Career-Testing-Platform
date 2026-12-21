import './env'
import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { closeDb, getDb } from '../lib/db'
import { auditLogs, sessions, users } from '../lib/db/schema'
import { hashPassword } from '../lib/auth/password'
import { createStaffAccount } from '../lib/seed'

function randomPassword(): string {
  return randomBytes(18).toString('base64url')
}

function parseFlags(argv: string[]): Record<string, string> {
  const flags: Record<string, string> = {}
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index]
    if (!item.startsWith('--')) continue
    const key = item.slice(2)
    const next = argv[index + 1]
    if (next && !next.startsWith('--')) {
      flags[key] = next
      index += 1
    } else {
      flags[key] = 'true'
    }
  }
  return flags
}

function requireFlag(flags: Record<string, string>, name: string): string {
  const value = flags[name]
  if (!value) throw new Error(`缺少参数 --${name}`)
  return value
}

async function main() {
  const [command, ...rest] = process.argv.slice(2)
  const flags = parseFlags(rest)
  const db = getDb()

  if (command === 'create-staff') {
    const role = requireFlag(flags, 'role')
    if (role !== 'developer' && role !== 'counselor') {
      throw new Error('role 只能是 developer 或 counselor；普通用户请通过网页注册')
    }
    const generated = !flags.password
    const password = flags.password || randomPassword()
    const id = await createStaffAccount({
      role,
      username: requireFlag(flags, 'username'),
      displayName: requireFlag(flags, 'display-name'),
      department: flags.department ?? '',
      password,
    })
    console.log(`已创建 ${role} 账号 ${flags.username.toLowerCase()}（id=${id}）`)
    if (generated) console.log(`一次性密码（请立即保存）：${password}`)
    return
  }

  if (command === 'list-staff') {
    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        department: users.department,
        isActive: users.isActive,
      })
      .from(users)
      .orderBy(users.id)
    for (const row of rows) {
      if (row.role === 'user') continue
      console.log(
        `${row.id}\t${row.username}\t${row.displayName}\t${row.role}\t${row.isActive ? '启用' : '停用'}\t${row.department}`,
      )
    }
    return
  }

  if (command === 'set-password' || command === 'disable' || command === 'enable') {
    const username = requireFlag(flags, 'username').toLowerCase()
    const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1)
    if (!user) throw new Error(`账号不存在：${username}`)
    if (user.role === 'user') throw new Error('该命令只允许维护 developer/counselor 账号')

    if (command === 'set-password') {
      const generated = !flags.password
      const password = flags.password || randomPassword()
      if (password.length < 10) throw new Error('密码至少需要 10 个字符')
      await db
        .update(users)
        .set({ passwordHash: await hashPassword(password), updatedAt: new Date() })
        .where(eq(users.id, user.id))
      await db.delete(sessions).where(eq(sessions.userId, user.id))
      await db.insert(auditLogs).values({
        actorId: null,
        action: 'server_set_staff_password',
        entityType: 'user',
        entityId: user.id,
      })
      console.log(`已重置 ${username} 的密码，并让其所有会话失效。`)
      if (generated) console.log(`一次性密码（请立即保存）：${password}`)
      return
    }

    const active = command === 'enable'
    await db.update(users).set({ isActive: active, updatedAt: new Date() }).where(eq(users.id, user.id))
    if (!active) await db.delete(sessions).where(eq(sessions.userId, user.id))
    await db.insert(auditLogs).values({
      actorId: null,
      action: active ? 'server_enable_staff' : 'server_disable_staff',
      entityType: 'user',
      entityId: user.id,
    })
    console.log(`${username} 已${active ? '启用' : '停用'}`)
    return
  }

  console.log('用法:')
  console.log('  npm run staff -- create-staff --role counselor --username teacher01 --display-name 王老师 [--department 心理咨询中心] [--password 强密码]')
  console.log('  npm run staff -- list-staff')
  console.log('  npm run staff -- set-password --username teacher01 [--password 强密码]')
  console.log('  npm run staff -- disable --username teacher01')
  console.log('  npm run staff -- enable --username teacher01')
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
