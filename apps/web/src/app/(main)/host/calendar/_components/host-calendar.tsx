'use client'

import { localDate, timeLabel } from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import {
  CalendarOff,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { getHostCalendarAction } from '~/app/(main)/actions/host'
import { setBlockedDatesAction } from '~/app/(main)/actions/spots'
import { Chip, PageHeader } from '~/components/parking/kit'
import { Plate } from '~/components/parking/plate'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/** Days on one page of the calendar: five weeks. */
const WINDOW_DAYS = 35
/** Pages ahead: about four months, as far as the calendar loads. */
const PAGES_AHEAD = 3
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Calendar = NonNullable<
  Awaited<ReturnType<typeof getHostCalendarAction>>
>['data']
type Booking = NonNullable<Calendar>['bookings'][number]

/** "2026-12-24" for year, month (0-based), day. */
function key(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** The days a booking touches, in the spot's time zone. */
function daysOf(booking: Booking, timeZone: string) {
  const days: string[] = []
  const last = localDate(new Date(booking.endAt.getTime() - 1), timeZone)
  let cursor = booking.startAt.getTime()
  for (let guard = 0; guard < 400; guard++) {
    const day = localDate(new Date(cursor), timeZone)
    days.push(day)
    if (day >= last) break
    cursor += 86_400_000
  }
  return days
}

/**
 * The host calendar, like JustPark's "Edit availability": a month per spot,
 * with who is booked each day. Tap a day to see it, then close it to drivers
 * (a holiday, guests, building work) or open it again.
 */
export function HostCalendar() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useSafeActionQuery(
    'host-calendar',
    getHostCalendarAction
  )
  const [spotId, setSpotId] = useState<string | null>(null)
  const spot = data?.spots.find(s => s.id === spotId) ?? data?.spots[0]
  const timeZone = spot?.timeZone ?? 'UTC'
  const today = localDate(new Date(), timeZone)
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const save = useSafeActionMutation(setBlockedDatesAction, {
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['host-calendar'] }),
    onError: error =>
      toastActionError(error, 'The calendar was not saved. Try again.')
  })

  // The days being saved show straight away; the server's list after.
  const blocked = new Set(
    save.isPending && save.variables?.spotId === spot?.id
      ? save.variables.dates
      : (spot?.blockedDates ?? [])
  )

  const byDay = new Map<string, Booking[]>()
  for (const booking of data?.bookings ?? []) {
    if (booking.spotId !== spot?.id) continue
    for (const day of daysOf(booking, timeZone)) {
      byDay.set(day, [...(byDay.get(day) ?? []), booking])
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 pt-6 md:px-8">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[28rem] rounded-[1.75rem]" />
      </div>
    )
  }

  if (!spot) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-2">
        <PageHeader title="Calendar" />
        <div className="bg-card flex flex-col items-center gap-3 rounded-[1.75rem] p-10 text-center">
          <CalendarPlus className="text-primary size-10" />
          <p className="font-semibold">List a space to manage its calendar</p>
          <Button asChild>
            <Link href="/host/spots/new">List a Space</Link>
          </Button>
        </div>
      </div>
    )
  }

  // A rolling five weeks from this week's Monday, paged by five weeks.
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number]
  const todayUtc = Date.UTC(ty, tm - 1, td)
  const monday =
    todayUtc - ((new Date(todayUtc).getUTCDay() + 6) % 7) * 86_400_000
  const first = monday + offset * WINDOW_DAYS * 86_400_000
  const cells = Array.from({ length: WINDOW_DAYS }, (_, index) => {
    const date = new Date(first + index * 86_400_000)
    return key(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  })
  const rangeLabel = (() => {
    const from = new Date(first)
    const to = new Date(first + (WINDOW_DAYS - 1) * 86_400_000)
    const month = (date: Date) =>
      date.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })
    const year = to.getUTCFullYear()
    return from.getUTCMonth() === to.getUTCMonth()
      ? `${month(from)} ${year}`
      : `${month(from)} – ${month(to)} ${year}`
  })()

  const day = selected && selected >= today ? selected : null
  const dayBookings = day ? (byDay.get(day) ?? []) : []
  const dayClosed = day ? blocked.has(day) : false
  const closedAhead = [...blocked].filter(date => date >= today).length

  function toggle(date: string) {
    if (!spot) return
    const next = new Set(blocked)
    if (next.has(date)) next.delete(date)
    else next.add(date)
    save.mutate(
      { spotId: spot.id, dates: [...next] },
      {
        onSuccess: () =>
          toastSuccessMessage(
            next.has(date)
              ? byDay.get(date)?.length
                ? 'Closed to new bookings. The stays already booked still go ahead.'
                : 'Closed to new bookings'
              : 'Open for bookings again'
          )
      }
    )
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:px-8 md:pt-2">
      <PageHeader title="Calendar" />

      {data && data.spots.length > 1 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
          {data.spots.map(own => (
            <Chip
              key={own.id}
              selected={own.id === spot.id}
              onClick={() => {
                setSpotId(own.id)
                setSelected(null)
              }}
            >
              {own.title || 'Untitled spot'}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="bg-card rounded-[1.75rem] p-4 md:p-5">
          <header className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              {rangeLabel}
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                aria-label="Earlier weeks"
                disabled={offset === 0}
                onClick={() => setOffset(o => o - 1)}
                className="bg-secondary flex size-9 items-center justify-center rounded-full disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Later weeks"
                disabled={offset === PAGES_AHEAD}
                onClick={() => setOffset(o => o + 1)}
                className="bg-secondary flex size-9 items-center justify-center rounded-full disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </header>
          <div className="text-muted-foreground mb-2 grid grid-cols-7 gap-1.5 text-center text-xs font-semibold">
            {WEEKDAYS.map(name => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map(date => {
              const past = date < today
              const closed = blocked.has(date)
              const booked = byDay.get(date)?.length ?? 0
              const isSelected = date === day
              return (
                <button
                  key={date}
                  type="button"
                  disabled={past}
                  onClick={() => setSelected(date)}
                  aria-pressed={isSelected}
                  aria-label={`${date}${closed ? ', closed' : ''}${booked ? `, ${booked} booked` : ''}`}
                  className={cn(
                    'relative flex aspect-square flex-col items-start justify-between rounded-2xl p-1.5 text-left text-sm font-semibold transition-colors sm:p-2',
                    past && 'text-muted-foreground/50',
                    !past &&
                      (closed
                        ? 'text-muted-foreground ring-border bg-[repeating-linear-gradient(135deg,var(--muted)_0_6px,transparent_6px_12px)] ring-1 ring-inset'
                        : 'bg-secondary/60 hover:bg-accent'),
                    date === today && 'ring-foreground ring-2 ring-inset',
                    isSelected && 'ring-primary bg-accent ring-2 ring-inset'
                  )}
                >
                  <span>
                    {date.endsWith('-01')
                      ? new Date(`${date}T12:00:00Z`).toLocaleDateString(
                          'en-GB',
                          { day: 'numeric', month: 'short', timeZone: 'UTC' }
                        )
                      : Number(date.slice(8))}
                  </span>
                  {booked && !past ? (
                    <span className="bg-primary text-primary-foreground max-w-full truncate rounded-full px-1.5 text-[10px] leading-4 sm:text-[11px]">
                      {booked} booked
                    </span>
                  ) : closed && !past ? (
                    <span className="hidden text-[11px] font-medium sm:block">
                      Closed
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
          <p className="text-muted-foreground mt-4 flex items-center gap-2 text-xs">
            <Clock className="size-3.5" />
            Times are in the spot&apos;s time zone. Your weekly hours still
            apply on open days.
            <Link
              href={`/host/spots/${spot.id}?step=2`}
              className="text-primary font-semibold underline-offset-2 hover:underline"
            >
              Edit hours
            </Link>
          </p>
        </section>

        <aside className="flex flex-col gap-4">
          {day ? (
            <section className="bg-card flex flex-col gap-4 rounded-[1.75rem] p-5">
              <div>
                <p className="text-muted-foreground text-sm">
                  {new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
                    weekday: 'long',
                    timeZone: 'UTC'
                  })}
                </p>
                <h2 className="text-xl font-semibold tracking-tight">
                  {new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'long',
                    timeZone: 'UTC'
                  })}
                </h2>
              </div>
              {dayBookings.length ? (
                <ul className="flex flex-col gap-2">
                  {dayBookings.map(booking => (
                    <li
                      key={booking.id}
                      className="bg-secondary/60 flex flex-col gap-1.5 rounded-2xl p-3"
                    >
                      <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                        {booking.driverName}
                        {booking.bay ? (
                          <span className="bg-accent text-accent-foreground rounded-full px-2 py-0.5 text-xs">
                            Bay {booking.bay}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {timeLabel(booking.startAt, timeZone)} to{' '}
                        {timeLabel(booking.endAt, timeZone)}
                        {booking.status === 'requested'
                          ? ', waiting for you'
                          : ''}
                      </span>
                      <Plate plate={booking.plate} className="w-fit text-xs" />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {dayClosed
                    ? 'Closed. Drivers cannot book this day.'
                    : 'No bookings yet. Drivers can book within your hours.'}
                </p>
              )}
              <Button
                variant={dayClosed ? 'default' : 'outline'}
                disabled={save.isPending}
                onClick={() => toggle(day)}
                className="h-11"
              >
                {dayClosed ? <CalendarPlus /> : <CalendarOff />}
                {dayClosed ? 'Open This Day' : 'Close This Day'}
              </Button>
            </section>
          ) : (
            <section className="bg-card flex flex-col gap-2 rounded-[1.75rem] p-5">
              <h2 className="font-semibold">Pick a day</h2>
              <p className="text-muted-foreground text-sm">
                See who is parking, or close the day for a holiday, guests, or
                building work. Bookings already made still go ahead.
              </p>
            </section>
          )}
          <section className="bg-card grid grid-cols-2 gap-3 rounded-[1.75rem] p-5">
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {
                  (data?.bookings ?? []).filter(
                    booking =>
                      booking.spotId === spot.id &&
                      booking.endAt.getTime() > now
                  ).length
                }
              </p>
              <p className="text-muted-foreground text-xs">Stays ahead</p>
            </div>
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {closedAhead}
              </p>
              <p className="text-muted-foreground text-xs">Days closed</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
