import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { AccountView } from './_components/account-view'

export const metadata: Metadata = { title: 'Account' }

export default async function AccountPage() {
  const session = await requireSession('/account')
  return (
    <AccountView
      name={session.user.name}
      email={session.user.email}
      isAdmin={session.isAdmin}
    />
  )
}
