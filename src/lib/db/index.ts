import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

type SqlClient = ReturnType<typeof postgres>
type Database = ReturnType<typeof createDatabase>

declare global {
  // eslint-disable-next-line no-var
  var __ctpSql: SqlClient | undefined
  // eslint-disable-next-line no-var
  var __ctpDb: Database | undefined
}

function connectionString(): string {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL is not configured. Copy .env.example to .env.local and set it.')
  }
  return url
}

function createDatabase(client: SqlClient) {
  return drizzle(client, { schema })
}

export function getSql(): SqlClient {
  if (!globalThis.__ctpSql) {
    globalThis.__ctpSql = postgres(connectionString(), {
      max: 3,
      idle_timeout: 20,
      connect_timeout: 10,
      // Neon's pooled connection does not support the extended protocol
      // features used by prepared statements.
      prepare: false,
    })
  }
  return globalThis.__ctpSql
}

export function getDb(): Database {
  if (!globalThis.__ctpDb) {
    globalThis.__ctpDb = createDatabase(getSql())
  }
  return globalThis.__ctpDb
}

export async function closeDb(): Promise<void> {
  if (globalThis.__ctpSql) {
    await globalThis.__ctpSql.end({ timeout: 5 })
    globalThis.__ctpSql = undefined
    globalThis.__ctpDb = undefined
  }
}

export { schema }
export type { Database }
