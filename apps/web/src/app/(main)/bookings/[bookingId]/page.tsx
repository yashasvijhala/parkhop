import { requireSession } from '~/lib/require-session'
import { PassView } from './_components/pass-view'

export default async function BookingPage({
  params
}: {
  params: Promise<{ bookingId: string }>
}) {
  const { bookingId } = await params
  await requireSession(`/bookings/${bookingId}`)
  return <PassView bookingId={bookingId} />
}
