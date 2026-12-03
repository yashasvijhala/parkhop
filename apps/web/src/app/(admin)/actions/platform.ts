'use server'

import { MAX_REASON_LENGTH } from '@parkhop/core/constants'
import { REPORT_WINDOW_HOURS } from '@parkhop/core/handover'
import { BOOKING_STATUSES, SPOT_STATUSES } from '@parkhop/core/parking'
import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { z } from 'zod'
import { db } from '~/db'
import {
  bookingsTable,
  hostAccountsTable,
  platformSettingsTable,
  spotPhotosTable,
  spotsTable,
  usersTable
} from '~/db/schema'
import { getPaginationSchema } from '~/lib/actions'
import { cancelBooking } from '~/lib/bookings'
import { MAX_FILTER_VALUES } from '~/lib/constants'
import { AppError, AppErrorCode } from '~/lib/errors'
import { photoColumns, photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import {
  adminActionClient,
  superAdminActionClient,
  withWideEvent
} from '~/lib/safe-action'
import { likeContains } from '~/lib/search'
import { optionalStringValidation, stringValidation } from '~/lib/validations'
import { platformSettingsSchema } from './platform.validation'

export const getPlatformSettingsAction = adminActionClient.action(
  withWideEvent('getPlatformSettingsAction', async () => getPlatformSettings())
)

/**
 * Saves the fees and booking rules. New bookings use them at once; bookings
 * already made keep the fees they were made with.
 */
export const updatePlatformSettingsAction = superAdminActionClient
  .inputSchema(platformSettingsSchema)
  .action(
    withWideEvent(
      'updatePlatformSettingsAction',
      async ({ parsedInput, ctx: { user } }) => {
        await db
          .insert(platformSettingsTable)
          .values({ id: 1, ...parsedInput, updatedBy: user.id })
          .onConflictDoUpdate({
            target: platformSettingsTable.id,
            set: { ...parsedInput, updatedBy: user.id }
          })
        return getPlatformSettings()
      }
    )
  )

/** Money and activity for the dashboard: the last 30 days and all time, per currency. */
export const getAdminOverviewAction = adminActionClient.action(
  withWideEvent('getAdminOverviewAction', async () => {
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    const paid = and(
      eq(bookingsTable.status, 'confirmed'),
      eq(bookingsTable.paymentStatus, 'paid')
    )
    const totals = (where: ReturnType<typeof and>) =>
      db
        .select({
          currency: bookingsTable.currency,
          bookings: sql<number>`count(*)::int`,
          volume: sql<number>`coalesce(sum(${bookingsTable.total}), 0)::int`,
          revenue: sql<number>`coalesce(sum(${bookingsTable.platformFee}), 0)::int`,
          hostPayouts: sql<number>`coalesce(sum(${bookingsTable.hostPayout}), 0)::int`
        })
        .from(bookingsTable)
        .where(where)
        .groupBy(bookingsTable.currency)
    const [recent, allTime, spots, waiting, users] = await Promise.all([
      totals(and(paid, gte(bookingsTable.confirmedAt, since))),
      totals(paid),
      db
        .select({ status: spotsTable.status, value: count() })
        .from(spotsTable)
        .groupBy(spotsTable.status),
      db
        .select({ value: count() })
        .from(spotsTable)
        .where(eq(spotsTable.status, 'pending_review')),
      db.select({ value: count() }).from(usersTable)
    ])
    return {
      recent,
      allTime,
      spots: Object.fromEntries(spots.map(row => [row.status, row.value])),
      waitingReview: waiting[0]?.value ?? 0,
      users: users[0]?.value ?? 0
    }
  })
)

/** Spots, filtered by status, with their host and cover photo. Pending ones first. */
export const getAdminSpotsAction = adminActionClient
  .inputSchema(
    z.object({
      ...getPaginationSchema(20),
      search: optionalStringValidation,
      status: z.array(z.enum(SPOT_STATUSES)).max(MAX_FILTER_VALUES).optional()
    })
  )
  .action(
    withWideEvent(
      'getAdminSpotsAction',
      async ({ parsedInput: { page, limit, search, status } }) => {
        const where = and(
          status?.length ? inArray(spotsTable.status, status) : undefined,
          search
            ? or(
                ilike(spotsTable.title, likeContains(search)),
                ilike(spotsTable.area, likeContains(search)),
                ilike(usersTable.email, likeContains(search))
              )
            : undefined
        )
        const [rows, total] = await Promise.all([
          db
            .select({
              spot: spotsTable,
              hostName: usersTable.name,
              hostEmail: usersTable.email
            })
            .from(spotsTable)
            .innerJoin(usersTable, eq(usersTable.id, spotsTable.hostId))
            .where(where)
            .orderBy(
              desc(sql`${spotsTable.status} = 'pending_review'`),
              desc(spotsTable.updatedAt)
            )
            .limit(limit)
            .offset((page - 1) * limit),
          db
            .select({ value: count() })
            .from(spotsTable)
            .innerJoin(usersTable, eq(usersTable.id, spotsTable.hostId))
            .where(where)
        ])
        const photos = rows.length
          ? await db
              .select(photoColumns)
              .from(spotPhotosTable)
              .where(
                and(
                  inArray(
                    spotPhotosTable.spotId,
                    rows.map(row => row.spot.id)
                  ),
                  eq(spotPhotosTable.kind, 'gallery')
                )
              )
              .orderBy(asc(spotPhotosTable.position))
          : []
        return {
          total: total[0]?.value ?? 0,
          spots: rows.map(row => ({
            ...row.spot,
            hostName: row.hostName,
            hostEmail: row.hostEmail,
            photos: photos
              .filter(photo => photo.spotId === row.spot.id)
              .map(photo => photoUrl(photo))
          }))
        }
      }
    )
  )

/** Approves a spot so drivers can book it, or sends it back with a note for the host. */
export const reviewSpotAction = adminActionClient
  .inputSchema(
    z.object({
      spotId: stringValidation,
      approve: z.boolean(),
      note: z.string().trim().max(MAX_REASON_LENGTH).default('')
    })
  )
  .action(
    withWideEvent(
      'reviewSpotAction',
      async ({ parsedInput: { spotId, approve, note } }) => {
        if (!approve && !note) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Tell the host what to change, so they can fix it and resubmit.'
          )
        }
        const [spot] = await db
          .update(spotsTable)
          .set(
            approve
              ? { status: 'active', reviewNote: null }
              : { status: 'rejected', reviewNote: note }
          )
          .where(eq(spotsTable.id, spotId))
          .returning({ status: spotsTable.status })
        if (!spot) {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'That spot no longer exists.'
          )
        }
        return spot.status
      }
    )
  )

