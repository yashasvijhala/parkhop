import { afterEach, describe, expect, mock, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import {
  adminCancelBookingAction,
  updatePlatformSettingsAction
} from '~/app/(admin)/actions/platform'
import {
  cancelMyBookingAction,
  confirmReturnAction,
  createBookingAction,
  getBookingAction,
  reviewBookingAction
} from '~/app/(main)/actions/bookings'
import { answerRequestAction } from '~/app/(main)/actions/host'
import { getSpotAction, searchSpotsAction } from '~/app/(main)/actions/search'
import { db } from '~/db'
import { bookingsTable, platformSettingsTable, spotsTable } from '~/db/schema'
import { expireStaleBookings } from '~/lib/bookings'
import { asUser, expectData, expectServerError, Fixtures } from '../helpers'

/**
 * A stand-in for Stripe that remembers every call. A checkout completes as
 * soon as it is created, the way a driver paying would.
 */
const calls: { name: string; args: unknown[] }[] = []
const sessions = new Map<
  string,
  { bookingId: string; manual: boolean; amount: number }
>()
const record =
  (name: string, result: (...args: never[]) => unknown) =>
  (...args: never[]) => {
    calls.push({ name, args })
    return Promise.resolve(result(...args))
  }
const fakeStripe = {
  checkout: {
    sessions: {
      create: record(
        'checkout.create',
        (params: {
          metadata: { bookingId: string }
          payment_intent_data: { capture_method: string }
          line_items: { price_data: { unit_amount: number } }[]
        }) => {
          const id = `cs_test_${sessions.size + 1}`
          sessions.set(id, {
            bookingId: params.metadata.bookingId,
            manual: params.payment_intent_data.capture_method === 'manual',
            amount: params.line_items.reduce(
              (sum, item) => sum + item.price_data.unit_amount,
              0
            )
          })
          return { id, url: `https://checkout.stripe.test/${id}` }
        }
      ),
      retrieve: record('checkout.retrieve', (id: string) => {
        const session = sessions.get(id)!
        return {
          id,
          status: 'complete',
          metadata: { bookingId: session.bookingId },
          payment_intent: {
            id: `pi_${id}`,
            amount: session.amount,
            status: session.manual ? 'requires_capture' : 'succeeded'
          }
        }
      })
    }
  },
  paymentIntents: {
    capture: record('pi.capture', () => ({})),
    cancel: record('pi.cancel', () => ({}))
  },
  refunds: { create: record('refunds.create', () => ({})) }
}

mock.module('~/lib/stripe', () => ({
  paymentsEnabled: () => true,
  stripeEnabled: () => true,
  payoutMode: () => 'stripe',
  providerFor: () => 'stripe',
  stripe: () => fakeStripe
}))

const fx = new Fixtures()
afterEach(async () => {
  calls.length = 0
  await db.delete(platformSettingsTable)
  await fx.cleanup()
})

/** A stay starting `hoursFromNow` hours ahead, `hours` long. */
function stay(hoursFromNow: number, hours = 2) {
  const start = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
  start.setUTCMinutes(0, 0, 0)
  return { start, end: new Date(start.getTime() + hours * 60 * 60 * 1000) }
}

async function book(
  driver: Awaited<ReturnType<Fixtures['user']>>,
  spotId: string,
  times = stay(24)
) {
  const result = await asUser(driver, () =>
    createBookingAction({
      spotId,
      vehicle: 'car',
      plate: 'mh 02 ab 1234',
      note: '',
      ...times
    })
  )
  expectData(result)
  return result.data
}

/** Pays the booking the way the driver's return from Stripe does. */
async function pay(
  driver: Awaited<ReturnType<Fixtures['user']>>,
  bookingId: string
) {
  const booking = await db.query.bookingsTable.findFirst({
    where: eq(bookingsTable.id, bookingId)
  })
  const result = await asUser(driver, () =>
    confirmReturnAction({
      bookingId,
      sessionId: booking!.stripeCheckoutSessionId!
    })
  )
  expectData(result)
  return result.data
}

const load = (id: string) =>
  db.query.bookingsTable.findFirst({ where: eq(bookingsTable.id, id) })

describe('booking a spot', () => {
  test('charges the stay plus the service fee, and pays the host less commission', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { bookingId, checkoutUrl } = await book(driver, spot.id)
    expect(checkoutUrl).toStartWith('https://checkout.stripe.test/')

    const booking = await load(bookingId)
    // 2 hours at ₹40, a 5% service fee, and a 10% commission.
    expect(booking).toMatchObject({
      status: 'awaiting_payment',
      plate: 'MH02AB1234',
      subtotal: 8_000,
      driverFee: 400,
      total: 8_400,
      hostCommission: 800,
      hostPayout: 7_200,
      platformFee: 1_200
    })
    const checkout = calls.find(c => c.name === 'checkout.create')!.args[0] as {
      payment_intent_data: {
        application_fee_amount: number
        transfer_data: { destination: string }
      }
    }
    expect(checkout.payment_intent_data.application_fee_amount).toBe(1_200)
    expect(checkout.payment_intent_data.transfer_data.destination).toStartWith(
      'acct_test_'
    )

    expect(await pay(driver, bookingId)).toBe('confirmed')
    expect(await load(bookingId)).toMatchObject({ paymentStatus: 'paid' })
  })

  test('uses the fees the admin set, and keeps them on bookings already made', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const admin = await fx.platformUser('superadmin')
    const before = await book(driver, spot.id, stay(24))

    expectData(
      await asUser(admin, () =>
        updatePlatformSettingsAction({
          hostCommissionPercent: 20,
          driverFeePercent: 0,
          freeCancellationHours: 2,
          reviewNewSpots: true,
          maxBookingDays: 30
        })
      )
    )
    const after = await book(driver, spot.id, stay(48))

    expect(await load(before.bookingId)).toMatchObject({
      hostCommission: 800,
      driverFee: 400
    })
    expect(await load(after.bookingId)).toMatchObject({
      hostCommission: 1_600,
      driverFee: 0,
      total: 8_000,
      hostPayout: 6_400
    })
  })

  test('only a superadmin changes the fees', async () => {
    const admin = await fx.platformUser('admin')
    expectServerError(
      await asUser(admin, () =>
        updatePlatformSettingsAction({
          hostCommissionPercent: 1,
          driverFeePercent: 1,
          freeCancellationHours: 2,
          reviewNewSpots: false,
          maxBookingDays: 30
        })
      )
    )
  })

  test('never lets two drivers take the last space for the same time', async () => {
    const { spot } = await fx.host()
    const first = await fx.user()
    const second = await fx.user()
    const times = stay(24)
    await book(first, spot.id, times)

    const clash = await asUser(second, () =>
      createBookingAction({
        spotId: spot.id,
        vehicle: 'car',
        plate: 'KA01AB1234',
        note: '',
        start: new Date(times.start.getTime() + 30 * 60 * 1000),
        end: new Date(times.end.getTime() + 30 * 60 * 1000)
      })
    )
    expectServerError(clash, 'just booked')
    // Back to back is fine.
    await book(second, spot.id, {
      start: times.end,
      end: new Date(times.end.getTime() + 3_600_000)
    })
  })

  test('frees the space once an unpaid checkout runs out', async () => {
    const { spot } = await fx.host()
    const times = stay(24)
    const { bookingId } = await book(await fx.user(), spot.id, times)
    await db
      .update(bookingsTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(bookingsTable.id, bookingId))

    await book(await fx.user(), spot.id, times)
    await expireStaleBookings()
    expect((await load(bookingId))?.status).toBe('expired')
  })

  test('refuses closed hours, a vehicle that does not fit, and your own spot', async () => {
    const { host, spot } = await fx.host({
      vehicles: ['bike'],
      hours: [null, null, null, null, null, null, null].map(() => ({
        from: 540,
        to: 1080
      })) as never
    })
    const driver = await fx.user()
    const night = stay(24)
    night.start.setUTCHours(18, 0)
    night.end = new Date(night.start.getTime() + 3_600_000)
    const attempt = (
      who: typeof driver,
      vehicle: 'bike' | 'car',
      times = night
    ) =>
      asUser(who, () =>
        createBookingAction({
          spotId: spot.id,
          vehicle,
          plate: 'AB12',
          note: '',
          ...times
        })
      )
    expectServerError(await attempt(driver, 'bike'), "isn't open")
    expectServerError(await attempt(driver, 'car'), 'does not fit')
    expectServerError(await attempt(host, 'bike'), 'your own spot')
  })
})

