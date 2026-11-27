'use client'

import { DEFAULT_STAY_MINUTES } from '@parkhop/core/constants'
import {
  AMENITY_LABELS,
  durationLabel,
  formatMoney,
  fromMinutes,
  isAlwaysOpen,
  SPOT_TYPE_LABELS,
  VEHICLE_LABELS,
  WEEKDAY_LABELS
} from '@parkhop/core/parking'
import { keepPreviousData } from '@tanstack/react-query'
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  Clock,
  ShieldCheck,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  parseAsInteger,
  parseAsIsoDateTime,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs'
import { useState } from 'react'
import { getSpotAction } from '~/app/(main)/actions/search'
import { Rating } from '~/components/parking/rating'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { Button } from '~/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { Skeleton } from '~/components/ui/skeleton'
import { useSafeActionQuery } from '~/lib/safe-action-client'
import { nextStart, stayFrom } from '~/lib/stay-time'
import { VEHICLE_ICONS } from '../../../find/_components/stay-picker'
import { BookPanel } from './book-panel'

const SpotsMap = dynamic(
  () => import('~/components/map/map-view').then(m => m.SpotsMap),
  { ssr: false, loading: () => <div className="bg-muted size-full" /> }
)

export type SpotData = NonNullable<
  NonNullable<Awaited<ReturnType<typeof getSpotAction>>>['data']
>

