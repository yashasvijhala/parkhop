import type { Currency } from '@parkhop/core/constants'
import { travelTime } from '@parkhop/core/handover'
import {
  type BookingMode,
  durationLabel,
  formatMoney,
  type SpotType
} from '@parkhop/core/parking'
import type {
  BookingKind,
  FreshenAmenity,
  Service
} from '@parkhop/core/services'
import {
  Car,
  Flame,
  Footprints,
  Luggage,
  PlugZap,
  ShowerHead,
  Sunrise,
  Zap
} from 'lucide-react'
import Link from 'next/link'
import { cn } from '~/lib/cn'
import { Pill } from './kit'
import { Rating } from './rating'
import { SpotPhoto } from './spot-photo'

/** What a search result shows. */
export type SpotSummary = {
  id: string
  title: string
  area: string
  type: SpotType
  photo: string | null
  /** What the searched stay costs, in minor units. */
  price: number
  currency: Currency
  km: number
  rating: number | null
  ratingCount: number
  /** The host's rating across all their places, and their stays with a code. */
  hostRating?: number | null
  hostReviews?: number
  hostStays?: number
  freeSpaces: number
  bookingMode: BookingMode
  /** Set when the host offers EV charging. */
  evCharger?: unknown
  /** What the price is for; parking unless the search says otherwise. */
  service?: BookingKind
  services?: readonly Service[]
  luggage?: { capacity: number } | null
  freshen?: {
    minutes: number
    amenities: readonly FreshenAmenity[]
    womenOnly: boolean
  } | null
  /** Someone is home by 6 am every open day. */
  earlyOpen?: boolean
}

/** What the price on a card covers: "for 2 h", or "total" for a Pit Stop. */
export function priceFor(spot: SpotSummary, minutes: number) {
  return spot.service === 'pitstop' ? 'total' : `for ${durationLabel(minutes)}`
}

/** Which stock photo suits a place with no photos of its own. */
function photoKind(spot: SpotSummary): Service | undefined {
  if (spot.service !== 'pitstop') return undefined
  return spot.freshen ? 'freshen' : 'luggage'
}

/** "2 free" on a photo: how many parking spaces are open for your stay. */
function FreeBadge({ free }: { free: number }) {
  return (
    <span className="bg-card/95 text-foreground absolute top-2.5 left-2.5 inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold shadow-sm backdrop-blur">
      <span className="bg-success size-1.5 rounded-full" />
      {free} free
    </span>
  )
}

/**
 * What a Pit Stop place has, as small icons: bags, a hot shower, and whether
 * someone is home early. These decide a Pit Stop more than anything else.
 */
export function PitStopFeatures({
  spot,
  className
}: {
  spot: SpotSummary
  className?: string
}) {
  const features = [
    spot.luggage ? { Icon: Luggage, label: 'Bags' } : null,
    spot.freshen
      ? spot.freshen.amenities.includes('hot_water')
        ? { Icon: Flame, label: 'Hot shower' }
        : { Icon: ShowerHead, label: 'Shower' }
      : null,
    spot.earlyOpen ? { Icon: Sunrise, label: 'From 6 am' } : null
  ].filter(feature => feature !== null)
  return (
    <span
      className={cn(
        'text-muted-foreground flex min-w-0 items-center gap-2.5 text-xs font-medium',
        className
      )}
    >
      {features.map(({ Icon, label }) => (
        <span key={label} className="flex shrink-0 items-center gap-1">
          <Icon className="text-primary-ink size-3.5" aria-hidden />
          {label}
        </span>
      ))}
    </span>
  )
}

/** "6 min walk" with a walking figure, or the drive when it's far. */
export function TravelTime({
  km,
  className
}: {
  km: number
  className?: string
}) {
  if (km < 0) return null
  const trip = travelTime(km)
  const Icon = trip.mode === 'walk' ? Footprints : Car
  return (
    <span
      className={cn(
        'text-foreground flex shrink-0 items-center gap-1 font-medium',
        className
      )}
    >
      <Icon className="text-primary-ink size-3.5" aria-hidden />
      {trip.label}
    </span>
  )
}

