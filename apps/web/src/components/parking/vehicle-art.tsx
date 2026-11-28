import type { VehicleType } from '@parkhop/core/parking'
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
      {/* eslint-disable-next-line @next/next/no-img-element -- small static art */}
      <img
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
