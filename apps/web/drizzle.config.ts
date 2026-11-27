import { defineConfig } from 'drizzle-kit'
import { env } from '~/env'

export default defineConfig({
  schema: './src/db/schema.ts',
  dialect: 'postgresql',
  dbCredentials: {
    // Schema changes need a direct connection, not the transaction pooler.
    url: env.DATABASE_URL_UNPOOLED ?? env.DATABASE_URL
  }
})
