import 'server-only'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import { formatMoney, stayLabel } from '@parkhop/core/parking'
import { and, eq, gt, inArray, lt, or, sql } from 'drizzle-orm'
import type Stripe from 'stripe'
import { start } from 'workflow/api'
import { db } from '~/db'
import { bookingsTable, spotsTable, usersTable } from '~/db/schema'
import { env } from '~/env'
import { sendNoticeEmail } from './email-service'
import { recordError } from './otel'
import { siteConfig } from './siteConfig'
import {
  capturePayment,
  orderPayments,
  type RazorpayPayment,
  refundPayment
} from './razorpay'
import { stripe } from './stripe'

export type Booking = typeof bookingsTable.$inferSelect
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Bookings that keep a space taken: a confirmed stay, or a request or
 * checkout that has not run out yet.
 */
export function holdsSpace(now = new Date()) {
  // Requests and unpaid checkouts stop holding once they expire, even
  // before the cron gets round to marking them.
  return or(
    eq(bookingsTable.status, 'confirmed'),
    and(
      inArray(bookingsTable.status, ['requested', 'awaiting_payment']),
      gt(bookingsTable.expiresAt, now)
    )
  )!
}

/** The bay of every booking holding a space at `spotId` during the stay. */
export async function heldBays(
  client: Tx | typeof db,
  spotId: string,
  start: Date,
  end: Date
) {
  const rows = await client
    .select({ bay: bookingsTable.bay })
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.spotId, spotId),
        holdsSpace(),
        lt(bookingsTable.startAt, end),
        gt(bookingsTable.endAt, start)
      )
    )
  return rows.map(row => row.bay)
}

/** For many spots at once: how many spaces each has taken during the stay. */
export async function takenSpacesBySpot(
  spotIds: string[],
  start: Date,
  end: Date
) {
  if (!spotIds.length) return new Map<string, number>()
  const rows = await db
    .select({
      spotId: bookingsTable.spotId,
      value: sql<number>`count(*)::int`
    })
    .from(bookingsTable)
    .where(
      and(
        inArray(bookingsTable.spotId, spotIds),
        holdsSpace(),
        lt(bookingsTable.startAt, end),
        gt(bookingsTable.endAt, start)
      )
    )
    .groupBy(bookingsTable.spotId)
  return new Map(rows.map(row => [row.spotId, row.value]))
}

// ─── Emails ─────────────────────────────────────────────────────

type Notice = 'confirmed' | 'requested' | 'accepted' | 'declined' | 'cancelled'

/** Emails the driver and host about a change. Failures never block the booking. */
async function notify(booking: Booking, notice: Notice) {
  try {
    const spot = await db.query.spotsTable.findFirst({
      where: eq(spotsTable.id, booking.spotId),
      columns: { title: true, area: true, timeZone: true, spaces: true }
    })
    const people = await db
      .select({ id: usersTable.id, email: usersTable.email })
      .from(usersTable)
      .where(
        inArray(
          usersTable.id,
          [booking.driverId, booking.hostId].filter(id => id !== null)
        )
      )
    const email = (id: string | null) => people.find(p => p.id === id)?.email
    if (!spot) return
    const when = stayLabel(booking.startAt, booking.endAt, spot.timeZone)
    const pass = `${env.BETTER_AUTH_URL}/bookings/${booking.id}`
    const host = `${env.BETTER_AUTH_URL}/host`
    const send = (
      to: string | undefined,
      subject: string,
      lines: string[],
      action: { label: string; url: string }
    ) =>
      to
        ? start(sendNoticeEmail, [
            to,
            subject,
            { heading: subject, lines, action, companyName: siteConfig.name }
          ])
        : null
    const place = `${spot.title} in ${spot.area}`
    const paid = formatMoney(booking.hostPayout, booking.currency)
    // Name the bay only when there is more than one to choose from.
    const bay =
      booking.bay && spot.spaces > 1
        ? ` Your bay is number ${booking.bay}.`
        : ''

    if (notice === 'confirmed' || notice === 'accepted') {
      await send(
        email(booking.driverId),
        'Your spot is booked',
        [
          `${place}, ${when}.${bay}`,
          'Open your pass for the exact address, directions, and the way in to your space.'
        ],
        { label: 'Open My Pass', url: pass }
      )
    }
    if (notice === 'confirmed') {
      await send(
        email(booking.hostId),
        'New booking at your spot',
        [
          `${place}, ${when}.`,
          bay ? `The driver is parking in bay ${booking.bay}.` : '',
          `You earn ${paid}.`
        ].filter(Boolean),
        { label: 'See Booking', url: host }
      )
    }
    if (notice === 'requested') {
      await send(
        email(booking.hostId),
        'Someone asked to park at your spot',
        [
          `${place}, ${when}.`,
          `Accept within ${REQUEST_EXPIRY_HOURS} hours to earn ${paid}. Otherwise the request expires and the driver is not charged.`
        ],
        { label: 'Answer Request', url: host }
      )
    }
    if (notice === 'declined') {
      await send(
        email(booking.driverId),
        "Your parking request wasn't accepted",
        [
          `${place}, ${when}.`,
          'You were not charged. Any amount held is returned to you automatically. Search again for another spot nearby.'
        ],
        { label: 'Find Another Spot', url: `${env.BETTER_AUTH_URL}/find` }
      )
    }
    if (notice === 'cancelled') {
      const refund = booking.refundedAmount
        ? `${formatMoney(booking.refundedAmount, booking.currency)} is on its way back to the way you paid.`
        : 'No refund is due for this cancellation.'
      for (const to of [email(booking.driverId), email(booking.hostId)]) {
        await send(
          to,
          'A booking was cancelled',
          [`${place}, ${when}.`, refund],
          { label: 'See Booking', url: pass }
        )
      }
    }
  } catch (error) {
    recordError(error)
  }
}

