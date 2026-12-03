import 'server-only'

import { env } from '~/env'
import { AppError, AppErrorCode } from './errors'
import { signatureMatches } from './hmac'

const API = 'https://api.razorpay.com/v1'

/** True when Razorpay keys are set, so rupee bookings go through Razorpay. */
export const razorpayEnabled = () =>
  Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET)

/** The public key the checkout window needs. Safe to send to the browser. */
export const razorpayKeyId = () => env.RAZORPAY_KEY_ID ?? ''

export type RazorpayOrder = {
  id: string
  amount: number
  currency: string
  status: 'created' | 'attempted' | 'paid'
}

export type RazorpayPayment = {
  id: string
  order_id: string
  amount: number
  currency: string
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed'
  captured: boolean
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  if (!razorpayEnabled()) {
    throw new AppError(
      AppErrorCode.SERVICE_UNAVAILABLE,
      'Payments are not set up yet, so spots cannot be booked. Try again later.'
    )
  }
  const auth = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
  ).toString('base64')
  const response = await fetch(`${API}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/json'
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store'
  })
  const data = (await response.json().catch(() => ({}))) as {
    error?: { description?: string; code?: string }
  }
  if (response.status === 401) {
    // Razorpay turned down our keys: nothing the guest can fix, so say so
    // plainly and leave the details for the logs.
    throw new AppError(
      AppErrorCode.SERVICE_UNAVAILABLE,
      "Payments aren't working right now, so nothing was charged. Try again in a little while.",
      {
        razorpayCode: data.error?.code,
        status: response.status,
        hint: 'Razorpay rejected RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. Check both come from the same key pair and mode (test or live), then redeploy.'
      }
    )
  }
  if (!response.ok) {
    throw new AppError(
      AppErrorCode.INTERNAL,
      data.error?.description ?? `Razorpay request failed (${response.status})`,
      { razorpayCode: data.error?.code, status: response.status }
    )
  }
  return data as T
}

/**
 * Starts a payment for a booking. Instant bookings are captured at once;
 * requests are only authorized, so the money is held until the host answers
 * and returned by Razorpay if they never do.
 */
export function createOrder({
  amount,
  currency,
  receipt,
  hold,
  holdMinutes,
  notes
}: {
  amount: number
  currency: string
  receipt: string
  /** Authorize only, and capture when the host accepts. */
  hold: boolean
  /** How long Razorpay keeps an uncaptured payment before refunding it. */
  holdMinutes: number
  notes: Record<string, string>
}) {
  return call<RazorpayOrder>('/orders', {
    amount,
    currency,
    receipt,
    notes,
    payment: hold
      ? {
          capture: 'manual',
          capture_options: {
            manual_expiry_period: Math.min(Math.max(holdMinutes, 12), 7200),
            refund_speed: 'normal'
          }
        }
      : {
          capture: 'automatic',
          capture_options: {
            automatic_expiry_period: 12,
            refund_speed: 'normal'
          }
        }
  })
}

/** Every payment attempt on an order, newest first. */
export async function orderPayments(orderId: string) {
  const result = await call<{ items: RazorpayPayment[] }>(
    `/orders/${orderId}/payments`
  )
  return result.items
}

/** Charges a held payment, once the host accepts. */
export function capturePayment(
  paymentId: string,
  amount: number,
  currency: string
) {
  return call<RazorpayPayment>(`/payments/${paymentId}/capture`, {
    amount,
    currency
  })
}

/** Refunds a captured payment, fully unless `amount` is less. */
export function refundPayment(
  paymentId: string,
  amount: number,
  bookingId: string
) {
  return call<{ id: string }>(`/payments/${paymentId}/refund`, {
    amount,
    speed: 'normal',
    receipt: `refund-${bookingId}`.slice(0, 40),
    notes: { bookingId }
  })
}

/** True when the checkout's reply really came from Razorpay for this order. */
export const verifyPaymentSignature = (
  orderId: string,
  paymentId: string,
  signature: string
) =>
  signatureMatches(
    env.RAZORPAY_KEY_SECRET,
    `${orderId}|${paymentId}`,
    signature
  )

/** True when a webhook body was signed with the webhook secret. */
export const verifyWebhookSignature = (body: string, signature: string) =>
  signatureMatches(env.RAZORPAY_WEBHOOK_SECRET, body, signature)
