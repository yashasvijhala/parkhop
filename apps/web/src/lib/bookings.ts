import 'server-only'

import { REQUEST_EXPIRY_HOURS } from '@parkhop/core/constants'
import {
  HANDOVER_ISSUE_LABELS,
  type HandoverIssue
} from '@parkhop/core/handover'
import { formatMoney, stayLabel, timeLabel } from '@parkhop/core/parking'
import {
  isOpenForPitStop,
  type PitStopAsk,
  type PitStopPlan,
  pitStopProblem,
  pitStopSummary,
  planPitStop
} from '@parkhop/core/services'
import { and, eq, gt, inArray, lt, or, sql } from 'drizzle-orm'
import type Stripe from 'stripe'
import { start } from 'workflow/api'
import { db } from '~/db'
import { bookingsTable, spotsTable, usersTable } from '~/db/schema'
import { env } from '~/env'
import { sendNoticeEmail } from './email-service'
import { recordError } from './otel'
import {
  capturePayment,
  orderPayments,
  type RazorpayPayment,
  refundPayment
} from './razorpay'
import { siteConfig } from './siteConfig'
import { stripe } from './stripe'

export type Booking = typeof bookingsTable.$inferSelect
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/** What the guest paid online: everything, or Parkardo's fee when paying cash. */
export function paidOnline(booking: Pick<Booking, 'total' | 'cashDue'>) {
  return booking.total - booking.cashDue
}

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
        eq(bookingsTable.service, 'parking'),
        holdsSpace(),
        lt(bookingsTable.startAt, end),
        gt(bookingsTable.endAt, start)
      )
    )
  return rows.map(row => row.bay)
}

/** For many spots at once: how many parking spaces each has taken during the stay. */
export async function takenSpacesBySpot(
  spotIds: string[],
  start: Date,
  end: Date,
  client: Tx | typeof db = db
) {
  if (!spotIds.length) return new Map<string, number>()
  const rows = await client
    .select({ spotId: bookingsTable.spotId, value: sql<number>`count(*)::int` })
    .from(bookingsTable)
    .where(
      and(
        inArray(bookingsTable.spotId, spotIds),
        eq(bookingsTable.service, 'parking'),
        holdsSpace(),
        lt(bookingsTable.startAt, end),
        gt(bookingsTable.endAt, start)
      )
    )
    .groupBy(bookingsTable.spotId)
  return new Map(rows.map(row => [row.spotId, row.value]))
}

/** The listing fields a Pit Stop is checked against. */
export type PitStopPlace = Pick<
  typeof spotsTable.$inferSelect,
  | 'id'
  | 'services'
  | 'spaces'
  | 'hourlyPrice'
  | 'dailyPrice'
  | 'luggage'
  | 'freshen'
  | 'hours'
  | 'timeZone'
  | 'blockedDates'
>

/** Whether one place can take a Pit Stop, and how it would go. */
export type PitStopFit = {
  plan: PitStopPlan
  /** Bag spaces still free over the stay. */
  bagsFree: number
  /** The washroom is free for the visit. */
  washroomFree: boolean
  open: boolean
  /** Why it can't take it, in the guest's words; null if it can. */
  problem: string | null
}

/**
 * Checks many places at once for a Pit Stop: what they offer, their hours,
 * how many bags they already hold over the stay, and whether a washroom is
 * free for the guest's visit, which runs to each host's own visit length.
 * Pass `client` inside a booking's transaction.
 */
export async function fitPitStop(
  places: PitStopPlace[],
  ask: PitStopAsk,
  start: Date,
  leave: Date,
  client: Tx | typeof db = db
) {
  const fits = new Map<string, PitStopFit>()
  if (!places.length) return fits
  const ids = places.map(place => place.id)
  const plans = new Map(
    places.map(place => [
      place.id,
      planPitStop(ask, start, leave, place.freshen?.minutes)
    ])
  )
  const all = [...plans.values()]
  const from = new Date(Math.min(...all.map(plan => plan.start.getTime())))
  const to = new Date(Math.max(...all.map(plan => plan.end.getTime())))
  const [bags, visits] = await Promise.all([
    ask.bags > 0
      ? client
          .select({
            spotId: bookingsTable.spotId,
            value: sql<number>`coalesce(sum(${bookingsTable.bags}), 0)::int`
          })
          .from(bookingsTable)
          .where(
            and(
              inArray(bookingsTable.spotId, ids),
              eq(bookingsTable.service, 'pitstop'),
              gt(bookingsTable.bags, 0),
              holdsSpace(),
              lt(bookingsTable.startAt, leave),
              gt(bookingsTable.endAt, start)
            )
          )
          .groupBy(bookingsTable.spotId)
      : Promise.resolve([]),
    ask.freshen
      ? client
          .select({
            spotId: bookingsTable.spotId,
            start: bookingsTable.freshenStart,
            end: bookingsTable.freshenEnd
          })
          .from(bookingsTable)
          .where(
            and(
              inArray(bookingsTable.spotId, ids),
              eq(bookingsTable.service, 'pitstop'),
              holdsSpace(),
              lt(bookingsTable.freshenStart, to),
              gt(bookingsTable.freshenEnd, from)
            )
          )
      : Promise.resolve([])
  ])
  const held = new Map(bags.map(row => [row.spotId, row.value]))
  for (const place of places) {
    const plan = plans.get(place.id)!
    const bagsFree = (place.luggage?.capacity ?? 0) - (held.get(place.id) ?? 0)
    const busy = plan.visit
      ? visits.filter(
          visit =>
            visit.spotId === place.id &&
            visit.start! < plan.visit!.end &&
            visit.end! > plan.visit!.start
        ).length
      : 0
    const washroomFree = !plan.visit || busy < (place.freshen?.rooms ?? 0)
    const open = isOpenForPitStop(
      plan,
      place.hours,
      place.timeZone,
      place.blockedDates
    )
    const problem =
      pitStopProblem(place, ask) ??
      (!open
        ? "The host isn't home at those times."
        : ask.bags > bagsFree
          ? bagsFree > 0
            ? `Only ${bagsFree} more ${bagsFree === 1 ? 'bag fits' : 'bags fit'} then.`
            : 'No room for more bags then.'
          : !washroomFree
            ? 'The washroom is booked then. Try another time.'
            : null)
    fits.set(place.id, { plan, bagsFree, washroomFree, open, problem })
  }
  return fits
}