/** The host's stars, or the place's when there's nothing wider to show. */
function hostRating(spot: SpotSummary) {
  return spot.hostReviews
    ? { rating: spot.hostRating ?? null, count: spot.hostReviews }
    : { rating: spot.rating, count: spot.ratingCount }
}

/** A large card for the "Nearby" carousel: photo first, then the essentials. */
export function SpotCard({
  spot,
  href,
  minutes,
  className
}: {
  spot: SpotSummary
  href: string
  minutes: number
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        'bg-card group flex flex-col gap-3 rounded-[1.75rem] border p-2 pb-4 transition-shadow hover:shadow-lg',
        className
      )}
    >
      <div className="relative overflow-hidden rounded-[1.35rem]">
        <SpotPhoto
          src={spot.photo}
          seed={spot.id}
          type={spot.type}
          service={photoKind(spot)}
          alt={spot.title}
          sizes="(min-width: 768px) 300px, 80vw"
          className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {spot.service !== 'pitstop' ? (
          <FreeBadge free={spot.freeSpaces} />
        ) : spot.freshen?.womenOnly ? (
          <span className="bg-card/95 text-foreground absolute top-2.5 left-2.5 inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold shadow-sm backdrop-blur">
            Women only
          </span>
        ) : null}
        {spot.bookingMode === 'instant' ? (
          <span className="bg-cta text-cta-foreground absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full">
            <Zap className="size-3.5" aria-label="Instant Book" />
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 px-2">
        <h3 className="flex items-center gap-1.5 font-semibold">
          <span className="line-clamp-1">{spot.title}</span>
          {spot.evCharger && spot.service !== 'pitstop' ? (
            <PlugZap
              className="text-primary-ink size-4 shrink-0"
              aria-label="EV charging"
            />
          ) : null}
        </h3>
        <p className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm">
          <TravelTime km={spot.km} />
          <span className="truncate">{spot.area}</span>
        </p>
        <Rating {...hostRating(spot)} className="text-xs" />
        {spot.service === 'pitstop' ? (
          <PitStopFeatures spot={spot} className="mt-0.5" />
        ) : null}
        <p className="mt-1 text-base font-semibold tabular-nums">
          {formatMoney(spot.price, spot.currency)}
          <span className="text-muted-foreground text-sm font-normal">
            {' '}
            {priceFor(spot, minutes)}
          </span>
        </p>
      </div>
    </Link>
  )
}

/** A compact row for lists: photo, name, price pill, rating, distance. */
export function SpotRow({
  spot,
  href,
  minutes,
  selected,
  onHover,
  className,
  ref
}: {
  spot: SpotSummary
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
        'bg-card flex min-w-0 gap-3 rounded-[1.5rem] border p-2.5 transition-shadow ring-inset hover:shadow-md',
        selected ? 'ring-cta-hover ring-2' : 'ring-0',
        className
      )}
    >
      <SpotPhoto
        src={spot.photo}
        seed={spot.id}
        type={spot.type}
        service={photoKind(spot)}
        alt={spot.title}
        sizes="80px"
        className="size-20 shrink-0 rounded-[1.1rem]"
      />
      <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-semibold">{spot.title}</h3>
            <p className="text-muted-foreground truncate text-xs">
              {spot.area}
            </p>
            {spot.service === 'pitstop' ? (
              <PitStopFeatures spot={spot} className="mt-1" />
            ) : null}
          </div>
          <Rating {...hostRating(spot)} compact className="shrink-0 text-xs" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Pill>
            {formatMoney(spot.price, spot.currency)} {priceFor(spot, minutes)}
          </Pill>
          {spot.evCharger && spot.service !== 'pitstop' ? (
            <span className="text-primary-ink ml-auto flex items-center gap-1 text-xs font-semibold">
              <PlugZap className="size-3.5" aria-hidden />
              EV
            </span>
          ) : null}
          <TravelTime km={spot.km} className="text-xs" />
        </div>
      </div>
    </Link>
  )
}
