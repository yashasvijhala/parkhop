'use server'

import {
  CHECKOUT_EXPIRY_MINUTES,
  MIN_STAY_MINUTES,
  REQUEST_EXPIRY_HOURS,
  REVIEW_WINDOW_DAYS
} from '@parkhop/core/constants'
import {
  cancelIsFree,
  canRefuse,
  newHandoverCode,
  paymentSplit
} from '@parkhop/core/handover'
import {
  bayNumbers,
  billedMinutes,
  evChargeFee,
  freeBay,
  isOpenFor,
  quote,
  stayLabel,
  stayPrice,
  VEHICLE_LABELS
} from '@parkhop/core/parking'
import {
  isOpenForPitStop,
  offersKind,
  type PitStopAsk,
  pitStopPrice,
  pitStopProblem,
  planPitStop
} from '@parkhop/core/services'
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { db } from '~/db'
import {
  bookingsTable,
  hostAccountsTable,
  reviewsTable,
  spotPhotosTable,
  spotsTable,
  usersTable
} from '~/db/schema'
import { env } from '~/env'
import {
  cancelBooking,
  fitPitStop,
  heldBays,
  settleCheckout,
  settleRazorpayOrder
} from '~/lib/bookings'
import { AppError, AppErrorCode } from '~/lib/errors'
import { isApprovedHost } from '~/lib/host-verification'
import { photoColumns, photoUrl } from '~/lib/photos'
import { getPlatformSettings } from '~/lib/platform-settings'
import {
  createOrder,
  razorpayKeyId,
  verifyPaymentSignature
} from '~/lib/razorpay'
import { authActionClient, withWideEvent } from '~/lib/safe-action'
import { siteConfig } from '~/lib/siteConfig'
import { providerFor, stripe } from '~/lib/stripe'
import { stringValidation } from '~/lib/validations'
import {
  cancelBookingSchema,
  confirmRazorpaySchema,
  confirmReturnSchema,
  createBookingSchema,
  refuseHandoverSchema,
  reviewBookingSchema
} from './parking.validation'

/** A few minutes' grace, so "now" chosen a moment ago still counts. */
const START_GRACE_MS = 10 * 60 * 1000

/**
 * Holds the spot for the stay and opens Stripe Checkout. An Instant Book
 * spot is charged; an Ask First spot has the card held until the host says
 * yes. The hold on the space lasts until Checkout runs out.
 */
