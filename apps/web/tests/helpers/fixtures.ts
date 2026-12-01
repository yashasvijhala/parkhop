/**
 * Throwaway DB fixtures and auth helpers for Bun tests.
 *
 *   const fx = new Fixtures()
 *   afterEach(() => fx.cleanup())
 *   const { host, spot } = await fx.host()
 *   await asUser(host, () => someAction(...))
 */
import { createId } from '@paralleldrive/cuid2'
import { ALWAYS_OPEN, publicPin } from '@parkhop/core/parking'
import { inArray, or } from 'drizzle-orm'
import { db } from '~/db'
import {
  bookingsTable,
  fileUploadsTable,
  hostAccountsTable,
  hostVerificationsTable,
  spotsTable,
  supportTicketsTable,
  usersTable
} from '~/db/schema'
import { runWithAuthSession } from '../setup/preload'

type User = typeof usersTable.$inferSelect
type SpotInsert = typeof spotsTable.$inferInsert

const uid = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

export class Fixtures {
  private userIds: string[] = []

  async user(
    overrides: { name?: string; email?: string; role?: string | null } = {}
  ): Promise<User> {
    const s = uid()
    const [row] = await db
      .insert(usersTable)
      .values({
        id: `user_${createId()}`,
        name: overrides.name ?? `Test User ${s}`,
        email: overrides.email ?? `test+${s}@example.com`,
        emailVerified: true,
        role: overrides.role ?? 'user'
      })
      .returning()
    if (!row) throw new Error('Failed to create test user')
    this.userIds.push(row.id)
    return row
  }

  /** Platform user for admin-panel tests. */
  platformUser(role: 'admin' | 'superadmin') {
    return this.user({ name: `Platform ${role}`, role })
  }

  /**
   * A host who can be paid and passed the ID check (unless `verified` is
   * false), with one live Instant Book spot in Mumbai that
   * is open around the clock and charges ₹40 an hour.
   */
  async host(
    spot: Partial<SpotInsert> = {},
    { verified = true }: { verified?: boolean } = {}
  ) {
    const host = await this.user({ name: 'Test Host' })
    if (verified) {
      await db.insert(hostVerificationsTable).values({
        userId: host.id,
        status: 'approved',
        documentType: 'pan',
        documentKey: 'data:image/png;base64,iVBORw0KGgo=',
        selfieKey: 'data:image/png;base64,iVBORw0KGgo=',
        last4: '1234'
      })
    }
    await db.insert(hostAccountsTable).values({
      userId: host.id,
      stripeAccountId: `acct_test_${createId()}`,
      country: 'IN',
      currency: 'INR',
      chargesEnabled: true,
      payoutsEnabled: true
    })
    return { host, spot: await this.spot(host.id, spot) }
  }

  /** A live spot for `hostId`; override any field. */
  async spot(hostId: string, overrides: Partial<SpotInsert> = {}) {
    const id = `spot_${createId()}`
    const point = {
      lat: overrides.lat ?? 19.0553,
      lng: overrides.lng ?? 72.8406
    }
    const pin = publicPin(id, point)
    const [row] = await db
      .insert(spotsTable)
      .values({
        id,
        hostId,
        status: 'active',
        title: 'Test driveway',
        type: 'driveway',
        vehicles: ['bike', 'car'],
        amenities: [],
        spaces: 1,
        bookingMode: 'instant',
        currency: 'INR',
        hourlyPrice: 4_000,
        dailyPrice: 30_000,
        address: '1 Test Road, Mumbai',
        area: 'Bandra West, Mumbai',
        accessInstructions: 'Ring the bell.',
        timeZone: 'Asia/Kolkata',
        hours: ALWAYS_OPEN,
        ...overrides,
        ...point,
        publicLat: pin.lat,
        publicLng: pin.lng
      })
      .returning()
    if (!row) throw new Error('Failed to create test spot')
    return row
  }

  /** Records an upload the way `generateUploadUrl` does, without R2. */
  async upload(uploadedBy: string) {
    const fileId = createId()
    const [row] = await db
      .insert(fileUploadsTable)
      .values({
        key: `uploads/users/${uploadedBy}/${fileId}.png`,
        originalName: 'photo.png',
        mimeType: 'image/png',
        size: 1024,
        uploadedBy
      })
      .returning()
    if (!row) throw new Error('Failed to create test upload')
    return row
  }

  async cleanup() {
    if (this.userIds.length) {
      // Bookings keep their spot, as in production, so they go first.
      await db
        .delete(bookingsTable)
        .where(
          or(
            inArray(bookingsTable.driverId, this.userIds),
            inArray(bookingsTable.hostId, this.userIds)
          )
        )
      await db
        .delete(fileUploadsTable)
        .where(inArray(fileUploadsTable.uploadedBy, this.userIds))
      await db
        .delete(supportTicketsTable)
        .where(inArray(supportTicketsTable.userId, this.userIds))
      await db.delete(usersTable).where(inArray(usersTable.id, this.userIds))
      this.userIds = []
    }
  }
}

/** Runs `fn` with `getAuthSession()` returning this user. */
export function asUser<T>(user: User, fn: () => Promise<T>): Promise<T> {
  const isSuperAdmin = user.role === 'superadmin'
  const isAdmin = user.role === 'admin' || isSuperAdmin
  return runWithAuthSession(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      },
      session: { id: `test_session_${user.id}`, userId: user.id },
      isAdmin,
      isSuperAdmin
    },
    fn
  )
}

/** Runs `fn` signed out. */
export function asAnonymous<T>(fn: () => Promise<T>): Promise<T> {
  return runWithAuthSession(null, fn)
}
