import type { SpotType } from '@parkhop/core/parking'
import type { Service } from '@parkhop/core/services'
import {
  Building2,
  CarFront,
  House,
  type LucideIcon,
  SquareParking,
  Store,
  Umbrella,
  Warehouse
} from 'lucide-react'
import Image from 'next/image'
import { cn } from '~/lib/cn'

const TYPE_ICONS: Record<SpotType, LucideIcon> = {
  driveway: House,
  garage: Warehouse,
  covered: Umbrella,
  open: CarFront,
  society: Building2,
  basement: SquareParking,
  home: House,
  shop: Store
}

/**
 * How many stock pictures of each kind of space are in `public/spot-photos/`:
 * `driveway.jpg`, then `driveway-2.jpg` and so on. They show until the host
 * adds a photo, and each spot keeps the same one.
 */
const TYPE_PHOTOS: Record<SpotType, number> = {
  driveway: 3,
  garage: 3,
  covered: 3,
  open: 3,
  society: 3,
  basement: 3,
  // Homes and shops offering only bags or freshen-up show an icon until
  // stock pictures for them are added.
  home: 0,
  shop: 0
}

/**
 * Stock pictures for luggage storage and freshen-up in
 * `public/service-types/`: `luggage.jpg`, `luggage-2.jpg` and so on.
 */
const SERVICE_PHOTOS: Record<Exclude<Service, 'parking'>, number> = {
  luggage: 3,
  freshen: 3
}

/** One of `count` pictures, the same every time for the same seed. */
function pick(seed: string, count: number) {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return count > 1 ? hash % count : 0
}

/**
 * The stock picture for a place with no photo, picked steadily by its id:
 * the service's picture when one is shown, otherwise its kind of space. A
 * home or shop without parking shows a luggage picture.
 */
export function stockPhoto(type: SpotType, seed = '', service?: Service) {
  const count = TYPE_PHOTOS[type]
  if ((service && service !== 'parking') || !count) {
    const kind = service && service !== 'parking' ? service : 'luggage'
    const index = pick(seed, SERVICE_PHOTOS[kind])
    return `/service-types/${kind}${index ? `-${index + 1}` : ''}.jpg`
  }
  const index = pick(seed, count)
  return `/spot-photos/${type}${index ? `-${index + 1}` : ''}.jpg`
}

/**
 * A spot's cover photo, or a picture of its kind of space until the host
 * adds one. Next's image optimiser serves it at the size it is shown, as
 * AVIF or WebP, so an 80px thumbnail is not a full-size upload.
 */
export function SpotPhoto({
  src,
  type,
  alt,
  className,
  sizes = '(min-width: 1024px) 40vw, 100vw',
  priority,
  seed,
  service
}: {
  src: string | null
  type: SpotType
  /** The service shown, so a washroom listing doesn't show a driveway. */
  service?: Service
  /** The spot's id, so spots of the same kind show different pictures. */
  seed?: string
  alt: string
  className?: string
  /** How wide it shows, for picking the image size. */
  sizes?: string
  priority?: boolean
}) {
  const shown = src ?? stockPhoto(type, seed, service)
  if (shown) {
    return (
      <Image
        src={shown}
        alt={alt}
        width={1200}
        height={900}
        sizes={sizes}
        priority={priority}
        className={cn('bg-muted object-cover', className)}
      />
    )
  }
  const Icon = TYPE_ICONS[type]
  return (
    <span
      role="img"
      aria-label={alt}
      className={cn(
        'from-accent to-secondary text-primary-ink flex items-center justify-center bg-linear-to-br',
        className
      )}
    >
      <Icon className="size-1/3 max-h-12 max-w-12" strokeWidth={1.5} />
    </span>
  )
}