// ─── Emails ─────────────────────────────────────────────────────

type Notice =
  'confirmed' | 'requested' | 'accepted' | 'declined' | 'cancelled' | 'refused'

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
    // What was booked, as the emails say it.
    const pitStop = booking.service === 'pitstop'
    const what = pitStop
      ? pitStopSummary(
          booking.bags ?? 0,
          Boolean(booking.freshenStart),
          booking.guests ?? 1
        )
      : null
    const visit =
      pitStop && booking.freshenStart && booking.freshenEnd
        ? `Freshen up from ${timeLabel(booking.freshenStart, spot.timeZone)} to ${timeLabel(booking.freshenEnd, spot.timeZone)}.`
        : ''
    const paid = formatMoney(booking.hostPayout, booking.currency)
    const cash = booking.cashDue
      ? formatMoney(booking.cashDue, booking.currency)
      : null
    const code = booking.handoverCode
      ? `Your handover code is ${booking.handoverCode}. Tell it to the host only when you're happy with the place.`
      : ''
    // Name the bay only when there is more than one to choose from.
    const bay =
      booking.bay && spot.spaces > 1
        ? ` Your bay is number ${booking.bay}.`
        : ''

    if (notice === 'confirmed' || notice === 'accepted') {
      await send(
        email(booking.driverId),
        pitStop ? 'Your Pit Stop is booked' : 'Your spot is booked',
        [
          what ? `${what} at ${place}, ${when}.` : `${place}, ${when}.${bay}`,
          visit,
          code,
          cash ? `Pay the host ${cash} in cash when you arrive.` : '',
          pitStop
            ? "Open your pass for the exact address and the host's number."
            : 'Open your pass for the exact address, directions, and the way in to your space.'
        ].filter(Boolean),
        { label: 'Open My Pass', url: pass }
      )
    }
    if (notice === 'confirmed') {
      await send(
        email(booking.hostId),
        'New booking at your place',
        [
          what ? `${what} at ${place}, ${when}.` : `${place}, ${when}.`,
          visit,
          bay ? `The driver is parking in bay ${booking.bay}.` : '',
          'When they arrive, ask for their 4-digit code and type it in on your bookings page before you take any bags or let them park. You are paid for stays that start with the code.',
          cash
            ? `They pay you ${cash} in cash when they arrive.`
            : `You earn ${paid}.`
        ].filter(Boolean),
        { label: 'See Booking', url: host }
      )
    }
    if (notice === 'requested') {
      await send(
        email(booking.hostId),
        pitStop
          ? 'Someone asked for a Pit Stop at your place'
          : 'Someone asked to park at your spot',
        [
          what ? `${what} at ${place}, ${when}.` : `${place}, ${when}.`,
          visit,
          `Accept within ${REQUEST_EXPIRY_HOURS} hours to earn ${paid}. Otherwise the request expires and the guest is not charged.`
        ].filter(Boolean),
        { label: 'Answer Request', url: host }
      )
    }
    if (notice === 'declined') {
      await send(
        email(booking.driverId),
        pitStop
          ? "Your Pit Stop request wasn't accepted"
          : "Your parking request wasn't accepted",
        [
          `${place}, ${when}.`,
          `You were not charged. Any amount held is returned to you automatically. Search again for another ${pitStop ? 'place' : 'spot'} nearby.`
        ],
        {
          label: pitStop ? 'Find Another Place' : 'Find Another Spot',
          url: `${env.BETTER_AUTH_URL}/find${pitStop ? '?service=pitstop' : ''}`
        }
      )
    }
    if (notice === 'refused') {
      const why = booking.handoverIssue
        ? HANDOVER_ISSUE_LABELS[booking.handoverIssue]
        : 'No reason given'
      await send(
        email(booking.driverId),
        'You were refunded',
        [
          `${place}, ${when}.`,
          `${formatMoney(booking.refundedAmount, booking.currency)} is on its way back to the way you paid. We're sorry it didn't work out, and we'll look into the place.`
        ],
        { label: 'See Booking', url: pass }
      )
      await send(
        email(booking.hostId),
        'A guest did not hand over',
        [
          `${place}, ${when}.`,
          `The guest said: ${why}. They were refunded, and this stay isn't paid. Our team may contact you about it.`
        ],
        { label: 'See Booking', url: host }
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
  if (intent.amount !== paidOnline(booking)) {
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
  if (payment.amount !== paidOnline(booking)) {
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
        paidOnline(booking),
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
      await refundPayment(
        booking.razorpayPaymentId,
        paidOnline(booking),
        booking.id
      )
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
  {
    refund,
    reason,
    issue = null
  }: {
    refund: boolean
    reason: string | null
    /** Set when the guest refused at handover. */
    issue?: HandoverIssue | null
  }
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
    await refundPayment(
      booking.razorpayPaymentId,
      paidOnline(booking),
      booking.id
    )
    paymentStatus = 'refunded'
    refundedAmount = paidOnline(booking)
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
    refundedAmount = paidOnline(booking)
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
      handoverIssue: issue,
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
    await notify(updated, issue ? 'refused' : 'cancelled')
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
