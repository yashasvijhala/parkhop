import type { BookingKind } from '@parkhop/core/services'
import { Luggage, ShowerHead } from 'lucide-react'
import { cn } from '~/lib/cn'

/** A number plate, drawn like one: white, bordered, in a plate typeface. */
export function Plate({
  plate,
  className
}: {
  plate: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'bg-card text-card-foreground border-foreground inline-flex items-center rounded-md border-2 px-2 py-0.5 font-mono text-sm font-bold tracking-[0.12em] uppercase',
        className
      )}
    >
      {plate}
    </span>
  )
}

/**
 * What a booking holds, at a glance: the number plate for parking, or the
 * bags and freshen-up of a Pit Stop.
 */
export function BookingTag({
  service = 'parking',
  plate,
  bags,
  freshen,
  guests,
  className
}: {
  service?: BookingKind
  plate: string | null
  bags?: number | null
  freshen?: boolean
  /** People freshening up, shown when more than one. */
  guests?: number | null
  className?: string
}) {
  if (service === 'parking') {
    return plate ? <Plate plate={plate} className={className} /> : null
  }
  const parts = [
    bags
      ? { Icon: Luggage, label: `${bags} ${bags === 1 ? 'bag' : 'bags'}` }
      : null,
    freshen
      ? {
          Icon: ShowerHead,
          label: guests && guests > 1 ? `Freshen up ×${guests}` : 'Freshen up'
        }
      : null
  ].filter(part => part !== null)
  return (
    <span
      className={cn(
        'bg-secondary text-foreground inline-flex items-center gap-2.5 rounded-md px-2 py-0.5 text-sm font-semibold',
        className
      )}
    >
      {parts.map(({ Icon, label }) => (
        <span key={label} className="inline-flex items-center gap-1">
          <Icon className="text-primary-ink size-3.5" />
          {label}
        </span>
      ))}
    </span>
  )
}
