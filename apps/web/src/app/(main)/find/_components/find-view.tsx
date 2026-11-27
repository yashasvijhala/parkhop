'use client'

import {
  DEFAULT_STAY_MINUTES,
  MAX_SEARCH_RADIUS_KM,
  SEARCH_RADIUS_KM
} from '@parkhop/core/constants'
import {
  distanceLabel,
  durationLabel,
  formatMoney,
  SPOT_TYPE_LABELS,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import { keepPreviousData } from '@tanstack/react-query'
import { List, RotateCw, SlidersHorizontal, Zap } from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  parseAsFloat,
  parseAsInteger,
  parseAsIsoDateTime,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs'
import { useEffect, useRef, useState } from 'react'
import { searchSpotsAction } from '~/app/(main)/actions/search'
import { Rating } from '~/components/parking/rating'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { Button } from '~/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { cn } from '~/lib/cn'
import { guessHome } from '~/lib/geocode'
import { useSafeActionQuery } from '~/lib/safe-action-client'
import { nextStart, stayFrom } from '~/lib/stay-time'
import { toastErrorMessage } from '~/lib/toast-message'
import { PlaceSearch } from './place-search'
import { type StayChoice, StayPicker, staySummary } from './stay-picker'

// MapLibre needs the browser.
const SpotsMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.SpotsMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

type Result = NonNullable<
  NonNullable<Awaited<ReturnType<typeof searchSpotsAction>>>['data']
>['spots'][number]

/** Where the spot page should open: the same stay you searched for. */
/** Phones have the search on top and the cards below, floating over the map. */
function framePadding(wide: boolean) {
  return wide
    ? { top: 80, bottom: 80, left: 80, right: 80 }
    : { top: 150, bottom: 250, left: 50, right: 50 }
}

export function spotHref(id: string, start: Date, minutes: number) {
  return `/spots/${id}?at=${encodeURIComponent(start.toISOString())}&mins=${minutes}`
}

/**
 * Finding a spot: a map of free spots near a place, priced for your stay.
 * Everything you choose lives in the address bar, so a search can be
 * shared or reloaded.
 */
export function FindView() {
  const [query, setQuery] = useQueryStates({
    lat: parseAsFloat,
    lng: parseAsFloat,
    place: parseAsString,
    at: parseAsIsoDateTime,
    mins: parseAsInteger.withDefault(DEFAULT_STAY_MINUTES),
    vehicle: parseAsStringLiteral(VEHICLE_TYPES),
    r: parseAsFloat.withDefault(SEARCH_RADIUS_KM)
  })
  const [home] = useState(guessHome)
  const [now] = useState(nextStart)
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [moved, setMoved] = useState<{ lat: number; lng: number } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [stayOpen, setStayOpen] = useState(false)
  const [listOpen, setListOpen] = useState(false)
  const cards = useRef(new Map<string, HTMLAnchorElement>())

  const hasPlace = query.lat !== null && query.lng !== null
  const start = query.at ?? now
  const { end } = stayFrom(start, query.mins)
  const search = useSafeActionQuery(
    'search-spots',
    searchSpotsAction,
    hasPlace
      ? {
          lat: query.lat!,
          lng: query.lng!,
          radiusKm: query.r,
          vehicle: query.vehicle ?? undefined,
          start,
          end
        }
      : undefined,
    { enabled: hasPlace, placeholderData: keepPreviousData }
  )
  const spots = search.data?.spots ?? []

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
        const point = { lat: coords.latitude, lng: coords.longitude }
        setMe(point)
        setMoved(null)
        void setQuery({ ...point, place: 'Near you', r: SEARCH_RADIUS_KM })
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

  // A pin tapped on the map brings its card into view.
  useEffect(() => {
    if (!selectedId) return
    cards.current.get(selectedId)?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest'
    })
  }, [selectedId])

  const stay: StayChoice = {
    start: query.at,
    minutes: query.mins,
    vehicle: query.vehicle
  }
  const pins = spots.map(spot => ({
    id: spot.id,
    lat: spot.lat,
    lng: spot.lng,
    label: formatMoney(spot.price, spot.currency)
  }))
  const center = hasPlace ? { lat: query.lat!, lng: query.lng! } : home
  const summary = hasPlace
    ? search.isLoading
      ? 'Looking for spots…'
      : spots.length
        ? `${spots.length} ${spots.length === 1 ? 'spot' : 'spots'} within ${query.r} km`
        : `No free spots within ${query.r} km`
    : null

  const searchBox = (
    <PlaceSearch
      value={query.place}
      near={center}
      locating={locating}
      autoFocus={!hasPlace}
      onPick={place => {
        setMoved(null)
        setSelectedId(null)
        void setQuery({
          lat: place.lat,
          lng: place.lng,
          place: place.label,
          r: SEARCH_RADIUS_KM
        })
      }}
      onLocate={locate}
    />
  )
  const stayButton = (
    <button
      type="button"
      onClick={() => setStayOpen(true)}
      className="bg-card flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold shadow-[0_6px_20px_-10px_rgb(20_22_27/0.4)] ring-1 ring-black/5"
    >
      <SlidersHorizontal className="text-primary size-4" />
      {staySummary(stay)}
    </button>
  )
  const widen =
    hasPlace &&
    !search.isLoading &&
    !spots.length &&
    query.r < MAX_SEARCH_RADIUS_KM ? (
      <Button
        className="rounded-full"
        onClick={() =>
          void setQuery({ r: Math.min(query.r * 3, MAX_SEARCH_RADIUS_KM) })
        }
      >
        Search {Math.min(query.r * 3, MAX_SEARCH_RADIUS_KM)} km
      </Button>
    ) : null

  return (
    <div className="relative h-[calc(100dvh-4rem-env(safe-area-inset-bottom))] md:grid md:h-[calc(100dvh-3.5rem)] md:grid-cols-[26rem_1fr]">
      {/* Wide screens: search and the list on the left, the map on the right. */}
      <aside className="hidden min-h-0 flex-col border-r md:flex">
        <div className="flex flex-col gap-3 border-b p-4">
          {searchBox}
          <div className="flex items-center gap-2">{stayButton}</div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {hasPlace ? (
            <div className="flex flex-col gap-3">
              <p className="text-muted-foreground text-sm font-semibold">
                {summary}
              </p>
              {spots.map(spot => (
                <SpotRow
                  key={spot.id}
                  spot={spot}
                  href={spotHref(spot.id, start, query.mins)}
                  minutes={query.mins}
                  selected={spot.id === selectedId}
                  onHover={() => setSelectedId(spot.id)}
                />
              ))}
              {widen ? <div>{widen}</div> : null}
            </div>
          ) : (
            <FirstLook onLocate={locate} locating={locating} />
          )}
        </div>
      </aside>

      <div className="relative size-full min-h-0">
        <SpotsMap
          center={center}
          zoom={hasPlace ? 14 : home.zoom}
          pins={pins}
          selectedId={selectedId}
          me={me}
          place={hasPlace && !me ? center : null}
          onSelect={setSelectedId}
          onMoved={setMoved}
          padding={framePadding}
        />

        {/* Phones: the search floats over the map. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-2 p-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:hidden">
          <div className="pointer-events-auto">{searchBox}</div>
          {hasPlace ? (
            <div className="pointer-events-auto flex gap-2">{stayButton}</div>
          ) : null}
        </div>

        {moved && hasPlace ? (
          <div className="absolute inset-x-0 top-36 flex justify-center md:top-4">
            <button
              type="button"
              onClick={() => {
                void setQuery({ ...moved, place: 'This area' })
                setMoved(null)
              }}
              className="bg-asphalt flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold text-white shadow-lg"
            >
              <RotateCw className="size-4" />
              Search This Area
            </button>
          </div>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 pb-3 md:hidden">
          {hasPlace ? (
            <>
              <div className="flex items-center justify-between gap-2 px-3">
                <span className="bg-card rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ring-black/5">
                  {summary}
                </span>
                {spots.length ? (
                  <button
                    type="button"
                    onClick={() => setListOpen(true)}
                    className="bg-card flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm ring-1 ring-black/5"
                  >
                    <List className="size-3.5" />
                    List
                  </button>
                ) : null}
              </div>
              {spots.length ? (
                <div className="flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto px-3 pb-1">
                  {spots.map(spot => (
                    <SpotRow
                      key={spot.id}
                      ref={element => {
                        if (element) cards.current.set(spot.id, element)
                        else cards.current.delete(spot.id)
                      }}
                      spot={spot}
                      href={spotHref(spot.id, start, query.mins)}
                      minutes={query.mins}
                      selected={spot.id === selectedId}
                      className="w-[85%] shrink-0 snap-center"
                    />
                  ))}
                </div>
              ) : widen ? (
                <div className="flex justify-center">{widen}</div>
              ) : null}
            </>
          ) : (
            <div className="px-3">
              <FirstLook onLocate={locate} locating={locating} card />
            </div>
          )}
        </div>
      </div>

      <StayPicker
        open={stayOpen}
        onOpenChange={setStayOpen}
        value={stay}
        onChange={choice =>
          void setQuery({
            at: choice.start,
            mins: choice.minutes,
            vehicle: choice.vehicle
          })
        }
      />

      <Sheet open={listOpen} onOpenChange={setListOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[85dvh] gap-0 rounded-t-3xl p-0"
        >
          <div className="p-5 pb-3">
            <SheetTitle className="text-xl font-extrabold">
              {summary}
            </SheetTitle>
            <SheetDescription>{staySummary(stay)}</SheetDescription>
          </div>
          <div className="flex flex-col gap-3 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            {spots.map(spot => (
              <SpotRow
                key={spot.id}
                spot={spot}
                href={spotHref(spot.id, start, query.mins)}
                minutes={query.mins}
              />
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

/** The first thing you see: one clear way to start. */
function FirstLook({
  onLocate,
  locating,
  card
}: {
  onLocate: () => void
  locating: boolean
  card?: boolean
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        card && 'bg-card rounded-3xl p-5 shadow-xl ring-1 ring-black/5'
      )}
    >
      <p className="text-xl leading-tight font-extrabold">
        Park at a home near where you&apos;re going.
      </p>
      <p className="text-muted-foreground text-sm">
        Locals rent out driveways, garages, and building spots by the hour.
      </p>
      <Button
        size="lg"
        onClick={onLocate}
        disabled={locating}
        className="h-12 rounded-2xl text-base font-bold"
      >
        {locating ? 'Finding You…' : 'Find Parking Near Me'}
      </Button>
    </div>
  )
}

