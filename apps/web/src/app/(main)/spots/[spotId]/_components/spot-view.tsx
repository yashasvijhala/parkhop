'use client'

import {
  DEFAULT_PIT_STOP_MINUTES,
  DEFAULT_STAY_MINUTES
} from '@parkhop/core/constants'
import { REVIEW_TAG_LABELS } from '@parkhop/core/handover'
import {
  AMENITY_LABELS,
  distanceKm,
  evChargerLabel,
  formatMoney,
  fromMinutes,
  isAlwaysOpen,
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType,
  WEEKDAY_LABELS
} from '@parkhop/core/parking'
import {
  BOOKING_KINDS,
  type BookingKind,
  FRESHEN_AMENITY_LABELS,
  FRESHEN_WHEN,
  KIND_LABELS,
  MAX_FRESHEN_GUESTS,
  offers,
  offersKind,
  type PitStopAsk,
  SERVICE_SHORT_LABELS,
  SERVICES
} from '@parkhop/core/services'
import { keepPreviousData } from '@tanstack/react-query'
import {
  BadgeCheck,
  Check,
  CircleCheck,
  Clock,
  Map as MapIcon,
  PlugZap,
  Share2,
  ShieldCheck,
  Star,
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
import { useRef, useState } from 'react'
import { replyReviewAction } from '~/app/(main)/actions/host'
import { getSpotAction } from '~/app/(main)/actions/search'
import { PageHeader, Pill, RoundButton } from '~/components/parking/kit'
import { Rating } from '~/components/parking/rating'
import {
  FRESHEN_AMENITY_ICONS,
  KIND_ICONS,
  SERVICE_ICONS
} from '~/components/parking/service-icons'
import { TravelTime } from '~/components/parking/spot-cards'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useIsMobile } from '~/hooks/use-mobile'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { nextStart, stayFrom } from '~/lib/stay-time'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'
import {
  type StayChoice,
  VEHICLE_ICONS
} from '../../../find/_components/stay-fields'
import {
  BookBar,
  BookForm,
  BookHint,
  ConfirmSheet,
  useBookingDraft
} from './book-panel'

const SpotsMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.SpotsMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

export type SpotData = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getSpotAction>>>['data']
>

/** A spot's page: what it is, where roughly, its hours, reviews, and booking. */
export function SpotView({ spotId }: { spotId: string }) {
  const [query, setQuery] = useQueryStates({
    at: parseAsIsoDateTime,
    mins: parseAsInteger,
    vehicle: parseAsStringLiteral(VEHICLE_TYPES),
    service: parseAsStringLiteral(BOOKING_KINDS).withDefault('parking'),
    bags: parseAsInteger.withDefault(1),
    guests: parseAsInteger.withDefault(1),
    fresh: parseAsBoolean.withDefault(true),
    when: parseAsStringLiteral(FRESHEN_WHEN).withDefault('arrival'),
    // Where the guest searched from, to say how far the place is.
    flat: parseAsFloat,
    flng: parseAsFloat,
    from: parseAsString
  })
  const bags = Math.min(Math.max(query.bags, 0), 10)
  const [now] = useState(nextStart)
  const start = query.at ?? now
  // A Pit Stop with bags usually lasts a working day; parking, two hours.
  const mins =
    query.mins ??
    (query.service === 'pitstop'
      ? DEFAULT_PIT_STOP_MINUTES
      : DEFAULT_STAY_MINUTES)
  const { end } = stayFrom(start, mins)
  const { data, isLoading, error } = useSafeActionQuery(
    'spot',
    getSpotAction,
    {
      spotId,
      start,
      end,
      service: query.service,
      bags,
      freshen: query.fresh,
      when: query.when,
      guests: Math.min(Math.max(query.guests, 1), MAX_FRESHEN_GUESTS)
    },
    { placeholderData: keepPreviousData }
  )

  if (isLoading) return <SpotSkeleton />
  if (!data) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          This place is not available
        </h1>
        <p className="text-muted-foreground">
          {error?.message ?? 'It may have been paused by its host.'}
        </p>
        <Button asChild size="lg">
          <Link href="/find">Find Another Place</Link>
        </Button>
      </div>
    )
  }
  return (
    <SpotPage
      data={data}
      start={start}
      minutes={mins}
      vehicle={query.vehicle}
      from={
        query.flat !== null && query.flng !== null
          ? { lat: query.flat, lng: query.flng, place: query.from }
          : null
      }
      onKind={service => void setQuery({ service })}
      onPitStopChange={ask =>
        void setQuery({
          bags: ask.bags,
          fresh: ask.freshen,
          when: ask.when,
          guests: ask.guests ?? 1
        })
      }
      onStayChange={choice =>
        void setQuery({
          at: choice.start,
          mins: choice.minutes,
          vehicle: choice.vehicle
        })
      }
    />
  )
}

