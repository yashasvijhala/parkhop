'use client'

import { MIN_STAY_MINUTES, START_STEP_MINUTES } from '@parkhop/core/constants'
import {
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType
} from '@parkhop/core/parking'
import {
  type BookingKind,
  FRESHEN_WHEN,
  FRESHEN_WHEN_LABELS,
  MAX_BAGS_PER_BOOKING,
  MAX_FRESHEN_GUESTS,
  type PitStopAsk
} from '@parkhop/core/services'
import {
  Bike,
  BusFront,
  Car,
  CarFront,
  ChevronDown,
  Clock,
  Luggage,
  Minus,
  Plus,
  ShowerHead,
  Truck,
  Users
} from 'lucide-react'
import { Switch } from '~/components/ui/switch'
import { cn } from '~/lib/cn'
import { dayName } from '~/lib/stay-time'

export type Stay = {
  start: Date
  minutes: number
  vehicle: VehicleType | null
}

/** An icon for each vehicle type, for small chips. */
export const VEHICLE_ICONS = {
  bike: Bike,
  car: Car,
  suv: CarFront,
  van: Truck,
  large: BusFront
} satisfies Record<VehicleType, unknown>

/** A stay someone picked. A null start means "now". */
export type StayChoice = {
  start: Date | null
  minutes: number
  vehicle: VehicleType | null
}

/** "2026-12-01T13:30" for a datetime-local input, in your own time. */
function toInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** "1:30 pm". */
function clock(date: Date) {
  return date.toLocaleTimeString('en-GB', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  })
}

/** "Today, 1:30 pm". */
function moment(date: Date) {
  return `${dayName(date)}, ${clock(date)}`
}

const step = START_STEP_MINUTES * 60 * 1000
const snap = (time: number) => Math.round(time / step) * step

/**
 * The stay as plain fields, the way SpotHero asks: Start time, End time,
 * and the vehicle. Each opens the device's own picker, which phones do best.
 * `compact` puts them on one row above results.
 */
