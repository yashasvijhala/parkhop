import { type NextRequest, NextResponse } from 'next/server'
import { settleRazorpayOrder } from '~/lib/bookings'
import { recordError } from '~/lib/otel'
import { verifyWebhookSignature } from '~/lib/razorpay'

/** The events that mean a driver's payment went through. */
const PAID_EVENTS: ReadonlySet<string> = new Set([
  'payment.authorized',
  'payment.captured',
  'order.paid'
])

type RazorpayEvent = {
  event: string
  payload?: {
    payment?: { entity?: { order_id?: string } }
    order?: { entity?: { id?: string } }
  }
}

/**
 * Razorpay's webhook. It records a payment when the driver's browser
 * closed before it could, and refunds one that arrived after the booking
 * ran out. Settling twice changes nothing, so repeats are safe.
 */
export async function POST(req: NextRequest) {
  const body = await req.text()
  const signature = req.headers.get('x-razorpay-signature')
  if (!signature || !verifyWebhookSignature(body, signature)) {
    return new NextResponse('Unauthorized', { status: 400 })
  }
  const event = JSON.parse(body) as RazorpayEvent
  if (!PAID_EVENTS.has(event.event)) {
    return NextResponse.json({ received: true, ignored: true })
  }
  const orderId =
    event.payload?.payment?.entity?.order_id ??
    event.payload?.order?.entity?.id
  if (!orderId) return NextResponse.json({ received: true, ignored: true })
  try {
    await settleRazorpayOrder(orderId)
    return NextResponse.json({ received: true, processed: true })
  } catch (error) {
    recordError(error)
    return new NextResponse('Webhook handler failed', { status: 500 })
  }
}