// ─── Payment steps ──────────────────────────────────────────────

/**
 * Records a finished Stripe Checkout: an instant booking is confirmed, a
 * request waits for the host with the card held. Runs from the webhook and
 * from the driver's return page; whichever comes second changes nothing.
 */
export async function settleCheckout(sessionId: string) {
  const session = await stripe().checkout.sessions.retrieve(sessionId, {
    expand: ['payment_intent']
  })
  const bookingId = session.metadata?.bookingId
  if (!bookingId || session.status !== 'complete') return null
  const intent = session.payment_intent as Stripe.PaymentIntent | null
  const booking = await db.query.bookingsTable.findFirst({
    where: eq(bookingsTable.id, bookingId)
  })
  if (!booking || !intent || booking.status !== 'awaiting_payment') {
    return booking ?? null
  }
  if (intent.amount !== booking.total) {
    recordError(new Error(`Checkout amount mismatch on ${booking.id}`))
    return booking
  }

  const held = intent.status === 'requires_capture'
  const [updated] = await db
    .update(bookingsTable)
    .set(
      held
        ? {
            status: 'requested',
            paymentStatus: 'authorized',
            stripePaymentIntentId: intent.id,
            expiresAt: new Date(
              Date.now() + REQUEST_EXPIRY_HOURS * 60 * 60 * 1000
            )
          }
        : {
            status: 'confirmed',
            paymentStatus: 'paid',
            stripePaymentIntentId: intent.id,
            confirmedAt: new Date(),
            expiresAt: null
          }
    )
    .where(
      and(
        eq(bookingsTable.id, booking.id),
        eq(bookingsTable.status, 'awaiting_payment')
      )
    )
    .returning()
  if (updated) await notify(updated, held ? 'requested' : 'confirmed')
  return updated ?? booking
}

/**
 * Records a Razorpay payment, the same way as `settleCheckout`: an instant
 * booking is captured and confirmed, a request waits for the host with the
 * money held. Runs from the webhook and from the driver's browser; whichever
 * comes second changes nothing. A payment that arrives after the booking
 * ran out is refunded, since the space may be gone.
 */
export async function settleRazorpayOrder(orderId: string) {
  const booking = await db.query.bookingsTable.findFirst({
    where: eq(bookingsTable.razorpayOrderId, orderId)
  })
  if (!booking) return null
  const payments = await orderPayments(orderId)
  const payment = payments.find(
    (p): p is RazorpayPayment =>
      p.status === 'captured' || p.status === 'authorized'
  )
  if (!payment) return booking

  if (booking.status !== 'awaiting_payment') {
    const late =
      !booking.razorpayPaymentId &&
      (booking.status === 'expired' || booking.status === 'cancelled')
    if (late && payment.status === 'captured') {
      try {
        await refundPayment(payment.id, payment.amount, booking.id)
      } catch (error) {
        recordError(error)
      }
    }
    return booking
  }
  if (payment.amount !== booking.total) {
    recordError(new Error(`Razorpay amount mismatch on ${booking.id}`))
    return booking
  }

  const request = booking.bookingMode === 'request'
  let captured = payment.status === 'captured'
  if (!request && !captured) {
    await capturePayment(payment.id, payment.amount, payment.currency)
    captured = true
  }
  const [updated] = await db
    .update(bookingsTable)
    .set(
      request
        ? {
            status: 'requested',
            paymentStatus: captured ? 'paid' : 'authorized',
            razorpayPaymentId: payment.id,
            expiresAt: new Date(
              Date.now() + REQUEST_EXPIRY_HOURS * 60 * 60 * 1000
            )
          }
        : {
            status: 'confirmed',
            paymentStatus: 'paid',
            razorpayPaymentId: payment.id,
            confirmedAt: new Date(),
            expiresAt: null
          }
    )
    .where(
      and(
        eq(bookingsTable.id, booking.id),
        eq(bookingsTable.status, 'awaiting_payment')
      )
    )
    .returning()
  if (updated) await notify(updated, request ? 'requested' : 'confirmed')
  return updated ?? booking
}

/** Ends a checkout that ran out without payment, so the space frees up. */
export async function expireCheckout(sessionId: string) {
  await db
    .update(bookingsTable)
    .set({ status: 'expired', expiresAt: null })
    .where(
      and(
        eq(bookingsTable.stripeCheckoutSessionId, sessionId),
        eq(bookingsTable.status, 'awaiting_payment')
      )
    )
}

