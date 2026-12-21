import { config } from 'dotenv'
import { defineConfig } from 'drizzle-kit'
import path from 'node:path'

config({ path: ['.env.local', '.env'] })

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/lib/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://postgres:ctp@localhost:5433/ctp',
  },
  strict: true,
  verbose: false,
})
