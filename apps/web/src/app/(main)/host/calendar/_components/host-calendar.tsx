'use client'

import {
  formatMoney,
  localDate,
  timeLabel,
  type WeeklyHours
} from '@parkhop/core/parking'
import { headlinePrice } from '@parkhop/core/services'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { getHostCalendarAction } from '~/app/(main)/actions/host'
import { setBlockedDatesAction } from '~/app/(main)/actions/spots'
import { Chip, PageHeader } from '~/components/parking/kit'
import { BookingTag } from '~/components/parking/plate'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/** Months ahead the calendar pages; bookings load about four months out. */
const MONTHS_AHEAD = 3
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
/** WeeklyHours starts on Sunday; the grid starts on Monday. */
const HOURS_INDEX = [1, 2, 3, 4, 5, 6, 0]
const DAY_MS = 86_400_000

type Calendar = NonNullable<
  Awaited<ReturnType<typeof getHostCalendarAction>>
>['data']
type Booking = NonNullable<Calendar>['bookings'][number]

/** "2026-12-24" from a UTC midnight timestamp. */
function keyOf(utc: number) {
  return new Date(utc).toISOString().slice(0, 10)
}

/** "9:00" or "21:30" from minutes after midnight. */
function clock(minutes: number) {
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

/** The opening hours on one weekday, or null when it is closed. */
function hoursOn(hours: WeeklyHours, weekday: number) {
  const day = hours[weekday]
  if (!day) return null
  if (day.from === 0 && day.to >= 1440) return 'Open all day'
  return `${clock(day.from)} to ${clock(day.to)}`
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
    cursor += DAY_MS
  }
  return days
}

/** "Sat 5 Dec" from "2026-12-05". */
function dayName(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  })
}

/**
 * The host calendar, after Airbnb's: one month, each day showing its price,
 * who is booked, or that it is closed. Pick one day or several, then close
 * them to drivers or open them again.
 */