/** One spot in a list or the carousel: photo, name, distance, and the price for your stay. */
function SpotRow({
  spot,
  href,
  minutes,
  selected,
  onHover,
  className,
  ref
}: {
  spot: Result
  href: string
  minutes: number
  selected?: boolean
  onHover?: () => void
  className?: string
  ref?: React.Ref<HTMLAnchorElement>
}) {
  return (
    <Link
      ref={ref}
      href={href}
      onMouseEnter={onHover}
      className={cn(
        'bg-card flex gap-3 rounded-2xl p-2.5 shadow-[0_8px_24px_-14px_rgb(20_22_27/0.45)] ring-1 ring-black/5 transition-shadow',
        selected && 'ring-primary ring-2',
        className
      )}
    >
      <SpotPhoto
        src={spot.photo}
        type={spot.type}
        alt={spot.title}
        className="size-22 shrink-0 rounded-xl"
      />
      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 leading-tight font-bold">{spot.title}</h3>
        </div>
        <p className="text-muted-foreground mt-0.5 truncate text-xs">
          {distanceLabel(spot.km)} away, {SPOT_TYPE_LABELS[spot.type]}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2">
          <span className="flex items-center gap-2">
            <Rating
              rating={spot.rating}
              count={spot.ratingCount}
              className="text-xs"
            />
            {spot.bookingMode === 'instant' ? (
              <span className="bg-signal/40 flex items-center gap-0.5 rounded-full px-1.5 text-[11px] font-bold">
                <Zap className="size-3" />
                Instant
              </span>
            ) : null}
          </span>
          <span className="text-right leading-none">
            <span className="text-lg font-extrabold tabular-nums">
              {formatMoney(spot.price, spot.currency)}
            </span>
            <span className="text-muted-foreground block text-[11px]">
              for {durationLabel(minutes)}
            </span>
          </span>
        </div>
      </div>
    </Link>
  )
}
