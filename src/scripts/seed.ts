import './env'
import { randomBytes } from 'node:crypto'
import { closeDb } from '../lib/db'
import { createStaffAccount, seedBuiltInAssessments } from '../lib/seed'

function randomPassword(): string {
  return randomBytes(18).toString('base64url')
}

async function seedOptionalStaff(
  username: string | undefined,
  password: string | undefined,
  displayName: string,
  role: 'developer' | 'counselor',
): Promise<void> {
  if (!username) return
  const effectivePassword = password || randomPassword()
  try {
    const id = await createStaffAccount({
      role,
      username,
      displayName,
      password: effectivePassword,
      department: role === 'developer' ? '平台技术部' : '心理咨询中心',
    })
    console.log(`Created ${role} account ${username.toLowerCase()} (id=${id}).`)
    if (!password) console.log(`Generated password (shown once): ${effectivePassword}`)
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('账号已存在')) {
      console.log(`Staff account ${username} already exists, skipped.`)
      return
    }
    throw error
  }
}

async function main() {
  const result = await seedBuiltInAssessments()
  console.log(`Built-in assessments created: ${result.created.length ? result.created.join(', ') : '(none)'}`)
  console.log(`Built-in assessments skipped: ${result.skipped.length ? result.skipped.join(', ') : '(none)'}`)

  await seedOptionalStaff(
    process.env.SEED_DEV_USERNAME,
    process.env.SEED_DEV_PASSWORD,
    process.env.SEED_DEV_DISPLAY_NAME || '平台维护人员',
    'developer',
  )
  await seedOptionalStaff(
    process.env.SEED_COUNSELOR_USERNAME,
    process.env.SEED_COUNSELOR_PASSWORD,
    process.env.SEED_COUNSELOR_DISPLAY_NAME || '心理咨询师',
    'counselor',
  )
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