describe('asking the host first', () => {
  test('holds the card until the host accepts, then charges it', async () => {
    const { host, spot } = await fx.host({ bookingMode: 'request' })
    const driver = await fx.user()
    const { bookingId } = await book(driver, spot.id)
    expect(await pay(driver, bookingId)).toBe('requested')
    expect(await load(bookingId)).toMatchObject({ paymentStatus: 'authorized' })

    const outsider = await fx.user()
    expectServerError(
      await asUser(outsider, () =>
        answerRequestAction({ bookingId, accept: true, reason: '' })
      )
    )

    expectData(
      await asUser(host, () =>
        answerRequestAction({ bookingId, accept: true, reason: '' })
      )
    )
    expect(await load(bookingId)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid'
    })
    expect(calls.some(c => c.name === 'pi.capture')).toBe(true)
  })

  test('releases the hold when the host declines or never answers', async () => {
    const { host, spot } = await fx.host({ bookingMode: 'request', spaces: 2 })
    const driver = await fx.user()
    const declined = await book(driver, spot.id)
    await pay(driver, declined.bookingId)
    await asUser(host, () =>
      answerRequestAction({
        bookingId: declined.bookingId,
        accept: false,
        reason: 'Guests that day'
      })
    )
    expect(await load(declined.bookingId)).toMatchObject({
      status: 'declined',
      paymentStatus: 'released'
    })

    const ignored = await book(driver, spot.id)
    await pay(driver, ignored.bookingId)
    await db
      .update(bookingsTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(bookingsTable.id, ignored.bookingId))
    await expireStaleBookings()
    expect(await load(ignored.bookingId)).toMatchObject({
      status: 'expired',
      paymentStatus: 'released'
    })
    expect(calls.filter(c => c.name === 'pi.cancel')).toHaveLength(2)
  })
})

