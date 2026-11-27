import {
  MAX_BOOKING_DAYS_LIMIT,
  MAX_FEE_PERCENT
} from '@parkhop/core/constants'
import { z } from 'zod'

const percent = z.number().min(0).max(MAX_FEE_PERCENT)

/** The admin's fees and booking rules. */
export const platformSettingsSchema = z.object({
  hostCommissionPercent: percent,
  driverFeePercent: percent,
  freeCancellationHours: z.number().int().min(0).max(168),
  reviewNewSpots: z.boolean(),
  maxBookingDays: z.number().int().min(1).max(MAX_BOOKING_DAYS_LIMIT)
})
