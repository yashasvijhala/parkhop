'use client'

import { formatMoney, stayLabel } from '@parkhop/core/parking'
import { Ticket } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { getMyBookingsAction } from '~/app/(main)/actions/bookings'
import { Plate } from '~/components/parking/plate'
import { SpotPhoto } from '~/components/parking/spot-photo'
import { BookingStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Skeleton } from '~/components/ui/skeleton'
import { cn } from '~/lib/cn'
import { useSafeActionQuery } from '~/lib/safe-action-client'

/** Your bookings: what's coming up, and what's done. */
export function BookingsList() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')
  const [now] = useState(() => Date.now())
  const { data, isLoading } = useSafeActionQuery(
    'my-bookings',
    getMyBookingsAction
  )
  const live = ['awaiting_payment', 'requested', 'confirmed']
  const upcoming = (data ?? [])
    .filter(b => live.includes(b.status) && b.endAt.getTime() > now)
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
  const past = (data ?? []).filter(b => !upcoming.includes(b))
  const shown = tab === 'upcoming' ? upcoming : past

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6">
      <h1 className="text-3xl font-extrabold">My Bookings</h1>
      <div
        role="tablist"
        className="bg-muted grid grid-cols-2 rounded-full p-1"
      >
        {(['upcoming', 'past'] as const).map(value => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              'h-10 rounded-full text-sm font-bold capitalize transition-colors',
              tab === value ? 'bg-card shadow-sm' : 'text-muted-foreground'
            )}
          >
            {value}{' '}
            {value === 'upcoming' && upcoming.length
              ? `(${upcoming.length})`
              : ''}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-28 rounded-3xl" />
        </div>
      ) : shown.length ? (
        <ul className="flex flex-col gap-3">
          {shown.map(booking => (
            <li key={booking.id}>
              <Link
                href={`/bookings/${booking.id}`}
                className="bg-card flex gap-3 rounded-3xl border p-3 transition-shadow hover:shadow-md"
              >
                <SpotPhoto
                  src={booking.photo}
                  type={booking.type}
                  alt={booking.title}
                  className="size-20 shrink-0 rounded-2xl"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <BookingStatusBadge
                      status={booking.status}
                      ended={booking.endAt.getTime() < now}
                    />
                    <span className="font-bold tabular-nums">
                      {formatMoney(booking.total, booking.currency)}
                    </span>
                  </div>
                  <h2 className="line-clamp-1 font-bold">{booking.title}</h2>
                  <p className="text-muted-foreground text-sm">
                    {stayLabel(
                      booking.startAt,
                      booking.endAt,
                      booking.timeZone
                    )}
                  </p>
                  <Plate
                    plate={booking.plate}
                    className="mt-1 self-start text-xs"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-dashed px-6 py-14 text-center">
          <span className="bg-secondary text-primary flex size-14 items-center justify-center rounded-2xl">
            <Ticket className="size-7" />
          </span>
          <p className="text-lg font-extrabold">
            {tab === 'upcoming' ? 'Nothing booked yet' : 'No past stays'}
          </p>
          <p className="text-muted-foreground max-w-xs text-sm">
            Book a spot and your pass, with the address and how to get in, shows
            up here.
          </p>
          <Button asChild className="mt-2 rounded-full">
            <Link href="/find">Find Parking</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