const drivers = alias(usersTable, 'drivers')
const hosts = alias(usersTable, 'hosts')

/** Every booking, newest first, filtered by status or searched by spot, driver, host, or plate. */
export const getAdminBookingsAction = adminActionClient
  .inputSchema(
    z.object({
      ...getPaginationSchema(20),
      search: optionalStringValidation,
      status: z
        .array(z.enum(BOOKING_STATUSES))
        .max(MAX_FILTER_VALUES)
        .optional()
    })
  )
  .action(
    withWideEvent(
      'getAdminBookingsAction',
      async ({ parsedInput: { page, limit, search, status } }) => {
        const where = and(
          status?.length ? inArray(bookingsTable.status, status) : undefined,
          search
            ? or(
                ilike(spotsTable.title, likeContains(search)),
                ilike(bookingsTable.plate, likeContains(search)),
                ilike(drivers.email, likeContains(search)),
                ilike(hosts.email, likeContains(search))
              )
            : undefined
        )
        const base = () =>
          db
            .select({
              booking: bookingsTable,
              spotTitle: spotsTable.title,
              timeZone: spotsTable.timeZone,
              driverEmail: drivers.email,
              hostEmail: hosts.email
            })
            .from(bookingsTable)
            .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
            .leftJoin(drivers, eq(drivers.id, bookingsTable.driverId))
            .leftJoin(hosts, eq(hosts.id, bookingsTable.hostId))
            .where(where)
        const [rows, total] = await Promise.all([
          base()
            .orderBy(desc(bookingsTable.createdAt))
            .limit(limit)
            .offset((page - 1) * limit),
          db
            .select({ value: count() })
            .from(bookingsTable)
            .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
            .leftJoin(drivers, eq(drivers.id, bookingsTable.driverId))
            .leftJoin(hosts, eq(hosts.id, bookingsTable.hostId))
            .where(where)
        ])
        return {
          total: total[0]?.value ?? 0,
          bookings: rows.map(row => ({
            ...row.booking,
            spotTitle: row.spotTitle,
            timeZone: row.timeZone,
            driverEmail: row.driverEmail,
            hostEmail: row.hostEmail
          }))
        }
      }
    )
  )

/** Cancels any booking, for disputes. Refunds the driver in full when asked. */
export const adminCancelBookingAction = adminActionClient
  .inputSchema(
    z.object({
      bookingId: stringValidation,
      refund: z.boolean(),
      reason: z.string().trim().min(1, 'Say why.').max(MAX_REASON_LENGTH)
    })
  )
  .action(
    withWideEvent(
      'adminCancelBookingAction',
      async ({ parsedInput: { bookingId, refund, reason } }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: eq(bookingsTable.id, bookingId)
        })
        if (
          !booking ||
          !['awaiting_payment', 'requested', 'confirmed'].includes(
            booking.status
          )
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This booking has already ended.'
          )
        }
        await cancelBooking(booking, 'admin', { refund, reason })
        return true
      }
    )
  )

