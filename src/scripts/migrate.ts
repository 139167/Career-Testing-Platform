import './env'
import path from 'node:path'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { closeDb, getDb } from '../lib/db'

async function main() {
  await migrate(getDb(), { migrationsFolder: path.join(process.cwd(), 'drizzle') })
  console.log('Database migrations applied.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(async () => {
    await closeDb()
  })
