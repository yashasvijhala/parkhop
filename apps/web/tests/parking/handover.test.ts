import {
  cancelIsFree,
  canRefuse,
  owedToHost,
  paymentSplit,
  travelTime
} from '@parkhop/core/handover'
import { afterEach, describe, expect, mock, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import { getPayoutsOwedAction } from '~/app/(admin)/actions/platform'
import {
  cancelMyBookingAction,
  createBookingAction,
  getBookingAction,
  refuseHandoverAction,
  reviewBookingAction
} from '~/app/(main)/actions/bookings'
import { checkInAction } from '~/app/(main)/actions/host'
import { db } from '~/db'
import { bookingsTable } from '~/db/schema'
import { settleRazorpayOrder } from '~/lib/bookings'
import { asUser, expectData, expectServerError, Fixtures } from '../helpers'

/**
 * A stand-in for Razorpay that remembers calls. Each order gets one payment,
 * authorized the moment it is created, the way a driver paying would.
 */
const calls: { name: string; args: unknown[] }[] = []
const orders = new Map<
  string,
  { amount: number; currency: string; hold: boolean; status: string }
>()

mock.module('~/lib/razorpay', () => ({
  razorpayEnabled: () => true,
  razorpayKeyId: () => 'rzp_test_key',
  createOrder: async (input: {
    amount: number
    currency: string
    hold: boolean
  }) => {
    calls.push({ name: 'createOrder', args: [input] })
    const id = `order_${crypto.randomUUID()}`
    orders.set(id, { ...input, status: 'authorized' })
    return { id, amount: input.amount, currency: input.currency }
  },
  orderPayments: async (orderId: string) => {
    const order = orders.get(orderId)!
    return [
      {
        id: `pay_${orderId}`,
        order_id: orderId,
        amount: order.amount,
        currency: order.currency,
        status: order.status,
        captured: order.status === 'captured'
      }
    ]
  },
  capturePayment: async (paymentId: string, amount: number) => {
    calls.push({ name: 'capture', args: [paymentId, amount] })
    const order = orders.get(paymentId.replace('pay_', ''))
    if (order) order.status = 'captured'
    return {}
  },
  refundPayment: async (paymentId: string, amount: number) => {
    calls.push({ name: 'refund', args: [paymentId, amount] })
    return { id: 'rfnd_1' }
  },
  verifyPaymentSignature: () => true,
  verifyWebhookSignature: () => true
}))

mock.module('~/lib/stripe', () => ({
  paymentsEnabled: () => true,
  stripeEnabled: () => false,
  payoutMode: () => 'manual',
  providerFor: () => 'razorpay',
  stripe: () => {
    throw new Error('Stripe should not be used for rupee bookings')
  }
}))

const fx = new Fixtures()
afterEach(async () => {
  calls.length = 0
  orders.clear()
  await fx.cleanup()
})

const HOUR = 60 * 60 * 1000

function stay(hoursFromNow: number, hours = 2) {
  const start = new Date(Date.now() + hoursFromNow * HOUR)
  start.setUTCSeconds(0, 0)
  return { start, end: new Date(start.getTime() + hours * HOUR) }
}

const load = (id: string) =>
  db.query.bookingsTable.findFirst({ where: eq(bookingsTable.id, id) })

/** Books and pays, the way a driver would. */
async function bookAndPay(
  driver: Awaited<ReturnType<Fixtures['user']>>,
  spotId: string,
  { hoursFromNow = 24, paymentMethod = 'online' as 'online' | 'cash' } = {}
) {
  const result = await asUser(driver, () =>
    createBookingAction({
      spotId,
      vehicle: 'car',
      plate: 'mh 02 ab 1234',
      note: '',
      paymentMethod,
      ...stay(hoursFromNow)
    })
  )
  expectData(result)
  await settleRazorpayOrder(result.data.razorpay!.orderId)
  return { ...result.data, booking: (await load(result.data.bookingId))! }
}

/** Moves a booking in time, as if it were made earlier. */
async function shift(id: string, startHoursFromNow: number, hours = 2) {
  const startAt = new Date(Date.now() + startHoursFromNow * HOUR)
  await db
    .update(bookingsTable)
    .set({
      startAt,
      endAt: new Date(startAt.getTime() + hours * HOUR),
      createdAt: new Date(startAt.getTime() - 48 * HOUR)
    })
    .where(eq(bookingsTable.id, id))
}

describe('the rules', () => {
  const at = (hours: number) => new Date(Date.now() + hours * HOUR)

  test('cash pays only the fee online, at least the payment minimum', () => {
    expect(paymentSplit({ total: 8400, platformFee: 1200 }, 'cash')).toEqual({
      online: 1200,
      cash: 7200
    })
    expect(paymentSplit({ total: 8400, platformFee: 0 }, 'cash')).toEqual({
      online: 100,
      cash: 8300
    })
    expect(paymentSplit({ total: 8400, platformFee: 1200 }, 'online')).toEqual({
      online: 8400,
      cash: 0
    })
    expect(owedToHost({ hostPayout: 7200, cashDue: 7200 })).toBe(0)
  })

  test('cancelling is free before the start and in the first minutes', () => {
    const base = { freeCancellationHours: 0, endAt: at(5) }
    expect(cancelIsFree({ ...base, startAt: at(3), createdAt: at(-30) })).toBe(
      true
    )
    expect(
      cancelIsFree({ ...base, startAt: at(-0.5), createdAt: at(-30) })
    ).toBe(false)
    // Booked 5 minutes ago for a start that already passed: still free.
    expect(
      cancelIsFree({ ...base, startAt: at(-0.1), createdAt: at(-5 / 60) })
    ).toBe(true)
  })

  test('the guest can refuse from an hour before until a day after', () => {
    const booking = {
      status: 'confirmed',
      checkedInAt: null,
      createdAt: at(-48),
      startAt: at(0.5),
      endAt: at(2.5)
    }
    expect(canRefuse(booking)).toBe(true)
    expect(canRefuse({ ...booking, startAt: at(3), endAt: at(5) })).toBe(false)
    expect(canRefuse({ ...booking, checkedInAt: new Date() })).toBe(false)
    expect(canRefuse({ ...booking, startAt: at(-30), endAt: at(-26) })).toBe(
      false
    )
  })

  test('short distances read as a walk, long ones as a drive', () => {
    expect(travelTime(0.4).label).toBe('7 min walk')
    expect(travelTime(5).mode).toBe('drive')
  })
})

describe('cash on arrival', () => {
  test('the guest pays the fee online and owes the host the rest in cash', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { razorpay, booking } = await bookAndPay(driver, spot.id, {
      paymentMethod: 'cash'
    })
    expect(booking.status).toBe('confirmed')
    expect(booking.paymentMethod).toBe('cash')
    expect(razorpay!.amount).toBe(Math.max(booking.platformFee, 100))
    expect(booking.cashDue).toBe(booking.total - razorpay!.amount)
  })

  test('cancelling a cash booking in time refunds only the fee paid online', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { booking } = await bookAndPay(driver, spot.id, {
      paymentMethod: 'cash'
    })
    expectData(
      await asUser(driver, () =>
        cancelMyBookingAction({ bookingId: booking.id })
      )
    )
    expect(calls.find(c => c.name === 'refund')?.args[1]).toBe(
      booking.total - booking.cashDue
    )
  })
})

