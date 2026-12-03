'use server'

import {
  canCheckIn,
  HANDOVER_EARLY_MINUTES,
  MAX_HANDOVER_ATTEMPTS
} from '@parkhop/core/handover'
import { and, asc, desc, eq, gte, inArray, isNull, lt, sql } from 'drizzle-orm'
import { timingSafeEqual } from 'node:crypto'
import { db } from '~/db'
import {
  bookingsTable,
  hostAccountsTable,
  hostVerificationsTable,
  reviewsTable,
  spotsTable,
  usersTable
} from '~/db/schema'
import { env } from '~/env'
import {
  acceptRequest,
  cancelBooking,
  endRequest,
  expireStaleBookings
} from '~/lib/bookings'
import { AppError, AppErrorCode } from '~/lib/errors'
import { authActionClient, withWideEvent } from '~/lib/safe-action'
import {
  assertPersistablePrivateImageValue,
  confirmUpload,
  isR2Key
} from '~/lib/storage'
import { paymentsEnabled, payoutMode, stripe } from '~/lib/stripe'
import {
  answerRequestSchema,
  cancelBookingSchema,
  checkInSchema,
  PAYOUT_COUNTRIES,
  payoutDetailsSchema,
  replyReviewSchema,
  startPayoutsSchema,
  submitHostVerificationSchema
} from './parking.validation'

/** A booking at one of your spots. */
async function loadHostBooking(bookingId: string, userId: string) {
  const booking = await db.query.bookingsTable.findFirst({
    where: and(
      eq(bookingsTable.id, bookingId),
      eq(bookingsTable.hostId, userId)
    )
  })
  if (!booking) {
    throw new AppError(AppErrorCode.NOT_FOUND, 'That booking was not found.')
  }
  return booking
}

/** Copies Stripe's view of a host's account: can they take bookings and be paid? */
async function syncAccount(userId: string) {
  const account = await db.query.hostAccountsTable.findFirst({
    where: eq(hostAccountsTable.userId, userId)
  })
  if (!account?.stripeAccountId) return account ?? null
  const remote = await stripe().accounts.retrieve(account.stripeAccountId)
  const [updated] = await db
    .update(hostAccountsTable)
    .set({
      chargesEnabled: remote.charges_enabled ?? false,
      payoutsEnabled: remote.payouts_enabled ?? false
    })
    .where(eq(hostAccountsTable.userId, userId))
    .returning()
  return updated ?? account
}

/**
 * Everything on the Host tab: payouts, requests to answer, upcoming stays,
 * and earnings per currency.
 */
