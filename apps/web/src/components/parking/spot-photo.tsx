import { PLACE_TYPES, type SpotType } from '@parkhop/core/parking'
import type { Service } from '@parkhop/core/services'
import {
  BedDouble,
  Building2,
  CarFront,
  Coffee,
  House,
  LockKeyhole,
  SquareParking,
  Store,
  Umbrella,
  Warehouse,
  type LucideIcon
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
  shop: Store,
  cafe: Coffee,
  hotel: BedDouble,
  locker: LockKeyhole
}

/**
 * Stock pictures of each kind of space, in `public/spot-photos/`. They show
 * until the host adds a photo, and each spot keeps the same one.
 *
 * To replace a picture, add the new one under a new file name (such as
 * `open-2-o.jpg`) and change its entry here. Never save over an existing
 * file: image caches would keep showing the old picture.
 */
const TYPE_PHOTOS: Record<SpotType, readonly string[]> = {
  driveway: ['driveway.jpg', 'driveway-2.jpg', 'driveway-3.jpg'],
  garage: ['garage.jpg', 'garage-2.jpg', 'garage-3.jpg'],
  covered: ['covered.jpg', 'covered-2.jpg', 'covered-3.jpg'],
  open: ['open.jpg', 'open-2-o.jpg', 'open-3-o.jpg'],
  society: ['society.jpg', 'society-2-o.jpg', 'society-3-o.jpg'],
  basement: ['basement.jpg', 'basement-2-o.jpg', 'basement-3-o.jpg'],
  // Homes and shops offering only bags or freshen-up show a Pit Stop
  // picture until stock pictures for them are added.
  home: ['home.jpg'],
  shop: [],
  cafe: [],
  hotel: [],
  locker: []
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
 * The stock picture for a place with no photo, picked steadily by its id.
 * Parking shows its kind of space. A home, shop, café, hotel, or locker shows
 * its own kind when there is a picture of it, except for a freshen-up, which
 * shows a washroom. Anything else falls back to a Pit Stop picture.
 */
export function stockPhoto(type: SpotType, seed = '', service?: Service) {
  const photos = TYPE_PHOTOS[type]
  const place = (PLACE_TYPES as readonly string[]).includes(type)
  const ownKind =
    photos.length > 0 &&
    (!service || service === 'parking' || (place && service === 'luggage'))
  if (ownKind) return `/spot-photos/${photos[pick(seed, photos.length)]}`
  const kind = service && service !== 'parking' ? service : 'luggage'
  const index = pick(seed, SERVICE_PHOTOS[kind])
  return `/service-types/${kind}${index ? `-${index + 1}` : ''}.jpg`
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
