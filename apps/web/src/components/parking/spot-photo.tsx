import type { SpotType } from '@parkhop/core/parking'
import {
  Building2,
  CarFront,
  House,
  type LucideIcon,
  SquareParking,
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
  basement: SquareParking
}

/**
 * How many stock pictures of each kind of space are in `public/spot-types/`:
 * `driveway.jpg`, then `driveway-2.jpg` and so on. They show until the host
 * adds a photo, and each spot keeps the same one.
 */
const TYPE_PHOTOS: Record<SpotType, number> = {
  driveway: 3,
  garage: 3,
  covered: 3,
  open: 3,
  society: 3,
  basement: 3
}

/** The stock picture for a spot with no photo, picked steadily by its id. */
export function stockPhoto(type: SpotType, seed = '') {
  const count = TYPE_PHOTOS[type]
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  const pick = count > 1 ? hash % count : 0
  return `/spot-types/${type}${pick ? `-${pick + 1}` : ''}.jpg`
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
  seed
}: {
  src: string | null
  type: SpotType
  /** The spot's id, so spots of the same kind show different pictures. */
  seed?: string
  alt: string
  className?: string
  /** How wide it shows, for picking the image size. */
  sizes?: string
  priority?: boolean
}) {
  const shown = src ?? stockPhoto(type, seed)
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
