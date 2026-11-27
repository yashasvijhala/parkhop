import { eq } from 'drizzle-orm'
import { type NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { db } from '~/db'
import { hostAccountsTable, stripeWebhooksEventsTable } from '~/db/schema'
import { env } from '~/env'
import { expireCheckout, settleCheckout } from '~/lib/bookings'
import { stripe } from '~/lib/stripe'

const RELEVANT_EVENTS: ReadonlySet<string> = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.expired',
  'account.updated'
])

/** Applies one Stripe event to bookings and host accounts. */
async function handle(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await settleCheckout(event.data.object.id)
      return
    case 'checkout.session.expired':
      await expireCheckout(event.data.object.id)
      return
    case 'account.updated': {
      const account = event.data.object
      await db
        .update(hostAccountsTable)
        .set({
          chargesEnabled: account.charges_enabled ?? false,
          payoutsEnabled: account.payouts_enabled ?? false
        })
        .where(eq(hostAccountsTable.stripeAccountId, account.id))
      return
    }
  }
}

/**
 * Stripe's webhook, for both the platform's own events (checkouts) and
 * connected-account events (hosts finishing payout setup).
 */
export async function POST(req: NextRequest) {
  if (!env.STRIPE_WEBHOOK_SECRET) {
    return new NextResponse('Not set up', { status: 404 })
  }
  const body = await req.text()
  const signature = req.headers.get('stripe-signature')

  if (!signature) {
    return new NextResponse('Missing stripe-signature header', { status: 400 })
  }

  // Stripe signs platform events and connected-account events with the
  // secret of the endpoint that receives them, so accept either.
  const secrets = [
    env.STRIPE_WEBHOOK_SECRET,
    env.STRIPE_CONNECT_WEBHOOK_SECRET
  ].filter(secret => !!secret) as string[]
  let event: Stripe.Event | null = null
  for (const secret of secrets) {
    try {
      event = stripe().webhooks.constructEvent(body, signature, secret)
      break
    } catch {
      // Try the next endpoint's secret.
    }
  }
  if (!event) {
    console.error('Stripe webhook signature verification failed')
    return new NextResponse('Unauthorized', { status: 400 })
  }

  if (!RELEVANT_EVENTS.has(event.type)) {
    return NextResponse.json({ received: true, ignored: true })
  }

  const existing = await db.query.stripeWebhooksEventsTable.findFirst({
    where: eq(stripeWebhooksEventsTable.id, event.id)
  })

  if (existing?.processed) {
    return NextResponse.json({ received: true, duplicate: true })
  }

  if (!existing) {
    await db
      .insert(stripeWebhooksEventsTable)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
  }

  try {
    await handle(event)

    await db
      .update(stripeWebhooksEventsTable)
      .set({ processed: true, processedAt: new Date(), error: null })
      .where(eq(stripeWebhooksEventsTable.id, event.id))

    return NextResponse.json({ received: true, processed: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error(`Failed to process Stripe event ${event.id}:`, error)

    await db
      .update(stripeWebhooksEventsTable)
      .set({ error: message, payload: event as unknown })
      .where(eq(stripeWebhooksEventsTable.id, event.id))

    return new NextResponse('Webhook handler failed', { status: 500 })
  }
}
