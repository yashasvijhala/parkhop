/**
 * Makes an existing account a superadmin, so it can open the admin panel.
 * Run against the database in `DATABASE_URL`:
 * `bun run admin:grant you@example.com`. The person signs in once first so
 * the account exists, then signs out and in again to pick up the role.
 */
import { eq, sql } from 'drizzle-orm'
import { db } from '~/db'
import { usersTable } from '~/db/schema'

const email = process.argv[2]?.trim().toLowerCase()
if (!email || !email.includes('@')) {
  console.error('Pass the account email: bun run admin:grant you@example.com')
  process.exit(1)
}

const [user] = await db
  .update(usersTable)
  .set({ role: 'superadmin' })
  .where(eq(sql`lower(${usersTable.email})`, email))
  .returning({ email: usersTable.email })

if (!user) {
  console.error(
    `No account uses ${email}. Sign in with it once, then run this again.`
  )
  process.exit(1)
}

console.log(
  `${user.email} is now a superadmin. Sign out and in again to open /admin.`
)
process.exit(0)
