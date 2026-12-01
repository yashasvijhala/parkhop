import { VEHICLE_LABELS, type VehicleType } from '@parkhop/core/parking'
import { Check } from 'lucide-react'
import Image from 'next/image'
import { cn } from '~/lib/cn'

/**
 * The pictures in `public/vehicles/`, which point up, with how long each
 * draws next to a car, so a bike looks smaller than a minibus.
 */
const ART: Record<
  VehicleType,
  { file: string; width: number; height: number; scale: number }
> = {
  bike: { file: 'bike', width: 176, height: 360, scale: 0.8 },
  car: { file: 'car', width: 201, height: 360, scale: 1 },
  suv: { file: 'suv', width: 205, height: 360, scale: 1.04 },
  van: { file: 'van', width: 185, height: 360, scale: 1.1 },
  large: { file: 'large', width: 147, height: 360, scale: 1.2 }
}

/**
 * A vehicle seen from above. `length` is how long it draws, in pixels; with
 * `sideways` it drives to the right instead of up.
 */
export function VehicleArt({
  vehicle,
  length,
  sideways,
  className
}: {
  vehicle: VehicleType
  length: number
  sideways?: boolean
  className?: string
}) {
  const size = ART[vehicle]
  length = Math.round(length * size.scale)
  const width = Math.round((size.width / size.height) * length)
  const box = sideways
    ? { width: length, height: width }
    : { width, height: length }
  return (
    <span
      aria-hidden
      className={cn('relative inline-block shrink-0', className)}
      style={box}
    >
      <Image
        src={`/vehicles/${size.file}.png`}
        alt=""
        width={width}
        height={length}
        className={cn(
          'absolute top-1/2 left-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_6px_8px_rgb(14_19_32/0.25)]',
          sideways && 'rotate-90'
        )}
        style={{ width, height: length }}
      />
    </span>
  )
}

/**
 * Side-on photos in `public/vehicles-v2/side-*.png`, with how big each draws
 * next to a car. A type without a photo falls back to the top-down art.
 */
const PHOTOS: Partial<
  Record<VehicleType, { width: number; height: number; scale: number }>
> = {
  bike: { width: 116, height: 108, scale: 0.78 },
  car: { width: 179, height: 104, scale: 1 },
  suv: { width: 209, height: 125, scale: 1.04 },
  van: { width: 222, height: 138, scale: 1.1 },
  large: { width: 258, height: 190, scale: 1.22 }
}

/**
 * A vehicle seen from the side, for choosing one. `width` is how wide a car
 * draws; other types scale from it, so a bike looks smaller than an SUV.
 */
export function VehiclePhoto({
  vehicle,
  width,
  className
}: {
  vehicle: VehicleType
  width: number
  className?: string
}) {
  const photo = PHOTOS[vehicle]
  if (!photo) {
    return (
      <VehicleArt
        vehicle={vehicle}
        length={Math.round(width * 0.62)}
        sideways
        className={className}
      />
    )
  }
  const drawn = Math.round(width * photo.scale)
  const height = Math.round((photo.height / photo.width) * drawn)
  return (
    <Image
      src={`/vehicles-v2/side-${vehicle}.png`}
      alt=""
      aria-hidden
      width={drawn}
      height={height}
      style={{ width: drawn, height }}
      className={cn('shrink-0 object-contain', className)}
    />
  )
}

/**
 * One vehicle to choose, as a card the same shape as the form fields
 * around it: the photo, its name, and a tick once picked.
 */
export function VehicleChoice({
  vehicle,
  on,
  onClick
}: {
  vehicle: VehicleType
  on: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'relative flex h-24 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 text-sm font-medium transition-colors',
        on
          ? 'border-cta-hover bg-cta/15 text-foreground ring-cta/30 ring-4'
          : 'bg-card hover:border-foreground/25 text-muted-foreground'
      )}
    >
      {on ? (
        <span className="bg-cta text-cta-foreground absolute top-2 right-2 flex size-4.5 items-center justify-center rounded-full">
          <Check className="size-3" strokeWidth={3} />
        </span>
      ) : null}
      <span className="flex h-11 items-end justify-center">
        <VehiclePhoto
          vehicle={vehicle}
          width={68}
          className="max-h-full w-auto"
        />
      </span>
      {VEHICLE_LABELS[vehicle].split(' ')[0]}
    </button>
  )
}
