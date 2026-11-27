import 'server-only'

import {
  DEFAULT_PLATFORM_SETTINGS,
  type PlatformSettings
} from '@parkhop/core/constants'
import { eq } from 'drizzle-orm'
import { db } from '~/db'
import { platformSettingsTable } from '~/db/schema'

/** The admin's fee and booking settings, or the defaults until they save some. */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  const row = await db.query.platformSettingsTable.findFirst({
    where: eq(platformSettingsTable.id, 1)
  })
  if (!row) return { ...DEFAULT_PLATFORM_SETTINGS }
  return {
    hostCommissionPercent: row.hostCommissionPercent,
    driverFeePercent: row.driverFeePercent,
    freeCancellationHours: row.freeCancellationHours,
    reviewNewSpots: row.reviewNewSpots,
    maxBookingDays: row.maxBookingDays
  }
}