export const getHostOverviewAction = authActionClient.action(
  withWideEvent('getHostOverviewAction', async ({ ctx: { user } }) => {
    await expireStaleBookings(user.id)
    const now = new Date()
    const select = {
      id: bookingsTable.id,
      status: bookingsTable.status,
      startAt: bookingsTable.startAt,
      endAt: bookingsTable.endAt,
      vehicle: bookingsTable.vehicle,
      plate: bookingsTable.plate,
      service: bookingsTable.service,
      bags: bookingsTable.bags,
      freshenStart: bookingsTable.freshenStart,
      freshenEnd: bookingsTable.freshenEnd,
      guests: bookingsTable.guests,
      evCharge: bookingsTable.evCharge,
      bay: bookingsTable.bay,
      spaces: spotsTable.spaces,
      note: bookingsTable.note,
      currency: bookingsTable.currency,
      hostPayout: bookingsTable.hostPayout,
      paymentMethod: bookingsTable.paymentMethod,
      cashDue: bookingsTable.cashDue,
      checkedInAt: bookingsTable.checkedInAt,
      // Whether the stay needs the guest's code; never the code itself.
      needsCode: sql<boolean>`${bookingsTable.handoverCode} is not null`,
      handoverAttempts: bookingsTable.handoverAttempts,
      expiresAt: bookingsTable.expiresAt,
      spotTitle: spotsTable.title,
      timeZone: spotsTable.timeZone,
      driverName: usersTable.name
    }
    const [account, verification, requests, upcoming, earnings] =
      await Promise.all([
        db.query.hostAccountsTable.findFirst({
          where: eq(hostAccountsTable.userId, user.id)
        }),
        db.query.hostVerificationsTable.findFirst({
          where: eq(hostVerificationsTable.userId, user.id)
        }),
        db
          .select(select)
          .from(bookingsTable)
          .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
          .leftJoin(usersTable, eq(usersTable.id, bookingsTable.driverId))
          .where(
            and(
              eq(bookingsTable.hostId, user.id),
              eq(bookingsTable.status, 'requested')
            )
          )
          .orderBy(asc(bookingsTable.expiresAt)),
        db
          .select(select)
          .from(bookingsTable)
          .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
          .leftJoin(usersTable, eq(usersTable.id, bookingsTable.driverId))
          .where(
            and(
              eq(bookingsTable.hostId, user.id),
              eq(bookingsTable.status, 'confirmed'),
              gte(bookingsTable.endAt, now)
            )
          )
          .orderBy(asc(bookingsTable.startAt))
          .limit(30),
        db
          .select({
            currency: bookingsTable.currency,
            total: sql<number>`sum(${bookingsTable.hostPayout})::int`,
            stays: sql<number>`count(*)::int`
          })
          .from(bookingsTable)
          .where(
            and(
              eq(bookingsTable.hostId, user.id),
              eq(bookingsTable.status, 'confirmed'),
              lt(bookingsTable.endAt, now)
            )
          )
          .groupBy(bookingsTable.currency)
      ])
    const name = (driver: string | null) => driver?.split(' ')[0] ?? 'A driver'
    return {
      paymentsReady: paymentsEnabled(),
      payoutMode: payoutMode(),
      account: account
        ? {
            country: account.country,
            currency: account.currency,
            chargesEnabled: account.chargesEnabled,
            payoutsEnabled: account.payoutsEnabled,
            payoutMethod: account.payoutMethod,
            upiId: account.upiId,
            bankAccountName: account.bankAccountName,
            // Only the last digits leave the server.
            bankAccountLast4: account.bankAccountNumber?.slice(-4) ?? null,
            bankIfsc: account.bankIfsc
          }
        : null,
      verification: verification
        ? {
            status: verification.status,
            documentType: verification.documentType,
            last4: verification.last4,
            rejectReason: verification.rejectReason,
            reviewedAt: verification.reviewedAt,
            updatedAt: verification.updatedAt
          }
        : null,
      requests: requests.map(r => ({ ...r, driverName: name(r.driverName) })),
      upcoming: upcoming.map(r => ({ ...r, driverName: name(r.driverName) })),
      earnings
    }
  })
)

/**
 * Starts Stripe's payout setup, where Stripe checks who you are and takes
 * your bank details. Returns the page to send you to.
 */
export const startPayoutsAction = authActionClient
  .inputSchema(startPayoutsSchema)
  .action(
    withWideEvent(
      'startPayoutsAction',
      async ({ parsedInput: { country }, ctx: { user } }) => {
        let account = await db.query.hostAccountsTable.findFirst({
          where: eq(hostAccountsTable.userId, user.id)
        })
        if (account && !account.stripeAccountId) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Your payouts go to the UPI ID or bank account you saved. Change them there.'
          )
        }
        if (!account) {
          const created = await stripe().accounts.create(
            {
              type: 'express',
              country,
              email: user.email,
              capabilities: {
                card_payments: { requested: true },
                transfers: { requested: true }
              },
              metadata: { userId: user.id }
            },
            { idempotencyKey: `host-account-${user.id}-${country}` }
          )
          ;[account] = await db
            .insert(hostAccountsTable)
            .values({
              userId: user.id,
              stripeAccountId: created.id,
              country,
              currency: PAYOUT_COUNTRIES[country]
            })
            .returning()
        }
        const link = await stripe().accountLinks.create({
          account: account!.stripeAccountId!,
          type: 'account_onboarding',
          refresh_url: `${env.BETTER_AUTH_URL}/host?payouts=retry`,
          return_url: `${env.BETTER_AUTH_URL}/host?payouts=done`
        })
        return { url: link.url }
      }
    )
  )

