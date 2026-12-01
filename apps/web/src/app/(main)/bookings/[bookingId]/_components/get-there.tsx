'use client'

import {
  type ArrivalStep,
  distanceKm,
  distanceLabel
} from '@parkhop/core/parking'
import { LoaderCircle, Navigation } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'
import { GuideOverlay } from '~/components/parking/guide-overlay'
import { Button } from '~/components/ui/button'
import { toastErrorMessage } from '~/lib/toast-message'

const SpotsMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.SpotsMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

/** City driving, roughly, for a first guess at the time it takes. */
const CITY_KMH = 22

type Step = ArrivalStep & { url: string; bayNumbers: number[] }

/**
 * Getting from where you are to your bay: a map with you and the spot, a
 * hand-off to Google or Apple Maps for turn-by-turn, then the host's photo
 * guide with arrows along the way in and your bay filled in.
 */
export function GetThere({
  spot,
  guide,
  bay,
  pinLabel = 'P'
}: {
  spot: { id: string; lat: number; lng: number; spaces: number }
  guide: Step[]
  bay: number | null
  pinLabel?: string
}) {
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const target = { lat: spot.lat, lng: spot.lng }
  const km = me ? distanceKm(me, target) : null
  const minutes =
    km === null ? null : Math.max(1, Math.round((km / CITY_KMH) * 60))
  const google = `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}&travelmode=driving`
  const apple = `https://maps.apple.com/?daddr=${spot.lat},${spot.lng}&dirflg=d`
  const showBay =
    bay !== null && (spot.spaces > 1 || guide.some(step => step.bays.length))

  function locate() {
    if (!navigator.geolocation) {
      toastErrorMessage('This browser cannot share your location.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        setMe({ lat: coords.latitude, lng: coords.longitude })
      },
      () => {
        setLocating(false)
        toastErrorMessage(
          'Location is off for this site. Allow it in your browser to see your route.'
        )
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    )
  }

  return (
    <section className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-3">
      <div className="flex items-center justify-between gap-3 px-2 pt-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Get There</h2>
          <p className="text-muted-foreground text-sm">
            {km === null
              ? 'Show your route, then follow the arrows to your space.'
              : `${distanceLabel(km)} away, about ${minutes} min by car`}
          </p>
        </div>
        {showBay ? (
          <span className="bg-primary text-primary-foreground flex shrink-0 flex-col items-center rounded-2xl px-3.5 py-1.5 leading-tight">
            <span className="text-[11px] opacity-80">Your bay</span>
            <span className="text-xl font-semibold tabular-nums">{bay}</span>
          </span>
        ) : null}
      </div>

      <div className="relative h-56 overflow-hidden rounded-[1.25rem]">
        <SpotsMap
          center={me ?? target}
          zoom={16}
          pins={[{ id: spot.id, ...target, label: pinLabel }]}
          selectedId={spot.id}
          me={me}
          line={me ? [me, target] : null}
        />
        {!me ? (
          <div className="absolute inset-x-0 bottom-3 flex justify-center">
            <Button onClick={locate} disabled={locating} className="shadow-lg">
              {locating ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Navigation />
              )}
              {locating ? 'Finding You…' : 'Show My Route'}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button asChild size="lg">
          <a href={google} target="_blank" rel="noreferrer">
            <Navigation />
            Google Maps
          </a>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <a href={apple} target="_blank" rel="noreferrer">
            Apple Maps
          </a>
        </Button>
      </div>

      {guide.length ? (
        <div className="flex flex-col gap-3 pt-1">
          <h3 className="px-2 font-semibold">The Way In</h3>
          <ol className="no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1">
            {guide.map((step, index) => (
              <li
                key={step.photoId}
                className="flex w-[86%] shrink-0 snap-center flex-col gap-2"
              >
                <GuideOverlay
                  src={step.url}
                  alt={step.caption || `Step ${index + 1} of the way in`}
                  path={step.path}
                  bays={step.bays}
                  bayNumbers={step.bayNumbers}
                  yourBay={showBay ? bay : null}
                  className="aspect-[4/3] rounded-[1.25rem]"
                />
                <p className="flex items-start gap-2.5 px-1 text-sm">
                  <span className="bg-primary text-primary-foreground flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
                    {index + 1}
                  </span>
                  <span>
                    {step.caption ||
                      (index === guide.length - 1
                        ? 'Park in your bay.'
                        : 'Follow the arrow.')}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </section>
  )
}
