import 'server-only'

import { and, eq, inArray } from 'drizzle-orm'
import { db } from '~/db'
import { hostVerificationsTable } from '~/db/schema'

/**
 * The hosts among `hostIds` whose ID check an admin approved. Only they can
 * take Pit Stops, since guests come into their homes.
 */
export async function approvedHosts(hostIds: string[]) {
  const ids = [...new Set(hostIds)]
  if (!ids.length) return new Set<string>()
  const rows = await db
    .select({ userId: hostVerificationsTable.userId })
    .from(hostVerificationsTable)
    .where(
      and(
        inArray(hostVerificationsTable.userId, ids),
        eq(hostVerificationsTable.status, 'approved')
      )
    )
  return new Set(rows.map(row => row.userId))
}

/** True when the host's ID check is approved. */
export async function isApprovedHost(hostId: string) {
  return (await approvedHosts([hostId])).has(hostId)
}

/** True when a listing offers something that brings guests inside: bags or a washroom. */
export function needsHostId(services: readonly string[]) {
  return services.includes('luggage') || services.includes('freshen')
}
