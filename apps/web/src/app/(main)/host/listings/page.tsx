import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { HostView } from '../_components/host-view'

export const metadata: Metadata = { title: 'Listings' }

export default async function HostListingsPage() {
  await requireSession('/host/listings')
  return <HostView section="listings" />
}
