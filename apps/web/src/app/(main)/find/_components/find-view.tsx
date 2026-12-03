'use client'

import {
  DEFAULT_PIT_STOP_MINUTES,
  DEFAULT_STAY_MINUTES,
  MAX_SEARCH_RADIUS_KM,
  SEARCH_RADIUS_KM
} from '@parkhop/core/constants'
import {
  durationLabel,
  formatMoney,
  VEHICLE_TYPES
} from '@parkhop/core/parking'
import {
  BOOKING_KINDS,
  type BookingKind,
  FRESHEN_WHEN,
  KIND_LABELS,
  MAX_FRESHEN_GUESTS,
  type PitStopAsk
} from '@parkhop/core/services'
import { keepPreviousData } from '@tanstack/react-query'
import {
  ArrowRight,
  ChevronDown,
  Expand,
  LoaderCircle,
  Navigation,
  PlugZap,
  RotateCw,
  Sunrise,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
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
import { KIND_ICONS } from '~/components/parking/service-icons'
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
import { PitStopFields, StayFields } from './stay-fields'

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

/** Where the spot page should open: the same stay and ask you searched with. */
export function spotHref(
  id: string,
  start: Date,
  minutes: number,
  kind: BookingKind = 'parking',
  ask?: PitStopAsk,
  /** Where the guest searched, so the place can say how far it is. */
  from?: { lat: number; lng: number; place: string | null } | null
) {
  const extra =
    kind === 'pitstop' && ask
      ? `&service=pitstop&bags=${ask.bags}&fresh=${ask.freshen}&when=${ask.when}&guests=${ask.guests ?? 1}`
      : ''
  const near = from
    ? `&flat=${from.lat.toFixed(5)}&flng=${from.lng.toFixed(5)}${from.place ? `&from=${encodeURIComponent(from.place)}` : ''}`
    : ''
  return `/spots/${id}?at=${encodeURIComponent(start.toISOString())}&mins=${minutes}${extra}${near}`
}

/** Per kind: what the screen calls a result, its headline, and the host pitch. */
const COPY: Record<
  BookingKind,
  {
    one: string
    many: string
    headline: string
    subline: string | null
    near: string
    pitch: string
    pitchLine: string
    photo: string
  }
> = {
  parking: {
    one: 'spot',
    many: 'spots',
    headline: 'Park near where you’re going, by the hour',
    subline: null,
    near: 'Find Parking Near Me',
    pitch: 'Own a driveway near here?',
    pitchLine: 'Earn from the hours it sits empty. Listing is free.',
    photo: '/spot-photos/driveway-2.jpg'
  },
  pitstop: {
    one: 'place',
    many: 'places',
    headline: 'Early train, late check-in? Drop your bags and freshen up.',
    subline:
      'A home, shop, café, or hotel near the station, for a fraction of a hotel room.',
    near: 'Find a Pit Stop Near Me',
    pitch: 'Run a shop, café, or hotel, or have a spare room?',
    pitchLine:
      'Keep travellers’ bags and let them shower. Earn for every bag and every visit.',
    photo: '/service-types/luggage-2.jpg'
  }
}

/** A Pit Stop ask from the address bar, always with something to book. */
function pitStopFrom(query: {
  guests: number
  bags: number
  fresh: boolean
  when: PitStopAsk['when']
}): PitStopAsk {
  const bags = Math.min(Math.max(query.bags, 0), 10)
  return {
    bags,
    freshen: bags < 1 ? true : query.fresh,
    when: query.when,
    guests: Math.min(Math.max(query.guests, 1), MAX_FRESHEN_GUESTS)
  }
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
    mins: parseAsInteger,
    vehicle: parseAsStringLiteral(VEHICLE_TYPES),
    r: parseAsFloat.withDefault(SEARCH_RADIUS_KM),
    sort: parseAsStringLiteral(SORTS).withDefault('nearest'),
    instant: parseAsBoolean.withDefault(false),
    ev: parseAsBoolean.withDefault(false),
    map: parseAsBoolean.withDefault(false),
    service: parseAsStringLiteral(BOOKING_KINDS).withDefault('parking'),
    bags: parseAsInteger.withDefault(1),
    guests: parseAsInteger.withDefault(1),
    fresh: parseAsBoolean.withDefault(true),
    when: parseAsStringLiteral(FRESHEN_WHEN).withDefault('arrival'),
    early: parseAsBoolean.withDefault(false)
  })
  const service = query.service
  const pitStop = service === 'pitstop'
  const mins =
    query.mins ?? (pitStop ? DEFAULT_PIT_STOP_MINUTES : DEFAULT_STAY_MINUTES)
  const copy = COPY[service]
  const ask = pitStopFrom(query)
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
  const { end } = stayFrom(start, mins)
  const search = useSafeActionQuery(
    'search-spots',
    searchSpotsAction,
    hasPlace
      ? {
          lat: query.lat!,
          lng: query.lng!,
          radiusKm: query.r,
          vehicle:
            service === 'parking' ? (query.vehicle ?? undefined) : undefined,
          service,
          ...ask,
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
    { start, end, service, ...ask, ...(me ?? {}) },
    { enabled: !hasPlace, placeholderData: keepPreviousData }
  )
  const spots = (search.data?.spots ?? [])
    .filter(spot => !query.instant || spot.bookingMode === 'instant')
    .filter(spot => pitStop || !query.ev || spot.evCharger)
    .filter(spot => !pitStop || !query.early || spot.earlyOpen)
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

  const featuredSpots = (featured.data?.spots ?? [])
    .filter(spot => pitStop || !query.ev || spot.evCharger)
    .filter(spot => !pitStop || !query.early || spot.earlyOpen)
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
  const href = (id: string) =>
    spotHref(
      id,
      start,
      mins,
      service,
      ask,
      hasPlace
        ? { lat: query.lat!, lng: query.lng!, place: query.place }
        : (me ?? null) && { ...me!, place: 'you' }
    )

  const searchBox = (
    <PlaceSearch
      bare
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
      segmented
      kind={service}
      pitStop={ask}
      stay={{ start, minutes: mins, vehicle: query.vehicle }}
      onChange={next =>
        void setQuery({
          at: next.start,
          mins: next.minutes,
          vehicle: next.vehicle
        })
      }
    />
  )

  const pitStopFields = pitStop ? (
    <PitStopFields
      ask={ask}
      onChange={next =>
        void setQuery({
          bags: next.bags,
          fresh: next.freshen,
          when: next.when,
          guests: next.guests ?? 1
        })
      }
    />
  ) : null

  // Park, or a Pit Stop for bags and a freshen-up: what the search is for.
  const serviceTabs = (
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
            onClick={() => {
              setSelectedId(null)
              void setQuery({
                service: option,
                ev: false,
                early: false,
                ...(option === 'pitstop' && query.mins === null
                  ? { mins: DEFAULT_PIT_STOP_MINUTES }
                  : {})
              })
            }}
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
  )

  // One card for where, when and what, so the search reads as one control.
  const searchCard = (
    <div className="bg-card rounded-2xl border shadow-[0_1px_2px_rgb(15_23_42/0.04),0_8px_24px_-12px_rgb(15_23_42/0.12)]">
      {searchBox}
      <div className="border-t">{stayFields}</div>
      {pitStopFields ? <div className="border-t">{pitStopFields}</div> : null}
    </div>
  )

  const chip = (on: boolean) =>
    cn(
      'flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors',
      on
        ? 'bg-cta text-cta-foreground'
        : 'bg-muted/70 text-foreground/80 hover:bg-muted'
    )

  const sortRow = (
    <div className="flex items-center gap-2">
      <div className="no-scrollbar -ml-4 flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pl-4 md:ml-0 md:pl-0 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
        <button
          type="button"
          aria-pressed={query.instant}
          onClick={() => void setQuery({ instant: !query.instant })}
          className={chip(query.instant)}
        >
          <Zap className="size-3.5" />
          Instant Book
        </button>
        {pitStop ? (
          <button
            type="button"
            aria-pressed={query.early}
            onClick={() => void setQuery({ early: !query.early })}
            className={chip(query.early)}
          >
            <Sunrise className="size-3.5" />
            Open by 6 am
          </button>
        ) : (
          <button
            type="button"
            aria-pressed={query.ev}
            onClick={() => void setQuery({ ev: !query.ev })}
            className={chip(query.ev)}
          >
            <PlugZap className="size-3.5" />
            EV Charging
          </button>
        )}
      </div>
      <label className="text-muted-foreground hover:text-foreground relative flex h-8 shrink-0 items-center gap-1 text-[13px] font-medium">
        {SORT_LABELS[query.sort]}
        <ChevronDown className="size-3.5" />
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
              Sort by {SORT_LABELS[sort].toLowerCase()}
            </option>
          ))}
        </select>
      </label>
    </div>
  )

  const summary = search.isLoading
    ? `Looking for ${copy.many}…`
    : spots.length
      ? `${spots.length} ${spots.length === 1 ? copy.one : copy.many} within ${query.r} km`
      : `No free ${copy.many} within ${query.r} km`

  const filtered = query.instant || query.ev || query.early

  const widen =
    !search.isLoading && !spots.length && query.r < MAX_SEARCH_RADIUS_KM ? (
      <Button
        onClick={() =>
          void setQuery({ r: Math.min(query.r * 3, MAX_SEARCH_RADIUS_KM) })
        }
      >
        <Expand />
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
                  minutes={mins}
                  selected={!isMobile && spot.id === selectedId}
                  onHover={() => setSelectedId(spot.id)}
                />
              ))}
            </div>
          </section>
        </>
      ) : (
        <div className="flex flex-col gap-5 pt-2">
          <div className="flex flex-col gap-1.5">
            <p className="text-lg font-semibold">
              No free {copy.many}{' '}
              {query.place && query.place !== 'Near you'
                ? `near ${query.place}`
                : 'near you'}{' '}
              yet
            </p>
            <p className="text-muted-foreground text-sm">
              {filtered
                ? 'Turn off a filter, or look a little wider.'
                : pitStop && ask.bags > 0 && ask.freshen
                  ? 'Few places offer both yet. Try just bags or just a freshen-up, or look a little wider.'
                  : 'Try another time, or look a little wider.'}
            </p>
            {widen || filtered || (pitStop && ask.bags > 0 && ask.freshen) ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {widen}
                {filtered ? (
                  <Button
                    variant="outline"
                    onClick={() =>
                      void setQuery({ instant: false, ev: false, early: false })
                    }
                  >
                    Clear Filters
                  </Button>
                ) : null}
                {pitStop && ask.bags > 0 && ask.freshen ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => void setQuery({ fresh: false })}
                    >
                      Just Bags
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => void setQuery({ bags: 0, fresh: true })}
                    >
                      Just Freshen Up
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <Link
            href="/host/spots/new"
            className="group bg-cta/15 ring-cta/40 hover:bg-cta/25 flex items-stretch gap-4 overflow-hidden rounded-2xl p-2 ring-1 transition-colors"
          >
            <Image
              src={copy.photo}
              alt=""
              width={240}
              height={160}
              sizes="120px"
              className="w-28 shrink-0 rounded-xl object-cover sm:w-32"
            />
            <span className="flex min-w-0 flex-col justify-center gap-1 py-2 pr-2">
              <span className="font-semibold">{copy.pitch}</span>
              <span className="text-muted-foreground text-sm">
                {copy.pitchLine}
              </span>
              <span className="text-foreground mt-1 inline-flex items-center gap-1 text-sm font-semibold">
                {pitStop ? 'List your place' : 'List your space'}
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </span>
          </Link>
        </div>
      )}
    </div>
  ) : (
    <section className="flex flex-col gap-3">
      <SectionTitle
        title={
          pitStop
            ? me
              ? 'Pit Stops near you'
              : 'Taking guests now'
            : me
              ? 'Free near you'
              : 'Free right now'
        }
        action={
          featuredSpots.length && !pitStop ? (
            <span className="text-muted-foreground text-sm">
              for {durationLabel(mins)} from{' '}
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
              minutes={mins}
              selected={!isMobile && spot.id === selectedId}
              onHover={() => setSelectedId(spot.id)}
            />
          ))}
        </div>
      ) : (
        <p className="bg-accent/50 border-primary/20 text-muted-foreground rounded-3xl border border-dashed px-6 py-10 text-center">
          Search a place to see {copy.many} there.
        </p>
      )}
    </section>
  )

  return (
    <div className="md:-mb-12 md:grid md:h-[calc(100dvh-4rem)] md:grid-cols-[30rem_1fr]">
      <div className="mx-auto flex max-w-xl min-w-0 flex-col gap-4 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:mx-0 md:h-full md:w-full md:max-w-none md:overflow-x-hidden md:overflow-y-auto md:px-6 md:pt-8 md:pb-8">
        <PageHeader
          title={hasPlace ? 'Explore' : <Logo size={32} priority />}
          titleAs={hasPlace ? 'h1' : 'div'}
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
            {serviceTabs}
            {searchCard}
            {sortRow}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <h1 className="text-[1.65rem] leading-tight font-semibold tracking-tight text-balance md:text-3xl">
                {copy.headline}
              </h1>
              {copy.subline ? (
                <p className="text-muted-foreground text-[15px] leading-relaxed">
                  {copy.subline}
                </p>
              ) : null}
            </div>
            <div className="flex flex-col gap-3">
              {serviceTabs}
              {searchCard}
              <Button
                size="lg"
                className="h-13 w-full rounded-xl text-base"
                disabled={locating}
                onClick={locate}
              >
                {locating ? <LoaderCircle className="animate-spin" /> : null}
                {copy.near}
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
                  minutes={mins}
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
