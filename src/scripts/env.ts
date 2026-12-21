import { config } from 'dotenv'

config({ path: ['.env.local', '.env'] })

// Neon's Vercel integration provides both a pooled URL (for the app) and a
// direct URL. CLI scripts run migrations / seed / admin commands, so prefer the
// direct connection when it is present.
if (process.env.DATABASE_URL_UNPOOLED) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED
}
