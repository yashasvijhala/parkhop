import { SpotView } from './_components/spot-view'

export default async function SpotPage({
  params
}: {
  params: Promise<{ spotId: string }>
}) {
  const { spotId } = await params
  return <SpotView spotId={spotId} />
}
