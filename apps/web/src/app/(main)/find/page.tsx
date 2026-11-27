import type { Metadata } from 'next'
import { FindView } from './_components/find-view'

export const metadata: Metadata = {
  title: 'Find Parking',
  description: 'Free spots at homes near you, priced for your stay.'
}

export default function FindPage() {
  return <FindView />
}
