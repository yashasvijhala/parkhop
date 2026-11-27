import type { Metadata } from 'next'
import { requireSession } from '~/lib/require-session'
import { SpotEditor } from '../_components/spot-editor'

export const metadata: Metadata = { title: 'List Your Space' }

export default async function NewSpotPage() {
  await requireSession('/host/spots/new')
  return <SpotEditor />
}
