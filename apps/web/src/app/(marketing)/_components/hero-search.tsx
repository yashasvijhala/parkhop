'use client'

import { ArrowRight, PlugZap } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PlaceSearch } from '~/app/(main)/find/_components/place-search'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import type { Place } from '~/lib/geocode'
import { toastErrorMessage } from '~/lib/toast-message'

/** The landing page search: pick a place, then land on the map with results. */
export function HeroSearch() {
  const router = useRouter()
  const [place, setPlace] = useState<Place | null>(null)
  const [ev, setEv] = useState(false)
  const [locating, setLocating] = useState(false)

  function go(point: { lat: number; lng: number; label: string }) {
    const params = new URLSearchParams({
      lat: String(point.lat),
      lng: String(point.lng),
      place: point.label
    })
    if (ev) params.set('ev', 'true')
    router.push(`/find?${params}`)
  }

  function locate() {
    if (!navigator.geolocation) {
      toastErrorMessage(
        'This browser cannot share your location. Search for a place instead.'
      )
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        go({ lat: coords.latitude, lng: coords.longitude, label: 'Near you' })
      },
      () => {
        setLocating(false)
        toastErrorMessage(
          'Location is off for this site. Allow it in your browser, or search for a place.'
        )
      },
      { enableHighAccuracy: true, timeout: 10_000 }
    )
  }

  return (
    <div className="bg-card flex flex-col gap-3 rounded-3xl border p-3 shadow-[0_12px_40px_-12px_rgb(15_23_42/0.18)] sm:p-4">
      <PlaceSearch
        value={place?.label ?? null}
        locating={locating}
        onPick={setPlace}
        onLocate={locate}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex h-12 cursor-pointer items-center gap-3 px-1 text-sm font-medium sm:flex-1">
          <PlugZap className="text-primary size-5" />
          I need EV charging
          <Switch
            checked={ev}
            onCheckedChange={setEv}
            className="ml-auto sm:ml-2"
          />
        </label>
        <Button
          size="xl"
          className="justify-between pr-2 pl-6 sm:min-w-52"
          onClick={() => (place ? go(place) : locate())}
        >
          {place ? 'Find Parking' : 'Find Parking Near Me'}
          <span className="bg-primary-foreground text-primary ml-4 flex size-9 items-center justify-center rounded-full">
            <ArrowRight className="size-4" />
          </span>
        </Button>
      </div>
    </div>
  )
}
