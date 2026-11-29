import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { HostView } from './_components/host-view'

export const metadata: Metadata = { title: 'Today' }

export default async function HostPage() {
  const session = await requireSession('/host')
  return <HostView firstName={session.user.name.split(' ')[0]} />
}