/** The host accepts a request: the held card is charged and the stay is confirmed. */
export async function acceptRequest(booking: Booking) {
  if (booking.paymentProvider === 'razorpay') {
    if (booking.paymentStatus === 'authorized') {
      await capturePayment(
        booking.razorpayPaymentId!,
        booking.total,
        booking.currency
      )
    }
  } else {
    await stripe().paymentIntents.capture(booking.stripePaymentIntentId!)
  }
  const [updated] = await db
    .update(bookingsTable)
    .set({
      status: 'confirmed',
      paymentStatus: 'paid',
      confirmedAt: new Date(),
      expiresAt: null
    })
    .where(
      and(
        eq(bookingsTable.id, booking.id),
        eq(bookingsTable.status, 'requested')
      )
    )
    .returning()
  if (updated) await notify(updated, 'accepted')
  return updated
}

/**
 * Lets a held payment go without charging. Razorpay has no way to cancel a
 * hold, so it returns the money itself when the hold runs out; a payment
 * already captured is refunded instead.
 */
async function releaseHold(booking: Booking) {
  if (booking.paymentProvider === 'razorpay') {
    if (booking.paymentStatus === 'paid' && booking.razorpayPaymentId) {
      await refundPayment(booking.razorpayPaymentId, booking.total, booking.id)
    }
    return
  }
  const paymentIntentId = booking.stripePaymentIntentId
  if (!paymentIntentId) return
  try {
    await stripe().paymentIntents.cancel(paymentIntentId)
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code !== 'payment_intent_unexpected_state') throw error
  }
}

/** The host declines a request, or it runs out: the card hold is let go. */
export async function endRequest(
  booking: Booking,
  outcome: 'declined' | 'expired',
  reason: string | null = null
) {
  await releaseHold(booking)
  const [updated] = await db
    .update(bookingsTable)
    .set({
      status: outcome,
      paymentStatus: 'released',
      expiresAt: null,
      cancelReason: reason
    })
    .where(
      and(
        eq(bookingsTable.id, booking.id),
        eq(bookingsTable.status, 'requested')
      )
    )
    .returning()
  if (updated) await notify(updated, 'declined')
  return updated
}

/**
 * Cancels a booking. A held card is released; a paid one is refunded in
 * full when `refund` is true, with the platform's fee and the host's share
 * taken back too.
 */
export async function cancelBooking(
  booking: Booking,
  by: 'driver' | 'host' | 'admin',
  { refund, reason }: { refund: boolean; reason: string | null }
) {
  let paymentStatus = booking.paymentStatus
  let refundedAmount = booking.refundedAmount
  if (booking.paymentStatus === 'authorized') {
    await releaseHold(booking)
    paymentStatus = 'released'
  } else if (
    booking.paymentStatus === 'paid' &&
    refund &&
    booking.paymentProvider === 'razorpay' &&
    booking.razorpayPaymentId
  ) {
    await refundPayment(booking.razorpayPaymentId, booking.total, booking.id)
    paymentStatus = 'refunded'
    refundedAmount = booking.total
  } else if (
    booking.paymentStatus === 'paid' &&
    refund &&
    booking.stripePaymentIntentId
  ) {
    await stripe().refunds.create(
      {
        payment_intent: booking.stripePaymentIntentId,
        refund_application_fee: true,
        reverse_transfer: true,
        metadata: { bookingId: booking.id }
      },
      { idempotencyKey: `refund-${booking.id}` }
    )
    paymentStatus = 'refunded'
    refundedAmount = booking.total
  }
  const [updated] = await db
    .update(bookingsTable)
    .set({
      status: 'cancelled',
      paymentStatus,
      refundedAmount,
      cancelledAt: new Date(),
      cancelledBy: by,
      cancelReason: reason,
      expiresAt: null
    })
    .where(
      and(
        eq(bookingsTable.id, booking.id),
        inArray(bookingsTable.status, [
          'awaiting_payment',
          'requested',
          'confirmed'
        ])
      )
    )
    .returning()
  if (updated && booking.status !== 'awaiting_payment') {
    await notify(updated, 'cancelled')
  }
  return updated
}

/**
 * Ends requests the host never answered and checkouts never paid. Runs on
 * a schedule and whenever a host opens their bookings.
 */
export async function expireStaleBookings(hostId?: string) {
  const now = new Date()
  await db
    .update(bookingsTable)
    .set({ status: 'expired', expiresAt: null })
    .where(
      and(
        eq(bookingsTable.status, 'awaiting_payment'),
        lt(bookingsTable.expiresAt, now),
        hostId ? eq(bookingsTable.hostId, hostId) : undefined
      )
    )
  const stale = await db
    .select()
    .from(bookingsTable)
    .where(
      and(
        eq(bookingsTable.status, 'requested'),
        lt(bookingsTable.expiresAt, now),
        hostId ? eq(bookingsTable.hostId, hostId) : undefined
      )
    )
  for (const booking of stale) {
    try {
      await endRequest(booking, 'expired')
    } catch (error) {
      recordError(error)
    }
  }
}