export const createBookingAction = authActionClient
  .inputSchema(createBookingSchema)
  .action(
    withWideEvent(
      'createBookingAction',
      async ({
        parsedInput: {
          spotId,
          service,
          bags,
          freshen,
          when,
          guests,
          vehicle,
          plate,
          note,
          evCharge,
          womenOnlyConfirmed,
          paymentMethod,
          start,
          end: asked
        },
        ctx: { user }
      }) => {
        const [settings, row] = await Promise.all([
          getPlatformSettings(),
          db
            .select({ spot: spotsTable, account: hostAccountsTable })
            .from(spotsTable)
            .leftJoin(
              hostAccountsTable,
              eq(hostAccountsTable.userId, spotsTable.hostId)
            )
            .where(eq(spotsTable.id, spotId))
            .then(rows => rows[0])
        ])
        const spot = row?.spot
        if (!spot || spot.status !== 'active') {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'This spot is not taking bookings. Search again for another nearby.'
          )
        }
        const pitStop = service === 'pitstop'
        if (!offersKind(spot, service)) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            pitStop
              ? "This place doesn't take Pit Stops. Search again for one nearby."
              : "This place doesn't offer parking. Search again for a spot nearby."
          )
        }
        if (pitStop && !(await isApprovedHost(spot.hostId))) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            "This host hasn't finished their ID check, so the place can't take Pit Stops yet. Search again for one nearby."
          )
        }
        const ask: PitStopAsk = { bags, freshen, when, guests }
        const problem = pitStop ? pitStopProblem(spot, ask) : null
        if (problem) {
          throw new AppError(AppErrorCode.BAD_REQUEST, problem)
        }
        if (
          pitStop &&
          freshen &&
          spot.freshen?.womenOnly &&
          !womenOnlyConfirmed
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This washroom is for women only. Confirm to book it.'
          )
        }
        // A Pit Stop without bags is just the visit, as long as the host set.
        const plan = pitStop
          ? planPitStop(ask, start, asked, spot.freshen?.minutes)
          : null
        const end = plan?.end ?? asked
        if (spot.hostId === user.id) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This is your own spot, so there is nothing to book.'
          )
        }
        const provider = providerFor(spot.currency)
        if (!provider) {
          throw new AppError(
            AppErrorCode.SERVICE_UNAVAILABLE,
            'Payments are not set up yet, so spots cannot be booked. Try again later.'
          )
        }
        // Cash needs Parkardo to hold the guest's fee and pay hosts itself,
        // which only the Razorpay flow does.
        if (paymentMethod === 'cash' && provider !== 'razorpay') {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Paying cash there is not available for this place. Choose Pay Now.'
          )
        }
        // Stripe pays hosts as it charges, so it needs their account first.
        // Razorpay takes the whole payment and hosts are paid afterwards, so
        // a host can add their UPI ID or bank later.
        if (provider === 'stripe' && !row.account?.chargesEnabled) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This host is still setting up payouts. Try another spot nearby.'
          )
        }
        if (start.getTime() < Date.now() - START_GRACE_MS) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'That start time has passed. Choose a time from now on.'
          )
        }
        const minutes = billedMinutes(start, end)
        if (service === 'parking' && minutes < MIN_STAY_MINUTES) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            `Book at least ${MIN_STAY_MINUTES} minutes.`
          )
        }
        if (minutes > settings.maxBookingDays * 1440) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            `Book up to ${settings.maxBookingDays} days at a time.`
          )
        }
        if (
          service === 'parking' &&
          vehicle &&
          !spot.vehicles.includes(vehicle)
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            `This spot does not fit a ${VEHICLE_LABELS[vehicle].toLowerCase()}.`
          )
        }
        const open = plan
          ? isOpenForPitStop(plan, spot.hours, spot.timeZone, spot.blockedDates)
          : isOpenFor(spot.hours, spot.timeZone, start, end, spot.blockedDates)
        if (!open) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            pitStop
              ? "The host isn't home at those times. Check the place's hours and try again."
              : "The spot isn't open for all of that time. Check its hours and closed days, and try again."
          )
        }
        if (service === 'parking' && evCharge && !spot.evCharger) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This spot has no EV charger. Book it without charging.'
          )
        }
        // Charging is part of the stay: the host's price for it joins the
        // parking price, and fees apply to both.
        const evFee =
          service === 'parking' && evCharge && spot.evCharger
            ? evChargeFee(spot.evCharger, minutes)
            : 0
        const price = plan
          ? pitStopPrice(spot, ask, plan).total
          : stayPrice(
              { hourly: spot.hourlyPrice, daily: spot.dailyPrice },
              minutes
            )
        const fees = quote(price + evFee, settings, spot.currency)
        const split = paymentSplit(fees, paymentMethod)
        const expiresAt = new Date(
          Date.now() + CHECKOUT_EXPIRY_MINUTES * 60 * 1000
        )

        // One booking at a time per spot, so two drivers can't both take the
        // last space.
        const booking = await db.transaction(async tx => {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtext(${spot.id}))`
          )
          let bay: number | null = null
          if (service === 'parking') {
            const held = await heldBays(tx, spot.id, start, end)
            bay = held.length < spot.spaces ? freeBay(spot.spaces, held) : null
            if (bay === null) {
              throw new AppError(
                AppErrorCode.CONFLICT,
                'Someone just booked this spot for that time. Choose another time or spot.'
              )
            }
          } else {
            const fit = (await fitPitStop([spot], ask, start, asked, tx)).get(
              spot.id
            )
            if (fit?.problem) {
              throw new AppError(AppErrorCode.CONFLICT, fit.problem)
            }
          }
          const [created] = await tx
            .insert(bookingsTable)
            .values({
              spotId: spot.id,
              driverId: user.id,
              hostId: spot.hostId,
              bookingMode: spot.bookingMode,
              service,
              bags: pitStop ? bags : null,
              freshenStart: plan?.visit?.start ?? null,
              freshenEnd: plan?.visit?.end ?? null,
              guests: plan?.visit ? guests : null,
              startAt: start,
              endAt: end,
              vehicle: service === 'parking' ? vehicle : null,
              bay,
              plate: service === 'parking' ? plate : null,
              note,
              evCharge: Boolean(evCharge && spot.evCharger),
              evChargeFee: evFee,
              currency: spot.currency,
              ...fees,
              hostCommissionPercent: settings.hostCommissionPercent,
              driverFeePercent: settings.driverFeePercent,
              freeCancellationHours: settings.freeCancellationHours,
              paymentProvider: provider,
              paymentMethod,
              cashDue: split.cash,
              handoverCode: newHandoverCode(),
              expiresAt
            })
            .returning()
          return created!
        })

        try {
          if (provider === 'razorpay') {
            const order = await createOrder({
              amount: split.online,
              currency: spot.currency,
              receipt: booking.id,
              hold: spot.bookingMode === 'request',
              // Long enough for the host to answer, after which Razorpay
              // returns the money by itself.
              holdMinutes: REQUEST_EXPIRY_HOURS * 60 + CHECKOUT_EXPIRY_MINUTES,
              notes: { bookingId: booking.id, spotId: spot.id }
            })
            await db
              .update(bookingsTable)
              .set({ razorpayOrderId: order.id })
              .where(eq(bookingsTable.id, booking.id))
            return {
              bookingId: booking.id,
              provider: 'razorpay' as const,
              checkoutUrl: null,
              razorpay: {
                keyId: razorpayKeyId(),
                orderId: order.id,
                amount: split.online,
                currency: spot.currency,
                name: siteConfig.name,
                description: split.cash
                  ? `Booking fee: ${spot.title}. Pay the rest in cash there.`
                  : `${evFee ? 'Parking and EV charging' : pitStop ? 'Pit Stop' : 'Parking'}: ${spot.title}`,
                prefill: { name: user.name, email: user.email }
              }
            }
          }
          const currency = spot.currency.toLowerCase()
          const session = await stripe().checkout.sessions.create(
            {
              mode: 'payment',
              customer_email: user.email,
              client_reference_id: booking.id,
              expires_at: Math.floor(expiresAt.getTime() / 1000),
              line_items: [
                {
                  quantity: 1,
                  price_data: {
                    currency,
                    unit_amount: fees.subtotal,
                    product_data: {
                      name: evFee
                        ? `Parking and EV charging: ${spot.title}`
                        : `${pitStop ? 'Pit Stop' : 'Parking'}: ${spot.title}`,
                      description: stayLabel(start, end, spot.timeZone)
                    }
                  }
                },
                ...(fees.driverFee
                  ? [
                      {
                        quantity: 1,
                        price_data: {
                          currency,
                          unit_amount: fees.driverFee,
                          product_data: { name: 'Service fee' }
                        }
                      }
                    ]
                  : [])
              ],
              payment_intent_data: {
                capture_method:
                  spot.bookingMode === 'request' ? 'manual' : 'automatic',
                application_fee_amount: fees.platformFee,
                transfer_data: { destination: row.account!.stripeAccountId! },
                metadata: { bookingId: booking.id }
              },
              metadata: { bookingId: booking.id },
              success_url: `${env.BETTER_AUTH_URL}/bookings/${booking.id}?session_id={CHECKOUT_SESSION_ID}`,
              cancel_url: `${env.BETTER_AUTH_URL}/spots/${spot.id}`
            },
            { idempotencyKey: `checkout-${booking.id}` }
          )
          await db
            .update(bookingsTable)
            .set({ stripeCheckoutSessionId: session.id })
            .where(eq(bookingsTable.id, booking.id))
          return {
            bookingId: booking.id,
            provider: 'stripe' as const,
            checkoutUrl: session.url!,
            razorpay: null
          }
        } catch (error) {
          // Without a checkout the hold would only block the spot.
          await db
            .update(bookingsTable)
            .set({ status: 'expired', expiresAt: null })
            .where(eq(bookingsTable.id, booking.id))
          throw error
        }
      }
    )
  )

/** The driver is back from Stripe: record the payment without waiting for the webhook. */
export const confirmReturnAction = authActionClient
  .inputSchema(confirmReturnSchema)
  .action(
    withWideEvent(
      'confirmReturnAction',
      async ({ parsedInput: { bookingId, sessionId }, ctx: { user } }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: and(
            eq(bookingsTable.id, bookingId),
            eq(bookingsTable.driverId, user.id)
          )
        })
        if (!booking || booking.stripeCheckoutSessionId !== sessionId) {
          return null
        }
        const settled = await settleCheckout(sessionId)
        return settled?.status ?? booking.status
      }
    )
  )

/**
 * The driver paid in Razorpay's window: check the reply is genuine, then
 * record the payment without waiting for the webhook.
 */
export const confirmRazorpayAction = authActionClient
  .inputSchema(confirmRazorpaySchema)
  .action(
    withWideEvent(
      'confirmRazorpayAction',
      async ({
        parsedInput: { bookingId, orderId, paymentId, signature },
        ctx: { user }
      }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: and(
            eq(bookingsTable.id, bookingId),
            eq(bookingsTable.driverId, user.id)
          )
        })
        if (
          !booking ||
          booking.razorpayOrderId !== orderId ||
          !verifyPaymentSignature(orderId, paymentId, signature)
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'We could not confirm that payment. If money left your account, it will be returned.'
          )
        }
        const settled = await settleRazorpayOrder(orderId)
        return settled?.status ?? booking.status
      }
    )
  )

/** Your bookings, soonest first, each with its spot's name, area, and cover photo. */
export const getMyBookingsAction = authActionClient.action(
  withWideEvent('getMyBookingsAction', async ({ ctx: { user } }) => {
    const rows = await db
      .select({
        booking: bookingsTable,
        title: spotsTable.title,
        area: spotsTable.area,
        type: spotsTable.type,
        timeZone: spotsTable.timeZone,
        reviewed: reviewsTable.id
      })
      .from(bookingsTable)
      .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
      .leftJoin(reviewsTable, eq(reviewsTable.bookingId, bookingsTable.id))
      .where(
        and(
          eq(bookingsTable.driverId, user.id),
          sql`${bookingsTable.status} <> 'awaiting_payment' or ${bookingsTable.expiresAt} > now()`
        )
      )
      .orderBy(desc(bookingsTable.startAt))
      .limit(100)
    const covers = rows.length
      ? await db
          .select(photoColumns)
          .from(spotPhotosTable)
          .where(
            and(
              inArray(
                spotPhotosTable.spotId,
                rows.map(row => row.booking.spotId)
              ),
              eq(spotPhotosTable.kind, 'gallery')
            )
          )
          .orderBy(asc(spotPhotosTable.position))
      : []
    return rows.map(row => {
      const cover = covers.find(photo => photo.spotId === row.booking.spotId)
      return {
        ...row.booking,
        title: row.title,
        area: row.area,
        type: row.type,
        timeZone: row.timeZone,
        reviewed: Boolean(row.reviewed),
        photo: cover ? photoUrl(cover) : null
      }
    })
  })
)

/**
 * One booking, for its driver or its host. The exact address and access
 * instructions appear only once the booking is confirmed.
 */
export const getBookingAction = authActionClient
  .inputSchema(stringValidation)
  .action(
    withWideEvent(
      'getBookingAction',
      async ({ parsedInput: bookingId, ctx: { user, isAdmin } }) => {
        const [row] = await db
          .select({
            booking: bookingsTable,
            spot: spotsTable,
            hostName: usersTable.name
          })
          .from(bookingsTable)
          .innerJoin(spotsTable, eq(spotsTable.id, bookingsTable.spotId))
          .leftJoin(usersTable, eq(usersTable.id, bookingsTable.hostId))
          .where(eq(bookingsTable.id, bookingId))
        const role =
          row?.booking.driverId === user.id
            ? 'driver'
            : row?.booking.hostId === user.id
              ? 'host'
              : isAdmin
                ? 'admin'
                : null
        if (!row || !role) {
          throw new AppError(
            AppErrorCode.NOT_FOUND,
            'That booking was not found.'
          )
        }
        const { booking, spot } = row
        const revealed = booking.status === 'confirmed' || role !== 'driver'
        const [photo, review, guidePhotos] = await Promise.all([
          db
            .select(photoColumns)
            .from(spotPhotosTable)
            .where(
              and(
                eq(spotPhotosTable.spotId, spot.id),
                eq(spotPhotosTable.kind, 'gallery')
              )
            )
            .orderBy(asc(spotPhotosTable.position))
            .limit(1)
            .then(rows => rows[0]),
          db.query.reviewsTable.findFirst({
            where: eq(reviewsTable.bookingId, booking.id)
          }),
          revealed && spot.arrival.length
            ? db
                .select(photoColumns)
                .from(spotPhotosTable)
                .where(
                  and(
                    eq(spotPhotosTable.spotId, spot.id),
                    eq(spotPhotosTable.kind, 'arrival')
                  )
                )
            : []
        ])
        // The way in, with each step's photo; only once the stay is confirmed.
        const numbers = bayNumbers(spot.arrival)
        const guide = revealed
          ? spot.arrival.flatMap((step, index) => {
              const image = guidePhotos.find(own => own.id === step.photoId)
              const url = image ? photoUrl(image) : null
              return url
                ? [{ ...step, url, bayNumbers: numbers[index] ?? [] }]
                : []
            })
          : []
        const reviewable =
          role === 'driver' &&
          booking.status === 'confirmed' &&
          booking.endAt.getTime() < Date.now() &&
          Date.now() - booking.endAt.getTime() <
            REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000 &&
          !review &&
          (!booking.handoverCode || Boolean(booking.checkedInAt))
        return {
          role,
          booking: {
            ...booking,
            // The host and admin see earnings; the driver sees what they paid.
            stripeCheckoutSessionId: undefined,
            stripePaymentIntentId: undefined,
            // Only the guest holds the code: a host who could see it could
            // start the stay without them.
            handoverCode:
              role === 'driver' && booking.status === 'confirmed'
                ? booking.handoverCode
                : null
          },
          canRefuse: role === 'driver' && canRefuse(booking),
          cancelIsFree: booking.status !== 'confirmed' || cancelIsFree(booking),
          spot: {
            id: spot.id,
            title: spot.title,
            area: spot.area,
            type: spot.type,
            timeZone: spot.timeZone,
            evCharger: spot.evCharger,
            lat: revealed ? spot.lat : spot.publicLat,
            lng: revealed ? spot.lng : spot.publicLng,
            address: revealed ? spot.address : null,
            accessInstructions: revealed ? spot.accessInstructions : null,
            spaces: spot.spaces,
            photo: photo ? photoUrl(photo) : null
          },
          guide,
          hostFirstName: row.hostName?.split(' ')[0] ?? 'Your host',
          review: review ?? null,
          reviewable
        }
      }
    )
  )

/**
 * Cancels your booking. A request waiting for the host is released at no
 * cost; a confirmed stay is refunded in full only before the free
 * cancellation window closes.
 */
export const cancelMyBookingAction = authActionClient
  .inputSchema(cancelBookingSchema)
  .action(
    withWideEvent(
      'cancelMyBookingAction',
      async ({ parsedInput: { bookingId, reason }, ctx: { user } }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: and(
            eq(bookingsTable.id, bookingId),
            eq(bookingsTable.driverId, user.id)
          )
        })
        if (
          !booking ||
          !['awaiting_payment', 'requested', 'confirmed'].includes(
            booking.status
          )
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This booking can no longer be cancelled.'
          )
        }
        if (booking.endAt.getTime() < Date.now()) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'This stay has ended, so it can no longer be cancelled.'
          )
        }
        if (booking.checkedInAt) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'You handed over already, so this stay has started.'
          )
        }
        // A request the host hasn't answered costs nothing to drop.
        const refund = booking.status !== 'confirmed' || cancelIsFree(booking)
        const cancelled = await cancelBooking(booking, 'driver', {
          refund,
          reason
        })
        return { refunded: cancelled?.refundedAmount ?? 0 }
      }
    )
  )

/**
 * The guest is at the place and won't hand over: the place isn't as shown,
 * the host isn't there, or it doesn't feel safe. They get back everything
 * they paid online, the host is not paid, and the admin sees the report.
 */
export const refuseHandoverAction = authActionClient
  .inputSchema(refuseHandoverSchema)
  .action(
    withWideEvent(
      'refuseHandoverAction',
      async ({ parsedInput: { bookingId, issue, note }, ctx: { user } }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: and(
            eq(bookingsTable.id, bookingId),
            eq(bookingsTable.driverId, user.id)
          )
        })
        if (!booking || !canRefuse(booking)) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            booking?.checkedInAt
              ? 'You gave the host your code, so this stay has started. Contact us if something is wrong.'
              : 'You can do this from an hour before your booking until a day after it ends.'
          )
        }
        const refused = await cancelBooking(booking, 'driver', {
          refund: true,
          reason: note,
          issue
        })
        return { refunded: refused?.refundedAmount ?? 0 }
      }
    )
  )

/** Rates a spot after parking there: once per booking, within the review window. */
export const reviewBookingAction = authActionClient
  .inputSchema(reviewBookingSchema)
  .action(
    withWideEvent(
      'reviewBookingAction',
      async ({
        parsedInput: { bookingId, rating, tags, comment },
        ctx: { user }
      }) => {
        const booking = await db.query.bookingsTable.findFirst({
          where: and(
            eq(bookingsTable.id, bookingId),
            eq(bookingsTable.driverId, user.id)
          )
        })
        const ended =
          booking?.status === 'confirmed' &&
          booking.endAt.getTime() < Date.now()
        if (!booking || !ended) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'You can review a spot once your stay there has ended.'
          )
        }
        // Only stays that really happened: the host typed the guest's code.
        // Bookings from before codes existed have none to check.
        if (booking.handoverCode && !booking.checkedInAt) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            'Only stays that started with your code can be reviewed, so every review is real.'
          )
        }
        if (
          Date.now() - booking.endAt.getTime() >
          REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000
        ) {
          throw new AppError(
            AppErrorCode.BAD_REQUEST,
            `Reviews close ${REVIEW_WINDOW_DAYS} days after a stay.`
          )
        }
        await db.transaction(async tx => {
          const [review] = await tx
            .insert(reviewsTable)
            .values({
              bookingId: booking.id,
              spotId: booking.spotId,
              driverId: user.id,
              rating,
              tags,
              comment
            })
            .onConflictDoNothing()
            .returning({ id: reviewsTable.id })
          if (!review) {
            throw new AppError(
              AppErrorCode.CONFLICT,
              'You already reviewed this stay.'
            )
          }
          await tx
            .update(spotsTable)
            .set({
              ratingSum: sql`${spotsTable.ratingSum} + ${rating}`,
              ratingCount: sql`${spotsTable.ratingCount} + 1`
            })
            .where(eq(spotsTable.id, booking.spotId))
        })
        return true
      }
    )
  )
