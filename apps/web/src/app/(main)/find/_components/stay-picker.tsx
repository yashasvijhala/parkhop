'use client'

import { START_STEP_MINUTES } from '@parkhop/core/constants'
import {
  durationLabel,
  VEHICLE_LABELS,
  VEHICLE_TYPES,
  type VehicleType
} from '@parkhop/core/parking'
import {
  Bike,
  BusFront,
  CalendarClock,
  Car,
  CarFront,
  Truck
} from 'lucide-react'
import { useState } from 'react'
import { VehicleArt } from '~/components/parking/vehicle-art'
import { Button } from '~/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle
} from '~/components/ui/sheet'
import { cn } from '~/lib/cn'
import { clockTime, dayName, nextStart } from '~/lib/stay-time'

export const VEHICLE_ICONS = {
  bike: Bike,
  car: Car,
  suv: CarFront,
  van: Truck,
  large: BusFront
} satisfies Record<VehicleType, unknown>

const DURATIONS = [60, 120, 180, 300, 480, 1440, 4320] as const

export type StayChoice = {
  /** Null means "now". */
  start: Date | null
  minutes: number
  vehicle: VehicleType | null
}

/** "Now, 2 h" or "Tomorrow 9:00 am, 3 h". */
export function staySummary(choice: StayChoice) {
  const when = choice.start
    ? `${dayName(choice.start)} ${clockTime(choice.start)}`
    : 'Now'
  return `${when}, ${durationLabel(choice.minutes)}`
}

/** Days you can pick: today and the next 13. */
function nextDays() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Array.from({ length: 14 }, (_, index) => {
    const day = new Date(today)
    day.setDate(today.getDate() + index)
    return day
  })
}

/** Start times on `day` in quarter hours, from now on for today. */
function startTimes(day: Date) {
  const first = nextStart()
  const times: Date[] = []
  for (let minute = 0; minute < 1440; minute += START_STEP_MINUTES) {
    const time = new Date(day)
    time.setMinutes(minute)
    if (time >= first) times.push(time)
  }
  return times
}

/**
 * When and how long you need to park, and what you drive. A sheet from the
 * bottom with big targets, since this is picked with a thumb.
 */
export function StayPicker({
  open,
  onOpenChange,
  value,
  onChange
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: StayChoice
  onChange: (value: StayChoice) => void
}) {
  const [draft, setDraft] = useState(value)
  const days = nextDays()
  const start = draft.start ?? nextStart()
  const day = new Date(start)
  day.setHours(0, 0, 0, 0)
  const times = startTimes(day)
  const end = new Date(start.getTime() + draft.minutes * 60_000)

  return (
    <Sheet
      open={open}
      onOpenChange={next => {
        if (next) setDraft(value)
        onOpenChange(next)
      }}
    >
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[90dvh] max-w-lg gap-0 overflow-y-auto rounded-t-[2rem] p-0 sm:bottom-4 sm:rounded-[2rem]"
      >
        <div className="flex flex-col gap-6 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <div>
            <SheetTitle className="text-xl font-semibold tracking-tight">
              When are you parking?
            </SheetTitle>
            <SheetDescription>
              Until {dayName(end)} {clockTime(end)}
            </SheetDescription>
          </div>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Day</h3>
            <div className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1">
              {days.map(option => {
                const chosen = option.toDateString() === day.toDateString()
                return (
                  <button
                    key={option.toISOString()}
                    type="button"
                    onClick={() => {
                      const next = startTimes(option)[0]
                      const keep = new Date(option)
                      keep.setHours(start.getHours(), start.getMinutes())
                      setDraft(d => ({
                        ...d,
                        start: keep >= nextStart() ? keep : (next ?? d.start)
                      }))
                    }}
                    className={cn(
                      'flex min-w-15 shrink-0 snap-start flex-col items-center rounded-2xl px-3 py-2.5 text-base font-semibold transition-colors',
                      chosen
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-secondary hover:bg-secondary/70'
                    )}
                  >
                    <span className="text-xs font-medium opacity-80">
                      {dayName(option).split(' ')[0]}
                    </span>
                    {option.getDate()}
                  </button>
                )
              })}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">From</h3>
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setDraft(d => ({ ...d, start: null }))}
                className={cn(
                  'h-12 rounded-full text-sm font-semibold',
                  draft.start === null
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-secondary hover:bg-secondary/70'
                )}
              >
                Now
              </button>
              <select
                aria-label="Start time"
                value={draft.start ? start.toISOString() : ''}
                onChange={event =>
                  setDraft(d => ({
                    ...d,
                    start: event.target.value
                      ? new Date(event.target.value)
                      : null
                  }))
                }
                className="bg-secondary focus-visible:ring-ring/30 col-span-3 h-12 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-3"
              >
                <option value="">Pick a time</option>
                {times.map(time => (
                  <option key={time.toISOString()} value={time.toISOString()}>
                    {clockTime(time)}
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">For</h3>
            <div className="grid grid-cols-4 gap-2">
              {DURATIONS.map(minutes => (
                <button
                  key={minutes}
                  type="button"
                  onClick={() => setDraft(d => ({ ...d, minutes }))}
                  className={cn(
                    'h-12 rounded-full text-sm font-semibold',
                    draft.minutes === minutes
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-secondary hover:bg-secondary/70'
                  )}
                >
                  {durationLabel(minutes)}
                </button>
              ))}
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Vehicle</h3>
            <div className="grid grid-cols-5 gap-2">
              {VEHICLE_TYPES.map(vehicle => {
                const chosen = draft.vehicle === vehicle
                return (
                  <button
                    key={vehicle}
                    type="button"
                    aria-pressed={chosen}
                    onClick={() =>
                      setDraft(d => ({
                        ...d,
                        vehicle: chosen ? null : vehicle
                      }))
                    }
                    className={cn(
                      'flex h-22 flex-col items-center justify-center gap-2 rounded-[1.25rem] text-xs font-semibold transition-colors',
                      chosen
                        ? 'bg-accent ring-primary text-foreground ring-2'
                        : 'bg-secondary hover:bg-secondary/70'
                    )}
                  >
                    <VehicleArt vehicle={vehicle} length={46} sideways />
                    {VEHICLE_LABELS[vehicle].split(' ')[0]}
                  </button>
                )
              })}
            </div>
          </section>

          <Button
            size="xl"
            onClick={() => {
              onChange(draft)
              onOpenChange(false)
            }}
          >
            <CalendarClock />
            Show Spots
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
