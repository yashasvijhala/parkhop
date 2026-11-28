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
 * Stock pictures of each kind of space, in `public/spot-types/`, shown until
 * the host adds a photo. List a type here once its picture is in place.
 */
const TYPE_PHOTOS: ReadonlySet<SpotType> = new Set<SpotType>([
  'driveway',
  'garage',
  'covered',
  'open',
  'society',
  'basement'
])

/**
 * A spot's cover photo, or a picture of its kind of space until the host
 * adds one. Photos come from this app or R2, so a plain img is enough.
 */
export function SpotPhoto({
  src,
  type,
  alt,
  className
}: {
  src: string | null
  type: SpotType
  alt: string
  className?: string
}) {
  const shown =
    src ?? (TYPE_PHOTOS.has(type) ? `/spot-types/${type}.jpg` : null)
  if (shown) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- photos are already sized on upload
      <img
        src={shown}
        alt={alt}
        loading="lazy"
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
        'from-accent to-secondary text-primary flex items-center justify-center bg-linear-to-br',
        className
      )}
    >
      <Icon className="size-1/3 max-h-12 max-w-12" strokeWidth={1.5} />
    </span>
  )
}
