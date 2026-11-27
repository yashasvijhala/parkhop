import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { BookingsList } from './_components/bookings-list'

export const metadata: Metadata = { title: 'My Bookings' }

export default async function BookingsPage() {
  await requireSession('/bookings')
  return <BookingsList />
}
