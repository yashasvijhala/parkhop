import 'server-only'

import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { db } from '~/db'
import { bookingsTable, spotsTable } from '~/db/schema'

export type HostStats = {
  /** Average stars across all the host's places; null before the first review. */
  rating: number | null
  reviews: number
  /** Stays that started with the guest's code. */
  verifiedStays: number
}

const EMPTY: HostStats = { rating: null, reviews: 0, verifiedStays: 0 }

/**
 * Each host's rating across every place they list, and how many stays
 * really happened, for showing trust on listings and in search.
 */
export async function hostStats(hostIds: string[]) {
  const ids = [...new Set(hostIds)]
  const stats = new Map<string, HostStats>()
  if (!ids.length) return stats
  const [ratings, stays] = await Promise.all([
    db
      .select({
        hostId: spotsTable.hostId,
        sum: sql<number>`sum(${spotsTable.ratingSum})::int`,
        count: sql<number>`sum(${spotsTable.ratingCount})::int`
      })
      .from(spotsTable)
      .where(inArray(spotsTable.hostId, ids))
      .groupBy(spotsTable.hostId),
    db
      .select({
        hostId: bookingsTable.hostId,
        count: sql<number>`count(*)::int`
      })
      .from(bookingsTable)
      .where(
        and(
          inArray(bookingsTable.hostId, ids),
          isNotNull(bookingsTable.checkedInAt),
          eq(bookingsTable.status, 'confirmed')
        )
      )
      .groupBy(bookingsTable.hostId)
  ])
  for (const id of ids) {
    const rated = ratings.find(row => row.hostId === id)
    stats.set(id, {
      rating: rated?.count ? rated.sum / rated.count : null,
      reviews: rated?.count ?? 0,
      verifiedStays: stays.find(row => row.hostId === id)?.count ?? 0
    })
  }
  return stats
}

/** One host's stats. */
export async function statsForHost(hostId: string) {
  return (await hostStats([hostId])).get(hostId) ?? EMPTY
}