function SpotPage({
  data,
  start,
  minutes,
  vehicle,
  from,
  onKind,
  onPitStopChange,
  onStayChange
}: {
  data: SpotData
  start: Date
  minutes: number
  vehicle: VehicleType | null
  from: { lat: number; lng: number; place: string | null } | null
  onKind: (kind: BookingKind) => void
  onPitStopChange: (ask: PitStopAsk) => void
  onStayChange: (choice: StayChoice) => void
}) {
  const isMobile = useIsMobile()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const draft = useBookingDraft({
    data,
    start,
    minutes,
    searchedVehicle: vehicle,
    onStayChange,
    onPitStopChange
  })
  const { spot } = data
  const service = data.service
  const where = useRef<HTMLElement>(null)
  const offered = SERVICES.filter(option => spot.services.includes(option))
  const kinds = BOOKING_KINDS.filter(kind => offersKind(spot, kind))
  // A place with parking and a Pit Stop lets you pick which to book.
  const picker =
    kinds.length > 1 ? (
      <div
        role="tablist"
        aria-label="What do you want to book?"
        className="bg-muted/70 grid grid-cols-2 gap-1 rounded-full p-1"
      >
        {kinds.map(option => {
          const Icon = KIND_ICONS[option]
          const on = option === service
          return (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onKind(option)}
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
    ) : null
  const form = (
    <div className="flex flex-col gap-3">
      {picker}
      <BookForm draft={draft} />
    </div>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 pt-[calc(env(safe-area-inset-top)+0.5rem)] md:px-6 md:pt-4">
      <PageHeader
        back="/find"
        title="Details"
        action={<ShareButton title={spot.title} />}
        className="md:hidden"
      />
      <div className="mt-2 md:grid md:grid-cols-[1fr_25rem] md:items-start md:gap-8">
        <article className="flex min-w-0 flex-col gap-6">
          <div className="relative">
            <Photos data={data} />
            <button
              type="button"
              onClick={() =>
                where.current?.scrollIntoView({ behavior: 'smooth' })
              }
              className="bg-card/95 text-foreground absolute right-3 bottom-3 flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold shadow-md backdrop-blur"
            >
              <MapIcon className="text-primary-ink size-4" />
              Map
            </button>
          </div>

          <header className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {offered.map(option => {
                const Icon = SERVICE_ICONS[option]
                return (
                  <Pill key={option} tone="soft">
                    <Icon />
                    {SERVICE_SHORT_LABELS[option]}
                  </Pill>
                )
              })}
              {spot.bookingMode === 'instant' ? (
                <Pill>
                  <Zap />
                  Instant Book
                </Pill>
              ) : (
                <Pill tone="soft">
                  <Clock />
                  Host Approves
                </Pill>
              )}
              {spot.status !== 'active' ? (
                <Pill className="bg-destructive/12 text-destructive">
                  Not Live Yet
                </Pill>
              ) : null}
            </div>
            <h1 className="text-2xl leading-tight font-semibold tracking-tight md:text-3xl">
              {spot.title}
            </h1>
            <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <a
                href="#reviews"
                onClick={event => {
                  const target = document.getElementById('reviews')
                  if (!target) return
                  event.preventDefault()
                  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
                className="text-foreground flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
              >
                <Star className="fill-warning text-warning size-4" />
                {spot.rating !== null ? (
                  <>
                    {spot.rating.toFixed(1)}
                    <span className="text-muted-foreground font-normal">·</span>
                    <span className="underline">
                      {spot.ratingCount}{' '}
                      {spot.ratingCount === 1 ? 'review' : 'reviews'}
                    </span>
                  </>
                ) : (
                  'New'
                )}
              </a>
              <span>{spot.area}</span>
            </p>
            {from ? (
              <p className="flex items-center gap-1.5 text-sm">
                <TravelTime
                  km={distanceKm(from, { lat: spot.lat, lng: spot.lng })}
                />
                <span className="text-muted-foreground truncate">
                  from {from.place ?? 'where you searched'}
                </span>
              </p>
            ) : null}
          </header>

          <section className="bg-card grid grid-cols-3 divide-x rounded-[1.75rem] border py-4">
            {service === 'pitstop' ? (
              <>
                {spot.luggage && offers(spot, 'luggage') ? (
                  <Fact
                    value={formatMoney(spot.luggage.price, spot.currency)}
                    label="per bag a day"
                  />
                ) : (
                  <Fact
                    value={`${spot.freshen?.minutes ?? 30} min`}
                    label="to yourself"
                  />
                )}
                {spot.freshen && offers(spot, 'freshen') ? (
                  <Fact
                    value={formatMoney(spot.freshen.price, spot.currency)}
                    label="per shower"
                  />
                ) : (
                  <Fact
                    value={String(spot.luggage?.capacity ?? 0)}
                    label="bags max"
                  />
                )}
              </>
            ) : (
              <>
                <Fact
                  value={formatMoney(spot.hourlyPrice, spot.currency)}
                  label="per hour"
                />
                <Fact
                  value={
                    spot.dailyPrice
                      ? formatMoney(spot.dailyPrice, spot.currency)
                      : String(spot.spaces)
                  }
                  label={
                    spot.dailyPrice
                      ? 'per day'
                      : spot.spaces === 1
                        ? 'space'
                        : 'spaces'
                  }
                />
              </>
            )}
            {isAlwaysOpen(spot.hours) ? (
              <Fact value="24/7" label="open" />
            ) : service === 'pitstop' ? (
              <Fact value={earliest(spot.hours)} label="opens" />
            ) : (
              <Fact
                value={`${spot.hours.filter(Boolean).length}/7`}
                label="days open"
              />
            )}
          </section>

          {isMobile ? form : null}

          {service === 'pitstop' ? <PitStopSteps data={data} /> : null}

          {service === 'pitstop' && spot.freshen && offers(spot, 'freshen') ? (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold tracking-tight">
                In the Washroom
              </h2>
              <ul className="flex flex-wrap gap-2">
                {spot.freshen.amenities.map(amenity => {
                  const Icon = FRESHEN_AMENITY_ICONS[amenity]
                  return (
                    <li
                      key={amenity}
                      className="bg-card flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium"
                    >
                      <Icon className="text-primary-ink size-4" />
                      {FRESHEN_AMENITY_LABELS[amenity]}
                    </li>
                  )
                })}
              </ul>
              {spot.freshen.womenOnly ? (
                <p className="text-muted-foreground text-sm">
                  Women only. One guest at a time, with the washroom to
                  yourself.
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              {service === 'parking' ? 'Fits' : 'The Place'}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {service === 'pitstop' && offers(spot, 'luggage') ? (
                <li className="bg-card flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium">
                  <Check className="text-success size-4" />
                  Any size bag, same price
                </li>
              ) : null}
              {(service === 'parking' ? spot.vehicles : []).map(option => {
                const Icon = VEHICLE_ICONS[option]
                return (
                  <li
                    key={option}
                    className="bg-card flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium"
                  >
                    <Icon className="text-primary-ink size-4" />
                    {VEHICLE_LABELS[option]}
                  </li>
                )
              })}
              {spot.amenities.map(amenity => (
                <li
                  key={amenity}
                  className="bg-card flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium"
                >
                  <Check className="text-success size-4" />
                  {AMENITY_LABELS[amenity]}
                </li>
              ))}
            </ul>
          </section>

          {service === 'parking' && spot.evCharger ? (
            <section className="bg-card flex items-center gap-4 rounded-[1.75rem] border p-4">
              <span className="bg-accent text-primary-ink flex size-12 shrink-0 items-center justify-center rounded-2xl">
                <PlugZap className="size-6" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold">EV charging here</span>
                <span className="text-muted-foreground text-sm">
                  {evChargerLabel(spot.evCharger)},{' '}
                  {spot.evCharger.pricing === 'included'
                    ? 'free with parking'
                    : `${formatMoney(spot.evCharger.price, spot.currency)} ${
                        spot.evCharger.pricing === 'per_hour'
                          ? 'per hour'
                          : 'per stay'
                      }`}
                  . Add it when you book.
                </span>
              </span>
            </section>
          ) : null}

          {spot.description ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-semibold tracking-tight">
                About This Place
              </h2>
              <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                {spot.description}
              </p>
            </section>
          ) : null}

          {isAlwaysOpen(spot.hours) ? null : (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold tracking-tight">
                Opening Hours
              </h2>
              <dl className="bg-card grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-[1.75rem] border p-5 text-sm">
                {spot.hours.map((day, index) => (
                  <div key={WEEKDAY_LABELS[index]} className="contents">
                    <dt className="text-muted-foreground">
                      {WEEKDAY_LABELS[index]}
                    </dt>
                    <dd className="font-medium tabular-nums">
                      {day
                        ? `${fromMinutes(day.from)} to ${fromMinutes(day.to)}`
                        : 'Closed'}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section ref={where} className="flex scroll-mt-20 flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Where</h2>
            <div className="h-52 overflow-hidden rounded-[1.75rem]">
              <SpotsMap
                center={{ lat: spot.lat, lng: spot.lng }}
                zoom={15}
                pins={[
                  {
                    id: spot.id,
                    lat: spot.lat,
                    lng: spot.lng,
                    label: service === 'parking' ? 'P' : 'Here'
                  }
                ]}
                selectedId={spot.id}
                interactive={false}
              />
            </div>
            <p className="text-muted-foreground flex items-start gap-2 text-sm">
              <ShieldCheck className="text-primary-ink mt-0.5 size-4 shrink-0" />
              The pin is a short walk from the place. The exact address and how
              to get in unlock as soon as your booking is confirmed.
            </p>
          </section>

          <section className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-4">
            <div className="flex items-center gap-3">
              <span className="bg-accent text-accent-foreground flex size-12 items-center justify-center rounded-full text-lg font-semibold">
                {data.host.firstName[0]}
              </span>
              <div className="flex flex-col">
                <span className="flex items-center gap-1 font-semibold">
                  Hosted by {data.host.firstName}
                  {data.host.verified ? (
                    <BadgeCheck
                      className="text-primary-ink size-4"
                      aria-label="Verified host"
                    />
                  ) : null}
                </span>
                <span className="text-muted-foreground text-sm">
                  Hosting since{' '}
                  {new Date(data.host.since).toLocaleDateString('en-GB', {
                    month: 'long',
                    year: 'numeric'
                  })}
                </span>
              </div>
            </div>
            <dl className="grid grid-cols-3 divide-x border-t pt-4 text-center">
              <div className="flex flex-col gap-0.5">
                <dt className="sr-only">Host rating</dt>
                <dd className="flex items-center justify-center gap-1 text-xl font-semibold tabular-nums">
                  {data.host.rating !== null ? (
                    <>
                      {data.host.rating.toFixed(1)}
                      <Star className="fill-warning text-warning size-4" />
                    </>
                  ) : (
                    'New'
                  )}
                </dd>
                <span className="text-muted-foreground text-xs">
                  {data.host.reviews
                    ? `${data.host.reviews} ${data.host.reviews === 1 ? 'review' : 'reviews'}`
                    : 'no reviews yet'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="sr-only">Stays</dt>
                <dd className="text-xl font-semibold tabular-nums">
                  {data.host.verifiedStays}
                </dd>
                <span className="text-muted-foreground text-xs">
                  verified stays
                </span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <dt className="sr-only">ID</dt>
                <dd className="flex h-7 items-center">
                  {data.host.verified ? (
                    <BadgeCheck className="text-primary-ink size-6" />
                  ) : (
                    <Clock className="text-muted-foreground size-6" />
                  )}
                </dd>
                <span className="text-muted-foreground text-xs">
                  {data.host.verified ? 'ID checked' : 'ID pending'}
                </span>
              </div>
            </dl>
          </section>

          <section id="reviews" className="flex scroll-mt-24 flex-col gap-4">
            {spot.rating !== null ? (
              <div className="flex flex-col gap-3">
                <h2 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
                  <Star className="fill-warning text-warning size-6" />
                  {spot.rating.toFixed(1)}
                  <span className="text-muted-foreground text-lg font-normal">
                    · {spot.ratingCount}{' '}
                    {spot.ratingCount === 1 ? 'review' : 'reviews'}
                  </span>
                </h2>
                <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
                  <CircleCheck className="text-success size-4" />
                  Every review is from a guest who really stayed: the host typed
                  their code.
                </p>
                {data.reviewTags.length ? (
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {data.reviewTags.map(({ tag, count }) => (
                      <li
                        key={tag}
                        className="bg-secondary/60 flex flex-col rounded-2xl px-3.5 py-2.5"
                      >
                        <span className="text-sm font-semibold">
                          {REVIEW_TAG_LABELS[tag]}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {count} {count === 1 ? 'guest' : 'guests'} said so
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <h2 className="text-lg font-semibold tracking-tight">Reviews</h2>
            )}
            {data.reviews.length ? (
              <ul className="flex flex-col gap-3">
                {data.reviews.map(review => (
                  <li
                    key={review.id}
                    className="bg-card flex flex-col gap-2 rounded-[1.5rem] border p-4"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex flex-col">
                        <span className="font-semibold">{review.name}</span>
                        <span className="text-success flex items-center gap-1 text-xs font-medium">
                          <CircleCheck className="size-3.5" />
                          Verified stay
                        </span>
                      </span>
                      <Rating rating={review.rating} count={1} compact />
                    </span>
                    {review.tags.length ? (
                      <span className="flex flex-wrap gap-1.5">
                        {review.tags.map(tag => (
                          <Pill key={tag} tone="soft">
                            {REVIEW_TAG_LABELS[tag]}
                          </Pill>
                        ))}
                      </span>
                    ) : null}
                    {review.comment ? (
                      <p className="text-muted-foreground text-sm">
                        {review.comment}
                      </p>
                    ) : null}
                    {review.hostReply ? (
                      <p className="bg-secondary/70 rounded-2xl px-3.5 py-2.5 text-sm">
                        <span className="font-semibold">
                          {data.host.firstName} replied:{' '}
                        </span>
                        {review.hostReply}
                      </p>
                    ) : data.isHost ? (
                      <ReplyForm reviewId={review.id} />
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                No reviews yet. Guests can review a place after they use it.
              </p>
            )}
          </section>
        </article>

        <aside className="hidden md:sticky md:top-20 md:flex md:flex-col md:gap-3">
          {data.isHost ? (
            <OwnerPanel spotId={spot.id} />
          ) : (
            <>
              {isMobile ? null : form}
              <div className="bg-card flex flex-col gap-3 rounded-[1.75rem] border p-4">
                <BookBar
                  draft={draft}
                  onContinue={() => setConfirmOpen(true)}
                />
                <BookHint draft={draft} />
              </div>
            </>
          )}
        </aside>
      </div>

      {/* Phones: the total and Continue stay in reach. */}
      <div className="h-32 md:h-16" />
      <div className="bg-card fixed inset-x-0 bottom-0 z-30 rounded-t-[2rem] border-t px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-[0_-12px_40px_-16px_rgb(14_19_32/0.3)] md:hidden">
        {data.isHost ? (
          <OwnerActions spotId={spot.id} />
        ) : (
          <BookBar draft={draft} onContinue={() => setConfirmOpen(true)} />
        )}
      </div>

      <ConfirmSheet
        draft={draft}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
      />
    </div>
  )
}

/** Shares the spot through the phone's share sheet, or copies its link. */
function ShareButton({ title }: { title: string }) {
  return (
    <RoundButton
      aria-label="Share"
      onClick={async () => {
        const url = window.location.href
        if (navigator.share) {
          await navigator.share({ title, url }).catch(() => {})
          return
        }
        await navigator.clipboard.writeText(url)
        toastSuccessMessage('Link copied.')
      }}
    >
      <Share2 />
    </RoundButton>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 px-2 text-center">
      <span className="text-lg font-semibold tracking-tight tabular-nums">
        {value}
      </span>
      <span className="text-muted-foreground text-xs">{label}</span>
    </div>
  )
}

/** Photos you swipe through on a phone, or a grid on wide screens. */
function Photos({ data }: { data: SpotData }) {
  const { photos, spot } = data
  if (!photos.length) {
    return (
      <SpotPhoto
        src={null}
        seed={spot.id}
        type={spot.type}
        service={
          data.service === 'pitstop'
            ? offers(spot, 'freshen')
              ? 'freshen'
              : 'luggage'
            : undefined
        }
        alt={spot.title}
        priority
        sizes="(min-width: 768px) 680px, 100vw"
        className="aspect-[16/10] w-full rounded-[1.75rem]"
      />
    )
  }
  return (
    <div className="no-scrollbar flex aspect-[16/10] snap-x snap-mandatory overflow-x-auto rounded-[1.75rem] md:grid md:aspect-[16/8] md:grid-cols-[2fr_1fr] md:grid-rows-2 md:gap-2 md:overflow-hidden">
      {photos.map((photo, index) => (
        <SpotPhoto
          key={photo.id}
          src={photo.url}
          type={spot.type}
          alt={`${spot.title}, photo ${index + 1}`}
          priority={index === 0}
          sizes={
            index === 0
              ? '(min-width: 768px) 560px, 100vw'
              : '(min-width: 768px) 280px, 100vw'
          }
          className={
            index === 0
              ? 'size-full shrink-0 snap-center md:row-span-2'
              : index < 3
                ? 'size-full shrink-0 snap-center'
                : 'size-full shrink-0 snap-center md:hidden'
          }
        />
      ))}
    </div>
  )
}

function SpotSkeleton() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 pt-16 md:px-6 md:pt-4">
      <Skeleton className="aspect-[16/10] w-full rounded-[1.75rem] md:aspect-[16/8]" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  )
}

/**
 * Hosts looking at their own spot see this instead of a booking form they
 * cannot use: what drivers see, and the way to change it.
 */
function OwnerPanel({ spotId }: { spotId: string }) {
  return (
    <div className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-5 shadow-[0_12px_32px_-20px_rgb(14_19_32/0.35)]">
      <div>
        <p className="text-lg font-semibold tracking-tight">
          This is your listing
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          This is the page guests see. You can&apos;t book your own place, so
          the booking form is hidden here.
        </p>
      </div>
      <OwnerActions spotId={spotId} />
    </div>
  )
}

function OwnerActions({ spotId }: { spotId: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button asChild className="h-12">
        <Link href={`/host/spots/${spotId}`}>Edit Listing</Link>
      </Button>
      <Button asChild variant="outline" className="h-12">
        <Link href="/host/calendar">Calendar</Link>
      </Button>
    </div>
  )
}

/** "6 am": the earliest a place opens on any day, for early arrivals. */
function earliest(hours: SpotData['spot']['hours']) {
  const from = Math.min(
    ...hours.filter(day => day !== null).map(day => day.from)
  )
  if (!Number.isFinite(from)) return 'Closed'
  const hour = Math.floor(from / 60)
  const minute = from % 60
  const twelve = hour % 12 || 12
  return `${twelve}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`
}

/**
 * How a Pit Stop goes, start to finish, so a first-time guest knows what
 * happens at the door. Written around what this place offers.
 */
function PitStopSteps({ data }: { data: SpotData }) {
  const { spot } = data
  const bags = offers(spot, 'luggage')
  const washroom = offers(spot, 'freshen')
  // A locker has no one at the door: guests let themselves in.
  const locker = spot.type === 'locker'
  const steps = [
    {
      title: 'Book here',
      text: `${data.host.verified ? `${data.host.firstName} has passed an ID check. ` : ''}Pay now, or pay a small fee now and the rest in cash there. You get the exact address and ${data.host.firstName}’s number straight away.`
    },
    {
      title: 'Check the place, then give your code',
      text: `Happy with it? Tell ${data.host.firstName} your 4-digit code. Not happy? Don’t give it, and get all your money back.`
    },
    bags
      ? {
          title: locker ? 'Open your locker' : 'Hand over your bags',
          text: locker
            ? 'Follow the access steps on your pass to open your locker. Keep valuables with you.'
            : `${data.host.firstName} keeps your bags until you're back. Lock them, and keep valuables with you.`
        }
      : null,
    washroom
      ? {
          title: 'Freshen up',
          text: `The washroom is yours for ${spot.freshen?.minutes ?? 30} minutes${spot.freshen?.amenities.includes('hot_water') ? ', with hot water' : ''}${spot.freshen?.amenities.includes('towel') ? ' and a fresh towel' : ''}.`
        }
      : null,
    bags
      ? {
          title: 'Pick up your bags',
          text: locker
            ? 'Open the locker the same way before your leaving time.'
            : 'Come back by your leaving time and show the same pass.'
        }
      : null
  ].filter(step => step !== null)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">
        How Your Pit Stop Works
      </h2>
      <ol className="bg-card flex flex-col gap-4 rounded-[1.75rem] border p-5">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <span className="bg-cta text-cta-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold">
              {index + 1}
            </span>
            <span className="flex flex-col gap-0.5">
              <span className="font-semibold">{step.title}</span>
              <span className="text-muted-foreground text-sm leading-relaxed">
                {step.text}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The host answers a review in public, once. */
function ReplyForm({ reviewId }: { reviewId: string }) {
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [sent, setSent] = useState<string | null>(null)
  const send = useSafeActionMutation(replyReviewAction, {
    onSuccess: () => {
      setSent(reply)
      toastSuccessMessage('Reply posted')
    },
    onError: error =>
      toastActionError(error, 'The reply was not posted. Try again.')
  })
  if (sent) {
    return (
      <p className="bg-secondary/70 rounded-2xl px-3.5 py-2.5 text-sm">
        <span className="font-semibold">You replied: </span>
        {sent}
      </p>
    )
  }
  if (!open) {
    return (
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => setOpen(true)}
      >
        Reply
      </Button>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <textarea
        value={reply}
        onChange={event => setReply(event.target.value)}
        rows={2}
        maxLength={1000}
        placeholder="Thank the guest, or explain what you fixed"
        className="bg-secondary/70 focus-visible:ring-primary/25 rounded-2xl px-4 py-3 text-sm outline-none focus-visible:ring-4"
      />
      <Button
        size="sm"
        className="self-end rounded-full"
        disabled={!reply.trim() || send.isPending}
        onClick={() => send.mutate({ reviewId, reply })}
      >
        Post Reply
      </Button>
    </div>
  )
}