/** A spot's page: what it is, where roughly, its hours, reviews, and booking. */
export function SpotView({ spotId }: { spotId: string }) {
  const router = useRouter()
  const [query, setQuery] = useQueryStates({
    at: parseAsIsoDateTime,
    mins: parseAsInteger.withDefault(DEFAULT_STAY_MINUTES),
    vehicle: parseAsStringLiteral(['bike', 'car', 'suv', 'van'] as const)
  })
  const [now] = useState(nextStart)
  const [bookOpen, setBookOpen] = useState(false)
  const start = query.at ?? now
  const { end } = stayFrom(start, query.mins)
  const { data, isLoading, error } = useSafeActionQuery(
    'spot',
    getSpotAction,
    { spotId, start, end },
    { placeholderData: keepPreviousData }
  )

  if (isLoading) return <SpotSkeleton />
  if (!data) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
        <h1 className="text-2xl font-extrabold">This spot is not available</h1>
        <p className="text-muted-foreground">
          {error?.message ?? 'It may have been paused by its host.'}
        </p>
        <Button asChild className="rounded-full">
          <Link href="/find">Find Another Spot</Link>
        </Button>
      </div>
    )
  }

  const { spot, stay } = data
  const panel = (
    <BookPanel
      data={data}
      start={start}
      minutes={query.mins}
      vehicle={query.vehicle}
      onStayChange={choice =>
        void setQuery({
          at: choice.start,
          mins: choice.minutes,
          vehicle: choice.vehicle
        })
      }
    />
  )

  return (
    <div className="mx-auto max-w-6xl md:px-4 md:py-6">
      <div className="md:grid md:grid-cols-[1fr_24rem] md:gap-8">
        <article className="min-w-0">
          <div className="relative">
            <Photos data={data} />
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Back"
              className="bg-card/90 absolute top-[calc(env(safe-area-inset-top)+0.75rem)] left-3 flex size-10 items-center justify-center rounded-full shadow-md backdrop-blur md:hidden"
            >
              <ArrowLeft className="size-5" />
            </button>
          </div>

          <div className="bg-background relative -mt-6 flex flex-col gap-6 rounded-t-3xl px-4 pt-5 md:mt-6 md:rounded-none md:px-0 md:pt-0">
            <header className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="bg-secondary text-secondary-foreground rounded-full px-2.5 py-1">
                  {SPOT_TYPE_LABELS[spot.type]}
                </span>
                {spot.bookingMode === 'instant' ? (
                  <span className="bg-signal/40 flex items-center gap-1 rounded-full px-2.5 py-1">
                    <Zap className="size-3.5" />
                    Instant Book
                  </span>
                ) : (
                  <span className="bg-muted flex items-center gap-1 rounded-full px-2.5 py-1">
                    <Clock className="size-3.5" />
                    Host Approves
                  </span>
                )}
                {spot.status !== 'active' ? (
                  <span className="bg-destructive/12 text-destructive rounded-full px-2.5 py-1">
                    Not live yet
                  </span>
                ) : null}
              </div>
              <h1 className="text-2xl leading-tight font-extrabold md:text-3xl">
                {spot.title}
              </h1>
              <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span>{spot.area}</span>
                <Rating rating={spot.rating} count={spot.ratingCount} />
              </p>
            </header>

            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Fact
                label="Per hour"
                value={formatMoney(spot.hourlyPrice, spot.currency)}
              />
              <Fact
                label="Per day"
                value={
                  spot.dailyPrice
                    ? formatMoney(spot.dailyPrice, spot.currency)
                    : formatMoney(spot.hourlyPrice * 24, spot.currency)
                }
              />
              <Fact label="Spaces" value={String(spot.spaces)} />
              <Fact
                label="Hours"
                value={isAlwaysOpen(spot.hours) ? 'Open 24/7' : 'Set hours'}
              />
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="font-extrabold">Fits</h2>
              <ul className="flex flex-wrap gap-2">
                {spot.vehicles.map(vehicle => {
                  const Icon = VEHICLE_ICONS[vehicle]
                  return (
                    <li
                      key={vehicle}
                      className="bg-card flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold"
                    >
                      <Icon className="text-primary size-4" />
                      {VEHICLE_LABELS[vehicle]}
                    </li>
                  )
                })}
              </ul>
              {spot.amenities.length ? (
                <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {spot.amenities.map(amenity => (
                    <li key={amenity} className="flex items-center gap-1.5">
                      <Check className="text-success size-4" />
                      {AMENITY_LABELS[amenity]}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>

            {spot.description ? (
              <section className="flex flex-col gap-2">
                <h2 className="font-extrabold">About this spot</h2>
                <p className="text-muted-foreground leading-relaxed whitespace-pre-line">
                  {spot.description}
                </p>
              </section>
            ) : null}

            {isAlwaysOpen(spot.hours) ? null : (
              <section className="flex flex-col gap-2">
                <h2 className="font-extrabold">Opening hours</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                  {spot.hours.map((day, index) => (
                    <div key={WEEKDAY_LABELS[index]} className="contents">
                      <dt className="text-muted-foreground">
                        {WEEKDAY_LABELS[index]}
                      </dt>
                      <dd className="font-semibold tabular-nums">
                        {day
                          ? `${fromMinutes(day.from)} to ${fromMinutes(day.to)}`
                          : 'Closed'}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="text-muted-foreground text-xs">
                  Times are local to the spot.
                </p>
              </section>
            )}

            <section className="flex flex-col gap-2">
              <h2 className="font-extrabold">Where</h2>
              <div className="h-48 overflow-hidden rounded-2xl border">
                <SpotsMap
                  center={{ lat: spot.lat, lng: spot.lng }}
                  zoom={15}
                  pins={[
                    { id: spot.id, lat: spot.lat, lng: spot.lng, label: 'P' }
                  ]}
                  selectedId={spot.id}
                  interactive={false}
                />
              </div>
              <p className="text-muted-foreground flex items-start gap-2 text-sm">
                <ShieldCheck className="text-primary mt-0.5 size-4 shrink-0" />
                The pin is within a short walk of the spot. You get the exact
                address and how to get in as soon as your booking is confirmed.
              </p>
            </section>

            <section className="flex items-center gap-3 rounded-2xl border p-4">
              <span className="bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-full text-lg font-extrabold">
                {data.host.firstName[0]}
              </span>
              <div className="flex flex-col">
                <span className="flex items-center gap-1 font-bold">
                  Hosted by {data.host.firstName}
                  {data.host.verified ? (
                    <BadgeCheck
                      className="text-primary size-4"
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
            </section>

            <section className="flex flex-col gap-3">
              <h2 className="font-extrabold">
                Reviews
                {spot.ratingCount ? ` (${spot.ratingCount})` : ''}
              </h2>
              {data.reviews.length ? (
                <ul className="flex flex-col gap-3">
                  {data.reviews.map(review => (
                    <li
                      key={review.id}
                      className="flex flex-col gap-1 rounded-2xl border p-4"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-bold">{review.name}</span>
                        <Rating
                          rating={review.rating}
                          count={1}
                          className="[&>span]:hidden"
                        />
                      </span>
                      {review.comment ? (
                        <p className="text-muted-foreground text-sm">
                          {review.comment}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  No reviews yet. Drivers can review a spot after they park
                  there.
                </p>
              )}
            </section>
          </div>
        </article>

        <aside className="hidden md:block">
          <div className="bg-card sticky top-20 rounded-3xl border p-5 shadow-sm">
            {panel}
          </div>
        </aside>
      </div>

      {/* Phones: the price and Book stay in reach above the tabs. */}
      <div className="bg-card fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4rem)] z-30 flex items-center gap-3 border-t px-4 py-3 shadow-[0_-8px_24px_-16px_rgb(20_22_27/0.35)] md:hidden">
        <div className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="text-xl font-extrabold tabular-nums">
            {stay
              ? formatMoney(stay.total, spot.currency)
              : formatMoney(spot.hourlyPrice, spot.currency)}
          </span>
          <span className="text-muted-foreground truncate text-xs">
            {stay
              ? `for ${durationLabel(stay.minutes)}, fees included`
              : 'per hour'}
          </span>
        </div>
        <Button
          size="lg"
          onClick={() => setBookOpen(true)}
          className="h-12 rounded-2xl px-7 text-base font-bold"
        >
          {spot.bookingMode === 'instant' ? 'Book' : 'Request'}
        </Button>
      </div>
      <div className="h-20 md:hidden" />

      <Sheet open={bookOpen} onOpenChange={setBookOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-3xl p-0"
        >
          <SheetTitle className="sr-only">Book {spot.title}</SheetTitle>
          <SheetDescription className="sr-only">
            Choose your time and vehicle, then pay.
          </SheetDescription>
          <div className="p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
            {panel}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-card flex flex-col rounded-2xl border px-3 py-2.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <span className="font-extrabold tabular-nums">{value}</span>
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
        type={spot.type}
        alt={spot.title}
        className="aspect-[16/10] w-full md:rounded-3xl"
      />
    )
  }
  return (
    <div className="flex aspect-[16/10] snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto md:grid md:aspect-[16/8] md:grid-cols-[2fr_1fr] md:grid-rows-2 md:gap-2 md:overflow-hidden md:rounded-3xl">
      {photos.map((photo, index) => (
        <SpotPhoto
          key={photo.id}
          src={photo.url}
          type={spot.type}
          alt={`${spot.title}, photo ${index + 1}`}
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
    <div className="mx-auto flex max-w-6xl flex-col gap-4 md:px-4 md:py-6">
      <Skeleton className="aspect-[16/10] w-full rounded-none md:aspect-[16/8] md:rounded-3xl" />
      <div className="flex flex-col gap-3 px-4 md:px-0">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-1/3" />
      </div>
    </div>
  )
}