/**
 * What Parkardo owes each host paid by hand (Razorpay, India): their share
 * of every paid stay that has ended and has not been paid out yet.
 */
export const getPayoutsOwedAction = adminActionClient.action(
  withWideEvent('getPayoutsOwedAction', async () => {
    const rows = await db
      .select({
        hostId: bookingsTable.hostId,
        name: usersTable.name,
        email: usersTable.email,
        currency: bookingsTable.currency,
        // Cash the guest handed the host is already theirs.
        amount: sql<number>`sum(greatest(${bookingsTable.hostPayout} - ${bookingsTable.cashDue}, 0))::int`,
        stays: sql<number>`count(*)::int`,
        oldest: sql<Date>`min(${bookingsTable.endAt})`,
        bookingIds: sql<string[]>`array_agg(${bookingsTable.id})`,
        payoutMethod: hostAccountsTable.payoutMethod,
        upiId: hostAccountsTable.upiId,
        bankAccountName: hostAccountsTable.bankAccountName,
        bankAccountNumber: hostAccountsTable.bankAccountNumber,
        bankIfsc: hostAccountsTable.bankIfsc
      })
      .from(bookingsTable)
      .innerJoin(usersTable, eq(usersTable.id, bookingsTable.hostId))
      .leftJoin(
        hostAccountsTable,
        eq(hostAccountsTable.userId, bookingsTable.hostId)
      )
      .where(
        and(
          eq(bookingsTable.paymentProvider, 'razorpay'),
          eq(bookingsTable.status, 'confirmed'),
          eq(bookingsTable.paymentStatus, 'paid'),
          isNull(bookingsTable.hostPaidAt),
          lt(bookingsTable.endAt, new Date()),
          gt(bookingsTable.hostPayout, bookingsTable.cashDue),
          // Paid only for stays that started with the guest's code, or a
          // no-show once the guest's chance to report has passed. Bookings
          // from before codes have none.
          or(
            isNotNull(bookingsTable.checkedInAt),
            isNull(bookingsTable.handoverCode),
            lt(
              bookingsTable.endAt,
              new Date(Date.now() - REPORT_WINDOW_HOURS * 3_600_000)
            )
          )
        )
      )
      .groupBy(
        bookingsTable.hostId,
        usersTable.name,
        usersTable.email,
        bookingsTable.currency,
        hostAccountsTable.payoutMethod,
        hostAccountsTable.upiId,
        hostAccountsTable.bankAccountName,
        hostAccountsTable.bankAccountNumber,
        hostAccountsTable.bankIfsc
      )
      .orderBy(
        desc(
          sql`sum(greatest(${bookingsTable.hostPayout} - ${bookingsTable.cashDue}, 0))`
        )
      )
    return rows
  })
)

/**
 * Guests who refused to hand over in the last 90 days, newest first, with
 * how many times each host has been reported.
 */
export const getHandoverReportsAction = adminActionClient.action(
  withWideEvent('getHandoverReportsAction', async () => {
    const since = new Date(Date.now() - 90 * 24 * 3_600_000)
    const rows = await db
      .select({
        id: bookingsTable.id,
        hostId: bookingsTable.hostId,
        hostName: usersTable.name,
        spotTitle: spotsTable.title,
        issue: bookingsTable.handoverIssue,
        note: bookingsTable.cancelReason,
        at: bookingsTable.cancelledAt
      })
      .from(bookingsTable)
      .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
      .leftJoin(usersTable, eq(usersTable.id, bookingsTable.hostId))
      .where(
        and(
          isNotNull(bookingsTable.handoverIssue),
          gt(bookingsTable.cancelledAt, since)
        )
      )
      .orderBy(desc(bookingsTable.cancelledAt))
      .limit(200)
    const perHost = new Map<string, number>()
    for (const row of rows) {
      if (row.hostId)
        perHost.set(row.hostId, (perHost.get(row.hostId) ?? 0) + 1)
    }
    return rows.map(row => ({
      ...row,
      hostReports: row.hostId ? (perHost.get(row.hostId) ?? 0) : 0
    }))
  })
)

/** Records that the listed stays were paid out to their host, with the bank or UPI reference. */
export const markPayoutPaidAction = adminActionClient
  .inputSchema(
    z.object({
      bookingIds: z.array(stringValidation).min(1).max(500),
      reference: z
        .string()
        .trim()
        .min(4, 'Enter the UTR or UPI reference of the transfer.')
        .max(100)
    })
  )
  .action(
    withWideEvent(
      'markPayoutPaidAction',
      async ({ parsedInput: { bookingIds, reference } }) => {
        const updated = await db
          .update(bookingsTable)
          .set({ hostPaidAt: new Date(), hostPayoutRef: reference })
          .where(
            and(
              inArray(bookingsTable.id, bookingIds),
              isNull(bookingsTable.hostPaidAt)
            )
          )
          .returning({ id: bookingsTable.id })
        return { count: updated.length }
      }
    )
  )
