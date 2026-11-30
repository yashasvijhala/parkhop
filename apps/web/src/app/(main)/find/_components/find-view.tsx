'use client'

import {
  DEFAULT_STAY_MINUTES,
  MAX_SEARCH_RADIUS_KM,
  SEARCH_RADIUS_KM
} from '@parkhop/core/constants'
import {
  durationLabel,
  formatMoney,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import { keepPreviousData } from '@tanstack/react-query'
import {
  ChevronDown,
  LoaderCircle,
  Navigation,
  PlugZap,
  RotateCw,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import {
  parseAsBoolean,
  parseAsFloat,
  parseAsInteger,
  parseAsIsoDateTime,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs'
import { useEffect, useRef, useState } from 'react'
import {
  featuredSpotsAction,
  searchSpotsAction
} from '~/app/(main)/actions/search'
import { Logo } from '~/components/logo'
import {
  BackButton,
  PageHeader,
  RoundButton,
  SectionTitle
} from '~/components/parking/kit'
import { SpotRow } from '~/components/parking/spot-cards'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useIsMobile } from '~/hooks/use-mobile'
import { cn } from '~/lib/cn'
import { guessHome } from '~/lib/geocode'
import { useSafeActionQuery } from '~/lib/safe-action-client'
import { nextStart, stayFrom } from '~/lib/stay-time'
import { toastErrorMessage } from '~/lib/toast-message'
import { AppMenu } from '../../_components/app-menu'
import { PlaceSearch } from './place-search'
import { StayFields } from './stay-fields'

// MapLibre needs the browser.
const SpotsMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.SpotsMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

const SORTS = ['nearest', 'cheapest', 'rated'] as const
const SORT_LABELS: Record<(typeof SORTS)[number], string> = {
  nearest: 'Nearest',
  cheapest: 'Cheapest',
  rated: 'Top Rated'
}

/** Room around framed results for what floats over the map. */
function framePadding(wide: boolean) {
  return wide
    ? { top: 80, bottom: 80, left: 80, right: 80 }
    : { top: 110, bottom: 210, left: 50, right: 50 }
}

/** Where the spot page should open: the same stay you searched for. */
export function spotHref(id: string, start: Date, minutes: number) {
  return `/spots/${id}?at=${encodeURIComponent(start.toISOString())}&mins=${minutes}`
}

/**
 * Finding a spot. Phones get a list first, nearest spots as photo cards,
 * with the map a tap away; wide screens show the list beside the map.
 * Everything you choose lives in the address bar, so a search can be
 * shared or reloaded.
 */
export function FindView({
  user
}: {
  user: {
    name: string
    email: string
    image: string | null
    isAdmin: boolean
  } | null
}) {
  const [query, setQuery] = useQueryStates({
    lat: parseAsFloat,
    lng: parseAsFloat,
    place: parseAsString,
    at: parseAsIsoDateTime,
    mins: parseAsInteger.withDefault(DEFAULT_STAY_MINUTES),
    vehicle: parseAsStringLiteral(VEHICLE_TYPES),
    r: parseAsFloat.withDefault(SEARCH_RADIUS_KM),
    sort: parseAsStringLiteral(SORTS).withDefault('nearest'),
    instant: parseAsBoolean.withDefault(false),
    ev: parseAsBoolean.withDefault(false),
    map: parseAsBoolean.withDefault(false)
  })
  const isMobile = useIsMobile()
  const [home] = useState(guessHome)
  const [now] = useState(nextStart)
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [moved, setMoved] = useState<{ lat: number; lng: number } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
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
  // Before a search: live spots on Parkardo, so the first screen has places.
  const featured = useSafeActionQuery(
    'featured-spots',
    featuredSpotsAction,
    { start, end, ...(me ?? {}) },
    { enabled: !hasPlace, placeholderData: keepPreviousData }
  )
  const spots = (search.data?.spots ?? [])
    .filter(spot => !query.instant || spot.bookingMode === 'instant')
    .filter(spot => !query.ev || spot.evCharger)
    .sort((a, b) =>
      query.sort === 'cheapest'
        ? a.price - b.price
        : query.sort === 'rated'
          ? (b.rating ?? 0) - (a.rating ?? 0)
          : a.km - b.km
    )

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

  const featuredSpots = (featured.data?.spots ?? []).filter(
    spot => !query.ev || spot.evCharger
  )
  const pins = (hasPlace ? spots : featuredSpots).map(spot => ({
    id: spot.id,
    lat: spot.lat,
    lng: spot.lng,
    label: formatMoney(spot.price, spot.currency)
  }))
  const firstFeatured = featuredSpots[0]
  const center = hasPlace
    ? { lat: query.lat!, lng: query.lng! }
    : (me ??
      (firstFeatured
        ? { lat: firstFeatured.lat, lng: firstFeatured.lng }
        : home))
  const mapOpen = isMobile && query.map
  const mapSpots = hasPlace ? spots : featuredSpots
  const href = (id: string) => spotHref(id, start, query.mins)

  const searchBox = (
    <PlaceSearch
      value={query.place}
      near={center}
      locating={locating}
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
      onMap={() => void setQuery({ map: true })}
    />
  )

  const stayFields = (
    <StayFields
      compact={hasPlace}
      stay={{ start, minutes: query.mins, vehicle: query.vehicle }}
      onChange={next =>
        void setQuery({
          at: next.start,
          mins: next.minutes,
          vehicle: next.vehicle
        })
      }
    />
  )

  const sortRow = (
    <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
      <label className="text-muted-foreground hover:text-foreground relative flex h-9 items-center gap-1 rounded-full border px-3 text-sm font-medium">
        Sort: {SORT_LABELS[query.sort]}
        <ChevronDown className="size-4" />
        <select
          aria-label="Sort by"
          value={query.sort}
          onChange={event =>
            void setQuery({
              sort: event.target.value as (typeof SORTS)[number]
            })
          }
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {SORTS.map(sort => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        aria-pressed={query.instant}
        onClick={() => void setQuery({ instant: !query.instant })}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
          query.instant
            ? 'border-primary bg-accent text-primary'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <Zap className="size-4" />
        Instant Book
      </button>
      <button
        type="button"
        aria-pressed={query.ev}
        onClick={() => void setQuery({ ev: !query.ev })}
        className={cn(
          'flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
          query.ev
            ? 'border-primary bg-accent text-primary'
            : 'text-muted-foreground hover:text-foreground'
        )}
      >
        <PlugZap className="size-4" />
        EV Charging
      </button>
    </div>
  )

  const summary = search.isLoading
    ? 'Looking for spots…'
    : spots.length
      ? `${spots.length} ${spots.length === 1 ? 'spot' : 'spots'} within ${query.r} km`
      : `No free spots within ${query.r} km`

  const widen =
    !search.isLoading && !spots.length && query.r < MAX_SEARCH_RADIUS_KM ? (
      <Button
        size="lg"
        onClick={() =>
          void setQuery({ r: Math.min(query.r * 3, MAX_SEARCH_RADIUS_KM) })
        }
      >
        Search Within {Math.min(query.r * 3, MAX_SEARCH_RADIUS_KM)} km
      </Button>
    ) : null

  const results = hasPlace ? (
    <div className="flex flex-col gap-6">
      {search.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-64 rounded-[1.75rem] md:h-24" />
          <Skeleton className="h-24 rounded-[1.5rem]" />
        </div>
      ) : spots.length ? (
        <>
          <section className="flex flex-col gap-3">
            <SectionTitle title={summary} />
            <div className="flex flex-col gap-3">
              {spots.map(spot => (
                <SpotRow
                  key={spot.id}
                  spot={spot}
                  href={href(spot.id)}
                  minutes={query.mins}
                  selected={!isMobile && spot.id === selectedId}
                  onHover={() => setSelectedId(spot.id)}
                />
              ))}
            </div>
          </section>
        </>
      ) : (
        <div className="bg-card flex flex-col items-center gap-3 rounded-[1.75rem] border px-6 py-10 text-center">
          <p className="text-lg font-semibold">No free spots here yet</p>
          <p className="text-muted-foreground max-w-xs text-sm">
            {query.instant || query.ev
              ? 'Turn off a filter or try a wider area.'
              : 'Try a different time, or search a wider area.'}
          </p>
          {widen}
        </div>
      )}
    </div>
  ) : (
    <section className="flex flex-col gap-3">
      <SectionTitle
        title={me ? 'Free near you' : 'Free right now'}
        action={
          featuredSpots.length ? (
            <span className="text-muted-foreground text-sm">
              for {durationLabel(query.mins)} from{' '}
              {start.toLocaleTimeString('en-GB', {
                hour: 'numeric',
                minute: '2-digit'
              })}
            </span>
          ) : null
        }
      />
      {featured.isLoading ? (
        <div className="flex flex-col gap-3">
          {[0, 1, 2].map(index => (
            <div
              key={index}
              className="bg-card flex gap-3 rounded-[1.5rem] border p-3"
            >
              <Skeleton className="size-24 shrink-0 rounded-2xl" />
              <div className="flex flex-1 flex-col gap-2 py-1">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3.5 w-1/2" />
                <Skeleton className="mt-auto h-6 w-28 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : featuredSpots.length ? (
        <div className="flex flex-col gap-3">
          {featuredSpots.map(spot => (
            <SpotRow
              key={spot.id}
              spot={spot}
              href={href(spot.id)}
              minutes={query.mins}
              selected={!isMobile && spot.id === selectedId}
              onHover={() => setSelectedId(spot.id)}
            />
          ))}
        </div>
      ) : (
        <p className="bg-accent/50 border-primary/20 text-muted-foreground rounded-3xl border border-dashed px-6 py-10 text-center">
          Search a place to see spots there.
        </p>
      )}
    </section>
  )

  return (
    <div className="md:-mb-12 md:grid md:h-[calc(100dvh-4rem)] md:grid-cols-[30rem_1fr]">
      <div className="mx-auto flex max-w-xl min-w-0 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:mx-0 md:h-full md:w-full md:max-w-none md:overflow-x-hidden md:overflow-y-auto md:px-6 md:pt-8 md:pb-8">
        <PageHeader
          title={hasPlace ? 'Explore' : <Logo size={28} />}
          className="md:hidden"
          action={
            <AppMenu
              user={user}
              hosting={false}
              isAdmin={user?.isAdmin ?? false}
              className="-mr-2"
            />
          }
        />
        {hasPlace ? (
          <>
            <div className="flex flex-col gap-2.5">
              {searchBox}
              {stayFields}
            </div>
            {sortRow}
          </>
        ) : (
          <>
            <h1 className="text-[1.65rem] leading-tight font-semibold tracking-tight md:text-3xl">
              Parking made easy, near where you&apos;re going
            </h1>
            <div className="flex flex-col gap-2.5">
              {searchBox}
              {stayFields}
              <Button
                size="lg"
                className="h-13 w-full rounded-xl text-base"
                disabled={locating}
                onClick={locate}
              >
                {locating ? <LoaderCircle className="animate-spin" /> : null}
                Find Parking Near Me
              </Button>
            </div>
          </>
        )}
        {results}
      </div>

      {/* Wide screens: the map beside the list. Phones: full screen on demand. */}
      {!isMobile || mapOpen ? (
        <div
          className={cn(
            'relative',
            mapOpen
              ? 'bg-background fixed inset-0 z-50'
              : 'hidden overflow-hidden md:mr-6 md:mb-6 md:block md:rounded-[2rem]'
          )}
        >
          <SpotsMap
            center={center}
            zoom={hasPlace || firstFeatured ? 13 : home.zoom}
            pins={pins}
            selectedId={selectedId}
            me={me}
            place={hasPlace && !me ? center : null}
            onSelect={setSelectedId}
            onMoved={setMoved}
            padding={framePadding}
          />

          {mapOpen ? (
            <div className="absolute inset-x-0 top-0 flex items-center gap-2 p-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
              <BackButton fallback="/find" className="shadow-md" />
              <div className="bg-card flex h-11 min-w-0 flex-1 items-center rounded-full border px-4 text-sm font-semibold shadow-md">
                <span className="truncate">
                  {hasPlace ? query.place : 'Free right now'}
                </span>
              </div>
              <RoundButton
                aria-label="Use my location"
                onClick={locate}
                className="shadow-md"
              >
                <Navigation />
              </RoundButton>
            </div>
          ) : null}

          {moved && hasPlace ? (
            <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+4.75rem)] flex justify-center md:top-4">
              <Button
                className="shadow-lg"
                onClick={() => {
                  void setQuery({ ...moved, place: 'This area' })
                  setMoved(null)
                }}
              >
                <RotateCw />
                Search This Area
              </Button>
            </div>
          ) : null}

          {mapOpen && mapSpots.length ? (
            <div className="no-scrollbar absolute inset-x-0 bottom-0 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
              {mapSpots.map(spot => (
                <SpotRow
                  key={spot.id}
                  ref={element => {
                    if (element) cards.current.set(spot.id, element)
                    else cards.current.delete(spot.id)
                  }}
                  spot={spot}
                  href={href(spot.id)}
                  minutes={query.mins}
                  selected={spot.id === selectedId}
                  className="w-[88%] shrink-0 snap-center shadow-xl"
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
