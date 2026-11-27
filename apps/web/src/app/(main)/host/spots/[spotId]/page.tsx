import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getMySpotAction } from '~/app/(main)/actions/spots'
import { requireSession } from '~/lib/require-session'
import { SpotEditor } from '../_components/spot-editor'

export const metadata: Metadata = { title: 'Edit Spot' }

export default async function EditSpotPage({
  params
}: {
  params: Promise<{ spotId: string }>
}) {
  const { spotId } = await params
  await requireSession(`/host/spots/${spotId}`)
  const result = await getMySpotAction(spotId)
  if (!result?.data) notFound()
  return <SpotEditor spot={result.data} />
}
