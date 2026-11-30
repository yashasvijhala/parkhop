import 'server-only'

import Stripe from 'stripe'
import { env } from '~/env'
import { AppError, AppErrorCode } from './errors'
import { razorpayEnabled } from './razorpay'

/** Pinned to the API version this `stripe` SDK release was built for. Bump both together. */
const STRIPE_API_VERSION = '2026-09-30.endive'

let client: Stripe | null = null

/** True when Stripe keys are set. */
export const stripeEnabled = () => Boolean(env.STRIPE_SECRET_KEY)

/** True when payments are set up, so booking and payouts can be offered. */
export const paymentsEnabled = () => stripeEnabled() || razorpayEnabled()

/**
 * Hosts paid by hand (Razorpay, India) save a UPI ID or bank account;
 * hosts elsewhere go through Stripe's payout setup.
 */
export const payoutMode = (): 'manual' | 'stripe' =>
  razorpayEnabled() ? 'manual' : 'stripe'

/** Which service takes payment for a booking in `currency`, or null if none can. */
export function providerFor(currency: string): 'razorpay' | 'stripe' | null {
  if (razorpayEnabled() && currency === 'INR') return 'razorpay'
  if (stripeEnabled()) return 'stripe'
  return null
}

/** The Stripe client. Throws a readable error while payments are not set up. */
export function stripe() {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      AppErrorCode.SERVICE_UNAVAILABLE,
      'Payments are not set up yet, so spots cannot be booked. Try again later.'
    )
  }
  client ??= new Stripe(env.STRIPE_SECRET_KEY, {
    apiVersion: STRIPE_API_VERSION
  })
  return client
}
