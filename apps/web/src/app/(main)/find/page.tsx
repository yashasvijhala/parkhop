import type { Metadata } from 'next'
import { getAuthSession } from '~/lib/auth'
import { FindView } from './_components/find-view'

export const metadata: Metadata = {
  title: 'Find Parking',
  description: 'Free spots at homes near you, priced for your stay.'
}

export default async function FindPage() {
  const session = await getAuthSession()
  return (
    <FindView
      user={
        session
          ? {
              name: session.user.name,
              email: session.user.email,
              image: session.user.image ?? null,
              isAdmin: session.isAdmin
            }
          : null
      }
    />
  )
}
