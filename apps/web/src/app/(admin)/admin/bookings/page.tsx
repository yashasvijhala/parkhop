'use client'

import {
  BOOKING_STATUSES,
  BOOKING_STATUS_LABELS,
  type BookingStatus,
  formatMoney,
  stayLabel
} from '@parkhop/core/parking'
import { useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import {
  adminCancelBookingAction,
  getAdminBookingsAction
} from '~/app/(admin)/actions/platform'
import { PageHeading } from '~/components/page-heading'
import { BookingTag } from '~/components/parking/plate'
import { BookingStatusBadge } from '~/components/parking/status-badge'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { cn } from '~/lib/cn'
import {
  useSafeActionMutation,
  useSafeActionQuery
} from '~/lib/safe-action-client'
import { toastActionError, toastSuccessMessage } from '~/lib/toast-message'

/** Every booking, with the money split and a way to cancel for disputes. */
export default function AdminBookingsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<BookingStatus | null>(null)
  const [search, setSearch] = useState('')
  const { data } = useSafeActionQuery(
    'admin-bookings',
    getAdminBookingsAction,
    {
      page: 1,
      limit: 50,
      search: search || undefined,
      status: status ? [status] : undefined
    }
  )
  const cancel = useSafeActionMutation(adminCancelBookingAction, {
    onSuccess: () => {
      toastSuccessMessage('Booking cancelled.')
      void queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
    },
    onError: error =>
      toastActionError(error, 'The booking was not cancelled. Try again.')
  })

  return (
    <div className="space-y-6">
      <PageHeading
        title="Bookings"
        description="Every stay, what was paid, and who earned what."
        icon={CalendarClock}
      />
      <div className="flex flex-wrap items-center gap-2">
        {[null, ...BOOKING_STATUSES].map(value => (
          <button
            key={value ?? 'all'}
            type="button"
            onClick={() => setStatus(value)}
            className={cn(
              'h-8 rounded-full border px-3 text-sm font-semibold',
              status === value
                ? 'bg-cta text-cta-foreground border-cta'
                : 'hover:bg-muted'
            )}
          >
            {value ? BOOKING_STATUS_LABELS[value] : 'All'}
          </button>
        ))}
        <Input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search by spot, plate, or email"
          className="ml-auto w-full max-w-xs"
        />
      </div>
      <div className="bg-card overflow-x-auto rounded-2xl border">
        <table className="w-full text-sm">
          <thead className="text-muted-foreground text-left">
            <tr className="border-b">
              <th className="p-3 font-semibold">Stay</th>
              <th className="p-3 font-semibold">Driver and host</th>
              <th className="p-3 text-right font-semibold">Paid</th>
              <th className="p-3 text-right font-semibold">Platform</th>
              <th className="p-3 font-semibold">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {data?.bookings.map(booking => {
              const live = [
                'awaiting_payment',
                'requested',
                'confirmed'
              ].includes(booking.status)
              return (
                <tr key={booking.id} className="border-b last:border-0">
                  <td className="p-3">
                    <p className="font-semibold">{booking.spotTitle}</p>
                    <p className="text-muted-foreground">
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
                      className="mt-1 text-[10px]"
                    />
                  </td>
                  <td className="text-muted-foreground p-3">
                    <p>{booking.driverEmail ?? 'Removed'}</p>
                    <p>{booking.hostEmail ?? 'Removed'}</p>
                  </td>
                  <td className="p-3 text-right font-semibold tabular-nums">
                    {formatMoney(booking.total, booking.currency)}
                  </td>
                  <td className="p-3 text-right tabular-nums">
                    {formatMoney(booking.platformFee, booking.currency)}
                  </td>
                  <td className="p-3">
                    <BookingStatusBadge status={booking.status} />
                  </td>
                  <td className="p-3">
                    {live ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={cancel.isPending}
                        onClick={() =>
                          cancel.mutate({
                            bookingId: booking.id,
                            refund: true,
                            reason: 'Cancelled by support'
                          })
                        }
                      >
                        Cancel and Refund
                      </Button>
                    ) : null}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!data?.bookings.length ? (
          <p className="text-muted-foreground p-6 text-center">
            No bookings here.
          </p>
        ) : null}
      </div>
    </div>
  )
}
