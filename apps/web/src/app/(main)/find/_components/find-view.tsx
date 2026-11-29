'use client'

import {
  DEFAULT_STAY_MINUTES,
  MAX_SEARCH_RADIUS_KM,
  SEARCH_RADIUS_KM
} from '@parkhop/core/constants'
import {
  formatMoney,
  VEHICLE_LABELS,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import { keepPreviousData } from '@tanstack/react-query'
import {
  CalendarClock,
  Car,
  LocateFixed,
  Map as MapIcon,
  RotateCw,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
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
import { searchSpotsAction } from '~/app/(main)/actions/search'
import {
  BackButton,
  Chip,
  PageHeader,
  RoundButton,
  SectionTitle
} from '~/components/parking/kit'
import { SpotCard, SpotRow } from '~/components/parking/spot-cards'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useIsMobile } from '~/hooks/use-mobile'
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
export function FindView({ user }: { user: { name: string } | null }) {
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
    map: parseAsBoolean.withDefault(false)
  })
  const isMobile = useIsMobile()
  const [home] = useState(guessHome)
  const [now] = useState(nextStart)
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [moved, setMoved] = useState<{ lat: number; lng: number } | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [stayOpen, setStayOpen] = useState(false)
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
  const spots = (search.data?.spots ?? [])
    .filter(spot => !query.instant || spot.bookingMode === 'instant')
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
  const mapOpen = isMobile && query.map && hasPlace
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
    />
  )

  const stayChips = (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      <Chip onClick={() => setStayOpen(true)}>
        <CalendarClock />
        {staySummary(stay)}
      </Chip>
      <Chip onClick={() => setStayOpen(true)}>
        <Car />
        {query.vehicle ? VEHICLE_LABELS[query.vehicle] : 'Any Vehicle'}
      </Chip>
    </div>
  )

  const sortChips = (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {SORTS.map(sort => (
        <Chip
          key={sort}
          selected={query.sort === sort}
          onClick={() => void setQuery({ sort })}
        >
          {SORT_LABELS[sort]}
        </Chip>
      ))}
      <Chip
        selected={query.instant}
        onClick={() => void setQuery({ instant: !query.instant })}
      >
        <Zap />
        Instant Book
      </Chip>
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
          {/* Phones: the closest few as big photo cards. */}
          <section className="flex flex-col gap-3 md:hidden">
            <SectionTitle
              title="Nearby"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void setQuery({ map: true })}
                >
                  <MapIcon />
                  View on Map
                </Button>
              }
            />
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
              {spots.slice(0, 6).map(spot => (
                <SpotCard
                  key={spot.id}
                  spot={spot}
                  href={href(spot.id)}
                  minutes={query.mins}
                  className="w-[72%] max-w-72 shrink-0 snap-start"
                />
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-3">
            <SectionTitle
              title={isMobile ? 'All Spots' : summary}
              action={
                isMobile ? (
                  <span className="text-muted-foreground text-sm">
                    {spots.length} within {query.r} km
                  </span>
                ) : null
              }
            />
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
            {query.instant
              ? 'Turn off Instant Book or try a wider area.'
              : 'Try a different time, or search a wider area.'}
          </p>
          {widen}
        </div>
      )}
    </div>
  ) : (
    <>
      <FirstLook onLocate={locate} locating={locating} />
      <HowItWorks />
    </>
  )

  return (
    <div className="md:-mb-12 md:grid md:h-[calc(100dvh-4rem)] md:grid-cols-[30rem_1fr]">
      <div className="mx-auto flex max-w-xl min-w-0 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:h-full md:max-w-none md:overflow-y-auto md:px-6 md:pt-8 md:pb-8">
        <PageHeader
          title="Explore"
          className="md:hidden"
          action={
            user ? (
              <Link
                href="/account"
                aria-label="Account"
                className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-full text-sm font-semibold"
              >
                {initials(user.name)}
              </Link>
            ) : (
              <Button asChild variant="outline">
                <Link href="/login?callbackUrl=%2Ffind">Log In</Link>
              </Button>
            )
          }
        />
        {searchBox}
        {hasPlace ? (
          <>
            {stayChips}
            {sortChips}
          </>
        ) : null}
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
            zoom={hasPlace ? 14 : home.zoom}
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
                <span className="truncate">{query.place}</span>
              </div>
              <RoundButton
                aria-label="Use my location"
                onClick={locate}
                className="shadow-md"
              >
                <LocateFixed />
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

          {mapOpen && spots.length ? (
            <div className="no-scrollbar absolute inset-x-0 bottom-0 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
              {spots.map(spot => (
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
    </div>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/** Before a search: one clear way to start. */
function FirstLook({
  onLocate,
  locating
}: {
  onLocate: () => void
  locating: boolean
}) {
  return (
    <section className="bg-primary text-primary-foreground relative flex flex-col gap-4 overflow-hidden rounded-[1.75rem] p-6">
      <span
        aria-hidden
        className="absolute -top-6 -right-4 text-[11rem] leading-none font-bold opacity-10 select-none"
      >
        P
      </span>
      <p className="relative max-w-64 text-2xl leading-tight font-semibold tracking-tight">
        Park at a home near where you&apos;re going.
      </p>
      <p className="relative max-w-72 text-sm opacity-80">
        Locals rent out driveways, garages, and building spots by the hour.
        Search a place above, or start from where you are.
      </p>
      <Button
        size="lg"
        variant="secondary"
        onClick={onLocate}
        disabled={locating}
        className="bg-card text-foreground hover:bg-card/90 relative self-start"
      >
        <LocateFixed />
        {locating ? 'Finding You…' : 'Use My Location'}
      </Button>
    </section>
  )
}

const STEPS = [
  {
    title: 'Search where you are going',
    text: 'See free spots at homes nearby, priced for your stay.'
  },
  {
    title: 'Book and pay in the app',
    text: 'Instant Book spots are yours at once; others confirm within hours.'
  },
  {
    title: 'Park with your pass',
    text: 'The address, gate details, and directions unlock when you book.'
  }
]

/** Three steps, in order, for a first-time driver. */
function HowItWorks() {
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle title="How It Works" />
      <ol className="bg-card flex flex-col gap-1 rounded-[1.75rem] border p-2">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex items-start gap-3 p-3">
            <span className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {index + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">{step.title}</span>
              <span className="text-muted-foreground text-sm">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
