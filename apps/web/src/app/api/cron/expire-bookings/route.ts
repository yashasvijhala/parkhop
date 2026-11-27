import { type NextRequest, NextResponse } from 'next/server'
import { env } from '~/env'
import { expireStaleBookings } from '~/lib/bookings'

/**
 * Ends requests hosts never answered, releasing the drivers' card holds.
 * Vercel runs it on the schedule in `vercel.json`.
 */
export async function GET(req: NextRequest) {
  if (
    env.CRON_SECRET &&
    req.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`
  ) {
    return new NextResponse('Unauthorized', { status: 401 })
  }
  await expireStaleBookings()
  return NextResponse.json({ ok: true })
}
