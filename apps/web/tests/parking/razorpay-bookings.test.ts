import { afterEach, describe, expect, mock, test } from 'bun:test'
import { eq } from 'drizzle-orm'
import {
  cancelMyBookingAction,
  createBookingAction
} from '~/app/(main)/actions/bookings'
import { answerRequestAction } from '~/app/(main)/actions/host'
import { db } from '~/db'
import { bookingsTable } from '~/db/schema'
import { settleRazorpayOrder } from '~/lib/bookings'
import { asUser, expectData, Fixtures } from '../helpers'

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

function stay(hoursFromNow: number, hours = 2) {
  const start = new Date(Date.now() + hoursFromNow * 60 * 60 * 1000)
  start.setUTCMinutes(0, 0, 0)
  return { start, end: new Date(start.getTime() + hours * 60 * 60 * 1000) }
}

const load = (id: string) =>
  db.query.bookingsTable.findFirst({ where: eq(bookingsTable.id, id) })

async function book(
  driver: Awaited<ReturnType<Fixtures['user']>>,
  spotId: string
) {
  const result = await asUser(driver, () =>
    createBookingAction({
      spotId,
      vehicle: 'car',
      plate: 'mh 02 ab 1234',
      note: '',
      ...stay(24)
    })
  )
  expectData(result)
  return result.data
}

describe('paying with Razorpay', () => {
  test('an instant booking opens a Razorpay order for the full total, then confirms once paid', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const result = await book(driver, spot.id)
    expect(result.checkoutUrl).toBeNull()
    expect(result.razorpay).toMatchObject({ keyId: 'rzp_test_key' })

    const booking = await load(result.bookingId)
    expect(booking).toMatchObject({
      status: 'awaiting_payment',
      paymentProvider: 'razorpay',
      razorpayOrderId: result.razorpay!.orderId
    })
    expect(result.razorpay!.amount).toBe(booking!.total)

    await settleRazorpayOrder(result.razorpay!.orderId)
    expect(await load(result.bookingId)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid'
    })
    expect(calls.map(c => c.name)).toContain('capture')

    // Settling again, as the webhook would, changes nothing.
    await settleRazorpayOrder(result.razorpay!.orderId)
    expect(calls.filter(c => c.name === 'capture')).toHaveLength(1)
  })

  test('a request holds the payment, and captures it only when the host accepts', async () => {
    const { host, spot } = await fx.host({ bookingMode: 'request' })
    const driver = await fx.user()
    const result = await book(driver, spot.id)
    expect(calls[0]!.args[0]).toMatchObject({ hold: true })

    await settleRazorpayOrder(result.razorpay!.orderId)
    expect(await load(result.bookingId)).toMatchObject({
      status: 'requested',
      paymentStatus: 'authorized'
    })
    expect(calls.map(c => c.name)).not.toContain('capture')

    expectData(
      await asUser(host, () =>
        answerRequestAction({ bookingId: result.bookingId, accept: true })
      )
    )
    expect(await load(result.bookingId)).toMatchObject({
      status: 'confirmed',
      paymentStatus: 'paid'
    })
    expect(calls.map(c => c.name)).toContain('capture')
  })

  test('a driver who cancels in time is refunded through Razorpay', async () => {
    const { spot } = await fx.host()
    const driver = await fx.user()
    const result = await book(driver, spot.id)
    await settleRazorpayOrder(result.razorpay!.orderId)

    expectData(
      await asUser(driver, () =>
        cancelMyBookingAction({ bookingId: result.bookingId })
      )
    )
    const booking = await load(result.bookingId)
    expect(booking).toMatchObject({
      status: 'cancelled',
      paymentStatus: 'refunded'
    })
    expect(calls.find(c => c.name === 'refund')?.args[1]).toBe(booking!.total)
  })
})