/** Checks with Stripe whether payout setup is finished, after you come back. */
export const refreshPayoutsAction = authActionClient.action(
  withWideEvent('refreshPayoutsAction', async ({ ctx: { user } }) => {
    const account = await syncAccount(user.id)
    return account
      ? {
          chargesEnabled: account.chargesEnabled,
          payoutsEnabled: account.payoutsEnabled
        }
      : null
  })
)

/** A one-time link to Stripe's dashboard, where you see payouts and change your bank. */
export const payoutsDashboardAction = authActionClient.action(
  withWideEvent('payoutsDashboardAction', async ({ ctx: { user } }) => {
    const account = await db.query.hostAccountsTable.findFirst({
      where: eq(hostAccountsTable.userId, user.id)
    })
    if (!account?.stripeAccountId) {
      throw new AppError(
        AppErrorCode.BAD_REQUEST,
        'Set up payouts first to see your payments.'
      )
    }
    const link = await stripe().accounts.createLoginLink(
      account.stripeAccountId
    )
    return { url: link.url }
  })
)

/**
 * Saves where your earnings go, for hosts paid by hand (India): a UPI ID,
 * or a bank account and IFSC. Your spots can take bookings once it is saved.
 */
export const savePayoutDetailsAction = authActionClient
  .inputSchema(payoutDetailsSchema)
  .action(
    withWideEvent(
      'savePayoutDetailsAction',
      async ({ parsedInput: details, ctx: { user } }) => {
        if (payoutMode() !== 'manual') {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Set up payouts through Stripe instead.'
          )
        }
        const values = {
          payoutMethod: details.method,
          upiId: details.method === 'upi' ? details.upiId! : null,
          bankAccountName: details.accountName,
          bankAccountNumber:
            details.method === 'bank' ? details.accountNumber! : null,
          bankIfsc: details.method === 'bank' ? details.ifsc! : null,
          chargesEnabled: true,
          payoutsEnabled: true
        }
        await db
          .insert(hostAccountsTable)
          .values({
            userId: user.id,
            country: 'IN',
            currency: 'INR',
            ...values
          })
          .onConflictDoUpdate({ target: hostAccountsTable.userId, set: values })
        return { saved: true }
      }
    )
  )

/**
 * Submits a host's ID verification for manual review. Only the last 4
 * characters of the document number and private object keys are stored.
 */
export const submitHostVerificationAction = authActionClient
  .inputSchema(submitHostVerificationSchema)
  .action(
    withWideEvent(
      'submitHostVerificationAction',
      async ({
        parsedInput: { documentType, last4, documentKey, selfieKey },
        ctx: { user }
      }) => {
        const existing = await db.query.hostVerificationsTable.findFirst({
          where: eq(hostVerificationsTable.userId, user.id)
        })
        if (existing?.status === 'approved') {
          throw new AppError(
            AppErrorCode.CONFLICT,
            'Your identity is already verified.'
          )
        }
        assertPersistablePrivateImageValue(documentKey)
        assertPersistablePrivateImageValue(selfieKey)
        if (isR2Key(documentKey)) {
          await confirmUpload(documentKey, user.id, existing?.documentKey)
        }
        if (isR2Key(selfieKey)) {
          await confirmUpload(selfieKey, user.id, existing?.selfieKey)
        }
        const values = {
          status: 'pending' as const,
          documentType,
          documentKey,
          selfieKey,
          last4,
          reviewedBy: null,
          reviewedAt: null,
          rejectReason: null
        }
        await db
          .insert(hostVerificationsTable)
          .values({ userId: user.id, ...values })
          .onConflictDoUpdate({
            target: hostVerificationsTable.userId,
            set: values
          })
        return { status: 'pending' as const }
      }
    )
  )

