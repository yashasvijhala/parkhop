'use client'

import { DEFAULT_STAY_MINUTES } from '@parkhop/core/constants'
import {
  AMENITY_LABELS,
  evChargerLabel,
  formatMoney,
  fromMinutes,
  isAlwaysOpen,
  SPOT_TYPE_LABELS,
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType,
  WEEKDAY_LABELS
} from '@parkhop/core/parking'
import { keepPreviousData } from '@tanstack/react-query'
import {
  BadgeCheck,
  Check,
  Clock,
  Map as MapIcon,
  PlugZap,
  Share2,
  ShieldCheck,
  Zap
} from 'lucide-react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import {
  parseAsInteger,
  parseAsIsoDateTime,
  parseAsStringLiteral,
  useQueryStates
} from 'nuqs'
import { useRef, useState } from 'react'
import { getSpotAction } from '~/app/(main)/actions/search'
import { PageHeader, Pill, RoundButton } from '~/components/parking/kit'
import { Rating } from '~/components/parking/rating'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { useIsMobile } from '~/hooks/use-mobile'
import { useSafeActionQuery } from '~/lib/safe-action-client'
import { nextStart, stayFrom } from '~/lib/stay-time'
import { toastSuccessMessage } from '~/lib/toast-message'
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
    mins: parseAsInteger.withDefault(DEFAULT_STAY_MINUTES),
    vehicle: parseAsStringLiteral(VEHICLE_TYPES)
  })
  const [now] = useState(nextStart)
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
        <h1 className="text-2xl font-semibold tracking-tight">
          This spot is not available
        </h1>
        <p className="text-muted-foreground">
          {error?.message ?? 'It may have been paused by its host.'}
        </p>
        <Button asChild size="lg">
          <Link href="/find">Find Another Spot</Link>
        </Button>
      </div>
    )
  }
  return (
    <SpotPage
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
}

function SpotPage({
  data,
  start,
  minutes,
  vehicle,
  onStayChange
}: {
  data: SpotData
  start: Date
  minutes: number
  vehicle: VehicleType | null
  onStayChange: (choice: StayChoice) => void
}) {
  const isMobile = useIsMobile()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const draft = useBookingDraft({
    data,
    start,
    minutes,
    searchedVehicle: vehicle,
    onStayChange
  })
  const { spot } = data
  const where = useRef<HTMLElement>(null)
  const form = <BookForm draft={draft} />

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
              <Pill tone="soft">{SPOT_TYPE_LABELS[spot.type]}</Pill>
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
              <span>{spot.area}</span>
              <Rating rating={spot.rating} count={spot.ratingCount} />
            </p>
          </header>

          <section className="bg-card grid grid-cols-3 divide-x rounded-[1.75rem] border py-4">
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
            <Fact
              value={
                isAlwaysOpen(spot.hours)
                  ? '24/7'
                  : `${spot.hours.filter(Boolean).length}/7`
              }
              label={isAlwaysOpen(spot.hours) ? 'open' : 'days open'}
            />
          </section>

          {isMobile ? form : null}

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight">Fits</h2>
            <ul className="flex flex-wrap gap-2">
              {spot.vehicles.map(option => {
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

          {spot.evCharger ? (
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
                About This Spot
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
                  { id: spot.id, lat: spot.lat, lng: spot.lng, label: 'P' }
                ]}
                selectedId={spot.id}
                interactive={false}
              />
            </div>
            <p className="text-muted-foreground flex items-start gap-2 text-sm">
              <ShieldCheck className="text-primary-ink mt-0.5 size-4 shrink-0" />
              The pin is a short walk from the spot. The exact address and how
              to get in unlock as soon as your booking is confirmed.
            </p>
          </section>

          <section className="bg-card flex items-center gap-3 rounded-[1.75rem] border p-4">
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
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Reviews
              {spot.ratingCount ? ` (${spot.ratingCount})` : ''}
            </h2>
            {data.reviews.length ? (
              <ul className="flex flex-col gap-3">
                {data.reviews.map(review => (
                  <li
                    key={review.id}
                    className="bg-card flex flex-col gap-1 rounded-[1.5rem] border p-4"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{review.name}</span>
                      <Rating rating={review.rating} count={1} compact />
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
                No reviews yet. Drivers can review a spot after they park there.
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
            index === 0 ? '(min-width: 768px) 560px, 100vw' : '(min-width: 768px) 280px, 100vw'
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
          This is the page drivers see. You can&apos;t book your own spot, so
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