describe('cancelling', () => {
  test('refunds in full before the free cancellation window closes', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { bookingId } = await book(driver, spot.id, stay(24))
    await pay(driver, bookingId)
    const result = await asUser(driver, () =>
      cancelMyBookingAction({ bookingId, reason: '' })
    )
    expectData(result)
    expect(result.data.refunded).toBe(8_400)
    const refund = calls.find(c => c.name === 'refunds.create')!.args[0]
    expect(refund).toMatchObject({
      refund_application_fee: true,
      reverse_transfer: true
    })
  })

  test('cancels without a refund once the booking has started', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { bookingId } = await book(driver, spot.id, stay(1))
    await pay(driver, bookingId)
    // Booked yesterday, started ten minutes ago: past the start, and past
    // the grace minutes after booking.
    await db
      .update(bookingsTable)
      .set({
        createdAt: new Date(Date.now() - 24 * 3_600_000),
        startAt: new Date(Date.now() - 10 * 60_000),
        endAt: new Date(Date.now() + 2 * 3_600_000)
      })
      .where(eq(bookingsTable.id, bookingId))
    const result = await asUser(driver, () =>
      cancelMyBookingAction({ bookingId, reason: '' })
    )
    expectData(result)
    expect(result.data.refunded).toBe(0)
    expect(await load(bookingId)).toMatchObject({
      status: 'cancelled',
      paymentStatus: 'paid'
    })
  })

  test('an admin can cancel any booking and choose to refund', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const admin = await fx.platformUser('admin')
    const { bookingId } = await book(driver, spot.id)
    await pay(driver, bookingId)
    expectData(
      await asUser(admin, () =>
        adminCancelBookingAction({
          bookingId,
          refund: true,
          reason: 'Spot was blocked'
        })
      )
    )
    expect(await load(bookingId)).toMatchObject({
      status: 'cancelled',
      cancelledBy: 'admin',
      paymentStatus: 'refunded'
    })
  })
})

