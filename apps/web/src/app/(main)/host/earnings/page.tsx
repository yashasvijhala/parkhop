import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { HostView } from '../_components/host-view'

export const metadata: Metadata = { title: 'Earnings' }

export default async function HostEarningsPage() {
  await requireSession('/host/earnings')
  return <HostView section="earnings" />
}
