import type { Currency } from '@parkhop/core/constants'
import {
  type BookingMode,
  distanceLabel,
  durationLabel,
  formatMoney,
  type SpotType
} from '@parkhop/core/parking'
import { Navigation, PlugZap, Zap } from 'lucide-react'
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
  freeSpaces: number
  bookingMode: BookingMode
  /** Set when the host offers EV charging. */
  evCharger?: unknown
}

/** "2 free" on a photo: how many spaces are open for your stay. */
function FreeBadge({ free }: { free: number }) {
  return (
    <span className="bg-card/95 text-foreground absolute top-2.5 left-2.5 inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold shadow-sm backdrop-blur">
      <span className="bg-success size-1.5 rounded-full" />
      {free} free
    </span>
  )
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
          alt={spot.title}
          sizes="(min-width: 768px) 300px, 80vw"
          className="aspect-[4/3] w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <FreeBadge free={spot.freeSpaces} />
        {spot.bookingMode === 'instant' ? (
          <span className="bg-cta text-cta-foreground absolute top-2.5 right-2.5 flex size-7 items-center justify-center rounded-full">
            <Zap className="size-3.5" aria-label="Instant Book" />
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 px-2">
        <h3 className="flex items-center gap-1.5 font-semibold">
          <span className="line-clamp-1">{spot.title}</span>
          {spot.evCharger ? (
            <PlugZap
              className="text-primary-ink size-4 shrink-0"
              aria-label="EV charging"
            />
          ) : null}
        </h3>
        <p className="text-muted-foreground line-clamp-1 text-sm">
          {spot.km >= 0
            ? `${spot.area}, ${distanceLabel(spot.km)} away`
            : spot.area}
        </p>
        <p className="mt-1 text-base font-semibold tabular-nums">
          {formatMoney(spot.price, spot.currency)}
          <span className="text-muted-foreground text-sm font-normal">
            {' '}
            / {durationLabel(minutes)}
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
          </div>
          <Rating
            rating={spot.rating}
            count={spot.ratingCount}
            compact
            className="shrink-0 text-xs"
          />
        </div>
        <div className="flex items-center justify-between gap-2">
          <Pill>
            {formatMoney(spot.price, spot.currency)} for{' '}
            {durationLabel(minutes)}
          </Pill>
          {spot.evCharger ? (
            <span className="text-primary-ink ml-auto flex items-center gap-1 text-xs font-semibold">
              <PlugZap className="size-3.5" aria-hidden />
              EV
            </span>
          ) : null}
          {spot.km >= 0 ? (
            <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
              <Navigation className="size-3.5" />
              {distanceLabel(spot.km)}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}