export function StayFields({
  stay,
  onChange,
  compact = false,
  segmented = false,
  showVehicle = true,
  kind = 'parking',
  pitStop
}: {
  stay: Stay
  onChange: (stay: Stay) => void
  /**
   * What the stay is for. A Pit Stop asks when you arrive, and when you leave
   * only if you leave bags; a freshen-up alone lasts as long as the host set.
   */
  kind?: BookingKind
  pitStop?: PitStopAsk
  compact?: boolean
  /** One row of segments split by hairlines, inside a parent card. */
  segmented?: boolean
  /** Off where the vehicle is picked another way, as on a spot page. */
  showVehicle?: boolean
}) {
  const end = new Date(stay.start.getTime() + stay.minutes * 60 * 1000)
  const min = toInput(new Date())

  function setStart(value: string) {
    if (!value) return
    const start = new Date(snap(new Date(value).getTime()))
    onChange({ ...stay, start })
  }

  function setEnd(value: string) {
    if (!value) return
    const minutes = Math.max(
      MIN_STAY_MINUTES,
      Math.round(
        (snap(new Date(value).getTime()) - stay.start.getTime()) / 60000
      )
    )
    onChange({ ...stay, minutes })
  }

  const short = compact || segmented
  const Item = segmented ? Segment : Field
  const parking = kind === 'parking'
  // Without bags, a Pit Stop is just the visit, so there is no leaving time.
  const visit = !parking && (pitStop?.bags ?? 1) < 1
  const words = parking
    ? { start: 'Start', end: 'End' }
    : { start: 'Arrive', end: 'Leave' }
  const columns = (visit ? 1 : 2) + (showVehicle && parking ? 1 : 0)

  return (
    <div
      className={cn(
        'grid',
        segmented
          ? cn(
              'divide-x',
              columns === 3
                ? 'grid-cols-3'
                : columns === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-1'
            )
          : cn('gap-2.5', compact ? 'grid-cols-3' : 'grid-cols-1')
      )}
    >
      <Item
        compact={compact}
        Icon={Clock}
        label={
          short
            ? `${words.start}, ${dayName(stay.start)}`
            : `${words.start} time`
        }
        value={short ? clock(stay.start) : moment(stay.start)}
      >
        <input
          type="datetime-local"
          aria-label={`${words.start} time`}
          value={toInput(stay.start)}
          min={min}
          step={START_STEP_MINUTES * 60}
          onChange={event => setStart(event.target.value)}
          onClick={event => event.currentTarget.showPicker?.()}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </Item>
      {visit ? null : (
        <Item
          compact={compact}
          Icon={Clock}
          label={short ? `${words.end}, ${dayName(end)}` : `${words.end} time`}
          value={short ? clock(end) : moment(end)}
        >
          <input
            type="datetime-local"
            aria-label={`${words.end} time`}
            value={toInput(end)}
            min={toInput(
              new Date(stay.start.getTime() + MIN_STAY_MINUTES * 60000)
            )}
            step={START_STEP_MINUTES * 60}
            onChange={event => setEnd(event.target.value)}
            onClick={event => event.currentTarget.showPicker?.()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </Item>
      )}
      {showVehicle && parking ? (
        <Item
          compact={compact}
          Icon={Car}
          label="Vehicle"
          value={stay.vehicle ? VEHICLE_LABELS[stay.vehicle] : 'Any vehicle'}
        >
          <select
            aria-label="Vehicle"
            value={stay.vehicle ?? ''}
            onChange={event =>
              onChange({
                ...stay,
                vehicle: (event.target.value || null) as VehicleType | null
              })
            }
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            <option value="">Any vehicle</option>
            {VEHICLE_TYPES.map(type => (
              <option key={type} value={type}>
                {VEHICLE_LABELS[type]}
              </option>
            ))}
          </select>
        </Item>
      ) : null}
    </div>
  )
}

function Field({
  Icon,
  label,
  value,
  compact,
  children
}: {
  Icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  compact: boolean
  children: React.ReactNode
}) {
  return (
    <label
      className={cn(
        'bg-card focus-within:border-primary focus-within:ring-primary/15 relative flex min-w-0 items-center rounded-xl border transition-shadow focus-within:ring-4',
        compact ? 'h-14 px-3' : 'h-16 gap-3 px-4'
      )}
    >
      {compact ? null : (
        <Icon className="text-muted-foreground size-5 shrink-0" />
      )}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-muted-foreground truncate text-xs">{label}</span>
        <span
          className={cn(
            'truncate font-medium',
            compact ? 'text-[13px]' : 'text-base'
          )}
        >
          {value}
        </span>
      </span>
      {compact ? null : (
        <ChevronDown className="text-muted-foreground size-5 shrink-0" />
      )}
      {children}
    </label>
  )
}

/** A field drawn as one cell of a segmented row, as on SpotHero or Airbnb. */
function Segment({
  label,
  value,
  children
}: {
  Icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  compact: boolean
  children: React.ReactNode
}) {
  return (
    <label className="hover:bg-muted/50 focus-within:bg-muted/60 relative flex h-14 min-w-0 cursor-pointer flex-col justify-center px-3 transition-colors first:rounded-bl-2xl last:rounded-br-2xl md:px-4">
      <span className="text-muted-foreground truncate text-xs">{label}</span>
      <span className="truncate text-sm font-semibold">{value}</span>
      {children}
    </label>
  )
}

/**
 * What a Pit Stop is for: how many bags, whether to freshen up, and when.
 * There is always something to book: turning the washroom off with no bags
 * leaves one bag, and taking the last bag away turns the washroom on.
 */
export function PitStopFields({
  ask,
  onChange,
  visitMinutes,
  hasBags = true,
  hasWashroom = true,
  className
}: {
  ask: PitStopAsk
  onChange: (ask: PitStopAsk) => void
  /** The host's visit length, once a place is chosen. */
  visitMinutes?: number
  /** Off on a place that doesn't keep bags. */
  hasBags?: boolean
  /** Off on a place without a washroom for guests. */
  hasWashroom?: boolean
  className?: string
}) {
  const setBags = (bags: number) =>
    onChange({ ...ask, bags, freshen: bags < 1 ? true : ask.freshen })
  const setFreshen = (freshen: boolean) =>
    onChange({
      ...ask,
      freshen,
      bags: !freshen && ask.bags < 1 ? 1 : ask.bags
    })
  return (
    <div className={cn('flex flex-col divide-y', className)}>
      {hasBags ? (
        <div className="flex h-14 items-center gap-3 px-3 md:px-4">
          <Luggage className="text-primary-ink size-5 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Bags</span>
            <span className="text-muted-foreground truncate text-xs">
              Any size, same price
            </span>
          </span>
          <Counter
            value={ask.bags}
            min={hasWashroom ? 0 : 1}
            max={MAX_BAGS_PER_BOOKING}
            onChange={setBags}
            fewer="One bag fewer"
            more="One bag more"
          />
        </div>
      ) : null}
      {hasWashroom ? (
        <label className="flex h-14 cursor-pointer items-center gap-3 px-3 md:px-4">
          <ShowerHead className="text-primary-ink size-5 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">Freshen up</span>
            <span className="text-muted-foreground truncate text-xs">
              Shower and change, {visitMinutes ?? 30} min each
            </span>
          </span>
          <Switch
            checked={ask.freshen}
            disabled={!hasBags}
            onCheckedChange={setFreshen}
            aria-label="Freshen up"
          />
        </label>
      ) : null}
      {hasWashroom && ask.freshen ? (
        <div className="flex h-14 items-center gap-3 px-3 md:px-4">
          <Users className="text-primary-ink size-5 shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-sm font-semibold">People</span>
            <span className="text-muted-foreground truncate text-xs">
              {(ask.guests ?? 1) > 1
                ? `One after another, ${(visitMinutes ?? 30) * (ask.guests ?? 1)} min in all`
                : 'Who will freshen up'}
            </span>
          </span>
          <Counter
            value={ask.guests ?? 1}
            min={1}
            max={MAX_FRESHEN_GUESTS}
            onChange={guests => onChange({ ...ask, guests })}
            fewer="One person fewer"
            more="One person more"
          />
        </div>
      ) : null}
      {hasBags && hasWashroom && ask.freshen && ask.bags > 0 ? (
        <div
          role="radiogroup"
          aria-label="When to freshen up"
          className="grid grid-cols-2 gap-1 p-2"
        >
          {FRESHEN_WHEN.map(option => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={ask.when === option}
              onClick={() => onChange({ ...ask, when: option })}
              className={cn(
                'h-9 rounded-full text-[13px] font-semibold transition-colors',
                ask.when === option
                  ? 'bg-cta text-cta-foreground'
                  : 'bg-muted/70 text-foreground/75 hover:bg-muted'
              )}
            >
              {FRESHEN_WHEN_LABELS[option]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/** A small minus, count, plus control. */
function Counter({
  value,
  min,
  max,
  onChange,
  fewer,
  more
}: {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  fewer: string
  more: string
}) {
  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        aria-label={fewer}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className="hover:bg-muted flex size-9 items-center justify-center rounded-full border transition-colors disabled:opacity-35"
      >
        <Minus className="size-4" />
      </button>
      <span
        aria-live="polite"
        className="w-7 text-center text-base font-semibold tabular-nums"
      >
        {value}
      </span>
      <button
        type="button"
        aria-label={more}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className="hover:bg-muted flex size-9 items-center justify-center rounded-full border transition-colors disabled:opacity-35"
      >
        <Plus className="size-4" />
      </button>
    </span>
  )
}