export function HostCalendar() {
  const queryClient = useQueryClient()
  const { data, isLoading } = useSafeActionQuery(
    'host-calendar',
    getHostCalendarAction
  )
  const [spotId, setSpotId] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const [picked, setPicked] = useState<string[]>([])
  const [anchor, setAnchor] = useState<string | null>(null)

  const save = useSafeActionMutation(setBlockedDatesAction, {
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: ['host-calendar'] }),
    onError: error =>
      toastActionError(error, 'The calendar was not saved. Try again.')
  })

  const spot = data?.spots.find(s => s.id === spotId) ?? data?.spots[0]

  if (isLoading) {
    return (
      <Frame>
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-[30rem] rounded-3xl" />
      </Frame>
    )
  }

  if (!spot) {
    return (
      <Frame>
        <PageHeader title="Calendar" />
        <div className="bg-card flex flex-col items-center gap-3 rounded-3xl border p-10 text-center">
          <CalendarPlus className="text-primary-ink size-9" />
          <p className="font-semibold">List a space to manage its calendar</p>
          <Button asChild>
            <Link href="/host/spots/new">List a Space</Link>
          </Button>
        </div>
      </Frame>
    )
  }

  const timeZone = spot.timeZone
  const today = localDate(new Date(), timeZone)
  // The days being saved show at once; the server's list after.
  const blocked = new Set(
    save.isPending && save.variables?.spotId === spot.id
      ? save.variables.dates
      : spot.blockedDates
  )
  const byDay = new Map<string, Booking[]>()
  for (const booking of data?.bookings ?? []) {
    if (booking.spotId !== spot.id) continue
    for (const day of daysOf(booking, timeZone)) {
      byDay.set(day, [...(byDay.get(day) ?? []), booking])
    }
  }

  const [ty, tm] = today.split('-').map(Number) as [number, number]
  const monthStart = Date.UTC(ty, tm - 1 + offset, 1)
  const month = new Date(monthStart)
  const daysInMonth = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)
  ).getUTCDate()
  const lead = (month.getUTCDay() + 6) % 7
  const weeks = Math.ceil((lead + daysInMonth) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const day = index - lead + 1
    return day >= 1 && day <= daysInMonth
      ? keyOf(monthStart + (day - 1) * DAY_MS)
      : null
  })
  const monthLabel = month.toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  })

  const selection = picked.filter(date => date >= today).sort()
  const allClosed = selection.every(date => blocked.has(date))
  const selectedBookings = [
    ...new Map(
      selection
        .flatMap(date => byDay.get(date) ?? [])
        .map(booking => [booking.id, booking])
    ).values()
  ]

  function pick(date: string, extend: boolean) {
    if (extend && anchor) {
      const [from, to] = [anchor, date].sort() as [string, string]
      const range: string[] = []
      for (
        let t = Date.parse(`${from}T00:00:00Z`);
        t <= Date.parse(`${to}T00:00:00Z`);
        t += DAY_MS
      ) {
        range.push(keyOf(t))
      }
      setPicked(range)
      return
    }
    setAnchor(date)
    setPicked(current =>
      current.includes(date)
        ? current.filter(other => other !== date)
        : [...current, date]
    )
  }

  function apply(close: boolean) {
    if (!spot) return
    const next = new Set(blocked)
    for (const date of selection) {
      if (close) next.add(date)
      else next.delete(date)
    }
    const count = selection.length
    const booked = selectedBookings.length
    save.mutate(
      { spotId: spot.id, dates: [...next] },
      {
        onSuccess: () => {
          setPicked([])
          toastSuccessMessage(
            close
              ? `${count === 1 ? 'Day' : `${count} days`} closed to new bookings.${booked ? ' Stays already booked still go ahead.' : ''}`
              : `${count === 1 ? 'Day' : `${count} days`} open for bookings again.`
          )
        }
      }
    )
  }

  const headline = headlinePrice(spot)
  const price = formatMoney(headline.amount, spot.currency)

  return (
    <Frame>
      <PageHeader title="Calendar" />

      {data && data.spots.length > 1 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {data.spots.map(own => (
            <Chip
              key={own.id}
              selected={own.id === spot.id}
              onClick={() => {
                setSpotId(own.id)
                setPicked([])
              }}
            >
              {own.title || 'Untitled spot'}
            </Chip>
          ))}
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="flex flex-col gap-4">
          <header className="flex items-center gap-2">
            <h2 className="mr-auto text-xl font-semibold tracking-tight">
              {monthLabel}
            </h2>
            {offset ? (
              <Button variant="ghost" size="sm" onClick={() => setOffset(0)}>
                Today
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous month"
              disabled={offset === 0}
              onClick={() => setOffset(o => o - 1)}
              className="size-9"
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next month"
              disabled={offset === MONTHS_AHEAD}
              onClick={() => setOffset(o => o + 1)}
              className="size-9"
            >
              <ChevronRight />
            </Button>
          </header>

          <div className="bg-border grid grid-cols-7 gap-px overflow-hidden rounded-2xl border">
            {WEEKDAYS.map(name => (
              <div
                key={name}
                className="bg-card text-muted-foreground py-2 text-center text-xs font-medium"
              >
                {name}
              </div>
            ))}
            {cells.map((date, index) => {
              if (!date) {
                return <div key={`blank-${index}`} className="bg-card" />
              }
              const past = date < today
              const closed = blocked.has(date)
              const weekday = HOURS_INDEX[index % 7]!
              const openHours = hoursOn(spot.hours, weekday)
              const bookings = byDay.get(date) ?? []
              const selected = selection.includes(date)
              return (
                <button
                  key={date}
                  type="button"
                  disabled={past}
                  onClick={event => pick(date, event.shiftKey)}
                  aria-pressed={selected}
                  aria-label={`${dayName(date)}${closed ? ', closed' : ''}${bookings.length ? `, ${bookings.length} booked` : ''}`}
                  className={cn(
                    'relative flex h-16 flex-col justify-between p-1.5 text-left transition-colors sm:h-24 sm:p-2.5',
                    past
                      ? 'bg-card text-muted-foreground/40'
                      : closed
                        ? 'bg-secondary/70 text-muted-foreground'
                        : 'bg-card hover:bg-secondary/50',
                    selected &&
                      'bg-accent hover:bg-accent ring-primary z-10 ring-2 ring-inset'
                  )}
                >
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full text-sm font-medium tabular-nums',
                      date === today && 'bg-cta text-cta-foreground',
                      closed && !past && 'line-through'
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {past ? null : bookings.length ? (
                    <span className="bg-primary text-primary-foreground truncate rounded-md px-1.5 py-0.5 text-[11px] font-semibold">
                      <span className="sm:hidden">{bookings.length}</span>
                      <span className="hidden sm:inline">
                        {bookings.length === 1
                          ? bookings[0]!.driverName
                          : `${bookings.length} booked`}
                      </span>
                    </span>
                  ) : (
                    <span className="hidden truncate text-xs sm:block">
                      {closed ? 'Closed' : openHours ? price : 'Not open'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
          <p className="text-muted-foreground text-xs">
            Tap the days you want to change. On a computer, hold Shift to pick a
            range.
          </p>
        </section>

        <aside className="bg-card flex flex-col gap-5 rounded-3xl border p-5 lg:sticky lg:top-20">
          {selection.length ? (
            <>
              <div>
                <p className="text-muted-foreground text-sm">
                  {selection.length === 1
                    ? 'Selected'
                    : `${selection.length} days selected`}
                </p>
                <h3 className="text-lg font-semibold tracking-tight">
                  {selection.length === 1
                    ? dayName(selection[0]!)
                    : `${dayName(selection[0]!)} – ${dayName(selection.at(-1)!)}`}
                </h3>
              </div>

              {selectedBookings.length ? (
                <ul className="flex flex-col divide-y">
                  {selectedBookings.map(booking => (
                    <li
                      key={booking.id}
                      className="flex flex-col gap-1.5 py-3 first:pt-0"
                    >
                      <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                        {booking.driverName}
                        {booking.bay && spot.spaces > 1 ? (
                          <span className="text-muted-foreground text-xs font-medium">
                            Bay {booking.bay}
                          </span>
                        ) : null}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {dayName(localDate(booking.startAt, timeZone))},{' '}
                        {timeLabel(booking.startAt, timeZone)} to{' '}
                        {timeLabel(booking.endAt, timeZone)}
                        {booking.status === 'requested'
                          ? ' (waiting for you)'
                          : ''}
                      </span>
                      <BookingTag
                        service={booking.service}
                        plate={booking.plate}
                        bags={booking.bags}
                        freshen={Boolean(booking.freshenStart)}
                        guests={booking.guests}
                        className="w-fit text-xs"
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground text-sm">
                  {allClosed
                    ? 'Closed. Drivers cannot book these days.'
                    : 'No bookings on these days.'}
                </p>
              )}

              <div className="flex flex-col gap-2">
                {allClosed ? (
                  <Button
                    disabled={save.isPending}
                    onClick={() => apply(false)}
                  >
                    Open for Bookings
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled={save.isPending}
                    onClick={() => apply(true)}
                  >
                    Close to New Bookings
                  </Button>
                )}
                <Button variant="ghost" onClick={() => setPicked([])}>
                  Clear Selection
                </Button>
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-muted-foreground text-sm">Price</p>
                <p className="text-lg font-semibold tracking-tight">
                  {price}{' '}
                  <span className="text-muted-foreground text-sm font-normal">
                    {headline.unit}
                  </span>
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-muted-foreground text-sm">Weekly hours</p>
                <ul className="flex flex-col gap-1.5 text-sm">
                  {WEEKDAYS.map((name, index) => {
                    const open = hoursOn(spot.hours, HOURS_INDEX[index]!)
                    return (
                      <li key={name} className="flex justify-between gap-3">
                        <span>{name}</span>
                        <span
                          className={cn(
                            'tabular-nums',
                            !open && 'text-muted-foreground'
                          )}
                        >
                          {open ?? 'Not open'}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
              <Button asChild variant="outline">
                <Link href={`/host/spots/${spot.id}?step=2`}>
                  Edit Price and Hours
                </Link>
              </Button>
              <p className="text-muted-foreground border-t pt-4 text-xs">
                Select days to close them for a holiday, guests, or building
                work. Times are in the spot&apos;s time zone.
              </p>
            </>
          )}
        </aside>
      </div>
    </Frame>
  )
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-10 md:px-8 md:pt-8">
      {children}
    </div>
  )
}
