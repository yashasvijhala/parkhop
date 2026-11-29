import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { HostCalendar } from './_components/host-calendar'

export const metadata: Metadata = { title: 'Calendar' }

export default async function HostCalendarPage() {
  await requireSession('/host/calendar')
  return <HostCalendar />
}
