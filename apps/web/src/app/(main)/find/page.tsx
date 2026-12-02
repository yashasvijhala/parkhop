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
      alternates: { canonical: '/find?service=pitstop' },
      description:
        'Drop your bags and freshen up at homes, shops, cafés, and hotels near stations, bus stands, and busy neighbourhoods.'
    }
  }
  return {
    title: 'Parking Near You',
    alternates: { canonical: '/find' },
    description:
      'Free driveways, garages, and bays near you, priced for your stay.'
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
