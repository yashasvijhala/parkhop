import 'server-only'

import Stripe from 'stripe'
import { env } from '~/env'
import { AppError, AppErrorCode } from './errors'

/** Pinned to the API version this `stripe` SDK release was built for. Bump both together. */
const STRIPE_API_VERSION = '2026-09-30.endive'

let client: Stripe | null = null

/** True when payments are set up, so booking and payouts can be offered. */
export const paymentsEnabled = () => Boolean(env.STRIPE_SECRET_KEY)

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
