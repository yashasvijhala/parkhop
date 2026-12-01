/**
 * @fileoverview Postgres enum definitions. Each constant maps to a
 * `CREATE TYPE ... AS ENUM` referenced by columns in `schema.ts`.
 *
 * @module db/enums
 */
import { CURRENCIES } from '@parkhop/core/constants'
import {
  BOOKING_MODES,
  BOOKING_STATUSES,
  SPOT_STATUSES,
  SPOT_TYPES,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import {
  HOST_VERIFICATION_DOC_TYPES,
  HOST_VERIFICATION_STATUSES
} from '@parkhop/core/services'
import { pgEnum } from 'drizzle-orm/pg-core'

// ─── Support ────────────────────────────────────────────────────

export const supportTicketStatusEnum = pgEnum('support_ticket_status_enum', [
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed'
])

export const supportTicketPriorityEnum = pgEnum(
  'support_ticket_priority_enum',
  ['low', 'medium', 'high', 'urgent']
)

// ─── Parking ────────────────────────────────────────────────────

export const spotStatusEnum = pgEnum('spot_status_enum', SPOT_STATUSES)
export const spotTypeEnum = pgEnum('spot_type_enum', SPOT_TYPES)
export const bookingModeEnum = pgEnum('booking_mode_enum', BOOKING_MODES)
export const bookingStatusEnum = pgEnum('booking_status_enum', BOOKING_STATUSES)
export const vehicleTypeEnum = pgEnum('vehicle_type_enum', VEHICLE_TYPES)
export const currencyEnum = pgEnum('currency_enum', CURRENCIES)
/** Gallery photos are public; arrival photos show only after booking. */
export const photoKindEnum = pgEnum('photo_kind_enum', ['gallery', 'arrival'])

/**
 * - **unpaid**: no card charge yet
 * - **authorized**: the card is held while the host decides
 * - **paid**: charged
 * - **refunded**: given back in full
 * - **released**: a hold was let go without charging
 */
export const paymentStatusEnum = pgEnum('payment_status_enum', [
  'unpaid',
  'authorized',
  'paid',
  'refunded',
  'released'
])

/** Who ended a booking early. */
export const cancelledByEnum = pgEnum('cancelled_by_enum', [
  'driver',
  'host',
  'admin'
])

export const hostVerificationStatusEnum = pgEnum(
  'host_verification_status_enum',
  HOST_VERIFICATION_STATUSES
)

export const hostVerificationDocTypeEnum = pgEnum(
  'host_verification_doc_type_enum',
  HOST_VERIFICATION_DOC_TYPES
)
