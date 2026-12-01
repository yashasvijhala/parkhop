'use client'

import { DEFAULT_PIT_STOP_MINUTES } from '@parkhop/core/constants'
import {
  BOOKING_KINDS,
  type BookingKind,
  KIND_LABELS
} from '@parkhop/core/services'
import { ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { PlaceSearch } from '~/app/(main)/find/_components/place-search'
import { KIND_ICONS } from '~/components/parking/service-icons'
import { Button } from '~/components/ui/button'
import { Switch } from '~/components/ui/switch'
import { cn } from '~/lib/cn'
import type { Place } from '~/lib/geocode'
import { toastErrorMessage } from '~/lib/toast-message'

/** The landing page search: pick a place, then land on the map with results. */
export function HeroSearch() {
  const router = useRouter()
  const [place, setPlace] = useState<Place | null>(null)
  const [ev, setEv] = useState(false)
  const [service, setService] = useState<BookingKind>('parking')
  const [locating, setLocating] = useState(false)

  function go(point: { lat: number; lng: number; label: string }) {
    const params = new URLSearchParams({
      lat: String(point.lat),
      lng: String(point.lng),
      place: point.label
    })
    if (service !== 'parking') {
      params.set('service', service)
      params.set('mins', String(DEFAULT_PIT_STOP_MINUTES))
    } else if (ev) {
      params.set('ev', 'true')
    }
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
      <div
        role="tablist"
        aria-label="What do you need?"
        className="bg-muted/70 grid grid-cols-2 gap-1 rounded-full p-1"
      >
        {BOOKING_KINDS.map(option => {
          const Icon = KIND_ICONS[option]
          const on = option === service
          return (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setService(option)}
              className={cn(
                'flex h-10 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors',
                on
                  ? 'bg-cta text-cta-foreground shadow-sm'
                  : 'text-foreground/70 hover:text-foreground'
              )}
            >
              <Icon className="size-4" />
              {KIND_LABELS[option]}
            </button>
          )
        })}
      </div>
      <PlaceSearch
        value={place?.label ?? null}
        locating={locating}
        onPick={setPlace}
        onLocate={locate}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {service === 'parking' ? (
          <label className="flex h-12 cursor-pointer items-center gap-3 px-1 text-sm font-medium sm:flex-1">
            I need EV charging
            <Switch
              checked={ev}
              onCheckedChange={setEv}
              className="ml-auto sm:ml-2"
            />
          </label>
        ) : (
          <p className="text-muted-foreground px-1 text-sm sm:flex-1">
            Drop your bags, take a hot shower, or both.
          </p>
        )}
        <Button
          size="xl"
          className="justify-between pr-2 pl-6 sm:min-w-52"
          onClick={() => (place ? go(place) : locate())}
        >
          {place ? 'Search' : 'Search Near Me'}
          <span className="bg-primary-foreground text-primary-ink ml-4 flex size-9 items-center justify-center rounded-full">
            <ArrowRight className="size-4" />
          </span>
        </Button>
      </div>
    </div>
  )
}
