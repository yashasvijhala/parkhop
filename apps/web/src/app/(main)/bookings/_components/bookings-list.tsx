'use client'

import { formatMoney, stayLabel } from '@parkhop/core/parking'
import Link from 'next/link'
import { useState } from 'react'
import { getMyBookingsAction } from '~/app/(main)/actions/bookings'
import { PageHeader } from '~/components/parking/kit'
import { BookingTag } from '~/components/parking/plate'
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
    <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:pt-6">
      <PageHeader title="My Bookings" />
      <div
        role="tablist"
        className="bg-card grid grid-cols-2 rounded-full border p-1.5"
      >
        {(['upcoming', 'past'] as const).map(value => (
          <button
            key={value}
            role="tab"
            type="button"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              'h-11 rounded-full text-sm font-semibold capitalize transition-colors',
              tab === value
                ? 'bg-cta text-cta-foreground'
                : 'text-muted-foreground hover:text-foreground'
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
          <Skeleton className="h-28 rounded-[1.75rem]" />
          <Skeleton className="h-28 rounded-[1.75rem]" />
        </div>
      ) : shown.length ? (
        <ul className="flex flex-col gap-3">
          {shown.map(booking => (
            <li key={booking.id}>
              <Link
                href={`/bookings/${booking.id}`}
                className="bg-card flex gap-3 rounded-[1.75rem] border p-2.5 transition-shadow hover:shadow-md"
              >
                <SpotPhoto
                  src={booking.photo}
                  seed={booking.spotId}
                  type={booking.type}
                  alt={booking.title}
                  sizes="96px"
                  className="size-24 shrink-0 rounded-[1.25rem]"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1 py-1 pr-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <BookingStatusBadge
                      status={booking.status}
                      ended={booking.endAt.getTime() < now}
                    />
                    <span className="font-semibold tabular-nums">
                      {formatMoney(booking.total, booking.currency)}
                    </span>
                  </div>
                  <h2 className="line-clamp-1 font-semibold">
                    {booking.title}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {stayLabel(
                      booking.startAt,
                      booking.endAt,
                      booking.timeZone
                    )}
                  </p>
                  <BookingTag
                    service={booking.service}
                    plate={booking.plate}
                    bags={booking.bags}
                    freshen={Boolean(booking.freshenStart)}
                    guests={booking.guests}
                    className="mt-1 self-start text-xs"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="bg-accent/50 border-primary/20 flex flex-col items-center gap-2 rounded-3xl border border-dashed px-6 py-12 text-center">
          <p className="text-xl font-semibold tracking-tight">
            {tab === 'upcoming' ? 'Nothing booked yet' : 'No past stays'}
          </p>
          <p className="text-muted-foreground max-w-sm">
            Book a spot and your pass, with the address and how to get in, shows
            up here.
          </p>
          <Button asChild size="lg" className="mt-3">
            <Link href="/find">Find a Pit Stop</Link>
          </Button>
        </div>
      )}
    </div>
  )
}