describe('the handover code', () => {
  test('only the guest sees the code, and the host starts the stay with it', async () => {
    const { host, spot } = await fx.host()
    const driver = await fx.user()
    const { booking } = await bookAndPay(driver, spot.id, { hoursFromNow: 0.5 })
    expect(booking.handoverCode).toMatch(/^\d{4}$/)

    const asHost = await asUser(host, () => getBookingAction(booking.id))
    expectData(asHost)
    expect(asHost.data.booking.handoverCode).toBeNull()
    const asGuest = await asUser(driver, () => getBookingAction(booking.id))
    expectData(asGuest)
    expect(asGuest.data.booking.handoverCode).toBe(booking.handoverCode)

    const wrong = booking.handoverCode === '0000' ? '1111' : '0000'
    expectServerError(
      await asUser(host, () =>
        checkInAction({ bookingId: booking.id, code: wrong })
      )
    )
    expect((await load(booking.id))!.handoverAttempts).toBe(1)

    expectData(
      await asUser(host, () =>
        checkInAction({ bookingId: booking.id, code: booking.handoverCode! })
      )
    )
    expect((await load(booking.id))!.checkedInAt).toBeInstanceOf(Date)

    // Once handed over, the guest can't refuse.
    expectServerError(
      await asUser(driver, () =>
        refuseHandoverAction({ bookingId: booking.id, issue: 'unsafe' })
      )
    )
  })

  test('a guest who refuses at the door gets everything back', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { booking } = await bookAndPay(driver, spot.id, { hoursFromNow: 0.5 })
    expectData(
      await asUser(driver, () =>
        refuseHandoverAction({
          bookingId: booking.id,
          issue: 'not_as_shown',
          note: 'No lock on the room'
        })
      )
    )
    const refused = (await load(booking.id))!
    expect(refused).toMatchObject({
      status: 'cancelled',
      paymentStatus: 'refunded',
      handoverIssue: 'not_as_shown',
      refundedAmount: booking.total
    })
  })

  test('hosts are owed for stays with the code, and no-shows after the report window', async () => {
    const admin = await fx.platformUser('admin')
    const { host, spot } = await fx.host()
    const driver = await fx.user()
    const handed = (await bookAndPay(driver, spot.id)).booking
    const noShow = (await bookAndPay(driver, spot.id, { hoursFromNow: 30 }))
      .booking
    const recent = (await bookAndPay(driver, spot.id, { hoursFromNow: 36 }))
      .booking
    await shift(handed.id, -5)
    await db
      .update(bookingsTable)
      .set({ checkedInAt: new Date(Date.now() - 5 * HOUR) })
      .where(eq(bookingsTable.id, handed.id))
    await shift(noShow.id, -30)
    await shift(recent.id, -5)

    const owed = await asUser(admin, () => getPayoutsOwedAction())
    expectData(owed)
    const mine = owed.data.find(row => row.hostId === host.id)!
    expect(mine.bookingIds.sort()).toEqual([handed.id, noShow.id].sort())
  })

  test('only stays that started with the code can be reviewed', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const { booking } = await bookAndPay(driver, spot.id)
    await shift(booking.id, -5)
    expectServerError(
      await asUser(driver, () =>
        reviewBookingAction({ bookingId: booking.id, rating: 5 })
      )
    )
    await db
      .update(bookingsTable)
      .set({ checkedInAt: new Date(Date.now() - 5 * HOUR) })
      .where(eq(bookingsTable.id, booking.id))
    expectData(
      await asUser(driver, () =>
        reviewBookingAction({
          bookingId: booking.id,
          rating: 5,
          tags: ['safe', 'clean']
        })
      )
    )
  })
})