/** Accepts a request, charging the driver's held card, or declines it at no cost to them. */
export const answerRequestAction = authActionClient
  .inputSchema(answerRequestSchema)
  .action(
    withWideEvent(
      'answerRequestAction',
      async ({ parsedInput: { bookingId, accept, reason }, ctx: { user } }) => {
        const booking = await loadHostBooking(bookingId, user.id)
        if (booking.status !== 'requested') {
          throw new AppError(
            AppErrorCode.CONFLICT,
            'This request was already answered or has expired.'
          )
        }
        if (booking.expiresAt && booking.expiresAt.getTime() < Date.now()) {
          await endRequest(booking, 'expired')
          throw new AppError(
            AppErrorCode.CONFLICT,
            'This request expired before it was answered, and the driver was not charged.'
          )
        }
        const updated = accept
          ? await acceptRequest(booking)
          : await endRequest(booking, 'declined', reason)
        return updated?.status ?? booking.status
      }
    )
  )

/** Cancels a confirmed stay at your spot. The driver always gets a full refund. */
export const hostCancelBookingAction = authActionClient
  .inputSchema(cancelBookingSchema)
  .action(
    withWideEvent(
      'hostCancelBookingAction',
      async ({ parsedInput: { bookingId, reason }, ctx: { user } }) => {
        const booking = await loadHostBooking(bookingId, user.id)
        if (booking.status !== 'confirmed' || booking.endAt < new Date()) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Only an upcoming confirmed stay can be cancelled.'
          )
        }
        await cancelBooking(booking, 'host', { refund: true, reason })
        return true
      }
    )
  )

/**
 * The guest tells the host their 4-digit code and the host types it in: the
 * stay starts and the host will be paid for it. Too many wrong codes lock
 * the booking so it can't be guessed.
 */
export const checkInAction = authActionClient.inputSchema(checkInSchema).action(
  withWideEvent(
    'checkInAction',
    async ({ parsedInput: { bookingId, code }, ctx: { user } }) => {
      const booking = await loadHostBooking(bookingId, user.id)
      if (booking.checkedInAt) return { checkedIn: true }
      if (!booking.handoverCode || !canCheckIn(booking)) {
        throw new AppError(
          AppErrorCode.BAD_REQUEST,
          `You can type the code from ${HANDOVER_EARLY_MINUTES} minutes before the booking until it ends.`
        )
      }
      if (booking.handoverAttempts >= MAX_HANDOVER_ATTEMPTS) {
        throw new AppError(
          AppErrorCode.FORBIDDEN,
          'Too many wrong codes. Contact us and we will help.'
        )
      }
      if (!codesMatch(code, booking.handoverCode)) {
        const [counted] = await db
          .update(bookingsTable)
          .set({ handoverAttempts: sql`${bookingsTable.handoverAttempts} + 1` })
          .where(eq(bookingsTable.id, booking.id))
          .returning({ attempts: bookingsTable.handoverAttempts })
        const left = MAX_HANDOVER_ATTEMPTS - (counted?.attempts ?? 0)
        throw new AppError(
          AppErrorCode.BAD_REQUEST,
          left > 0
            ? `That code is wrong. Ask the guest again. ${left} ${left === 1 ? 'try' : 'tries'} left.`
            : 'Too many wrong codes. Contact us and we will help.'
        )
      }
      await db
        .update(bookingsTable)
        .set({ checkedInAt: new Date() })
        .where(
          and(
            eq(bookingsTable.id, booking.id),
            isNull(bookingsTable.checkedInAt)
          )
        )
      return { checkedIn: true }
    }
  )
)

