import type { Metadata } from 'next'
import { getAuthSession } from '~/lib/auth'
import { FindView } from './_components/find-view'

export async function generateMetadata({
  searchParams
}: {
  searchParams: Promise<{ service?: string | string[] }>
}): Promise<Metadata> {
  const { service } = await searchParams
  if (service === 'pitstop') {
    return {
      title: 'Luggage Storage and Freshen Up Near You',
      description:
        "Drop your bags and freshen up at a local's home near stations, bus stands, and busy neighbourhoods."
    }
  }
  return {
    title: 'Parking Near You',
    description:
      "Free driveways, garages, and bays at locals' homes near you, priced for your stay."
  }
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
