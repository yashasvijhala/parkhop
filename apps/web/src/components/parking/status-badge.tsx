import {
  BOOKING_STATUS_LABELS,
  type BookingStatus,
  SPOT_STATUS_LABELS,
  type SpotStatus
} from '@parkhop/core/parking'
import { cn } from '~/lib/cn'

const TONES = {
  good: 'bg-signal text-signal-foreground',
  wait: 'bg-warning/15 text-warning',
  off: 'bg-muted text-muted-foreground',
  bad: 'bg-destructive/12 text-destructive'
}

const BOOKING_TONES: Record<BookingStatus, keyof typeof TONES> = {
  awaiting_payment: 'wait',
  requested: 'wait',
  confirmed: 'good',
  declined: 'bad',
  expired: 'off',
  cancelled: 'off'
}

const SPOT_TONES: Record<SpotStatus, keyof typeof TONES> = {
  draft: 'off',
  pending_review: 'wait',
  active: 'good',
  paused: 'off',
  rejected: 'bad'
}

function Badge({ tone, label }: { tone: keyof typeof TONES; label: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone]
      )}
    >
      {label}
    </span>
  )
}

export function BookingStatusBadge({
  status,
  ended
}: {
  status: BookingStatus
  /** A confirmed stay that is over reads as Completed. */
  ended?: boolean
}) {
  if (status === 'confirmed' && ended)
    return <Badge tone="off" label="Completed" />
  return (
    <Badge tone={BOOKING_TONES[status]} label={BOOKING_STATUS_LABELS[status]} />
  )
}

export function SpotStatusBadge({ status }: { status: SpotStatus }) {
  return <Badge tone={SPOT_TONES[status]} label={SPOT_STATUS_LABELS[status]} />
}