/** Compares codes in time that doesn't depend on where they differ. */
function codesMatch(given: string, expected: string) {
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

/** The host answers a review of one of their places, once. */
export const replyReviewAction = authActionClient
  .inputSchema(replyReviewSchema)
  .action(
    withWideEvent(
      'replyReviewAction',
      async ({ parsedInput: { reviewId, reply }, ctx: { user } }) => {
        const [row] = await db
          .select({ id: reviewsTable.id, hostReply: reviewsTable.hostReply })
          .from(reviewsTable)
          .innerJoin(spotsTable, eq(spotsTable.id, reviewsTable.spotId))
          .where(
            and(eq(reviewsTable.id, reviewId), eq(spotsTable.hostId, user.id))
          )
        if (!row) {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'That review was not found.'
          )
        }
        if (row.hostReply) {
          throw new AppError(
            AppErrorCode.CONFLICT,
            'You already answered this review.'
          )
        }
        await db
          .update(reviewsTable)
          .set({ hostReply: reply })
          .where(eq(reviewsTable.id, reviewId))
        return true
      }
    )
  )

/** Recent bookings at your spots, for the history list. */
export const getHostHistoryAction = authActionClient.action(
  withWideEvent('getHostHistoryAction', async ({ ctx: { user } }) => {
    return db
      .select({
        id: bookingsTable.id,
        status: bookingsTable.status,
        startAt: bookingsTable.startAt,
        endAt: bookingsTable.endAt,
        currency: bookingsTable.currency,
        hostPayout: bookingsTable.hostPayout,
        spotTitle: spotsTable.title,
        timeZone: spotsTable.timeZone
      })
      .from(bookingsTable)
      .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
      .where(
        and(
          eq(bookingsTable.hostId, user.id),
          inArray(bookingsTable.status, [
            'confirmed',
            'cancelled',
            'declined',
            'expired'
          ]),
          lt(bookingsTable.endAt, new Date())
        )
      )
      .orderBy(desc(bookingsTable.startAt))
      .limit(50)
  })
)

/** How far ahead the host calendar looks. */
const CALENDAR_DAYS = 120

/**
 * The host calendar: each spot with its closed days, and every live booking
 * from yesterday to four months ahead.
 */
export const getHostCalendarAction = authActionClient.action(
  withWideEvent('getHostCalendarAction', async ({ ctx: { user } }) => {
    const from = new Date(Date.now() - 86_400_000)
    const to = new Date(Date.now() + CALENDAR_DAYS * 86_400_000)
    const [spots, bookings] = await Promise.all([
      db
        .select({
          id: spotsTable.id,
          title: spotsTable.title,
          status: spotsTable.status,
          services: spotsTable.services,
          spaces: spotsTable.spaces,
          timeZone: spotsTable.timeZone,
          blockedDates: spotsTable.blockedDates,
          hours: spotsTable.hours,
          hourlyPrice: spotsTable.hourlyPrice,
          dailyPrice: spotsTable.dailyPrice,
          luggage: spotsTable.luggage,
          freshen: spotsTable.freshen,
          currency: spotsTable.currency
        })
        .from(spotsTable)
        .where(eq(spotsTable.hostId, user.id))
        .orderBy(desc(spotsTable.createdAt)),
      db
        .select({
          id: bookingsTable.id,
          spotId: bookingsTable.spotId,
          status: bookingsTable.status,
          startAt: bookingsTable.startAt,
          endAt: bookingsTable.endAt,
          plate: bookingsTable.plate,
          service: bookingsTable.service,
          bags: bookingsTable.bags,
          freshenStart: bookingsTable.freshenStart,
          freshenEnd: bookingsTable.freshenEnd,
          guests: bookingsTable.guests,
          bay: bookingsTable.bay,
          driverName: usersTable.name
        })
        .from(bookingsTable)
        .leftJoin(usersTable, eq(usersTable.id, bookingsTable.driverId))
        .where(
          and(
            eq(bookingsTable.hostId, user.id),
            inArray(bookingsTable.status, ['confirmed', 'requested']),
            gte(bookingsTable.endAt, from),
            lt(bookingsTable.startAt, to)
          )
        )
        .orderBy(asc(bookingsTable.startAt))
    ])
    return {
      spots,
      bookings: bookings.map(booking => ({
        ...booking,
        driverName: booking.driverName?.split(' ')[0] ?? 'A driver'
      }))
    }
  })
)