describe('what drivers can see', () => {
  test('keeps the address private until the booking is confirmed', async () => {
    const { spot } = await fx.host({ bookingMode: 'request' })
    const driver = await fx.user()
    const { bookingId } = await book(driver, spot.id)
    await pay(driver, bookingId)

    const waiting = await asUser(driver, () => getBookingAction(bookingId))
    expectData(waiting)
    expect(waiting.data.spot.address).toBeNull()
    expect(waiting.data.spot.lat).toBe(spot.publicLat)

    const stranger = await asUser(await fx.user(), () =>
      getBookingAction(bookingId)
    )
    expectServerError(stranger, 'not found')
  })

  test('search shows free spots nearby with the price for the stay, never the address', async () => {
    const { spot } = await fx.host()
    const far = await fx.host({ lat: 28.61, lng: 77.2 })
    const driver = await fx.user()
    const times = stay(24)

    const found = await asUser(driver, () =>
      searchSpotsAction({ lat: 19.0553, lng: 72.8406, radiusKm: 3, ...times })
    )
    expectData(found)
    const ids = found.data.spots.map(s => s.id)
    expect(ids).toContain(spot.id)
    expect(ids).not.toContain(far.spot.id)
    const hit = found.data.spots.find(s => s.id === spot.id)!
    expect(hit.price).toBe(8_000)
    expect(hit).not.toHaveProperty('address')

    await book(driver, spot.id, times)
    const again = await asUser(driver, () =>
      searchSpotsAction({ lat: 19.0553, lng: 72.8406, radiusKm: 3, ...times })
    )
    expectData(again)
    expect(again.data.spots.map(s => s.id)).not.toContain(spot.id)
  })

  test('hides paused spots from everyone but their host', async () => {
    const { host, spot } = await fx.host()
    await db
      .update(spotsTable)
      .set({ status: 'paused' })
      .where(eq(spotsTable.id, spot.id))
    expectServerError(
      await asUser(await fx.user(), () => getSpotAction({ spotId: spot.id }))
    )
    expectData(await asUser(host, () => getSpotAction({ spotId: spot.id })))
  })
})

describe('reviews', () => {
  test('lets the driver rate a finished stay once, and updates the spot rating', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { bookingId } = await book(driver, spot.id)
    await pay(driver, bookingId)

    const early = await asUser(driver, () =>
      reviewBookingAction({ bookingId, rating: 5, comment: '' })
    )
    expectServerError(early, 'stay there has ended')

    await db
      .update(bookingsTable)
      .set({
        startAt: new Date(Date.now() - 3 * 3_600_000),
        endAt: new Date(Date.now() - 3_600_000),
        // The host typed the guest's code, so the stay really happened.
        checkedInAt: new Date(Date.now() - 3 * 3_600_000)
      })
      .where(eq(bookingsTable.id, bookingId))
    expectData(
      await asUser(driver, () =>
        reviewBookingAction({ bookingId, rating: 4, comment: 'Easy to find.' })
      )
    )
    expectServerError(
      await asUser(driver, () =>
        reviewBookingAction({ bookingId, rating: 1, comment: '' })
      ),
      'already'
    )
    const rated = await db.query.spotsTable.findFirst({
      where: eq(spotsTable.id, spot.id)
    })
    expect(rated).toMatchObject({ ratingSum: 4, ratingCount: 1 })
  })
})
